import mongoose from 'mongoose';

const nfcChallengeSchema = new mongoose.Schema(
  {
    nfcDeviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'NfcDevice', required: true },
    unitUuid: { type: String, required: true, index: true },
    nonceHex: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
    status: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'EXPIRED'],
      default: 'PENDING',
      index: true
    },
    signatureHex: String,
    verifierUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    failureReason: String
  },
  { timestamps: true, collection: 'nfcChallenges' }
);

export const NfcChallenge = mongoose.model('NfcChallenge', nfcChallengeSchema);
