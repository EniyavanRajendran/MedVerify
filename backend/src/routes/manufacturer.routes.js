import { Router } from 'express';
import {
  getManufacturerDashboard,
  uploadLicenceDocument,
  listMedicines,
  createMedicine,
  createBatch,
  listBatches,
  registerUnit,
  listUnits,
  listApprovedDistributors,
  createShipment,
  listShipments,
  getManufacturerCertificates,
  getManufacturerBlockchainHistory
} from '../controllers/manufacturerController.js';
import {
  authenticate,
  authorizeRoles,
  requireApprovedOrganisation
} from '../middleware/authMiddleware.js';
import { licenceUpload } from '../middleware/uploadMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorizeRoles(ROLES.MANUFACTURER), requireApprovedOrganisation);

router.get('/dashboard', getManufacturerDashboard);
router.post('/licences', licenceUpload.single('licenceFile'), uploadLicenceDocument);
router.get('/certificates', getManufacturerCertificates);
router.get('/medicines', listMedicines);
router.post('/medicines', createMedicine);
router.get('/batches', listBatches);
router.post('/batches', createBatch);
router.get('/units', listUnits);
router.post('/units', registerUnit);
router.get('/distributors', listApprovedDistributors);
router.get('/shipments', listShipments);
router.post('/shipments', createShipment);
router.get('/blockchain-history', getManufacturerBlockchainHistory);

export default router;
