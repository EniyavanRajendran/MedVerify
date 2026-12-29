import mongoose from 'mongoose';

const merkleBatchSchema = new mongoose.Schema(
  {
    batchCode: { type: String, required: true, unique: true, index: true },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    recordIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'PatientRecord' }],
    leafHashes: { type: [String], required: true },
    merkleRoot: { type: String, required: true, index: true },
    anchoredOnFabric: { type: Boolean, default: false },
    fabricTxId: String,
    anchoredAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true, collection: 'merkleBatches' }
);

export const MerkleBatch = mongoose.model('MerkleBatch', merkleBatchSchema);
