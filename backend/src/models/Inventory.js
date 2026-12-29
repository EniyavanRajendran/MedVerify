import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    organisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    organisationRole: {
      type: String,
      enum: ['MANUFACTURER', 'DISTRIBUTOR', 'PHARMACY', 'HOSPITAL'],
      required: true
    },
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
    availableUnitIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit' }],
    quantityOnHand: { type: Number, default: 0, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    administeredQuantity: { type: Number, default: 0, min: 0 },
    soldQuantity: { type: Number, default: 0, min: 0 },
    recalledQuantity: { type: Number, default: 0, min: 0 },
    expiryDate: { type: Date, required: true, index: true }
  },
  { timestamps: true, collection: 'inventory' }
);

inventorySchema.index({ organisationId: 1, batchId: 1, medicineId: 1 }, { unique: true });

export const Inventory = mongoose.model('Inventory', inventorySchema);
