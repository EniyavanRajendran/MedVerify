import mongoose from 'mongoose';

const coldChainReadingSchema = new mongoose.Schema(
  {
    shipmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: true,
      index: true
    },
    organisationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
      index: true
    },
    sensorId: { type: String, required: true },
    temperatureC: { type: Number, required: true },
    humidityPct: { type: Number, required: true },
    cusumPos: { type: Number, default: 0 },
    cusumNeg: { type: Number, default: 0 },
    ewmaTemp: { type: Number, default: 0 },
    ewmaHumidity: { type: Number, default: 0 },
    isBriefSpike: { type: Boolean, default: false },
    isSustainedBreach: { type: Boolean, default: false, index: true },
    recordedAt: { type: Date, default: Date.now, index: true }
  },
  { timestamps: true, collection: 'coldChainReadings' }
);

coldChainReadingSchema.index({ shipmentId: 1, recordedAt: 1 });

export const ColdChainReading = mongoose.model('ColdChainReading', coldChainReadingSchema);
