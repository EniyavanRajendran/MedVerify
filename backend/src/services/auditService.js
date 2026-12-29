import crypto from 'crypto';
import { AuditLog } from '../models/index.js';

/**
 * Records an immutable, SHA-256 hash-chained audit trail entry.
 */
export async function recordAuditLog({
  actorUserId = null,
  actorRole = 'SYSTEM',
  actorOrganisationId = null,
  action,
  resourceType,
  resourceId = '',
  purpose = '',
  lawfulBasis = '',
  consentId = null,
  outcome = 'SUCCESS',
  ipAddress = '',
  userAgent = '',
  details = {},
  fabricTxId = null
}) {
  const latest = await AuditLog.findOne().sort({ createdAt: -1 }).select('entrySha256').lean();
  const previousLogSha256 = latest?.entrySha256 || '0'.repeat(64);
  const payload = JSON.stringify({
    previousLogSha256,
    actorUserId: actorUserId ? String(actorUserId) : null,
    actorRole,
    action,
    resourceType,
    resourceId: String(resourceId),
    outcome,
    ts: new Date().toISOString()
  });
  const entrySha256 = crypto.createHash('sha256').update(payload).digest('hex');

  return AuditLog.create({
    actorUserId,
    actorRole,
    actorOrganisationId,
    action,
    resourceType,
    resourceId: String(resourceId),
    purpose,
    lawfulBasis,
    consentId,
    outcome,
    ipAddress,
    userAgent,
    details,
    fabricTxId,
    previousLogSha256,
    entrySha256
  });
}
