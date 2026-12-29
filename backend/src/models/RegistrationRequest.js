import mongoose from 'mongoose';
import { ORG_ROLES, ORG_APPROVAL_STATUS } from '../config/constants.js';

const registrationRequestSchema = new mongoose.Schema(
  {
    organisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    applicantUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    requestedRole: { type: String, enum: ORG_ROLES, required: true, index: true },
    status: {
      type: String,
      enum: Object.values(ORG_APPROVAL_STATUS),
      default: ORG_APPROVAL_STATUS.PENDING,
      index: true
    },
    submittedDocuments: [
      {
        docType: String,
        licenceNumber: String,
        fileName: String,
        sha256Hash: String
      }
    ],
    complianceChecklist: {
      licenceValid: { type: Boolean, default: false },
      identityVerified: { type: Boolean, default: false },
      facilityInspected: { type: Boolean, default: false }
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: Date,
    decisionNotes: String,
    rejectionReason: String
  },
  { timestamps: true, collection: 'registrationRequests' }
);

export const RegistrationRequest = mongoose.model('RegistrationRequest', registrationRequestSchema);
