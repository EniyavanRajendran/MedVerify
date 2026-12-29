import { Router } from 'express';
import {
  getDistributorDashboard,
  listIncomingShipments,
  verifyShipmentOnBlockchain,
  receiveShipment,
  getDistributorInventory,
  listApprovedReceivers,
  transferStockToApprovedFacility,
  listOutgoingTransfers,
  getDistributorComplianceData
} from '../controllers/distributorController.js';
import {
  authenticate,
  authorizeRoles,
  requireApprovedOrganisation
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorizeRoles(ROLES.DISTRIBUTOR), requireApprovedOrganisation);

router.get('/dashboard', getDistributorDashboard);
router.get('/shipments/incoming', listIncomingShipments);
router.post('/shipments/:id/verify', verifyShipmentOnBlockchain);
router.post('/shipments/:id/receive', receiveShipment);
router.get('/inventory', getDistributorInventory);
router.get('/receivers', listApprovedReceivers);
router.get('/transfers', listOutgoingTransfers);
router.post('/transfers', transferStockToApprovedFacility);
router.get('/compliance', getDistributorComplianceData);

export default router;
