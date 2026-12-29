import mongoose from 'mongoose';

const patientConsentSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    pseudonymousId: { type: String, required: true, index: true },
    granteeOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true
    },
    granteeRole: { type: String, required: true },
    scope: {
      type: [String],
      default: ['CONSULTATION', 'DIAGNOSIS', 'LAB_REPORT', 'PRESCRIPTION']
    },
    purpose: { type: String, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true
    },
    grantedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    revocationReason: String,
    fabricTxId: String
  },
  { timestamps: true, collection: 'patientConsents' }
);

export const PatientConsent = mongoose.model('PatientConsent', patientConsentSchema);
