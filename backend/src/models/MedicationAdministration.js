import mongoose from 'mongoose';

const medicationAdministrationSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    prescriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
      index: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    pseudonymousId: { type: String, required: true, index: true },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', required: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit', required: true },
    unitUuid: { type: String, required: true, index: true },
    administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    route: { type: String, default: 'ORAL' },
    doseGiven: { type: String, required: true },
    notes: String,
    fhirMedicationAdministration: { type: mongoose.Schema.Types.Mixed },
    administeredAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'medicationAdministrations' }
);

export const MedicationAdministration = mongoose.model(
  'MedicationAdministration',
  medicationAdministrationSchema
);
