import { Router } from 'express';
import {
  getHospitalDashboard,
  registerPatient,
  listPatients,
  getPatientDetails,
  createEncryptedEhrRecord,
  admitOrDischargePatient,
  createPrescription,
  listPrescriptions,
  preparePrescription,
  cancelPrescription,
  administerMedication,
  anchorHospitalMerkleBatch,
  verifyRecordMerkleInclusion,
  grantPatientConsent,
  revokePatientConsent,
  listHospitalShipmentsAndInventory,
  receiveHospitalShipment
} from '../controllers/hospitalController.js';
import {
  authenticate,
  authorizeRoles,
  requireApprovedOrganisation,
  enforceHospitalTenant
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(
  authenticate,
  authorizeRoles(ROLES.HOSPITAL),
  requireApprovedOrganisation,
  enforceHospitalTenant
);

router.get('/dashboard', getHospitalDashboard);
router.get('/patients', listPatients);
router.post('/patients', registerPatient);
router.get('/patients/:id', getPatientDetails);
router.post('/patients/:id/admission', admitOrDischargePatient);
router.post('/ehr', createEncryptedEhrRecord);
router.get('/prescriptions', listPrescriptions);
router.post('/prescriptions', createPrescription);
router.post('/prescriptions/:id/prepare', preparePrescription);
router.post('/prescriptions/:id/administer', administerMedication);
router.post('/prescriptions/:id/cancel', cancelPrescription);
router.post('/merkle/anchor', anchorHospitalMerkleBatch);
router.get('/merkle/verify/:recordId', verifyRecordMerkleInclusion);
router.post('/consents', grantPatientConsent);
router.post('/consents/:id/revoke', revokePatientConsent);
router.get('/operations', listHospitalShipmentsAndInventory);
router.post('/shipments/:id/receive', receiveHospitalShipment);

export default router;
