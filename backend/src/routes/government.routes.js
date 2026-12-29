import { Router } from 'express';
import {
  getGovernmentDashboard,
  listRegistrationRequests,
  approveRegistrationRequest,
  rejectRegistrationRequest,
  listOrganisationsDirectory,
  listAllCertificates,
  revokeCertificate,
  listAllBatches,
  issueRecall,
  listRecalls,
  getRecallPatientImpact,
  auditPatientRecordWithPurpose,
  getGovernmentComplianceAndExplorer
} from '../controllers/governmentController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/constants.js';

const router = Router();
router.use(authenticate, authorizeRoles(ROLES.GOVERNMENT));

router.get('/dashboard', getGovernmentDashboard);
router.get('/registrations', listRegistrationRequests);
router.post('/registrations/:id/approve', approveRegistrationRequest);
router.post('/registrations/:id/reject', rejectRegistrationRequest);
router.get('/organisations', listOrganisationsDirectory);
router.get('/certificates', listAllCertificates);
router.post('/certificates/:id/revoke', revokeCertificate);
router.get('/batches', listAllBatches);
router.get('/recalls', listRecalls);
router.post('/recalls', issueRecall);
router.get('/recalls/:id/impact', getRecallPatientImpact);
router.post('/ehr-audit/inspect', auditPatientRecordWithPurpose);
router.get('/compliance-explorer', getGovernmentComplianceAndExplorer);

export default router;
