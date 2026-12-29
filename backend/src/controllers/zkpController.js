import crypto from 'crypto';
import { Batch, ZkpProof } from '../models/index.js';
import { generateBatchComplianceProof, verifyBatchComplianceProof } from '../services/zkpService.js';
import { fabricService } from '../services/fabricService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { NOTIFICATION_EVENTS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';

export async function generateAndVerifyBatchZkp(req, res, next) {
  try {
    const {
      batchId,
      potencyPct = 99.2,
      storageTempC = 20.0,
      unitCostPrivate = 1250,
      licenceValidFlag = 1
    } = req.body;

    const batch = await Batch.findById(batchId).populate('medicineId');
    if (!batch) return res.status(404).json({ success: false, message: 'Batch not found' });

    const batchSecretSalt = BigInt('0x' + crypto.randomBytes(12).toString('hex')).toString();
    const potencyScaled = Math.round(Number(potencyPct) * 10);
    const storageTempScaled = Math.round(Number(storageTempC) * 10);
    const limits = batch.medicineId.storageLimits || { minTempC: 2, maxTempC: 25 };

    const result = await generateBatchComplianceProof({
      batchSecretSalt,
      potencyScaled,
      storageTempScaled,
      unitCostPrivate: Math.round(Number(unitCostPrivate)),
      licenceValidFlag: Number(licenceValidFlag),
      minPotencyScaled: 950,
      minTempScaled: Math.round(limits.minTempC * 10),
      maxTempScaled: Math.round(limits.maxTempC * 10),
      manufactureTs: Math.floor(new Date(batch.manufactureDate).getTime() / 1000),
      expiryTs: Math.floor(new Date(batch.expiryDate).getTime() / 1000)
    });

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'recordComplianceProof',
      [
        batch.batchNumber,
        result.protocol,
        result.poseidonCommitment,
        String(result.verified),
        JSON.stringify(result.publicSignals)
      ],
      { userId: String(req.user._id) }
    );

    const zkpDoc = await ZkpProof.create({
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      manufacturerId: batch.manufacturerId,
      protocol: result.protocol,
      poseidonCommitment: result.poseidonCommitment,
      publicSignals: result.publicSignals,
      proof: result.proof,
      verified: result.verified,
      verifiedAt: result.verified ? new Date() : null,
      verificationDetails: result.verified
        ? 'Plonk/Poseidon compliance constraints satisfied without disclosing cost/yield'
        : 'Compliance proof verification failed',
      fabricTxId: fabricRes.txId
    });

    batch.poseidonCommitment = result.poseidonCommitment;
    batch.zkpProofId = zkpDoc._id;
    batch.zkpVerified = result.verified;
    batch.complianceStatus = result.verified ? 'VERIFIED' : 'FAILED';
    await batch.save();

    if (!result.verified) {
      await dispatchNotification({
        recipientRole: ROLES.GOVERNMENT,
        eventType: NOTIFICATION_EVENTS.ZKP_FAILURE,
        severity: 'CRITICAL',
        title: `ZKP Compliance Failure: ${batch.batchNumber}`,
        message: `Zero-Knowledge Proof verification failed for batch ${batch.batchNumber}.`
      });
    }

    res.status(201).json({ success: true, data: zkpDoc });
  } catch (err) {
    next(err);
  }
}

export async function verifySubmittedProof(req, res, next) {
  try {
    const { protocol, proof, publicSignals } = req.body;
    const verified = await verifyBatchComplianceProof({ protocol, proof, publicSignals });
    res.json({ success: true, data: { verified } });
  } catch (err) {
    next(err);
  }
}

export async function listZkpProofs(req, res, next) {
  try {
    const filter = req.user.role === ROLES.MANUFACTURER ? { manufacturerId: req.user.organisationId } : {};
    const proofs = await ZkpProof.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: proofs });
  } catch (err) {
    next(err);
  }
}
