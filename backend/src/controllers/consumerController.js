import crypto from 'crypto';
import fs from 'fs';
import {
  MedicineUnit,
  ScanTelemetry,
  NfcDevice,
  NfcChallenge,
  HashChainPin,
  AiScanResult,
  Advisory
} from '../models/index.js';
import {
  VERIFICATION_VERDICTS,
  UNIT_STATUS,
  NOTIFICATION_EVENTS,
  ROLES
} from '../config/constants.js';
import {
  verifyEd25519ChallengeSignature,
  signNfcChallengeWithSimulator
} from '../services/nfcService.js';
import { verifyHashChainPreimage } from '../services/hashChainService.js';
import { haversineDistanceKm } from '../services/stDbscanService.js';
import { fabricService } from '../services/fabricService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { recordAuditLog } from '../services/auditService.js';
import { env } from '../config/env.js';

/**
 * Public QR Verification — works WITHOUT authentication.
 * Never exposes private patient data.
 */
export async function publicVerifyMedicine(req, res, next) {
  try {
    const unitUuid = req.body?.unitUuid || req.query?.uuid;
    const lng = Number(req.body?.lng ?? req.query?.lng ?? 77.7172);
    const lat = Number(req.body?.lat ?? req.query?.lat ?? 11.341);
    const city = req.body?.city || 'Erode';
    const state = req.body?.state || 'Tamil Nadu';

    if (!unitUuid) {
      return res.status(400).json({ success: false, message: 'unitUuid is required' });
    }

    const unit = await MedicineUnit.findOne({ uuid: unitUuid })
      .populate('medicineId', 'name genericName gtin dosageForm strength coldChainRequired')
      .populate('batchId', 'batchNumber manufactureDate expiryDate complianceStatus zkpVerified')
      .populate('manufacturerId', 'name registrationCode')
      .populate('nfcDeviceId', 'tagUid publicKeyHex status isSimulator')
      .populate('hashChainPinId', 'anchorHashHex isConsumed chainLength');

    let verdict = VERIFICATION_VERDICTS.GENUINE;
    let isSuspicious = false;
    let reason = 'Cryptographic QR and blockchain unit verification succeeded.';

    if (!unit) {
      verdict = VERIFICATION_VERDICTS.INVALID;
      isSuspicious = true;
      reason = 'Unit UUID does not exist on the MEDVERIFY blockchain registry.';
    } else if (unit.isRecalled || unit.status === UNIT_STATUS.RECALLED) {
      verdict = VERIFICATION_VERDICTS.RECALLED;
      isSuspicious = true;
      reason = 'This medicine unit belongs to an active Government recall.';
    } else if (new Date(unit.expiryDate) <= new Date()) {
      verdict = VERIFICATION_VERDICTS.EXPIRED;
      isSuspicious = false;
      reason = 'Medicine unit has passed its shelf-life expiry date.';
    } else if (
      unit.status === UNIT_STATUS.SOLD ||
      unit.status === UNIT_STATUS.CLAIMED_BY_CONSUMER ||
      unit.status === UNIT_STATUS.ADMINISTERED
    ) {
      verdict = VERIFICATION_VERDICTS.ALREADY_SOLD;
      isSuspicious = unit.scanCount >= 3;
      reason = 'Unit has already been dispensed/sold or claimed by a consumer.';
    } else if (unit.scanCount >= 5) {
      verdict = VERIFICATION_VERDICTS.DUPLICATE;
      isSuspicious = true;
      reason = `Anomalous duplicate scan count (${unit.scanCount + 1}) detected for this UUID.`;
    }

    if (unit) {
      unit.scanCount += 1;
      unit.lastScannedAt = new Date();
      await unit.save();
    }

    const telemetry = await ScanTelemetry.create({
      unitUuid,
      unitId: unit?._id || null,
      batchId: unit?.batchId?._id || null,
      medicineId: unit?.medicineId?._id || null,
      scannedByUserId: req.user?._id || null,
      scannerRole: req.user?.role || 'PUBLIC',
      verdict,
      isSuspicious,
      scanType: 'QR',
      location: { type: 'Point', coordinates: [lng, lat] },
      city,
      state,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      notes: reason
    });

    if (isSuspicious) {
      await dispatchNotification({
        recipientRole: ROLES.GOVERNMENT,
        eventType:
          verdict === VERIFICATION_VERDICTS.DUPLICATE
            ? NOTIFICATION_EVENTS.DUPLICATE_MEDICINE
            : NOTIFICATION_EVENTS.SUSPICIOUS_QR_SCAN,
        severity: 'WARNING',
        title: `Suspicious Scan: ${verdict}`,
        message: `UUID ${unitUuid} scanned in ${city}, ${state} returned ${verdict}.`,
        metadata: { telemetryId: telemetry._id, unitUuid, lng, lat }
      });
    }

    // Check active geo-fenced advisories near scanner coordinates
    const activeAdvisories = await Advisory.find({ status: 'ACTIVE' }).lean();
    const nearbyAdvisories = activeAdvisories.filter((adv) => {
      const [aLng, aLat] = adv.centerLocation.coordinates;
      return haversineDistanceKm(lat, lng, aLat, aLng) <= adv.radiusKm;
    });

    res.json({
      success: true,
      data: {
        verdict,
        isSuspicious,
        reason,
        nearbyAdvisories,
        unit: unit
          ? {
              uuid: unit.uuid,
              serialCode: unit.serialCode,
              status: unit.status,
              expiryDate: unit.expiryDate,
              scanCount: unit.scanCount,
              isRecalled: unit.isRecalled,
              fabricTxId: unit.fabricTxId,
              medicine: unit.medicineId,
              batch: unit.batchId,
              manufacturer: unit.manufacturerId,
              hasNfc: Boolean(unit.nfcDeviceId),
              nfcTagUid: unit.nfcDeviceId?.tagUid || null,
              hasHashPin: Boolean(unit.hashChainPinId),
              hashPinConsumed: unit.hashChainPinId?.isConsumed || false,
              ownershipTimeline: unit.ownershipHistory.map((h) => ({
                actorName: h.actorName,
                actorRole: h.actorRole,
                action: h.action,
                timestamp: h.timestamp,
                txId: h.txId
              }))
            }
          : null
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function issueNfcChallenge(req, res, next) {
  try {
    const { unitUuid } = req.body;
    const nfcDevice = await NfcDevice.findOne({ unitUuid });
    if (!nfcDevice) {
      return res.status(404).json({ success: false, message: 'No NFC tag registered for this unit' });
    }

    const nonceHex = crypto.randomBytes(24).toString('hex');
    const challenge = await NfcChallenge.create({
      nfcDeviceId: nfcDevice._id,
      unitUuid,
      nonceHex,
      expiresAt: new Date(Date.now() + 120_000)
    });

    res.status(201).json({
      success: true,
      data: {
        challengeId: challenge._id,
        nonceHex,
        tagUid: nfcDevice.tagUid,
        publicKeyHex: nfcDevice.publicKeyHex,
        isSimulator: nfcDevice.isSimulator,
        expiresAt: challenge.expiresAt
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Software NFC Simulator endpoint: signs the challenge nonce using the tag's simulated Ed25519 secure element key.
 */
export async function simulateNfcTagSignature(req, res, next) {
  try {
    const { challengeId, tamperSignature = false } = req.body;
    const challenge = await NfcChallenge.findById(challengeId);
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

    const nfcDevice = await NfcDevice.findById(challenge.nfcDeviceId).select(
      '+simulatorEncryptedPrivateKeyPem'
    );
    if (!nfcDevice || !nfcDevice.simulatorEncryptedPrivateKeyPem) {
      return res.status(400).json({ success: false, message: 'Simulator private key unavailable' });
    }

    let signatureHex = signNfcChallengeWithSimulator(
      challenge.nonceHex,
      nfcDevice.simulatorEncryptedPrivateKeyPem
    );
    if (tamperSignature) {
      signatureHex = 'ff'.repeat(64);
    }

    res.json({ success: true, data: { challengeId, signatureHex, simulated: true } });
  } catch (err) {
    next(err);
  }
}

export async function verifyNfcChallengeResponse(req, res, next) {
  try {
    const { challengeId, signatureHex, lng = 77.7172, lat = 11.341 } = req.body;
    const challenge = await NfcChallenge.findById(challengeId);
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

    if (challenge.status !== 'PENDING') {
      return res.status(409).json({
        success: false,
        verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        message: 'Replay blocked: NFC challenge nonce already consumed'
      });
    }
    if (challenge.expiresAt < new Date()) {
      challenge.status = 'EXPIRED';
      await challenge.save();
      return res.status(410).json({
        success: false,
        verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        message: 'NFC challenge expired'
      });
    }

    const nfcDevice = await NfcDevice.findById(challenge.nfcDeviceId);
    const verified = verifyEd25519ChallengeSignature(
      challenge.nonceHex,
      signatureHex,
      nfcDevice.publicKeyPem
    );

    challenge.signatureHex = signatureHex;
    challenge.usedAt = new Date();
    challenge.verifierUserId = req.user?._id || null;
    challenge.status = verified ? 'VERIFIED' : 'FAILED';
    if (!verified) {
      challenge.failureReason = 'Ed25519 signature verification failed';
      nfcDevice.failedAttempts += 1;
      await nfcDevice.save();

      await ScanTelemetry.create({
        unitUuid: challenge.unitUuid,
        verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        isSuspicious: true,
        scanType: 'NFC',
        location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        notes: 'Ed25519 NFC signature verification failed'
      });

      await dispatchNotification({
        recipientRole: ROLES.GOVERNMENT,
        eventType: NOTIFICATION_EVENTS.NFC_FAILURE,
        severity: 'CRITICAL',
        title: 'Ed25519 NFC Authentication Failed',
        message: `Unit ${challenge.unitUuid} failed NFC cryptographic challenge-response.`
      });
    }
    await challenge.save();

    res.json({
      success: true,
      data: {
        verified,
        verdict: verified
          ? VERIFICATION_VERDICTS.GENUINE
          : VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        tagUid: nfcDevice.tagUid
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyHashChainPinEndpoint(req, res, next) {
  try {
    const { unitUuid, scratchPin } = req.body;
    const pinDoc = await HashChainPin.findOne({ unitUuid });
    if (!pinDoc) {
      return res.status(404).json({ success: false, message: 'No hash-chain PIN registered for unit' });
    }

    if (pinDoc.isConsumed) {
      pinDoc.replayAttempts += 1;
      await pinDoc.save();
      return res.status(409).json({
        success: false,
        verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        message: 'One-time scratch PIN has already been consumed (replay blocked)',
        replayAttempts: pinDoc.replayAttempts
      });
    }

    const valid = verifyHashChainPreimage(scratchPin, pinDoc.anchorHashHex);
    if (!valid) {
      return res.status(400).json({
        success: false,
        verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
        message: 'Invalid scratch PIN pre-image'
      });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'verifyHashChainPIN',
      [unitUuid, pinDoc.anchorHashHex],
      { userId: req.user ? String(req.user._id) : 'PUBLIC_CONSUMER' }
    );

    pinDoc.isConsumed = true;
    pinDoc.consumedAt = new Date();
    pinDoc.consumedByUserId = req.user?._id || null;
    pinDoc.consumedHashes.push(pinDoc.anchorHashHex);
    pinDoc.fabricTxId = fabricRes.txId;
    await pinDoc.save();

    res.json({
      success: true,
      data: {
        verified: true,
        consumed: true,
        fabricTxId: fabricRes.txId,
        message: 'One-time hash-chain PIN verified and permanently consumed'
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Consumer Ownership Claim — executes claimByConsumer() on Hyperledger Fabric.
 */
export async function claimMedicineOwnership(req, res, next) {
  try {
    const { unitUuid } = req.body;
    const unit = await MedicineUnit.findOne({ uuid: unitUuid });
    if (!unit) return res.status(404).json({ success: false, message: 'Medicine unit not found' });
    if (unit.claimedByConsumerId) {
      return res.status(409).json({ success: false, message: 'Unit ownership already claimed' });
    }
    if (unit.isRecalled) {
      return res.status(409).json({ success: false, message: 'Cannot claim a recalled medicine unit' });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'claimByConsumer',
      [unitUuid, String(req.user._id)],
      { userId: String(req.user._id) }
    );

    unit.status = UNIT_STATUS.CLAIMED_BY_CONSUMER;
    unit.claimedByConsumerId = req.user._id;
    unit.claimedAt = new Date();
    unit.ownershipHistory.push({
      actorUserId: req.user._id,
      actorName: req.user.fullName,
      actorRole: 'CONSUMER',
      action: 'OWNERSHIP_CLAIMED_BY_CONSUMER',
      txId: fabricRes.txId
    });
    await unit.save();

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: 'CONSUMER',
      action: 'CONSUMER_OWNERSHIP_CLAIMED',
      resourceType: 'MedicineUnit',
      resourceId: unitUuid,
      fabricTxId: fabricRes.txId
    });

    res.json({ success: true, data: { unit, fabricTxId: fabricRes.txId } });
  } catch (err) {
    next(err);
  }
}

export async function inspectPackagingWithAi(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Packaging image file is required' });
    }
    const { unitUuid } = req.body;
    const form = new FormData();
    const fileBuf = fs.readFileSync(req.file.path);
    form.append('file', new Blob([fileBuf], { type: req.file.mimetype || 'image/png' }), req.file.originalname);
    if (unitUuid) form.append('unit_uuid', unitUuid);

    const aiHttpRes = await fetch(`${env.aiServiceUrl}/api/ai/inspect`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(15000)
    });
    if (!aiHttpRes.ok) {
      const errText = await aiHttpRes.text();
      throw new Error(`AI service error (${aiHttpRes.status}): ${errText}`);
    }
    const aiData = await aiHttpRes.json();
    const unit = unitUuid ? await MedicineUnit.findOne({ uuid: unitUuid }).lean() : null;

    const saved = await AiScanResult.create({
      unitUuid: unitUuid || null,
      unitId: unit?._id || null,
      medicineId: unit?.medicineId || null,
      uploadedByUserId: req.user?._id || null,
      imagePath: req.file.path,
      heatmapDataUrl: aiData.heatmap_data_url,
      modelName: aiData.model_name,
      anomalyScore: aiData.anomaly_score,
      threshold: aiData.threshold,
      classification: aiData.classification,
      suspectedDefects: aiData.suspected_defects || [],
      advisoryDisclaimer: aiData.advisory_disclaimer
    });

    if (aiData.classification === 'ANOMALY_SUSPECTED') {
      await dispatchNotification({
        recipientRole: ROLES.GOVERNMENT,
        eventType: NOTIFICATION_EVENTS.AI_ANOMALY,
        severity: 'WARNING',
        title: 'AI Packaging Anomaly Suspected',
        message: `PatchCore ONNX score ${aiData.anomaly_score} exceeded threshold for ${unitUuid || 'uploaded pack'}.`
      });
    }

    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
}

export async function reportSuspiciousPack(req, res, next) {
  try {
    const { unitUuid, notes, lng = 77.7172, lat = 11.341, city = 'Erode', state = 'Tamil Nadu' } =
      req.body;
    const telemetry = await ScanTelemetry.create({
      unitUuid: unitUuid || 'UNKNOWN_UUID',
      scannedByUserId: req.user?._id || null,
      scannerRole: req.user?.role || 'CONSUMER',
      verdict: VERIFICATION_VERDICTS.AUTHENTICATION_FAILED,
      isSuspicious: true,
      scanType: 'QR',
      location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
      city,
      state,
      notes: notes || 'Consumer reported suspicious packaging/seal'
    });

    await dispatchNotification({
      recipientRole: ROLES.GOVERNMENT,
      eventType: NOTIFICATION_EVENTS.SUSPICIOUS_QR_SCAN,
      severity: 'CRITICAL',
      title: 'Consumer Suspicious Pack Report',
      message: `Report filed in ${city} for ${unitUuid || 'unidentified pack'}: ${telemetry.notes}`
    });

    res.status(201).json({ success: true, data: telemetry });
  } catch (err) {
    next(err);
  }
}

export async function getConsumerHistoryAndClaims(req, res, next) {
  try {
    const [scans, claimedUnits, aiScans, advisories] = await Promise.all([
      ScanTelemetry.find({ scannedByUserId: req.user._id }).sort({ scannedAt: -1 }).limit(50).lean(),
      MedicineUnit.find({ claimedByConsumerId: req.user._id })
        .populate('medicineId', 'name genericName strength')
        .populate('batchId', 'batchNumber expiryDate')
        .sort({ claimedAt: -1 })
        .lean(),
      AiScanResult.find({ uploadedByUserId: req.user._id }).sort({ createdAt: -1 }).limit(20).lean(),
      Advisory.find({ status: 'ACTIVE' }).sort({ createdAt: -1 }).lean()
    ]);

    res.json({ success: true, data: { scans, claimedUnits, aiScans, advisories } });
  } catch (err) {
    next(err);
  }
}
