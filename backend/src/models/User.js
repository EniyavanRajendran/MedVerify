import mongoose from 'mongoose';
import { ROLES, ORG_APPROVAL_STATUS } from '../config/constants.js';

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    userAgent: String,
    ipAddress: String,
    revokedAt: Date
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), required: true, index: true },
    organisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      default: null,
      index: true
    },
    approvalStatus: {
      type: String,
      enum: Object.values(ORG_APPROVAL_STATUS),
      default: ORG_APPROVAL_STATUS.PENDING,
      index: true
    },
    phone: { type: String, trim: true },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecretEncrypted: { type: String, select: false },
    mfaBackupCodesHash: { type: [String], select: false },
    certificateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Certificate', default: null },
    refreshTokens: { type: [refreshTokenSchema], select: false, default: [] },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    webPushSubscription: { type: mongoose.Schema.Types.Mixed, default: null },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date
  },
  { timestamps: true, collection: 'users' }
);

userSchema.index({ role: 1, approvalStatus: 1 });

export const User = mongoose.model('User', userSchema);
