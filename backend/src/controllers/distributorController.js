import {
  Shipment,
  Inventory,
  MedicineUnit,
  Organisation,
  ColdChainReading,
  SlaViolation,
  EscrowRecord,
  Recall,
  Batch
} from '../models/index.js';
import { UNIT_STATUS, ORG_APPROVAL_STATUS, NOTIFICATION_EVENTS } from '../config/constants.js';
import { fabricService } from '../services/fabricService.js';
import { evaluateSlaAndEscrow } from '../services/coldChainService.js';
import { buildEpcisObjectEvent } from '../services/epcisService.js';
import { recordAuditLog } from '../services/auditService.js';
import { dispatchNotification } from '../services/notificationService.js';
import { env } from '../config/env.js';

export async function getDistributorDashboard(req, res, next) {
  try {
    const orgId = req.organisation._id;
    const [incomingCount, inventoryItems, outgoingCount, violationsCount, recallsCount] =
      await Promise.all([
        Shipment.countDocuments({ receiverOrganisationId: orgId, status: { $in: ['DISPATCHED', 'IN_TRANSIT', 'DELIVERED'] } }),
        Inventory.find({ organisationId: orgId }).populate('medicineId', 'name coldChainRequired').lean(),
        Shipment.countDocuments({ senderOrganisationId: orgId }),
        SlaViolation.countDocuments({ distributorId: orgId, status: { $ne: 'RESOLVED' } }),
        Recall.countDocuments({ status: { $ne: 'COMPLETED' } })
      ]);

    const totalUnits = inventoryItems.reduce((sum, item) => sum + (item.quantityOnHand || 0), 0);

    res.json({
      success: true,
      data: {
        organisation: req.organisation,
        kpis: {
          incomingCount,
          totalUnits,
          outgoingCount,
          violationsCount,
          recallsCount,
          reputationScore: req.organisation.reputationScore
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function listIncomingShipments(req, res, next) {
  try {
    const shipments = await Shipment.find({ receiverOrganisationId: req.organisation._id })
      .populate('senderOrganisationId', 'name role registrationCode')
      .populate({
        path: 'batchId',
        select: 'batchNumber expiryDate medicineId',
        populate: { path: 'medicineId', select: 'name gtin strength coldChainRequired storageLimits' }
      })
      .populate('escrowRecordId')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: shipments });
  } catch (err) {
    next(err);
  }
}

export async function verifyShipmentOnBlockchain(req, res, next) {
  try {
    const shipment = await Shipment.findOne({
      _id: req.params.id,
      receiverOrganisationId: req.organisation._id
    }).populate('batchId', 'batchNumber');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }

    const ledgerCheck = await fabricService.evaluateTransaction(
      env.fabricDrugChaincode,
      'getBatchHistory',
      [shipment.batchId.batchNumber]
    );

    const units = await MedicineUnit.find({ _id: { $in: shipment.unitIds } }).lean();
    const recalledUnits = units.filter((u) => u.isRecalled);
    const expiredUnits = units.filter((u) => new Date(u.expiryDate) < new Date());

    const verified = Boolean(shipment.fabricTxId) && recalledUnits.length === 0 && expiredUnits.length === 0;
    shipment.blockchainVerified = verified;
    shipment.verifiedAt = new Date();
    shipment.verifiedBy = req.user._id;
    await shipment.save();

    res.json({
      success: true,
      data: {
        verified,
        fabricTxId: shipment.fabricTxId,
        unitCount: units.length,
        recalledUnitsCount: recalledUnits.length,
        expiredUnitsCount: expiredUnits.length,
        ledgerCheck
      }
    });
  } catch (err) {
    next(err);
  }
}

export async function receiveShipment(req, res, next) {
  try {
    const shipment = await Shipment.findOne({
      _id: req.params.id,
      receiverOrganisationId: req.organisation._id
    }).populate('batchId');

    if (!shipment) {
      return res.status(404).json({ success: false, message: 'Shipment not found' });
    }
    if (shipment.status === 'VERIFIED_RECEIPT') {
      return res.status(409).json({ success: false, message: 'Shipment already received' });
    }

    const fabricRes = await fabricService.submitTransaction(
      env.fabricDrugChaincode,
      'receiveShipment',
      [shipment.shipmentNumber, String(req.organisation._id), JSON.stringify(shipment.unitUuids)],
      { userId: String(req.user._id), mspId: req.organisation.fabricMspId }
    );

    const readings = await ColdChainReading.find({ shipmentId: shipment._id }).lean();
    const sustainedBreaches = readings.filter((r) => r.isSustainedBreach).length;
    const escrow = await EscrowRecord.findOne({ shipmentId: shipment._id });

    if (escrow && escrow.status === 'LOCKED') {
      const evalResult = evaluateSlaAndEscrow({
        totalReadings: readings.length,
        sustainedBreaches,
        lockedAmount: escrow.lockedAmount
      });
      escrow.slaCompliancePct = evalResult.slaCompliancePct;
      escrow.slashedAmount = evalResult.slashedAmount;
      escrow.releasedAmount = evalResult.releasedAmount;
      escrow.reputationDelta = evalResult.reputationDelta;
      escrow.status = evalResult.status;
      escrow.settledAt = new Date();
      escrow.fabricTxId = fabricRes.txId;
      await escrow.save();

      shipment.slaScore = evalResult.slaCompliancePct;
      await Organisation.updateOne(
        { _id: req.organisation._id },
        {
          $inc: {
            reputationScore: evalResult.reputationDelta,
            escrowBalance: evalResult.releasedAmount - evalResult.slashedAmount
          }
        }
      );
    }

    shipment.status = 'VERIFIED_RECEIPT';
    shipment.receivedAt = new Date();
    shipment.blockchainVerified = true;
    await shipment.save();

    await MedicineUnit.updateMany(
      { _id: { $in: shipment.unitIds } },
      {
        $set: {
          currentOwnerId: req.organisation._id,
          currentOwnerRole: 'DISTRIBUTOR',
          status: UNIT_STATUS.AT_DISTRIBUTOR
        },
        $push: {
          ownershipHistory: {
            actorOrganisationId: req.organisation._id,
            actorUserId: req.user._id,
            actorName: req.organisation.name,
            actorRole: 'DISTRIBUTOR',
            action: 'SHIPMENT_RECEIVED',
            txId: fabricRes.txId,
            notes: `Verified receipt of ${shipment.shipmentNumber}`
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
          organisationRole: 'DISTRIBUTOR',
          expiryDate: shipment.batchId.expiryDate
        },
        $inc: { quantityOnHand: shipment.unitIds.length },
        $push: { availableUnitIds: { $each: shipment.unitIds } }
      },
      { upsert: true }
    );

    await recordAuditLog({
      actorUserId: req.user._id,
      actorRole: req.user.role,
      actorOrganisationId: req.organisation._id,
      action: 'DISTRIBUTOR_SHIPMENT_RECEIVED',
      resourceType: 'Shipment',
      resourceId: shipment._id,
      fabricTxId: fabricRes.txId
    });

    res.json({ success: true, data: { shipment, escrow } });
  } catch (err) {
    next(err);
  }
}

export async function getDistributorInventory(req, res, next) {
  try {
    const items = await Inventory.find({ organisationId: req.organisation._id })
      .populate('medicineId', 'name genericName gtin strength coldChainRequired storageLimits')
      .populate('batchId', 'batchNumber expiryDate complianceStatus')
      .sort({ expiryDate: 1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

export async function listApprovedReceivers(req, res, next) {
  try {
    const roleFilter = req.query.role ? { role: req.query.role } : { role: { $in: ['PHARMACY', 'HOSPITAL'] } };
    const orgs = await Organisation.find({
      ...roleFilter,
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    })
      .select('name role registrationCode address email')
      .lean();
    res.json({ success: true, data: orgs });
  } catch (err) {
    next(err);
  }
}

export async function transferStockToApprovedFacility(req, res, next) {
  try {
    const {
      receiverOrganisationId,
      batchId,
      quantity,
      carrierName = 'SwiftMed ColdFleet',
      vehicleId = 'TN-33-SW-9001',
      notes
    } = req.body;

    const receiver = await Organisation.findOne({
      _id: receiverOrganisationId,
      role: { $in: ['PHARMACY', 'HOSPITAL'] },
      approvalStatus: ORG_APPROVAL_STATUS.APPROVED
    });

    if (!receiver) {
      return res.status(403).json({
        success: false,
        message: 'Only Government-approved pharmacies and hospitals may receive distributor stock'
      });
    }

    const inv = await Inventory.findOne({
      organisationId: req.organisation._id,
      batchId
    }).populate('medicineId').populate('batchId');

    if (!inv || inv.quantityOnHand < Number(quantity)) {
      return res.status(400).json({ success: false, message: 'Insufficient distributor inventory' });
    }

    const units = await MedicineUnit.find({
      _id: { $in: inv.availableUnitIds },
      currentOwnerId: req.organisation._id,
      isRecalled: false
    }).limit(Number(quantity));

    if (units.length < Number(quantity)) {
      return res.status(400).json({ success: false, message: 'Not enough non-recalled units available' });
    }

    const shipmentNumber = `TRF-${Date.now().toString().slice(-8)}`;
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
      gtin: inv.medicineId.gtin,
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
      batchId: inv.batchId._id,
      unitIds: units.map((u) => u._id),
      unitUuids,
      epcisEventId: epcisEvent.epcisBody.eventList[0].eventID,
      carrierName,
      vehicleId,
      coldChainEnabled: inv.medicineId.coldChainRequired,
      storageLimits: inv.medicineId.storageLimits,
      status: 'IN_TRANSIT',
      dispatchedAt: new Date(),
      fabricTxId: fabricRes.txId,
      notes
    });

    const escrow = await EscrowRecord.create({
      shipmentId: shipment._id,
      payerOrganisationId: req.organisation._id,
      stakeholderOrganisationId: req.organisation._id,
      lockedAmount: 5000,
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
            actorRole: 'DISTRIBUTOR',
            action: `TRANSFERRED_TO_${receiver.role}`,
            txId: fabricRes.txId,
            notes: `Transfer ${shipmentNumber}`
          }
        }
      }
    );

    await Inventory.updateOne(
      { _id: inv._id },
      {
        $inc: { quantityOnHand: -units.length },
        $pull: { availableUnitIds: { $in: units.map((u) => u._id) } }
      }
    );

    await dispatchNotification({
      recipientOrganisationId: receiver._id,
      recipientRole: receiver.role,
      eventType: NOTIFICATION_EVENTS.STOCK_TRANSFER,
      severity: 'INFO',
      title: `Stock Transfer ${shipmentNumber}`,
      message: `${req.organisation.name} transferred ${units.length} unit(s) of ${inv.medicineId.name}.`,
      metadata: { shipmentId: shipment._id }
    });

    res.status(201).json({ success: true, data: { shipment, epcisEvent } });
  } catch (err) {
    next(err);
  }
}

export async function listOutgoingTransfers(req, res, next) {
  try {
    const transfers = await Shipment.find({ senderOrganisationId: req.organisation._id })
      .populate('receiverOrganisationId', 'name role registrationCode')
      .populate({
        path: 'batchId',
        select: 'batchNumber medicineId',
        populate: { path: 'medicineId', select: 'name strength' }
      })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, data: transfers });
  } catch (err) {
    next(err);
  }
}

export async function getDistributorComplianceData(req, res, next) {
  try {
    const orgId = req.organisation._id;
    const shipmentIds = await Shipment.find({
      $or: [{ receiverOrganisationId: orgId }, { senderOrganisationId: orgId }]
    }).distinct('_id');

    const [readings, violations, escrows, expiryAlerts, recalls] = await Promise.all([
      ColdChainReading.find({ shipmentId: { $in: shipmentIds } })
        .sort({ recordedAt: -1 })
        .limit(120)
        .lean(),
      SlaViolation.find({ distributorId: orgId }).sort({ detectedAt: -1 }).lean(),
      EscrowRecord.find({
        $or: [{ stakeholderOrganisationId: orgId }, { payerOrganisationId: orgId }]
      })
        .populate('shipmentId', 'shipmentNumber status')
        .sort({ createdAt: -1 })
        .lean(),
      Inventory.find({
        organisationId: orgId,
        expiryDate: { $lte: new Date(Date.now() + 90 * 86400_000) }
      })
        .populate('medicineId', 'name')
        .populate('batchId', 'batchNumber')
        .lean(),
      Recall.find({ status: { $ne: 'COMPLETED' } })
        .populate('medicineId', 'name')
        .populate('batchId', 'batchNumber')
        .lean()
    ]);

    res.json({ success: true, data: { readings, violations, escrows, expiryAlerts, recalls } });
  } catch (err) {
    next(err);
  }
}
