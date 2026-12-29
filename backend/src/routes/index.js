import { Router } from 'express';
import authRoutes from './auth.routes.js';
import manufacturerRoutes from './manufacturer.routes.js';
import distributorRoutes from './distributor.routes.js';
import pharmacyRoutes from './pharmacy.routes.js';
import hospitalRoutes from './hospital.routes.js';
import governmentRoutes from './government.routes.js';
import consumerRoutes from './consumer.routes.js';
import zkpRoutes from './zkp.routes.js';
import telemetryRoutes from './telemetry.routes.js';
import analyticsRoutes from './analytics.routes.js';
import notificationsRoutes from './notifications.routes.js';
import interopRoutes from './interop.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'MEDVERIFY Backend API',
    version: 'v1',
    timestamp: new Date().toISOString()
  });
});

router.use('/auth', authRoutes);
router.use('/manufacturer', manufacturerRoutes);
router.use('/distributor', distributorRoutes);
router.use('/pharmacy', pharmacyRoutes);
router.use('/hospital', hospitalRoutes);
router.use('/government', governmentRoutes);
router.use('/', consumerRoutes);
router.use('/zkp', zkpRoutes);
router.use('/telemetry', telemetryRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/interop', interopRoutes);

export default router;
