import mongoose from 'mongoose';

const recallSchema = new mongoose.Schema(
  {
    recallNumber: { type: String, required: true, unique: true, index: true },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
      index: true
    },
    affectedUnitIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit' }],
    affectedUnitUuids: { type: [String], default: [] },
    scope: { type: String, enum: ['BATCH', 'UNIT'], default: 'BATCH' },
    severity: {
      type: String,
      enum: ['CLASS_I_CRITICAL', 'CLASS_II_MODERATE', 'CLASS_III_LOW'],
      required: true
    },
    reason: { type: String, required: true },
    issuedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issuedByRole: { type: String, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'IN_PROGRESS', 'COMPLETED'],
      default: 'ACTIVE',
      index: true
    },
    notifiedOrganisationsCount: { type: Number, default: 0 },
    impactedPatientsCount: { type: Number, default: 0 },
    recoveredUnitsCount: { type: Number, default: 0 },
    fabricTxId: String,
    issuedAt: { type: Date, default: Date.now },
    completedAt: Date
  },
  { timestamps: true, collection: 'recalls' }
);

export const Recall = mongoose.model('Recall', recallSchema);
