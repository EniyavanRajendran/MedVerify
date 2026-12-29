import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
  {
    manufacturerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    name: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true },
    gtin: { type: String, required: true, unique: true, trim: true },
    ndcCode: { type: String, trim: true },
    dosageForm: {
      type: String,
      enum: ['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'VACCINE', 'OINTMENT', 'INHALER'],
      required: true
    },
    strength: { type: String, required: true },
    composition: { type: String, required: true },
    requiresPrescription: { type: Boolean, default: true },
    coldChainRequired: { type: Boolean, default: false },
    storageLimits: {
      minTempC: { type: Number, default: 15 },
      maxTempC: { type: Number, default: 25 },
      minHumidityPct: { type: Number, default: 30 },
      maxHumidityPct: { type: Number, default: 65 }
    },
    shelfLifeMonths: { type: Number, default: 24, min: 1 },
    fhirMedicationCode: { type: String, trim: true },
    packagingReferenceSetId: { type: String, default: 'medverify_pack_v1' },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true, collection: 'medicines' }
);

medicineSchema.index({ manufacturerId: 1, name: 1 });

export const Medicine = mongoose.model('Medicine', medicineSchema);
