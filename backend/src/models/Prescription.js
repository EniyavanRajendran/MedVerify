import mongoose from 'mongoose';
import { PRESCRIPTION_STATES } from '../config/constants.js';

const prescriptionSchema = new mongoose.Schema(
  {
    prescriptionNumber: { type: String, required: true, unique: true, index: true },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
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
    prescribedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    medicineId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true
    },
    dosageInstruction: { type: String, required: true },
    quantityPrescribed: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: Object.values(PRESCRIPTION_STATES),
      default: PRESCRIPTION_STATES.PRESCRIBED,
      index: true
    },
    fhirMedicationRequest: { type: mongoose.Schema.Types.Mixed },
    validUntil: { type: Date, required: true },
    preparedAt: Date,
    administeredAt: Date,
    cancelledAt: Date,
    cancellationReason: String,
    dispensedExternallyAt: Date,
    dispensedByPharmacyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organisation', default: null }
  },
  { timestamps: true, collection: 'prescriptions' }
);

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
