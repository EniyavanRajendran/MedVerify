import { Router } from 'express';
import {
  ingestColdChainReading,
  runColdChainSensorSimulation,
  runStDbscanClustering,
  createGeoFencedAdvisory
} from '../controllers/telemetryController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate);

router.post(
  '/cold-chain/reading',
  authorizeRoles(ROLES.DISTRIBUTOR, ROLES.MANUFACTURER, ROLES.GOVERNMENT),
  ingestColdChainReading
);
router.post(
  '/cold-chain/simulate',
  authorizeRoles(ROLES.DISTRIBUTOR, ROLES.MANUFACTURER, ROLES.GOVERNMENT),
  runColdChainSensorSimulation
);
router.post('/st-dbscan/run', authorizeRoles(ROLES.GOVERNMENT), runStDbscanClustering);
router.get('/st-dbscan/run', authorizeRoles(ROLES.GOVERNMENT), runStDbscanClustering);
router.post('/advisories', authorizeRoles(ROLES.GOVERNMENT), createGeoFencedAdvisory);

export default router;
