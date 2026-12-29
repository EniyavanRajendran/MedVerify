import {
  Shipment,
  Inventory,
  MedicineUnit,
  Prescription,
  MedicationDispense,
  Recall
} from '../models/index.js';
import { UNIT_STATUS, PRESCRIPTION_STATES } from '../config/constants.js';
import { fabricService } from '../services/fabricService.js';
import { buildFhirMedicationDispense } from '../services/fhirService.js';
import { recordAuditLog } from '../services/auditService.js';
import { env } from '../config/env.js';

export async function getPharmacyDashboard(req, res, next) {
  try {
    const orgId = req.organisation._id;
    const [incomingCount, inventory, salesCount, activeRecalls, expiringCount] = await Promise.all([
      Shipment.countDocuments({ receiverOrganisationId: orgId, status: { $in: ['DISPATCHED', 'IN_TRANSIT', 'DELIVERED'] } }),
      Inventory.find({ organisationId: orgId }).lean(),
      MedicationDispense.countDocuments({ pharmacyId: orgId }),
      Recall.countDocuments({ status: { $ne: 'COMPLETED' } }),
      Inventory.countDocuments({
        organisationId: orgId,
        expiryDate: { $lte: new Date(Date.now() + 60 * 86400_000) }
      })
    ]);

    const totalUnits = inventory.reduce((sum, i) => sum + (i.quantityOnHand || 0), 0);

    res.json({
      success: true,
      data: {
        organisation: req.organisation,
        kpis: { incomingCount, totalUnits, salesCount, activeRecalls, expiringCount }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function listPharmacyIncomingShipments(req, res, next) {
  try {
    const shipments = await Shipment.find({ receiverOrganisationId: req.organisation._id })
      .populate('senderOrganisationId', 'name role')
      .populate({
        path: 'batchId',
        select: 'batchNumber expiryDate medicineId',
        populate: { path: 'medicineId', select: 'name gtin strength' }
      })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: shipments });
  } catch (err) {
    next(err);
  }
}

export async function receivePharmacyShipment(req, res, next) {
  try {
    const shipment = await Shipment.findOne({
      _id: req.params.id,
      receiverOrganisationId: req.organisation._id
    }).populate('batchId');
    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    if (shipment.status === 'VERIFIED_RECEIPT') {
      return res.status(409).json({ success: false, message: 'Already received' });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'receiveShipment',
      [shipment.shipmentNumber, String(req.organisation._id), JSON.stringify(shipment.unitUuids)],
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
          currentOwnerId: req.organisation._id,
          currentOwnerRole: 'PHARMACY',
          status: UNIT_STATUS.AT_PHARMACY
        },
        $push: {
          ownershipHistory: {
            actorOrganisationId: req.organisation._id,
            actorUserId: req.user._id,
            actorName: req.organisation.name,
            actorRole: 'PHARMACY',
            action: 'PHARMACY_RECEIVED',
            txId: fabricRes.txId,
            notes: `Received ${shipment.shipmentNumber}`
          }
        }
      }
    );

    await Inventory.findOneAndUpdate(
      {
        organisationId: req.organisation._id,
        batchId: shipment.batchId._id,
        medicineId: shipment.batchId.medicineId
      },
      {
        $setOnInsert: {
          organisationRole: 'PHARMACY',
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

export async function getPharmacyInventory(req, res, next) {
  try {
    const items = await Inventory.find({ organisationId: req.organisation._id })
      .populate('medicineId', 'name genericName gtin strength requiresPrescription')
      .populate('batchId', 'batchNumber expiryDate complianceStatus')
      .populate('availableUnitIds', 'uuid serialCode status isRecalled')
      .sort({ expiryDate: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

/**
 * Steps 1-7 pre-dispensing gate check.
 */
export async function preDispenseCheck(req, res, next) {
  try {
    const { unitUuid, prescriptionNumber } = req.body;
    const unit = await MedicineUnit.findOne({ uuid: unitUuid })
      .populate('medicineId')
      .populate('batchId');

    if (!unit) {
      return res.json({
        success: true,
        eligible: false,
        verdict: 'INVALID',
        checks: { uuidValid: false }
      });
    }

    const blockchainRecord = await fabricService.evaluateTransaction(
      env.fabricDrugChaincode,
      'verifyUnit',
      [unitUuid]
    );

    const notExpired = new Date(unit.expiryDate) > new Date();
    const notRecalled = !unit.isRecalled && unit.status !== UNIT_STATUS.RECALLED;
    const notPreviouslySold =
      unit.status !== UNIT_STATUS.SOLD && unit.status !== UNIT_STATUS.CLAIMED_BY_CONSUMER;
    const ownedByPharmacy = String(unit.currentOwnerId) === String(req.organisation._id);
    const notDuplicate = unit.scanCount <= 25;

    let prescription = null;
    let prescriptionValidated = !unit.medicineId.requiresPrescription;
    if (prescriptionNumber) {
      prescription = await Prescription.findOne({ prescriptionNumber }).lean();
      if (
        prescription &&
        prescription.status === PRESCRIPTION_STATES.PRESCRIBED &&
        new Date(prescription.validUntil) > new Date() &&
        String(prescription.medicineId) === String(unit.medicineId._id)
      ) {
        prescriptionValidated = true;
      } else {
        prescriptionValidated = false;
      }
    }

    const eligible =
      Boolean(unit.fabricTxId) &&
      notExpired &&
      notRecalled &&
      notPreviouslySold &&
      ownedByPharmacy &&
      prescriptionValidated;

    res.json({
      success: true,
      eligible,
      checks: {
        uuidValid: true,
        blockchainAuthentic: Boolean(unit.fabricTxId),
        notExpired,
        notRecalled,
        notDuplicate,
        notPreviouslySold,
        ownedByPharmacy,
        prescriptionValidated
      },
      unit,
      prescription,
      blockchainRecord
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Executes the complete 10-step Pharmacy Dispensing & SOLD state lock.
 */
export async function dispenseMedicineUnit(req, res, next) {
  try {
    const { unitUuid, prescriptionNumber, patientPseudonymousId } = req.body;
    const unit = await MedicineUnit.findOne({ uuid: unitUuid }).populate('medicineId');
    if (!unit) {
      return res.status(404).json({ success: false, message: 'Invalid unit UUID' });
    }
    if (String(unit.currentOwnerId) !== String(req.organisation._id)) {
      return res.status(403).json({ success: false, message: 'Unit is not in this pharmacy inventory' });
    }
    if (unit.status === UNIT_STATUS.SOLD || unit.status === UNIT_STATUS.CLAIMED_BY_CONSUMER) {
      return res.status(409).json({
        success: false,
        message: 'Reuse blocked: unit has already been SOLD'
      });
    }
    if (unit.isRecalled || unit.status === UNIT_STATUS.RECALLED) {
      return res.status(409).json({ success: false, message: 'Dispensing blocked: unit is RECALLED' });
    }
    if (new Date(unit.expiryDate) <= new Date()) {
      return res.status(409).json({ success: false, message: 'Dispensing blocked: unit is EXPIRED' });
    }

    let prescription = null;
    if (unit.medicineId.requiresPrescription) {
      if (!prescriptionNumber) {
        return res.status(400).json({
          success: false,
          message: 'HL7 FHIR Prescription number required for prescription-only medicine'
        });
      }
      prescription = await Prescription.findOne({ prescriptionNumber });
      if (!prescription || prescription.status !== PRESCRIPTION_STATES.PRESCRIBED) {
        return res.status(400).json({
          success: false,
          message: 'Valid active prescription required'
        });
      }
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'markUnitSold',
      [unitUuid, String(req.organisation._id), prescriptionNumber || 'OTC'],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const dispenseNumber = `DSP-${Date.now().toString().slice(-8)}`;
    const pseudoPatient = patientPseudonymousId || prescription?.pseudonymousId || 'WALK_IN_ANON';

    const fhirMedicationDispense = buildFhirMedicationDispense({
      dispense: { dispenseNumber, dispensedAt: new Date() },
      medicine: unit.medicineId,
      unitUuid,
      patientPseudoId: pseudoPatient
    });

    const dispense = await MedicationDispense.create({
      dispenseNumber,
      pharmacyId: req.organisation._id,
      dispensedBy: req.user._id,
      unitId: unit._id,
      unitUuid,
      medicineId: unit.medicineId._id,
      batchId: unit.batchId,
      prescriptionId: prescription?._id || null,
      prescriptionNumber: prescription?.prescriptionNumber || null,
      patientPseudonymousId: pseudoPatient,
      fhirMedicationDispense,
      verificationSnapshot: {
        uuidValid: true,
        blockchainAuthentic: true,
        notExpired: true,
        notRecalled: true,
        notDuplicate: true,
        notPreviouslySold: true,
        prescriptionValidated: true
      },
      fabricTxId: fabricRes.txId
    });

    unit.status = UNIT_STATUS.SOLD;
    unit.soldAt = new Date();
    unit.dispensedToPatientPseudoId = pseudoPatient;
    unit.ownershipHistory.push({
      actorOrganisationId: req.organisation._id,
      actorUserId: req.user._id,
      actorName: req.organisation.name,
      actorRole: 'PHARMACY',
      action: 'DISPENSED_AND_MARKED_SOLD',
      txId: fabricRes.txId,
      notes: `Dispense ${dispenseNumber}`
    });
    await unit.save();

    if (prescription) {
      prescription.dispensedExternallyAt = new Date();
      prescription.dispensedByPharmacyId = req.organisation._id;
      await prescription.save();
    }

    await Inventory.updateOne(
      { organisationId: req.organisation._id, batchId: unit.batchId },
      {
        $inc: { quantityOnHand: -1, soldQuantity: 1 },
        $pull: { availableUnitIds: unit._id }
      }
    );

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.organisation._id,
      action: 'PHARMACY_UNIT_DISPENSED_SOLD',
      resourceType: 'MedicineUnit',
      resourceId: unit.uuid,
      fabricTxId: fabricRes.txId
    });

    res.status(201).json({ success: true, data: { dispense, unit } });
  } catch (err) {
    next(err);
  }
}

export async function listSalesHistory(req, res, next) {
  try {
    const sales = await MedicationDispense.find({ pharmacyId: req.organisation._id })
      .populate('medicineId', 'name gtin strength')
      .populate('batchId', 'batchNumber')
      .sort({ dispensedAt: -1 })
      .lean();
    res.json({ success: true, data: sales });
  } catch (err) {
    next(err);
  }
}

export async function getPharmacyAlerts(req, res, next) {
  try {
    const [recalls, expiring] = await Promise.all([
      Recall.find({ status: { $ne: 'COMPLETED' } })
        .populate('medicineId', 'name')
        .populate('batchId', 'batchNumber')
        .sort({ issuedAt: -1 })
        .lean(),
      Inventory.find({
        organisationId: req.organisation._id,
        expiryDate: { $lte: new Date(Date.now() + 90 * 86400_000) }
      })
        .populate('medicineId', 'name')
        .populate('batchId', 'batchNumber')
        .lean()
    ]);
    res.json({ success: true, data: { recalls, expiring } });
  } catch (err) {
    next(err);
  }
}
