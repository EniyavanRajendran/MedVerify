import { Router } from 'express';
import {
  publicVerifyMedicine,
  issueNfcChallenge,
  simulateNfcTagSignature,
  verifyNfcChallengeResponse,
  verifyHashChainPinEndpoint,
  claimMedicineOwnership,
  inspectPackagingWithAi,
  reportSuspiciousPack,
  getConsumerHistoryAndClaims
} from '../controllers/consumerController.js';
import { authenticate, optionalAuthenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { aiScanUpload } from '../middleware/uploadMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();

// Unauthenticated public verification & anti-counterfeiting endpoints
router.post('/public/verify', optionalAuthenticate, publicVerifyMedicine);
router.get('/public/verify', optionalAuthenticate, publicVerifyMedicine);
router.post('/public/nfc/challenge', optionalAuthenticate, issueNfcChallenge);
router.post('/public/nfc/simulate-sign', optionalAuthenticate, simulateNfcTagSignature);
router.post('/public/nfc/verify', optionalAuthenticate, verifyNfcChallengeResponse);
router.post('/public/pin/verify', optionalAuthenticate, verifyHashChainPinEndpoint);
router.post('/public/ai-scan', optionalAuthenticate, aiScanUpload.single('image'), inspectPackagingWithAi);
router.post('/public/report-suspicious', optionalAuthenticate, reportSuspiciousPack);

// Authenticated consumer endpoints
router.post('/consumer/claim', authenticate, authorizeRoles(ROLES.CONSUMER), claimMedicineOwnership);
router.get('/consumer/history', authenticate, authorizeRoles(ROLES.CONSUMER), getConsumerHistoryAndClaims);

export default router;
