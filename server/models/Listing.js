import mongoose from 'mongoose';
import { MAX_REPLACEMENT_VALUE_INR } from '../utils/constants.js';

const listingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    subcategory: { type: String, default: '', trim: true },
    images: [{ type: String }],
    location: {
      city: { type: String, required: true, index: true },
      area: { type: String, required: true },
      // Private pickup address — stripped on public endpoints until CONFIRMED rental
      pickupAddress: { type: String, default: '' },
    },
    condition: { type: String, enum: ['NEW_LIKE', 'EXCELLENT', 'GOOD', 'FAIR'], default: 'EXCELLENT' },
    replacementValue: {
      type: Number,
      required: true,
      min: [1, 'Replacement value must be greater than 0'],
      max: [MAX_REPLACEMENT_VALUE_INR, `Replacement value cannot exceed ₹${MAX_REPLACEMENT_VALUE_INR}`],
    },
    rentalPrice: { type: Number, required: true, min: 1 },
    rentalPriceUnit: { type: String, enum: ['DAY', 'WEEKEND', 'WEEK'], default: 'DAY' },
    securityDeposit: {
      type: Number,
      required: true,
      min: [1, 'Mandatory non-zero refundable security deposit required'],
    },
    minDurationDays: { type: Number, default: 1, min: 1 },
    maxDurationDays: { type: Number, default: 14, min: 1 },
    includedAccessories: [{ type: String }],
    availability: {
      isAvailable: { type: Boolean, default: true },
      blockedRanges: [
        {
          startDate: Date,
          endDate: Date,
          rentalId: { type: mongoose.Schema.Types.ObjectId, ref: 'RentalRequest' },
        },
      ],
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'PAUSED', 'REJECTED', 'REMOVED'],
      default: 'ACTIVE',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    featuredUntil: { type: Date, default: null },
    viewsCount: { type: Number, default: 0 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

listingSchema.index({ title: 'text', description: 'text', 'location.area': 'text', subcategory: 'text' });

export const Listing = mongoose.model('Listing', listingSchema);
