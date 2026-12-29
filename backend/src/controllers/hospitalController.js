import crypto from 'crypto';
import {
  Patient,
  PatientRecord,
  Prescription,
  MedicationAdministration,
  PatientConsent,
  Inventory,
  MedicineUnit,
  Shipment,
  MerkleBatch,
  AuditLog,
  Organisation,
  Medicine
} from '../models/index.js';
import { PRESCRIPTION_STATES, UNIT_STATUS } from '../config/constants.js';
import { encryptPatientPayload, decryptPatientPayload } from '../services/ehrCryptoService.js';
import { buildMerkleTree, verifyMerkleProof } from '../services/merkleService.js';
import { fabricService } from '../services/fabricService.js';
import {
  buildFhirPatientResource,
  buildFhirMedicationRequest,
  buildFhirMedicationAdministration
} from '../services/fhirService.js';
import { recordAuditLog } from '../services/auditService.js';
import { env } from '../config/env.js';

export async function getHospitalDashboard(req, res, next) {
  try {
    const hospitalId = req.hospitalId;
    const [patientsCount, admittedCount, recordsCount, prescriptionsCount, administrationsCount, inventory] =
      await Promise.all([
        Patient.countDocuments({ hospitalId }),
        Patient.countDocuments({ hospitalId, admissionStatus: 'ADMITTED' }),
        PatientRecord.countDocuments({ hospitalId }),
        Prescription.countDocuments({ hospitalId }),
        MedicationAdministration.countDocuments({ hospitalId }),
        Inventory.find({ organisationId: hospitalId }).lean()
      ]);

    const medicineStockCount = inventory.reduce((sum, i) => sum + (i.quantityOnHand || 0), 0);

    res.json({
      success: true,
      data: {
        organisation: req.organisation,
        kpis: {
          patientsCount,
          admittedCount,
          recordsCount,
          prescriptionsCount,
          administrationsCount,
          medicineStockCount
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function registerPatient(req, res, next) {
  try {
    const { fullName, dateOfBirth, gender, phone, address, emergencyContact, ageBand, bloodGroup } =
      req.body;

    const pseudonymousId = `PID-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    const hkdfSaltHex = crypto.randomBytes(16).toString('hex');

    const { encryptedPayload, recordSha256 } = encryptPatientPayload(
      { fullName, dateOfBirth, gender, phone, address, emergencyContact },
      hkdfSaltHex,
      pseudonymousId,
      'medverify-patient-demographics-v1'
    );

    const patient = await Patient.create({
      hospitalId: req.hospitalId,
      pseudonymousId,
      hkdfSaltHex,
      encryptedDemographics: {
        ciphertextB64: encryptedPayload.ciphertextB64,
        ivB64: encryptedPayload.ivB64,
        authTagB64: encryptedPayload.authTagB64,
        alg: 'AES-256-GCM'
      },
      demographicsSha256: recordSha256,
      ageBand,
      bloodGroup,
      createdBy: req.user._id
    });

    const fhirPatient = buildFhirPatientResource(patient);
    patient.fhirPatientResourceId = fhirPatient.id;
    await patient.save();

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.hospitalId,
      action: 'PATIENT_REGISTERED_ENCRYPTED',
      resourceType: 'Patient',
      resourceId: pseudonymousId
    });

    res.status(201).json({
      success: true,
      data: {
        patient: {
          _id: patient._id,
          pseudonymousId: patient.pseudonymousId,
          ageBand: patient.ageBand,
          bloodGroup: patient.bloodGroup,
          admissionStatus: patient.admissionStatus,
          demographicsSha256: patient.demographicsSha256
        },
        fhirPatient
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function listPatients(req, res, next) {
  try {
    // Strict hospitalId tenant isolation
    const patients = await Patient.find({ hospitalId: req.hospitalId })
      .select('+hkdfSaltHex')
      .sort({ createdAt: -1 })
      .lean();

    const mapped = patients.map((p) => {
      let demographics = null;
      try {
        const dec = decryptPatientPayload(
          { ...p.encryptedDemographics, hkdfInfo: 'medverify-patient-demographics-v1' },
          p.hkdfSaltHex,
          p.pseudonymousId,
          p.demographicsSha256
        );
        demographics = dec.data;
      } catch {
        demographics = { fullName: '[Encrypted]' };
      }
      const { hkdfSaltHex: _salt, ...safePatient } = p;
      return { ...safePatient, decryptedDemographics: demographics };
    });

    res.json({ success: true, data: mapped });
  } catch (err) {
    next(err);
  }
}

export async function getPatientDetails(req, res, next) {
  try {
    const patient = await Patient.findOne({
      _id: req.params.id,
      hospitalId: req.hospitalId
    })
      .select('+hkdfSaltHex')
      .lean();

    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found in this hospital tenant' });
    }

    const decryptedDemographics = decryptPatientPayload(
      { ...patient.encryptedDemographics, hkdfInfo: 'medverify-patient-demographics-v1' },
      patient.hkdfSaltHex,
      patient.pseudonymousId,
      patient.demographicsSha256
    ).data;

    const [records, prescriptions, administrations, consents] = await Promise.all([
      PatientRecord.find({ hospitalId: req.hospitalId, patientId: patient._id })
        .sort({ createdAt: -1 })
        .lean(),
      Prescription.find({ hospitalId: req.hospitalId, patientId: patient._id })
        .populate('medicineId', 'name strength dosageForm')
        .sort({ createdAt: -1 })
        .lean(),
      MedicationAdministration.find({ hospitalId: req.hospitalId, patientId: patient._id })
        .populate('medicineId', 'name strength')
        .sort({ administeredAt: -1 })
        .lean(),
      PatientConsent.find({ hospitalId: req.hospitalId, patientId: patient._id })
        .populate('granteeOrganisationId', 'name role')
        .sort({ createdAt: -1 })
        .lean()
    ]);

    const decryptedRecords = records.map((rec) => {
      const dec = decryptPatientPayload(
        rec.encryptedPayload,
        patient.hkdfSaltHex,
        patient.pseudonymousId,
        rec.recordSha256
      );
      return { ...rec, decryptedPayload: dec.data };
    });

    const { hkdfSaltHex: _salt, ...safePatient } = patient;

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.hospitalId,
      action: 'PATIENT_EHR_VIEWED',
      resourceType: 'Patient',
      resourceId: patient.pseudonymousId
    });

    res.json({
      success: true,
      data: {
        patient: { ...safePatient, decryptedDemographics },
        records: decryptedRecords,
        prescriptions,
        administrations,
        consents,
        fhirPatient: buildFhirPatientResource(patient)
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Append-only encrypted EHR record creation (Consultation, Diagnosis, Lab Report, Admission, Discharge).
 */
export async function createEncryptedEhrRecord(req, res, next) {
  try {
    const { patientId, recordType, clinicalData } = req.body;
    const patient = await Patient.findOne({ _id: patientId, hospitalId: req.hospitalId }).select(
      '+hkdfSaltHex'
    );
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found in hospital tenant' });
    }

    const latest = await PatientRecord.findOne({
      hospitalId: req.hospitalId,
      patientId: patient._id,
      recordType
    })
      .sort({ version: -1 })
      .lean();

    const version = (latest?.version || 0) + 1;
    const { encryptedPayload, recordSha256 } = encryptPatientPayload(
      clinicalData,
      patient.hkdfSaltHex,
      patient.pseudonymousId,
      `medverify-ehr-${recordType.toLowerCase()}-v${version}`
    );

    const fabricRes = await fabricService.submitTransaction(
      env.fabricPatientChaincode,
      'recordEHRVersion',
      [
        patient.pseudonymousId,
        recordType,
        String(version),
        recordSha256,
        String(req.hospitalId)
      ],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const record = await PatientRecord.create({
      hospitalId: req.hospitalId,
      patientId: patient._id,
      pseudonymousId: patient.pseudonymousId,
      recordType,
      version,
      previousVersionId: latest?._id || null,
      previousRecordSha256: latest?.recordSha256 || null,
      encryptedPayload,
      recordSha256,
      fabricTxId: fabricRes.txId,
      fhirResourceType: recordType === 'LAB_REPORT' ? 'DiagnosticReport' : 'ClinicalImpression',
      fhirResourceId: `${recordType}-${patient.pseudonymousId}-v${version}`,
      authoredBy: req.user._id
    });

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.hospitalId,
      action: 'EHR_RECORD_VERSION_CREATED',
      resourceType: 'PatientRecord',
      resourceId: record._id,
      fabricTxId: fabricRes.txId,
      details: { recordType, version, pseudonymousId: patient.pseudonymousId }
    });

    res.status(201).json({ success: true, data: record });
  } catch (err) {
    next(err);
  }
}

export async function admitOrDischargePatient(req, res, next) {
  try {
    const { id } = req.params;
    const { action, ward, bedNumber, dischargeSummary } = req.body;
    const patient = await Patient.findOne({ _id: id, hospitalId: req.hospitalId }).select('+hkdfSaltHex');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    if (action === 'ADMIT') {
      patient.admissionStatus = 'ADMITTED';
      patient.ward = ward || 'General Ward A';
      patient.bedNumber = bedNumber || 'B-101';
      patient.admittedAt = new Date();
    } else if (action === 'DISCHARGE') {
      patient.admissionStatus = 'DISCHARGED';
      patient.dischargedAt = new Date();
      patient.dischargeSummaryHash = crypto
        .createHash('sha256')
        .update(JSON.stringify(dischargeSummary || { dischargedAt: new Date() }))
        .digest('hex');
    } else {
      return res.status(400).json({ success: false, message: 'action must be ADMIT or DISCHARGE' });
    }
    await patient.save();

    res.json({ success: true, data: patient });
  } catch (err) {
    next(err);
  }
}

/**
 * Prescription creation MUST NOT reduce medicine inventory!
 */
export async function createPrescription(req, res, next) {
  try {
    const { patientId, medicineId, dosageInstruction, quantityPrescribed = 1, validDays = 30 } =
      req.body;

    const [patient, medicine] = await Promise.all([
      Patient.findOne({ _id: patientId, hospitalId: req.hospitalId }),
      Medicine.findById(medicineId)
    ]);

    if (!patient || !medicine) {
      return res.status(404).json({ success: false, message: 'Patient or Medicine not found' });
    }

    const prescriptionNumber = `RX-${Date.now().toString().slice(-8)}`;
    const validUntil = new Date(Date.now() + Number(validDays) * 86400_000);

    const prescription = await Prescription.create({
      prescriptionNumber,
      hospitalId: req.hospitalId,
      patientId: patient._id,
      pseudonymousId: patient.pseudonymousId,
      prescribedBy: req.user._id,
      medicineId: medicine._id,
      dosageInstruction,
      quantityPrescribed: Number(quantityPrescribed),
      status: PRESCRIPTION_STATES.PRESCRIBED,
      validUntil
    });

    prescription.fhirMedicationRequest = buildFhirMedicationRequest({
      prescription,
      medicine,
      patientPseudoId: patient.pseudonymousId
    });
    await prescription.save();

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.hospitalId,
      action: 'PRESCRIPTION_CREATED_NO_STOCK_DEDUCTION',
      resourceType: 'Prescription',
      resourceId: prescription.prescriptionNumber
    });

    res.status(201).json({ success: true, data: prescription });
  } catch (err) {
    next(err);
  }
}

export async function listPrescriptions(req, res, next) {
  try {
    const prescriptions = await Prescription.find({ hospitalId: req.hospitalId })
      .populate('medicineId', 'name genericName strength dosageForm')
      .populate('patientId', 'pseudonymousId admissionStatus')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: prescriptions });
  } catch (err) {
    next(err);
  }
}

export async function preparePrescription(req, res, next) {
  try {
    const rx = await Prescription.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
    if (!rx) return res.status(404).json({ success: false, message: 'Prescription not found' });
    if (rx.status !== PRESCRIPTION_STATES.PRESCRIBED) {
      return res.status(400).json({ success: false, message: `Cannot prepare from state ${rx.status}` });
    }
    rx.status = PRESCRIPTION_STATES.PREPARED;
    rx.preparedAt = new Date();
    await rx.save();
    res.json({ success: true, data: rx });
  } catch (err) {
    next(err);
  }
}

export async function cancelPrescription(req, res, next) {
  try {
    const rx = await Prescription.findOne({ _id: req.params.id, hospitalId: req.hospitalId });
    if (!rx) return res.status(404).json({ success: false, message: 'Prescription not found' });
    if (rx.status === PRESCRIPTION_STATES.ADMINISTERED) {
      return res.status(400).json({ success: false, message: 'Cannot cancel already administered prescription' });
    }
    rx.status = PRESCRIPTION_STATES.CANCELLED;
    rx.cancelledAt = new Date();
    rx.cancellationReason = req.body.reason || 'Cancelled by clinician';
    await rx.save();
    res.json({ success: true, data: rx });
  } catch (err) {
    next(err);
  }
}

/**
 * IMPORTANT INVENTORY RULE:
 * Hospital medicine inventory decreases ONLY when medicine is actually ADMINISTERED to a patient.
 */
export async function administerMedication(req, res, next) {
  try {
    const { unitUuid, route = 'ORAL', doseGiven, notes } = req.body;
    const rx = await Prescription.findOne({ _id: req.params.id, hospitalId: req.hospitalId }).populate(
      'medicineId'
    );
    if (!rx) return res.status(404).json({ success: false, message: 'Prescription not found' });
    if (![PRESCRIPTION_STATES.PRESCRIBED, PRESCRIPTION_STATES.PREPARED].includes(rx.status)) {
      return res.status(400).json({
        success: false,
        message: `Prescription in state ${rx.status} cannot be administered`
      });
    }

    const unit = unitUuid
      ? await MedicineUnit.findOne({
          uuid: unitUuid,
          currentOwnerId: req.hospitalId,
          medicineId: rx.medicineId._id,
          isRecalled: false
        })
      : await MedicineUnit.findOne({
          currentOwnerId: req.hospitalId,
          medicineId: rx.medicineId._id,
          status: UNIT_STATUS.AT_HOSPITAL,
          isRecalled: false
        });

    if (!unit) {
      return res.status(400).json({
        success: false,
        message: 'No eligible non-recalled medicine unit in hospital inventory'
      });
    }
    if (new Date(unit.expiryDate) <= new Date()) {
      return res.status(409).json({ success: false, message: 'Cannot administer expired unit' });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'dispenseUnit',
      [unit.uuid, String(req.hospitalId), rx.pseudonymousId],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const administration = await MedicationAdministration.create({
      hospitalId: req.hospitalId,
      prescriptionId: rx._id,
      patientId: rx.patientId,
      pseudonymousId: rx.pseudonymousId,
      medicineId: rx.medicineId._id,
      batchId: unit.batchId,
      unitId: unit._id,
      unitUuid: unit.uuid,
      administeredBy: req.user._id,
      route,
      doseGiven: doseGiven || rx.dosageInstruction,
      notes
    });

    administration.fhirMedicationAdministration = buildFhirMedicationAdministration({
      administration,
      medicine: rx.medicineId,
      unitUuid: unit.uuid,
      patientPseudoId: rx.pseudonymousId
    });
    await administration.save();

    rx.status = PRESCRIPTION_STATES.ADMINISTERED;
    rx.administeredAt = new Date();
    await rx.save();

    unit.status = UNIT_STATUS.ADMINISTERED;
    unit.dispensedToPatientPseudoId = rx.pseudonymousId;
    unit.ownershipHistory.push({
      actorOrganisationId: req.hospitalId,
      actorUserId: req.user._id,
      actorName: req.organisation.name,
      actorRole: 'HOSPITAL',
      action: 'ADMINISTERED_TO_PATIENT',
      txId: fabricRes.txId,
      notes: `Patient ${rx.pseudonymousId} (${rx.prescriptionNumber})`
    });
    await unit.save();

    await Inventory.updateOne(
      { organisationId: req.hospitalId, batchId: unit.batchId },
      {
        $inc: { quantityOnHand: -1, administeredQuantity: 1 },
        $pull: { availableUnitIds: unit._id }
      }
    );

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.hospitalId,
      action: 'MEDICATION_ADMINISTERED_INVENTORY_DECREMENTED',
      resourceType: 'MedicationAdministration',
      resourceId: administration._id,
      fabricTxId: fabricRes.txId,
      details: { unitUuid: unit.uuid, prescriptionNumber: rx.prescriptionNumber }
    });

    res.status(201).json({ success: true, data: { administration, prescription: rx, unit } });
  } catch (err) {
    next(err);
  }
}

export async function anchorHospitalMerkleBatch(req, res, next) {
  try {
    const unanchored = await PatientRecord.find({
      hospitalId: req.hospitalId,
      merkleBatchId: null
    })
      .sort({ createdAt: 1 })
      .limit(100);

    if (!unanchored.length) {
      return res.status(400).json({ success: false, message: 'No unanchored EHR records found' });
    }

    const leafHashes = unanchored.map((r) => r.recordSha256);
    const tree = buildMerkleTree(leafHashes);
    const batchCode = `MRK-${Date.now().toString().slice(-8)}`;

    const fabricRes = await fabricService.submitTransaction(
      env.fabricPatientChaincode,
      'anchorMerkleRoot',
      [batchCode, String(req.hospitalId), tree.root, String(leafHashes.length)],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const merkleBatch = await MerkleBatch.create({
      batchCode,
      hospitalId: req.hospitalId,
      recordIds: unanchored.map((r) => r._id),
      leafHashes,
      merkleRoot: tree.root,
      anchoredOnFabric: true,
      fabricTxId: fabricRes.txId,
      anchoredAt: new Date(),
      createdBy: req.user._id
    });

    for (let i = 0; i < unanchored.length; i++) {
      unanchored[i].merkleBatchId = merkleBatch._id;
      unanchored[i].merkleProof = tree.proofs[i];
      unanchored[i].anchoredOnFabric = true;
      await unanchored[i].save();
    }

    res.status(201).json({ success: true, data: merkleBatch });
  } catch (err) {
    next(err);
  }
}

export async function verifyRecordMerkleInclusion(req, res, next) {
  try {
    const record = await PatientRecord.findOne({
      _id: req.params.recordId,
      hospitalId: req.hospitalId
    }).populate('merkleBatchId');

    if (!record || !record.merkleBatchId) {
      return res.status(404).json({ success: false, message: 'Anchored EHR record not found' });
    }

    const locallyValid = verifyMerkleProof(
      record.recordSha256,
      record.merkleProof,
      record.merkleBatchId.merkleRoot
    );

    const fabricCheck = await fabricService.evaluateTransaction(
      env.fabricPatientChaincode,
      'verifyMerkleRoot',
      [record.merkleBatchId.batchCode, record.merkleBatchId.merkleRoot]
    );

    res.json({
      success: true,
      data: {
        recordId: record._id,
        recordSha256: record.recordSha256,
        merkleRoot: record.merkleBatchId.merkleRoot,
        merkleProof: record.merkleProof,
        locallyValid,
        fabricCheck
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function grantPatientConsent(req, res, next) {
  try {
    const { patientId, granteeOrganisationId, scope, purpose, validDays = 14 } = req.body;
    const [patient, grantee] = await Promise.all([
      Patient.findOne({ _id: patientId, hospitalId: req.hospitalId }),
      Organisation.findById(granteeOrganisationId)
    ]);
    if (!patient || !grantee) {
      return res.status(404).json({ success: false, message: 'Patient or grantee organisation not found' });
    }

    const expiresAt = new Date(Date.now() + Number(validDays) * 86400_000);
    const fabricRes = await fabricService.submitTransaction(
      env.fabricPatientChaincode,
      'grantConsentReference',
      [patient.pseudonymousId, String(grantee._id), purpose, expiresAt.toISOString()],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const consent = await PatientConsent.create({
      hospitalId: req.hospitalId,
      patientId: patient._id,
      pseudonymousId: patient.pseudonymousId,
      granteeOrganisationId: grantee._id,
      granteeRole: grantee.role,
      scope: scope || ['CONSULTATION', 'DIAGNOSIS', 'LAB_REPORT'],
      purpose,
      expiresAt,
      fabricTxId: fabricRes.txId
    });

    res.status(201).json({ success: true, data: consent });
  } catch (err) {
    next(err);
  }
}

export async function revokePatientConsent(req, res, next) {
  try {
    const consent = await PatientConsent.findOne({
      _id: req.params.id,
      hospitalId: req.hospitalId
    });
    if (!consent) return res.status(404).json({ success: false, message: 'Consent not found' });

    const fabricRes = await fabricService.submitTransaction(
      env.fabricPatientChaincode,
      'revokeConsentReference',
      [consent.pseudonymousId, String(consent.granteeOrganisationId), req.body.reason || 'Revoked'],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    consent.status = 'REVOKED';
    consent.revokedAt = new Date();
    consent.revocationReason = req.body.reason || 'Patient revoked consent';
    consent.fabricTxId = fabricRes.txId;
    await consent.save();

    res.json({ success: true, data: consent });
  } catch (err) {
    next(err);
  }
}

export async function listHospitalShipmentsAndInventory(req, res, next) {
  try {
    const [shipments, inventory, auditLogs, merkleBatches, consents, records] = await Promise.all([
      Shipment.find({ receiverOrganisationId: req.hospitalId })
        .populate('senderOrganisationId', 'name role')
        .populate({
          path: 'batchId',
          select: 'batchNumber expiryDate medicineId',
          populate: { path: 'medicineId', select: 'name gtin strength' }
        })
        .sort({ createdAt: -1 })
        .lean(),
      Inventory.find({ organisationId: req.hospitalId })
        .populate('medicineId', 'name genericName gtin strength')
        .populate('batchId', 'batchNumber expiryDate')
        .sort({ expiryDate: 1 })
        .lean(),
      AuditLog.find({ actorOrganisationId: req.hospitalId }).sort({ createdAt: -1 }).limit(100).lean(),
      MerkleBatch.find({ hospitalId: req.hospitalId }).sort({ createdAt: -1 }).lean(),
      PatientConsent.find({ hospitalId: req.hospitalId })
        .populate('granteeOrganisationId', 'name role')
        .sort({ createdAt: -1 })
        .lean(),
      PatientRecord.find({ hospitalId: req.hospitalId })
        .select('pseudonymousId recordType version recordSha256 anchoredOnFabric merkleBatchId createdAt')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean()
    ]);
    res.json({
      success: true,
      data: { shipments, inventory, auditLogs, merkleBatches, consents, records }
    });
  } catch (err) {
    next(err);
  }
}

export async function receiveHospitalShipment(req, res, next) {
  try {
    const shipment = await Shipment.findOne({
      _id: req.params.id,
      receiverOrganisationId: req.hospitalId
    }).populate('batchId');
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });
    if (shipment.status === 'VERIFIED_RECEIPT') {
      return res.status(409).json({ success: false, message: 'Already received' });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'receiveShipment',
      [shipment.shipmentNumber, String(req.hospitalId), JSON.stringify(shipment.unitUuids)],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    shipment.status = 'VERIFIED_RECEIPT';
    shipment.receivedAt = new Date();
    shipment.blockchainVerified = true;
    await shipment.save();

    await MedicineUnit.updateMany(
      { _id: { $in: shipment.unitIds } },
      {
        $set: {
          currentOwnerId: req.hospitalId,
          currentOwnerRole: 'HOSPITAL',
          status: UNIT_STATUS.AT_HOSPITAL
        },
        $push: {
          ownershipHistory: {
            actorOrganisationId: req.hospitalId,
            actorUserId: req.user._id,
            actorName: req.organisation.name,
            actorRole: 'HOSPITAL',
            action: 'HOSPITAL_RECEIVED',
            txId: fabricRes.txId
          }
        }
      }
    );

    await Inventory.findOneAndUpdate(
      {
        organisationId: req.hospitalId,
        batchId: shipment.batchId._id,
        medicineId: shipment.batchId.medicineId
      },
      {
        $setOnInsert: {
          organisationRole: 'HOSPITAL',
          expiryDate: shipment.batchId.expiryDate
        },
        $inc: { quantityOnHand: shipment.unitIds.length },
        $push: { availableUnitIds: { $each: shipment.unitIds } }
      },
      { upsert: true }
    );

    res.json({ success: true, data: shipment });
  } catch (err) {
    next(err);
  }
}
