import mongoose from 'mongoose';

const slaViolationSchema = new mongoose.Schema(
  {
    shipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: true,
      index: true
    },
    distributorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    violationType: {
      type: String,
      enum: ['CUSUM_TEMP_DRIFT', 'EWMA_TEMP_BREACH', 'HUMIDITY_BREACH', 'DELIVERY_DELAY'],
      required: true
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'HIGH'
    },
    metricValue: Number,
    thresholdValue: Number,
    penaltyPoints: { type: Number, default: 10 },
    slashAmount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'PENALIZED', 'RESOLVED'],
      default: 'OPEN'
    },
    details: String,
    fabricTxId: String,
    detectedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'slaViolations' }
);

export const SlaViolation = mongoose.model('SlaViolation', slaViolationSchema);
