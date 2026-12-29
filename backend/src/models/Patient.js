import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    pseudonymousId: { type: String, required: true, unique: true, index: true },
    hkdfSaltHex: { type: String, required: true, select: false },
    encryptedDemographics: {
      ciphertextB64: { type: String, required: true },
      ivB64: { type: String, required: true },
      authTagB64: { type: String, required: true },
      alg: { type: String, default: 'AES-256-GCM' }
    },
    demographicsSha256: { type: String, required: true },
    ageBand: String,
    bloodGroup: String,
    admissionStatus: {
      type: String,
      enum: ['OUTPATIENT', 'ADMITTED', 'DISCHARGED'],
      default: 'OUTPATIENT',
      index: true
    },
    ward: String,
    bedNumber: String,
    admittedAt: Date,
    dischargedAt: Date,
    dischargeSummaryHash: String,
    fhirPatientResourceId: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true, collection: 'patients' }
);

patientSchema.index({ hospitalId: 1, admissionStatus: 1 });

export const Patient = mongoose.model('Patient', patientSchema);
