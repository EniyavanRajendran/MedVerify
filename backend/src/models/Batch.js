import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    batchNumber: { type: String, required: true, unique: true, index: true },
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
    manufactureDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true, index: true },
    plannedQuantity: { type: Number, required: true, min: 1 },
    registeredUnitsCount: { type: Number, default: 0 },
    poseidonCommitment: { type: String, index: true },
    zkpProofId: { type: mongoose.Schema.Types.ObjectId, ref: 'ZkpProof', default: null },
    zkpVerified: { type: Boolean, default: false },
    complianceStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'RECALLED'],
      default: 'PENDING',
      index: true
    },
    fabricTxId: String,
    fabricBlockNumber: Number,
    recallId: { type: mongoose.Schema.Types.ObjectId, ref: 'Recall', default: null },
    metadata: {
      facilityCode: String,
      qaInspector: String,
      potencyPct: Number
    }
  },
  { timestamps: true, collection: 'batches' }
);

export const Batch = mongoose.model('Batch', batchSchema);
