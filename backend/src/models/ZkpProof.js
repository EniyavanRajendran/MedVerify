import mongoose from 'mongoose';

const zkpProofSchema = new mongoose.Schema(
  {
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
      index: true
    },
    batchNumber: { type: String, required: true, index: true },
    manufacturerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', required: true },
    protocol: { type: String, enum: ['plonk', 'fflonk', 'groth16'], default: 'plonk' },
    circuitName: { type: String, default: 'batchCompliance' },
    poseidonCommitment: { type: String, required: true },
    publicSignals: { type: [String], required: true },
    proof: { type: mongoose.Schema.Types.Mixed, required: true },
    verified: { type: Boolean, required: true, index: true },
    verifiedAt: Date,
    verificationDetails: String,
    fabricTxId: String
  },
  { timestamps: true, collection: 'zkpProofs' }
);

export const ZkpProof = mongoose.model('ZkpProof', zkpProofSchema);
