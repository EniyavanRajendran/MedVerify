import mongoose from 'mongoose';

const hashChainPinSchema = new mongoose.Schema(
  {
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineUnit',
      required: true,
      unique: true
    },
    unitUuid: { type: String, required: true, index: true },
    chainLength: { type: Number, required: true, default: 5 },
    currentIndex: { type: Number, required: true, default: 5 },
    anchorHashHex: { type: String, required: true },
    // Seed stored encrypted for manufacturer printing/re-issue auditing; scratch PIN is the pre-image revealed on pack
    encryptedSeedHex: { type: String, select: false },
    consumedHashes: { type: [String], default: [] },
    isConsumed: { type: Boolean, default: false, index: true },
    consumedAt: Date,
    consumedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    replayAttempts: { type: Number, default: 0 },
    fabricTxId: String
  },
  { timestamps: true, collection: 'hashChainPins' }
);

export const HashChainPin = mongoose.model('HashChainPin', hashChainPinSchema);
