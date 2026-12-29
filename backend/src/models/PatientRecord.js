import mongoose from 'mongoose';

const patientRecordSchema = new mongoose.Schema(
  {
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
    recordType: {
      type: String,
      enum: ['CONSULTATION', 'DIAGNOSIS', 'LAB_REPORT', 'PRESCRIPTION', 'ADMISSION', 'DISCHARGE'],
      required: true,
      index: true
    },
    version: { type: Number, required: true, min: 1 },
    previousVersionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PatientRecord',
      default: null
    },
    previousRecordSha256: { type: String, default: null },
    encryptedPayload: {
      ciphertextB64: { type: String, required: true },
      ivB64: { type: String, required: true },
      authTagB64: { type: String, required: true },
      hkdfInfo: { type: String, required: true },
      alg: { type: String, default: 'AES-256-GCM' }
    },
    recordSha256: { type: String, required: true, index: true },
    merkleBatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MerkleBatch',
      default: null
    },
    merkleProof: { type: [mongoose.Schema.Types.Mixed], default: [] },
    anchoredOnFabric: { type: Boolean, default: false },
    fabricTxId: String,
    fhirResourceType: String,
    fhirResourceId: String,
    authoredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true, collection: 'patientRecords' }
);

patientRecordSchema.index({ patientId: 1, version: 1 });
patientRecordSchema.index({ hospitalId: 1, recordType: 1, createdAt: -1 });

export const PatientRecord = mongoose.model('PatientRecord', patientRecordSchema);
