import mongoose from 'mongoose';
import { VERIFICATION_VERDICTS } from '../config/constants.js';

const scanTelemetrySchema = new mongoose.Schema(
  {
    unitUuid: { type: String, required: true, index: true },
    unitId: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineUnit', default: null },
    batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch', default: null },
    medicineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', default: null },
    scannedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    scannerRole: { type: String, default: 'PUBLIC' },
    verdict: {
      type: String,
      enum: Object.values(VERIFICATION_VERDICTS),
      required: true,
      index: true
    },
    isSuspicious: { type: Boolean, default: false, index: true },
    scanType: {
      type: String,
      enum: ['QR', 'NFC', 'HASH_PIN', 'AI_VISION'],
      default: 'QR'
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true // [longitude, latitude]
      }
    },
    city: String,
    state: String,
    ipAddress: String,
    userAgent: String,
    notes: String,
    clusterId: { type: Number, default: -1 },
    scannedAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true, collection: 'scanTelemetry' }
);

scanTelemetrySchema.index({ location: '2dsphere' });
scanTelemetrySchema.index({ isSuspicious: 1, scannedAt: -1 });

export const ScanTelemetry = mongoose.model('ScanTelemetry', scanTelemetrySchema);
