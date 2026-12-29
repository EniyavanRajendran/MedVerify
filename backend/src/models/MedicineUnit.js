import mongoose from 'mongoose';
import { UNIT_STATUS } from '../config/constants.js';

const ownershipEventSchema = new mongoose.Schema(
  {
    actorOrganisationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', default: null },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: String,
    actorRole: String,
    action: { type: String, required: true },
    txId: String,
    timestamp: { type: Date, default: Date.now },
    notes: String
  },
  { _id: false }
);

const medicineUnitSchema = new mongoose.Schema(
  {
    uuid: { type: String, required: true, unique: true, index: true },
    serialCode: { type: String, required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true, index: true },
    batchNumber: { type: String, required: true, index: true },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true
    },
    manufacturerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    currentOwnerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      default: null,
      index: true
    },
    currentOwnerRole: String,
    status: {
      type: String,
      enum: Object.values(UNIT_STATUS),
      default: UNIT_STATUS.MANUFACTURED,
      index: true
    },
    expiryDate: { type: Date, required: true, index: true },
    qrPayloadHash: { type: String, required: true },
    qrSignature: { type: String, required: true },
    qrImageDataUrl: String,
    nfcDeviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'NfcDevice', default: null },
    nfcPublicKeyHex: String,
    hashChainPinId: { type: mongoose.Schema.Types.ObjectId, ref: 'HashChainPin', default: null },
    isRecalled: { type: Boolean, default: false, index: true },
    recallId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recall', default: null },
    soldAt: Date,
    dispensedToPatientPseudoId: String,
    claimedByConsumerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    claimedAt: Date,
    scanCount: { type: Number, default: 0 },
    lastScannedAt: Date,
    fabricTxId: String,
    ownershipHistory: { type: [ownershipEventSchema], default: [] }
  },
  { timestamps: true, collection: 'medicineUnits' }
);

medicineUnitSchema.index({ batchId: 1, status: 1 });
medicineUnitSchema.index({ currentOwnerId: 1, status: 1 });

export const MedicineUnit = mongoose.model('MedicineUnit', medicineUnitSchema);
