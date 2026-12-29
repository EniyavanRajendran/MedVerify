import { Router } from 'express';
import {
  getPharmacyDashboard,
  listPharmacyIncomingShipments,
  receivePharmacyShipment,
  getPharmacyInventory,
  preDispenseCheck,
  dispenseMedicineUnit,
  listSalesHistory,
  getPharmacyAlerts
} from '../controllers/pharmacyController.js';
import {
  authenticate,
  authorizeRoles,
  requireApprovedOrganisation
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorizeRoles(ROLES.PHARMACY), requireApprovedOrganisation);

router.get('/dashboard', getPharmacyDashboard);
router.get('/shipments/incoming', listPharmacyIncomingShipments);
router.post('/shipments/:id/receive', receivePharmacyShipment);
router.get('/inventory', getPharmacyInventory);
router.post('/dispense/verify', preDispenseCheck);
router.post('/dispense', dispenseMedicineUnit);
router.get('/sales', listSalesHistory);
router.get('/alerts', getPharmacyAlerts);

export default router;
