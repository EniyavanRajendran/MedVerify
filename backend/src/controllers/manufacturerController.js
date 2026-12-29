import crypto from 'crypto';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import {
  Medicine,
  Batch,
  MedicineUnit,
  Shipment,
  Inventory,
  Organisation,
  NfcDevice,
  HashChainPin,
  EscrowRecord,
  Recall,
  Certificate,
  ZkpProof
} from '../models/index.js';
import { UNIT_STATUS, ORG_APPROVAL_STATUS, NOTIFICATION_EVENTS } from '../config/constants.js';
import { fabricService } from '../services/fabricService.js';
import { generateEd25519NfcKeypair } from '../services/nfcService.js';
import { generateHashChain } from '../services/hashChainService.js';
import { buildEpcisObjectEvent } from '../services/epcisService.js';
import { computePoseidonHash } from '../services/zkpService.js';
import { recordAuditLog } from '../services/auditService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { env } from '../config/env.js';

export async function getManufacturerDashboard(req, res, next) {
  try {
    const orgId = req.organisation._id;
    const [medicinesCount, batchesCount, unitsCount, shipmentsCount, activeRecalls, recentBatches] =
      await Promise.all([
        Medicine.countDocuments({ manufacturerId: orgId }),
        Batch.countDocuments({ manufacturerId: orgId }),
        MedicineUnit.countDocuments({ manufacturerId: orgId }),
        Shipment.countDocuments({ senderOrganisationId: orgId }),
        Recall.countDocuments({ status: { $ne: 'COMPLETED' } }),
        Batch.find({ manufacturerId: orgId })
          .populate('medicineId', 'name gtin')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean()
      ]);

    res.json({
      success: true,
      data: {
        organisation: req.organisation,
        kpis: { medicinesCount, batchesCount, unitsCount, shipmentsCount, activeRecalls },
        recentBatches
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadLicenceDocument(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Licence file is required' });
    }
    const buf = fs.readFileSync(req.file.path);
    const doc = {
      docType: req.body.docType || 'GMP_CERTIFICATE',
      licenceNumber: req.body.licenceNumber || `LIC-${Date.now()}`,
      fileName: req.file.originalname,
      filePath: req.file.path,
      mimeType: req.file.mimetype,
      sha256Hash: crypto.createHash('sha256').update(buf).digest('hex'),
      issuedDate: new Date(),
      expiryDate: new Date(Date.now() + 365 * 86400_000)
    };
    const org = await Organisation.findByIdAndUpdate(
      req.organisation._id,
      { $push: { licenceDocuments: doc } },
      { new: true }
    );
    res.status(201).json({ success: true, data: org.licenceDocuments });
  } catch (err) {
    next(err);
  }
}

export async function listMedicines(req, res, next) {
  try {
    const medicines = await Medicine.find({ manufacturerId: req.organisation._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: medicines });
  } catch (err) {
    next(err);
  }
}

export async function createMedicine(req, res, next) {
  try {
    const medicine = await Medicine.create({
      ...req.body,
      manufacturerId: req.organisation._id
    });
    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.organisation._id,
      action: 'MEDICINE_REGISTERED',
      resourceType: 'Medicine',
      resourceId: medicine._id
    });
    res.status(201).json({ success: true, data: medicine });
  } catch (err) {
    next(err);
  }
}

/**
 * Implements createBatch() — registers a pharmaceutical batch with Poseidon commitment and Hyperledger Fabric transaction.
 */
export async function createBatch(req, res, next) {
  try {
    const {
      batchNumber,
      medicineId,
      manufactureDate,
      expiryDate,
      plannedQuantity,
      potencyPct = 99.2,
      storageTempC = 20.0,
      facilityCode = 'FAC-ERODE-01'
    } = req.body;

    const medicine = await Medicine.findOne({
      _id: medicineId,
      manufacturerId: req.organisation._id
    });
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found for manufacturer' });
    }

    const batchSalt = BigInt('0x' + crypto.randomBytes(12).toString('hex')).toString();
    const potencyScaled = Math.round(Number(potencyPct) * 10);
    const tempScaled = Math.round(Number(storageTempC) * 10);
    const poseidonCommitment = await computePoseidonHash([
      batchSalt,
      potencyScaled,
      tempScaled,
      1250,
      1
    ]);

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'createBatch',
      [
        batchNumber,
        String(medicine._id),
        String(req.organisation._id),
        new Date(manufactureDate).toISOString(),
        new Date(expiryDate).toISOString(),
        String(plannedQuantity),
        poseidonCommitment
      ],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const batch = await Batch.create({
      batchNumber,
      medicineId: medicine._id,
      manufacturerId: req.organisation._id,
      manufactureDate: new Date(manufactureDate),
      expiryDate: new Date(expiryDate),
      plannedQuantity,
      poseidonCommitment,
      fabricTxId: fabricRes.txId,
      fabricBlockNumber: fabricRes.blockNumber,
      metadata: {
        facilityCode,
        qaInspector: req.user.fullName,
        potencyPct: Number(potencyPct)
      }
    });

    await Inventory.findOneAndUpdate(
      {
        organisationId: req.organisation._id,
        batchId: batch._id,
        medicineId: medicine._id
      },
      {
        $setOnInsert: {
          organisationRole: 'MANUFACTURER',
          expiryDate: batch.expiryDate,
          quantityOnHand: 0
        }
      },
      { upsert: true }
    );

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.organisation._id,
      action: 'BATCH_CREATED',
      resourceType: 'Batch',
      resourceId: batch._id,
      fabricTxId: fabricRes.txId
    });

    res.status(201).json({ success: true, data: batch });
  } catch (err) {
    next(err);
  }
}

export async function listBatches(req, res, next) {
  try {
    const batches = await Batch.find({ manufacturerId: req.organisation._id })
      .populate('medicineId', 'name genericName gtin dosageForm strength coldChainRequired storageLimits')
      .populate('zkpProofId', 'verified protocol poseidonCommitment createdAt')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
}

/**
 * Implements registerUnit() — generates unique UUID, QR code, Ed25519 NFC keypair,
 * SHA-256 hash-chain scratch PIN, and anchors unit tokenization to Hyperledger Fabric.
 */
export async function registerUnit(req, res, next) {
  try {
    const { batchId, count = 1, enableNfc = true, enableHashPin = true } = req.body;
    const unitCount = Math.min(Math.max(Number(count), 1), 50);

    const batch = await Batch.findOne({
      _id: batchId,
      manufacturerId: req.organisation._id
    }).populate('medicineId');

    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found' });
    }

    const createdUnits = [];
    for (let i = 0; i < unitCount; i++) {
      const unitUuid = uuidv4();
      const serialCode = `MV-${batch.batchNumber}-${String(batch.registeredUnitsCount + i + 1).padStart(5, '0')}`;
      const qrPayload = {
        uuid: unitUuid,
        batchNumber: batch.batchNumber,
        gtin: batch.medicineId.gtin,
        exp: batch.expiryDate.toISOString()
      };
      const qrPayloadHash = crypto
        .createHash('sha256')
        .update(JSON.stringify(qrPayload))
        .digest('hex');
      const qrSignature = crypto
        .createHmac('sha256', env.jwtAccessSecret)
        .update(`${unitUuid}:${batch.batchNumber}:${qrPayloadHash}`)
        .digest('hex');

      const verifyUrl = `${env.frontendUrl}/verify?uuid=${unitUuid}&sig=${qrSignature.slice(0, 16)}`;
      const qrImageDataUrl = await QRCode.toDataURL(verifyUrl);

      let nfcKeypair = null;
      if (enableNfc) {
        nfcKeypair = generateEd25519NfcKeypair();
      }

      let hashChain = null;
      if (enableHashPin) {
        hashChain = generateHashChain(5);
      }

      const fabricRes = await fabricService.submitTransaction(
        env.fabricDrugChaincode,
        'registerUnit',
        [
          unitUuid,
          batch.batchNumber,
          String(req.organisation._id),
          batch.medicineId.name,
          batch.expiryDate.toISOString(),
          nfcKeypair?.publicKeyHex || '',
          hashChain?.anchorHashHex || ''
        ],
        { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
      );

      const unit = await MedicineUnit.create({
        uuid: unitUuid,
        serialCode,
        batchId: batch._id,
        batchNumber: batch.batchNumber,
        medicineId: batch.medicineId._id,
        manufacturerId: req.organisation._id,
        currentOwnerId: req.organisation._id,
        currentOwnerRole: 'MANUFACTURER',
        status: UNIT_STATUS.MANUFACTURED,
        expiryDate: batch.expiryDate,
        qrPayloadHash,
        qrSignature,
        qrImageDataUrl,
        nfcPublicKeyHex: nfcKeypair?.publicKeyHex || null,
        fabricTxId: fabricRes.txId,
        ownershipHistory: [
          {
            actorOrganisationId: req.organisation._id,
            actorUserId: req.user._id,
            actorName: req.organisation.name,
            actorRole: 'MANUFACTURER',
            action: 'UNIT_REGISTERED',
            txId: fabricRes.txId,
            notes: `Tokenized unit ${serialCode}`
          }
        ]
      });

      if (nfcKeypair) {
        const nfcDev = await NfcDevice.create({
          tagUid: `NFC-${unitUuid.slice(0, 8).toUpperCase()}`,
          unitId: unit._id,
          unitUuid,
          manufacturerId: req.organisation._id,
          publicKeyHex: nfcKeypair.publicKeyHex,
          publicKeyPem: nfcKeypair.publicKeyPem,
          simulatorEncryptedPrivateKeyPem: nfcKeypair.encryptedPrivateKeyPem,
          isSimulator: true,
          fabricTxId: fabricRes.txId
        });
        unit.nfcDeviceId = nfcDev._id;
      }

      let revealedPin = null;
      if (hashChain) {
        const pinRec = await HashChainPin.create({
          unitId: unit._id,
          unitUuid,
          chainLength: hashChain.chainLength,
          currentIndex: hashChain.chainLength,
          anchorHashHex: hashChain.anchorHashHex,
          encryptedSeedHex: hashChain.encryptedSeedHex,
          fabricTxId: fabricRes.txId
        });
        unit.hashChainPinId = pinRec._id;
        revealedPin = hashChain.scratchPin;
      }

      await unit.save();
      createdUnits.push({
        unit,
        scratchPinPreview: revealedPin
      });
    }

    batch.registeredUnitsCount += createdUnits.length;
    await batch.save();

    await Inventory.findOneAndUpdate(
      {
        organisationId: req.organisation._id,
        batchId: batch._id,
        medicineId: batch.medicineId._id
      },
      {
        $inc: { quantityOnHand: createdUnits.length },
        $push: { availableUnitIds: { $each: createdUnits.map((u) => u.unit._id) } }
      },
      { upsert: true }
    );

    res.status(201).json({
      success: true,
      message: `Registered ${createdUnits.length} medicine unit(s)`,
      data: createdUnits
    });
  } catch (err) {
    next(err);
  }
}

export async function listUnits(req, res, next) {
  try {
    const filter = { manufacturerId: req.organisation._id };
    if (req.query.batchId) filter.batchId = req.query.batchId;
    const units = await MedicineUnit.find(filter)
      .populate('medicineId', 'name gtin strength')
      .populate('nfcDeviceId', 'tagUid publicKeyHex status')
      .populate('hashChainPinId', 'anchorHashHex isConsumed chainLength')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ success: true, data: units });
  } catch (err) {
    next(err);
  }
}

export async function listApprovedDistributors(req, res, next) {
  try {
    const distributors = await Organisation.find({
      role: 'DISTRIBUTOR',
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    })
      .select('name registrationCode email address reputationScore')
      .lean();
    res.json({ success: true, data: distributors });
  } catch (err) {
    next(err);
  }
}

export async function createShipment(req, res, next) {
  try {
    const {
      receiverOrganisationId,
      batchId,
      unitIds,
      carrierName = 'MediCold Express',
      vehicleId = 'TN-33-MC-2026',
      escrowAmount = 10000,
      notes
    } = req.body;

    const receiver = await Organisation.findOne({
      _id: receiverOrganisationId,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    });
    if (!receiver) {
      return res.status(400).json({
        success: false,
        message: 'Recipient organisation must exist and be Government-approved'
      });
    }

    const batch = await Batch.findOne({
      _id: batchId,
      manufacturerId: req.organisation._id
    }).populate('medicineId');
    if (!batch) {
      return res.status(404).json({ success: false, message: 'Batch not found' });
    }

    const units = await MedicineUnit.find({
      _id: { $in: unitIds },
      batchId: batch._id,
      currentOwnerId: req.organisation._id,
      isRecalled: false
    });
    if (!units.length) {
      return res.status(400).json({ success: false, message: 'No eligible units available for shipment' });
    }

    const shipmentNumber = `SHP-${Date.now().toString().slice(-8)}`;
    const unitUuids = units.map((u) => u.uuid);

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'transferUnit',
      [
        JSON.stringify(unitUuids),
        String(req.organisation._id),
        String(receiver._id),
        receiver.role,
        shipmentNumber
      ],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const epcisEvent = buildEpcisObjectEvent({
      action: 'OBSERVE',
      bizStep: 'urn:epcglobal:cbv:bizstep:shipping',
      disposition: 'urn:epcglobal:cbv:disp:in_transit',
      gtin: batch.medicineId.gtin,
      unitUuids,
      sourceOrgId: String(req.organisation._id),
      destinationOrgId: String(receiver._id),
      bizTransactionId: shipmentNumber
    });

    const shipment = await Shipment.create({
      shipmentNumber,
      senderOrganisationId: req.organisation._id,
      receiverOrganisationId: receiver._id,
      receiverRole: receiver.role,
      batchId: batch._id,
      unitIds: units.map((u) => u._id),
      unitUuids,
      epcisEventId: epcisEvent.epcisBody.eventList[0].eventID,
      carrierName,
      vehicleId,
      coldChainEnabled: batch.medicineId.coldChainRequired,
      storageLimits: batch.medicineId.storageLimits,
      status: 'IN_TRANSIT',
      dispatchedAt: new Date(),
      fabricTxId: fabricRes.txId,
      notes
    });

    const escrow = await EscrowRecord.create({
      shipmentId: shipment._id,
      payerOrganisationId: req.organisation._id,
      stakeholderOrganisationId: receiver._id,
      lockedAmount: Number(escrowAmount),
      status: 'LOCKED',
      fabricTxId: fabricRes.txId
    });
    shipment.escrowRecordId = escrow._id;
    await shipment.save();

    await MedicineUnit.updateMany(
      { _id: { $in: units.map((u) => u._id) } },
      {
        $set: { status: UNIT_STATUS.IN_TRANSIT },
        $push: {
          ownershipHistory: {
            actorOrganisationId: req.organisation._id,
            actorUserId: req.user._id,
            actorName: req.organisation.name,
            actorRole: 'MANUFACTURER',
            action: `DISPATCHED_TO_${receiver.role}`,
            txId: fabricRes.txId,
            notes: `Shipment ${shipmentNumber}`
          }
        }
      }
    );

    await Inventory.updateOne(
      { organisationId: req.organisation._id, batchId: batch._id },
      {
        $inc: { quantityOnHand: -units.length },
        $pull: { availableUnitIds: { $in: units.map((u) => u._id) } }
      }
    );

    await dispatchNotification({
      recipientOrganisationId: receiver._id,
      recipientRole: receiver.role,
      eventType: NOTIFICATION_EVENTS.SHIPMENT,
      severity: 'INFO',
      title: `Incoming Shipment ${shipmentNumber}`,
      message: `${req.organisation.name} dispatched ${units.length} unit(s) of ${batch.medicineId.name}.`,
      metadata: { shipmentId: shipment._id, shipmentNumber }
    });

    res.status(201).json({ success: true, data: { shipment, epcisEvent, escrow } });
  } catch (err) {
    next(err);
  }
}

export async function listShipments(req, res, next) {
  try {
    const shipments = await Shipment.find({ senderOrganisationId: req.organisation._id })
      .populate('receiverOrganisationId', 'name role registrationCode')
      .populate('batchId', 'batchNumber expiryDate')
      .populate('escrowRecordId')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: shipments });
  } catch (err) {
    next(err);
  }
}

export async function getManufacturerCertificates(req, res, next) {
  try {
    const certs = await Certificate.find({ organisationId: req.organisation._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: certs });
  } catch (err) {
    next(err);
  }
}

export async function getManufacturerBlockchainHistory(req, res, next) {
  try {
    const [batches, units, shipments, proofs] = await Promise.all([
      Batch.find({ manufacturerId: req.organisation._id })
        .select('batchNumber fabricTxId createdAt')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      MedicineUnit.find({ manufacturerId: req.organisation._id })
        .select('uuid serialCode fabricTxId status createdAt')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      Shipment.find({ senderOrganisationId: req.organisation._id })
        .select('shipmentNumber fabricTxId status createdAt')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
      ZkpProof.find({ manufacturerId: req.organisation._id })
        .select('batchNumber protocol verified fabricTxId createdAt')
        .sort({ createdAt: -1 })
        .limit(30)
        .lean()
    ]);

    res.json({ success: true, data: { batches, units, shipments, proofs } });
  } catch (err) {
    next(err);
  }
}
