import mongoose from 'mongoose';

const advisorySchema = new mongoose.Schema(
  {
    advisoryCode: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    advisoryType: {
      type: String,
      enum: ['COUNTERFEIT_HOTSPOT', 'OUTBREAK_CLUSTER', 'COLD_CHAIN_ALERT', 'RECALL_ZONE'],
      required: true
    },
    severity: {
      type: String,
      enum: ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'],
      default: 'HIGH'
    },
    message: { type: String, required: true },
    centerLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        required: true // [lng, lat]
      }
    },
    radiusKm: { type: Number, required: true, min: 0.5 },
    clusterPointCount: { type: Number, default: 0 },
    affectedRegionLabel: String,
    status: { type: String, enum: ['ACTIVE', 'RESOLVED'], default: 'ACTIVE', index: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: Date
  },
  { timestamps: true, collection: 'advisories' }
);

advisorySchema.index({ centerLocation: '2dsphere' });

export const Advisory = mongoose.model('Advisory', advisorySchema);
