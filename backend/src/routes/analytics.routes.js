import { Router } from 'express';
import {
  getRoleAnalytics,
  exportAnalyticsCsv,
  exportAnalyticsPdf
} from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();
router.use(authenticate);

router.get('/export/csv', exportAnalyticsCsv);
router.get('/export/pdf', exportAnalyticsPdf);
router.get('/:role', getRoleAnalytics);

export default router;
