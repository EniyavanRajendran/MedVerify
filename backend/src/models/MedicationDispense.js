import mongoose from 'mongoose';

const medicationDispenseSchema = new mongoose.Schema(
  {
    dispenseNumber: { type: String, required: true, unique: true, index: true },
    pharmacyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    dispensedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    unitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineUnit',
      required: true,
      unique: true
    },
    unitUuid: { type: String, required: true, index: true },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    prescriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Prescription', default: null },
    prescriptionNumber: String,
    patientPseudonymousId: String,
    fhirMedicationDispense: { type: mongoose.Schema.Types.Mixed },
    verificationSnapshot: {
      uuidValid: Boolean,
      blockchainAuthentic: Boolean,
      notExpired: Boolean,
      notRecalled: Boolean,
      notDuplicate: Boolean,
      notPreviouslySold: Boolean,
      prescriptionValidated: Boolean
    },
    fabricTxId: String,
    dispensedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'medicationDispenses' }
);

export const MedicationDispense = mongoose.model('MedicationDispense', medicationDispenseSchema);
