import { Router } from 'express';
import {
  generateAndVerifyBatchZkp,
  verifySubmittedProof,
  listZkpProofs
} from '../controllers/zkpController.js';
import { authenticate, authorizeRoles, requireApprovedOrganisation } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate);

router.get('/', listZkpProofs);
router.post(
  '/generate',
  authorizeRoles(ROLES.MANUFACTURER, ROLES.GOVERNMENT),
  requireApprovedOrganisation,
  generateAndVerifyBatchZkp
);
router.post('/verify', verifySubmittedProof);

export default router;
