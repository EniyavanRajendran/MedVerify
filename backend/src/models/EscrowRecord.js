import mongoose from 'mongoose';

const escrowRecordSchema = new mongoose.Schema(
  {
    shipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: true,
      unique: true
    },
    payerOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true
    },
    stakeholderOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    lockedAmount: { type: Number, required: true, min: 0 },
    slashedAmount: { type: Number, default: 0, min: 0 },
    releasedAmount: { type: Number, default: 0, min: 0 },
    slaCompliancePct: { type: Number, default: 100 },
    reputationDelta: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['LOCKED', 'PARTIALLY_SLASHED', 'SLASHED', 'RELEASED'],
      default: 'LOCKED',
      index: true
    },
    fabricTxId: String,
    settledAt: Date
  },
  { timestamps: true, collection: 'escrowRecords' }
);

export const EscrowRecord = mongoose.model('EscrowRecord', escrowRecordSchema);
