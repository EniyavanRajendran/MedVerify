import { Router } from 'express';
import { listMyNotifications, markNotificationRead } from '../controllers/notificationsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/', listMyNotifications);
router.post('/:id/read', markNotificationRead);

export default router;
