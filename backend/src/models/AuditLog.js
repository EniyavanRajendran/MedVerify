import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    actorRole: { type: String, default: 'SYSTEM', index: true },
    actorOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      default: null
    },
    action: { type: String, required: true, index: true },
    resourceType: { type: String, required: true, index: true },
    resourceId: String,
    purpose: String,
    lawfulBasis: String,
    consentId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientConsent', default: null },
    outcome: { type: String, enum: ['SUCCESS', 'DENIED', 'FAILURE'], default: 'SUCCESS' },
    ipAddress: String,
    userAgent: String,
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    fabricTxId: String,
    previousLogSha256: String,
    entrySha256: String
  },
  { timestamps: true, collection: 'auditLogs' }
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
