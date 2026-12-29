import mongoose from 'mongoose';
import { ORG_ROLES, ORG_APPROVAL_STATUS } from '../config/constants.js';

const licenceDocSchema = new mongoose.Schema(
  {
    docType: { type: String, required: true },
    licenceNumber: { type: String, required: true },
    fileName: { type: String, required: true },
    filePath: { type: String, required: true },
    mimeType: String,
    sha256Hash: { type: String, required: true },
    issuedDate: Date,
    expiryDate: Date,
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const organisationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    registrationCode: { type: String, required: true, unique: true, index: true },
    role: { type: String, enum: ORG_ROLES, required: true, index: true },
    approvalStatus: {
      type: String,
      enum: Object.values(ORG_APPROVAL_STATUS),
      default: ORG_APPROVAL_STATUS.PENDING,
      index: true
    },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    address: {
      line1: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      country: { type: String, default: 'India' },
      postalCode: String
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        default: [77.7172, 11.3410] // [lng, lat] Erode fictional default
      }
    },
    licenceDocuments: { type: [licenceDocSchema], default: [] },
    activeCertificateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Certificate', default: null },
    fabricMspId: { type: String, default: 'Org1MSP' },
    reputationScore: { type: Number, default: 100, min: 0, max: 100 },
    escrowBalance: { type: Number, default: 50000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: Date,
    rejectionReason: String
  },
  { timestamps: true, collection: 'organisations' }
);

organisationSchema.index({ location: '2dsphere' });
organisationSchema.index({ role: 1, approvalStatus: 1 });

export const Organisation = mongoose.model('Organisation', organisationSchema);
