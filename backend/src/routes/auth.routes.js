import { Router } from 'express';
import {
  registerConsumer,
  registerOrganisation,
  login,
  refreshSession,
  logout,
  setupMfa,
  verifyAndEnableMfa,
  getCurrentProfile,
  saveWebPushSubscription,
  listActiveSessions,
  revokeSession,
  requestPasswordReset,
  confirmPasswordReset
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { licenceUpload } from '../middleware/uploadMiddleware.js';
import {
  validateBody,
  registerConsumerSchema,
  loginSchema
} from '../validators/authValidators.js';

const router = Router();

router.post('/register/consumer', validateBody(registerConsumerSchema), registerConsumer);
router.post('/register/organisation', licenceUpload.single('licenceFile'), registerOrganisation);
router.post('/login', validateBody(loginSchema), login);
router.post('/refresh', refreshSession);
router.post('/password-reset/request', requestPasswordReset);
router.post('/password-reset/confirm', confirmPasswordReset);
router.post('/logout', authenticate, logout);
router.post('/mfa/setup', authenticate, setupMfa);
router.post('/mfa/verify', authenticate, verifyAndEnableMfa);
router.get('/me', authenticate, getCurrentProfile);
router.put('/me/push-subscription', authenticate, saveWebPushSubscription);
router.get('/sessions', authenticate, listActiveSessions);
router.delete('/sessions/:index', authenticate, revokeSession);

export default router;
