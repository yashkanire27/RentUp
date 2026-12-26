import mongoose from 'mongoose';

const promotionSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['FEATURED', 'HOMEPAGE', 'CATEGORY', 'CITY'], required: true },
    durationDays: { type: Number, enum: [3, 7, 15], required: true },
    price: { type: Number, required: true, min: 0 },
    startsAt: { type: Date, default: Date.now },
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ['ACTIVE', 'EXPIRED', 'CANCELLED'], default: 'ACTIVE' },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Promotion = mongoose.model('Promotion', promotionSchema);
