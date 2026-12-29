import mongoose from 'mongoose';

const certificateSchema = new mongoose.Schema(
  {
    organisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    serialNumber: { type: String, required: true, unique: true, index: true },
    commonName: { type: String, required: true },
    role: { type: String, required: true },
    mspId: { type: String, default: 'Org1MSP' },
    fingerprintSha256: { type: String, required: true, unique: true },
    certificatePem: { type: String, required: true },
    publicKeyPem: { type: String, required: true },
    encryptedPrivateKeyPem: { type: String, select: false },
    issuedBy: { type: String, required: true },
    validFrom: { type: Date, required: true },
    validTo: { type: Date, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true
    },
    revokedReason: String,
    revokedAt: Date,
    fabricIdentityLabel: String
  },
  { timestamps: true, collection: 'certificates' }
);

export const Certificate = mongoose.model('Certificate', certificateSchema);
