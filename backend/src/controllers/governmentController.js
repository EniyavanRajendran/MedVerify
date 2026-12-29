import {
  Organisation,
  RegistrationRequest,
  Certificate,
  User,
  Batch,
  Medicine,
  MedicineUnit,
  Recall,
  MedicationDispense,
  MedicationAdministration,
  PatientRecord,
  Patient,
  PatientConsent,
  AuditLog,
  SlaViolation,
  EscrowRecord,
  ColdChainReading,
  ScanTelemetry,
  Advisory
} from '../models/index.js';
import {
  ORG_APPROVAL_STATUS,
  UNIT_STATUS,
  NOTIFICATION_EVENTS,
  ROLES
} from '../config/constants.js';
import { issueOrganisationCertificate } from '../services/x509Service.js';
import { decryptPatientPayload } from '../services/ehrCryptoService.js';
import { fabricService } from '../services/fabricService.js';
import { recordAuditLog } from '../services/auditService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { env } from '../config/env.js';

export async function getGovernmentDashboard(req, res, next) {
  try {
    const [
      pendingApprovals,
      approvedOrgs,
      activeRecalls,
      suspiciousScans,
      slaViolations,
      activeAdvisories,
      totalBatches,
      totalUnits
    ] = await Promise.all([
      RegistrationRequest.countDocuments({ status: ORG_APPROVAL_STATUS.PENDING }),
      Organisation.countDocuments({ approvalStatus: ORG_APPROVAL_STATUS.APPROVED }),
      Recall.countDocuments({ status: { $ne: 'COMPLETED' } }),
      ScanTelemetry.countDocuments({ isSuspicious: true }),
      SlaViolation.countDocuments({ status: { $ne: 'RESOLVED' } }),
      Advisory.countDocuments({ status: 'ACTIVE' }),
      Batch.countDocuments(),
      MedicineUnit.countDocuments()
    ]);

    res.json({
      success: true,
      data: {
        kpis: {
          pendingApprovals,
          approvedOrgs,
          activeRecalls,
          suspiciousScans,
          slaViolations,
          activeAdvisories,
          totalBatches,
          totalUnits
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function listRegistrationRequests(req, res, next) {
  try {
    const filter = {};
    if (req.query.role) filter.requestedRole = req.query.role;
    if (req.query.status) filter.status = req.query.status;

    const requests = await RegistrationRequest.find(filter)
      .populate('organisationId')
      .populate('applicantUserId', 'fullName email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: requests });
  } catch (err) {
    next(err);
  }
}

export async function approveRegistrationRequest(req, res, next) {
  try {
    const regReq = await RegistrationRequest.findById(req.params.id);
    if (!regReq) {
      return res.status(404).json({ success: false, message: 'Registration request not found' });
    }
    const org = await Organisation.findById(regReq.organisationId);
    if (!org) {
      return res.status(404).json({ success: false, message: 'Organisation not found' });
    }

    const issued = issueOrganisationCertificate({
      commonName: `${org.registrationCode}.${org.role.toLowerCase()}.medverify.local`,
      role: org.role,
      organisationName: org.name,
      mspId: org.fabricMspId || 'Org1MSP'
    });

    const cert = await Certificate.create({
      organisationId: org._id,
      userId: regReq.applicantUserId,
      ...issued
    });

    org.approvalStatus = ORG_APPROVAL_STATUS.APPROVED;
    org.activeCertificateId = cert._id;
    org.reviewedBy = req.user._id;
    org.reviewedAt = new Date();
    org.rejectionReason = null;
    await org.save();

    await User.updateMany(
      { organisationId: org._id },
      { approvalStatus: ORG_APPROVAL_STATUS.APPROVED, certificateId: cert._id }
    );

    regReq.status = ORG_APPROVAL_STATUS.APPROVED;
    regReq.reviewedBy = req.user._id;
    regReq.reviewedAt = new Date();
    regReq.decisionNotes = req.body.notes || 'Licence and compliance checks verified';
    regReq.complianceChecklist = {
      licenceValid: true,
      identityVerified: true,
      facilityInspected: true
    };
    await regReq.save();

    await dispatchNotification({
      recipientOrganisationId: org._id,
      recipientUserId: regReq.applicantUserId,
      recipientRole: org.role,
      eventType: NOTIFICATION_EVENTS.APPROVAL,
      severity: 'SUCCESS',
      title: `Organisation Approved: ${org.name}`,
      message: `Your ${org.role} registration has been approved and X.509 certificate ${cert.serialNumber} issued.`,
      emailTo: org.email
    });

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'ORGANISATION_APPROVED_AND_CERT_ISSUED',
      resourceType: 'Organisation',
      resourceId: org._id,
      details: { serialNumber: cert.serialNumber, role: org.role }
    });

    res.json({ success: true, data: { organisation: org, certificate: cert, registrationRequest: regReq } });
  } catch (err) {
    next(err);
  }
}

export async function rejectRegistrationRequest(req, res, next) {
  try {
    const { reason } = req.body;
    if (!reason) {
      return res.status(400).json({ success: false, message: 'Rejection reason is required' });
    }
    const regReq = await RegistrationRequest.findById(req.params.id);
    if (!regReq) {
      return res.status(404).json({ success: false, message: 'Registration request not found' });
    }

    const org = await Organisation.findByIdAndUpdate(
      regReq.organisationId,
      {
        approvalStatus: ORG_APPROVAL_STATUS.REJECTED,
        reviewedBy: req.user._id,
        reviewedAt: new Date(),
        rejectionReason: reason
      },
      { new: true }
    );

    await User.updateMany(
      { organisationId: org._id },
      { approvalStatus: ORG_APPROVAL_STATUS.REJECTED }
    );

    regReq.status = ORG_APPROVAL_STATUS.REJECTED;
    regReq.reviewedBy = req.user._id;
    regReq.reviewedAt = new Date();
    regReq.rejectionReason = reason;
    await regReq.save();

    await dispatchNotification({
      recipientOrganisationId: org._id,
      recipientUserId: regReq.applicantUserId,
      recipientRole: org.role,
      eventType: NOTIFICATION_EVENTS.REJECTION,
      severity: 'WARNING',
      title: `Organisation Registration Rejected`,
      message: `Registration for ${org.name} was rejected: ${reason}`,
      emailTo: org.email
    });

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'ORGANISATION_REJECTED',
      resourceType: 'Organisation',
      resourceId: org._id,
      details: { reason }
    });

    res.json({ success: true, data: { organisation: org, registrationRequest: regReq } });
  } catch (err) {
    next(err);
  }
}

export async function listOrganisationsDirectory(req, res, next) {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.status) filter.approvalStatus = req.query.status;
    const orgs = await Organisation.find(filter)
      .populate('activeCertificateId', 'serialNumber validTo status fingerprintSha256')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: orgs });
  } catch (err) {
    next(err);
  }
}

export async function listAllCertificates(req, res, next) {
  try {
    const certs = await Certificate.find()
      .populate('organisationId', 'name role registrationCode')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: certs });
  } catch (err) {
    next(err);
  }
}

export async function revokeCertificate(req, res, next) {
  try {
    const cert = await Certificate.findByIdAndUpdate(
      req.params.id,
      {
        status: 'REVOKED',
        revokedAt: new Date(),
        revokedReason: req.body.reason || 'Regulatory revocation'
      },
      { new: true }
    );
    if (!cert) return res.status(404).json({ success: false, message: 'Certificate not found' });

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'CERTIFICATE_REVOKED',
      resourceType: 'Certificate',
      resourceId: cert.serialNumber,
      details: { reason: cert.revokedReason }
    });

    res.json({ success: true, data: cert });
  } catch (err) {
    next(err);
  }
}

export async function listAllBatches(req, res, next) {
  try {
    const batches = await Batch.find()
      .populate('medicineId', 'name genericName gtin')
      .populate('manufacturerId', 'name registrationCode')
      .populate('zkpProofId', 'verified protocol poseidonCommitment')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: batches });
  } catch (err) {
    next(err);
  }
}

export async function issueRecall(req, res, next) {
  try {
    const { medicineId, batchId, unitUuids = [], severity, reason } = req.body;
    const batch = await Batch.findById(batchId).populate('medicineId');
    if (!batch) return res.status(404).json({ success: false, message: 'Batch not found' });

    const scope = unitUuids.length > 0 ? 'UNIT' : 'BATCH';
    const unitFilter =
      scope === 'UNIT' ? { uuid: { $in: unitUuids }, batchId: batch._id } : { batchId: batch._id };
    const affectedUnits = await MedicineUnit.find(unitFilter);
    const affectedIds = affectedUnits.map((u) => u._id);
    const affectedUuidList = affectedUnits.map((u) => u.uuid);

    const recallNumber = `RCL-${Date.now().toString().slice(-8)}`;

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      scope === 'BATCH' ? 'recallBatch' : 'recallUnit',
      [
        scope === 'BATCH' ? batch.batchNumber : JSON.stringify(affectedUuidList),
        recallNumber,
        severity,
        reason
      ],
      { userId: String(req.user._id), mspId: 'Org1MSP' }
    );

    const [dispensedMatches, administeredMatches] = await Promise.all([
      MedicationDispense.find({ unitUuid: { $in: affectedUuidList } }).lean(),
      MedicationAdministration.find({ unitUuid: { $in: affectedUuidList } }).lean()
    ]);

    const impactedPseudoIds = new Set([
      ...dispensedMatches.map((d) => d.patientPseudonymousId).filter(Boolean),
      ...administeredMatches.map((a) => a.pseudonymousId).filter(Boolean)
    ]);

    const recall = await Recall.create({
      recallNumber,
      medicineId: medicineId || batch.medicineId._id,
      batchId: batch._id,
      affectedUnitIds: affectedIds,
      affectedUnitUuids: affectedUuidList,
      scope,
      severity,
      reason,
      issuedByUserId: req.user._id,
      issuedByRole: req.user.role,
      notifiedOrganisationsCount: 3,
      impactedPatientsCount: impactedPseudoIds.size,
      fabricTxId: fabricRes.txId
    });

    await MedicineUnit.updateMany(
      { _id: { $in: affectedIds } },
      {
        $set: { isRecalled: true, recallId: recall._id, status: UNIT_STATUS.RECALLED },
        $push: {
          ownershipHistory: {
            actorUserId: req.user._id,
            actorName: 'Government Regulatory Authority',
            actorRole: ROLES.GOVERNMENT,
            action: 'RECALLED',
            txId: fabricRes.txId,
            notes: `${recallNumber}: ${reason}`
          }
        }
      }
    );

    if (scope === 'BATCH') {
      batch.complianceStatus = 'RECALLED';
      batch.recallId = recall._id;
      await batch.save();
    }

    for (const targetRole of [
      ROLES.MANUFACTURER,
      ROLES.DISTRIBUTOR,
      ROLES.PHARMACY,
      ROLES.HOSPITAL,
      ROLES.CONSUMER
    ]) {
      await dispatchNotification({
        recipientRole: targetRole,
        eventType: NOTIFICATION_EVENTS.RECALL,
        severity: 'CRITICAL',
        title: `URGENT RECALL ${recallNumber} (${severity})`,
        message: `${batch.medicineId.name} (Batch ${batch.batchNumber}) recalled: ${reason}`,
        metadata: { recallId: recall._id, batchNumber: batch.batchNumber }
      });
    }

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'REGULATORY_RECALL_ISSUED',
      resourceType: 'Recall',
      resourceId: recallNumber,
      fabricTxId: fabricRes.txId,
      details: { batchNumber: batch.batchNumber, affectedUnits: affectedIds.length }
    });

    res.status(201).json({ success: true, data: recall });
  } catch (err) {
    next(err);
  }
}

export async function listRecalls(req, res, next) {
  try {
    const recalls = await Recall.find()
      .populate('medicineId', 'name genericName gtin')
      .populate('batchId', 'batchNumber expiryDate')
      .sort({ issuedAt: -1 })
      .lean();
    res.json({ success: true, data: recalls });
  } catch (err) {
    next(err);
  }
}

export async function getRecallPatientImpact(req, res, next) {
  try {
    const recall = await Recall.findById(req.params.id)
      .populate('medicineId', 'name gtin')
      .populate('batchId', 'batchNumber')
      .lean();
    if (!recall) return res.status(404).json({ success: false, message: 'Recall not found' });

    const [units, dispenses, administrations] = await Promise.all([
      MedicineUnit.find({ _id: { $in: recall.affectedUnitIds } })
        .populate('currentOwnerId', 'name role')
        .select('uuid serialCode status currentOwnerRole currentOwnerId dispensedToPatientPseudoId claimedByConsumerId')
        .lean(),
      MedicationDispense.find({ unitUuid: { $in: recall.affectedUnitUuids } })
        .populate('pharmacyId', 'name')
        .lean(),
      MedicationAdministration.find({ unitUuid: { $in: recall.affectedUnitUuids } })
        .populate('hospitalId', 'name')
        .lean()
    ]);

    res.json({
      success: true,
      data: {
        recall,
        affectedUnits: units,
        pharmacyDispenses: dispenses,
        hospitalAdministrations: administrations
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Purpose-based Government Patient Record Auditing.
 * Never grants unrestricted access: requires explicit purpose, lawfulBasis, and active patient consent (or statutory emergency warrant),
 * logs immutably in both MongoDB AuditLog and Fabric patientRecordContract.
 */
export async function auditPatientRecordWithPurpose(req, res, next) {
  try {
    const { pseudonymousId, purpose, lawfulBasis, consentId } = req.body;
    if (!pseudonymousId || !purpose || !lawfulBasis) {
      return res.status(400).json({
        success: false,
        message: 'pseudonymousId, purpose, and lawfulBasis are mandatory for regulatory EHR inspection'
      });
    }

    const patient = await Patient.findOne({ pseudonymousId }).select('+hkdfSaltHex').lean();
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Pseudonymous patient not found' });
    }

    let validConsent = null;
    if (consentId) {
      validConsent = await PatientConsent.findOne({
        _id: consentId,
        patientId: patient._id,
        status: 'ACTIVE',
        expiresAt: { $gt: new Date() }
      }).lean();
    }

    const statutoryAllowed = lawfulBasis === 'STATUTORY_RECALL_SAFETY_INVESTIGATION';
    if (!validConsent && !statutoryAllowed) {
      await recordAuditLog({
        actorUserId: req.user._id,
        actorRole: req.user.role,
        action: 'GOVERNMENT_EHR_ACCESS_DENIED',
        resourceType: 'Patient',
        resourceId: pseudonymousId,
        purpose,
        lawfulBasis,
        outcome: 'DENIED'
      });
      return res.status(403).json({
        success: false,
        message:
          'Access denied: requires active PatientConsent or STATUTORY_RECALL_SAFETY_INVESTIGATION lawful basis'
      });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricPatientChaincode,
      'recordPurposeBasedAccess',
      [pseudonymousId, String(req.user._id), purpose, lawfulBasis, consentId || 'STATUTORY'],
      { userId: String(req.user._id), mspId: 'Org1MSP' }
    );

    const records = await PatientRecord.find({ patientId: patient._id }).sort({ createdAt: -1 }).lean();
    const decrypted = records.map((rec) => ({
      _id: rec._id,
      recordType: rec.recordType,
      version: rec.version,
      recordSha256: rec.recordSha256,
      anchoredOnFabric: rec.anchoredOnFabric,
      createdAt: rec.createdAt,
      clinicalData: decryptPatientPayload(
        rec.encryptedPayload,
        patient.hkdfSaltHex,
        patient.pseudonymousId,
        rec.recordSha256
      ).data
    }));

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      action: 'GOVERNMENT_EHR_PURPOSE_BASED_AUDIT',
      resourceType: 'Patient',
      resourceId: pseudonymousId,
      purpose,
      lawfulBasis,
      consentId: validConsent?._id || null,
      outcome: 'SUCCESS',
      fabricTxId: fabricRes.txId
    });

    await dispatchNotification({
      recipientOrganisationId: patient.hospitalId,
      recipientRole: ROLES.HOSPITAL,
      eventType: NOTIFICATION_EVENTS.PATIENT_RECORD_ACCESS,
      severity: 'WARNING',
      title: `Regulatory EHR Audit Logged (${pseudonymousId})`,
      message: `Government auditor accessed ${pseudonymousId} records for "${purpose}" (${lawfulBasis}).`
    });

    res.json({
      success: true,
      data: {
        pseudonymousId,
        purpose,
        lawfulBasis,
        fabricTxId: fabricRes.txId,
        records: decrypted
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function getGovernmentComplianceAndExplorer(req, res, next) {
  try {
    const [violations, escrows, readings, auditLogs, devLedger] = await Promise.all([
      SlaViolation.find()
        .populate('distributorId', 'name')
        .populate('shipmentId', 'shipmentNumber')
        .sort({ detectedAt: -1 })
        .limit(100)
        .lean(),
      EscrowRecord.find()
        .populate('stakeholderOrganisationId', 'name')
        .populate('shipmentId', 'shipmentNumber status')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ColdChainReading.find().sort({ recordedAt: -1 }).limit(120).lean(),
      AuditLog.find().populate('actorUserId', 'fullName email role').sort({ createdAt: -1 }).limit(150).lean(),
      Promise.resolve(fabricService.readDevLedger(100))
    ]);

    res.json({
      success: true,
      data: { violations, escrows, readings, auditLogs, fabricMode: env.fabricMode, devLedger }
    });
  } catch (err) {
    next(err);
  }
}
