import mongoose from 'mongoose';

const shipmentSchema = new mongoose.Schema(
  {
    shipmentNumber: { type: String, required: true, unique: true, index: true },
    senderOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    receiverOrganisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    receiverRole: {
      type: String,
      enum: ['DISTRIBUTOR', 'PHARMACY', 'HOSPITAL'],
      required: true
    },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    unitIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit' }],
    unitUuids: { type: [String], default: [] },
    epcisEventId: String,
    carrierName: { type: String, required: true },
    vehicleId: { type: String, required: true },
    coldChainEnabled: { type: Boolean, default: false },
    storageLimits: {
      minTempC: { type: Number, default: 15 },
      maxTempC: { type: Number, default: 25 },
      minHumidityPct: { type: Number, default: 30 },
      maxHumidityPct: { type: Number, default: 65 }
    },
    status: {
      type: String,
      enum: ['CREATED', 'DISPATCHED', 'IN_TRANSIT', 'DELIVERED', 'VERIFIED_RECEIPT', 'DISPUTED', 'CANCELLED'],
      default: 'CREATED',
      index: true
    },
    dispatchedAt: Date,
    receivedAt: Date,
    verifiedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    blockchainVerified: { type: Boolean, default: false },
    fabricTxId: String,
    slaScore: { type: Number, default: 100 },
    escrowRecordId: { type: mongoose.Schema.Types.ObjectId, ref: 'EscrowRecord', default: null },
    notes: String
  },
  { timestamps: true, collection: 'shipments' }
);

shipmentSchema.index({ senderOrganisationId: 1, status: 1 });
shipmentSchema.index({ receiverOrganisationId: 1, status: 1 });

export const Shipment = mongoose.model('Shipment', shipmentSchema);
