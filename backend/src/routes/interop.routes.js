import { Router } from 'express';
import { Shipment, Prescription, MedicationDispense, Patient } from '../models/index.js';
import { buildEpcisObjectEvent } from '../services/epcisService.js';
import { buildFhirPatientResource } from '../services/fhirService.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate);

router.get('/epcis/shipments/:shipmentNumber', async (req, res, next) => {
  try {
    const shipment = await Shipment.findOne({ shipmentNumber: req.params.shipmentNumber })
      .populate({ path: 'batchId', populate: { path: 'medicineId', select: 'gtin' } })
      .lean();
    if (!shipment) return res.status(404).json({ success: false, message: 'Shipment not found' });

    const doc = buildEpcisObjectEvent({
      gtin: shipment.batchId?.medicineId?.gtin || '08901234567890',
      unitUuids: shipment.unitUuids,
      sourceOrgId: String(shipment.senderOrganisationId),
      destinationOrgId: String(shipment.receiverOrganisationId),
      bizTransactionId: shipment.shipmentNumber
    });
    res.json({ success: true, data: doc });
  } catch (err) {
    next(err);
  }
});

router.get('/fhir/MedicationRequest/:prescriptionNumber', async (req, res, next) => {
  try {
    const rx = await Prescription.findOne({ prescriptionNumber: req.params.prescriptionNumber }).lean();
    if (!rx) return res.status(404).json({ success: false, message: 'Prescription not found' });
    res.json({ success: true, data: rx.fhirMedicationRequest });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/fhir/Patient/:pseudonymousId',
  authorizeRoles(ROLES.HOSPITAL, ROLES.GOVERNMENT),
  async (req, res, next) => {
    try {
      const filter = { pseudonymousId: req.params.pseudonymousId };
      if (req.user.role === ROLES.HOSPITAL) filter.hospitalId = req.user.organisationId;
      const patient = await Patient.findOne(filter).lean();
      if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
      res.json({ success: true, data: buildFhirPatientResource(patient) });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/fhir/MedicationDispense/:dispenseNumber', async (req, res, next) => {
  try {
    const dispense = await MedicationDispense.findOne({
      dispenseNumber: req.params.dispenseNumber
    }).lean();
    if (!dispense) return res.status(404).json({ success: false, message: 'Dispense not found' });
    res.json({ success: true, data: dispense.fhirMedicationDispense });
  } catch (err) {
    next(err);
  }
});

export default router;
