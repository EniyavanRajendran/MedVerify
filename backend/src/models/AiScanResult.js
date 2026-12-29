import mongoose from 'mongoose';

const aiScanResultSchema = new mongoose.Schema(
  {
    unitUuid: { type: String, index: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit', default: null },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
    uploadedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    imagePath: { type: String, required: true },
    heatmapDataUrl: String,
    modelName: { type: String, default: 'PatchCore-ONNX-FewShot-v1' },
    anomalyScore: { type: Number, required: true, min: 0, max: 1 },
    threshold: { type: Number, required: true },
    classification: {
      type: String,
      enum: ['NORMAL_APPEARANCE', 'ANOMALY_SUSPECTED'],
      required: true
    },
    suspectedDefects: { type: [String], default: [] },
    advisoryDisclaimer: {
      type: String,
      default:
        'AI visual inspection provides probabilistic packaging anomaly signals only and does NOT constitute definitive proof of counterfeit medicine. Verify cryptographic QR/NFC/PIN credentials and consult an authorised pharmacy or regulator.'
    }
  },
  { timestamps: true, collection: 'aiScanResults' }
);

export const AiScanResult = mongoose.model('AiScanResult', aiScanResultSchema);
