import mongoose from 'mongoose';

const nfcDeviceSchema = new mongoose.Schema(
  {
    tagUid: { type: String, required: true, unique: true, index: true },
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineUnit',
      required: true,
      unique: true
    },
    unitUuid: { type: String, required: true, index: true },
    manufacturerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true },
    publicKeyHex: { type: String, required: true },
    publicKeyPem: { type: String, required: true },
    // Stored encrypted ONLY for software NFC simulator demo tags; physical NFC hardware stores private key in secure element
    simulatorEncryptedPrivateKeyPem: { type: String, select: false },
    isSimulator: { type: Boolean, default: true },
    status: { type: String, enum: ['ACTIVE', 'LOCKED', 'REVOKED'], default: 'ACTIVE' },
    failedAttempts: { type: Number, default: 0 },
    fabricTxId: String
  },
  { timestamps: true, collection: 'nfcDevices' }
);

export const NfcDevice = mongoose.model('NfcDevice', nfcDeviceSchema);
