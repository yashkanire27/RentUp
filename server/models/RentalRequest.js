import mongoose from 'mongoose';

const rentalRequestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
    renter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    rentalDays: { type: Number, required: true, min: 1 },
    rentalAmount: { type: Number, required: true },
    securityDeposit: { type: Number, required: true, min: 1 },
    commissionPercentSnapshot: { type: Number, default: 15 },
    commissionAmount: { type: Number, default: 0 },
    ownerNetEarnings: { type: Number, default: 0 },
    totalPayable: { type: Number, required: true }, // zero renter platform fee
    note: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'REQUESTED',
        'ACCEPTED',
        'REJECTED',
        'CONFIRMED',
        'ACTIVE',
        'RETURN_PENDING',
        'INSPECTION_PENDING',
        'COMPLETED',
        'CANCELLED',
        'DISPUTED',
      ],
      default: 'REQUESTED',
      index: true,
    },
    cancellationFee: { type: Number, default: 0 },
    depositStatus: {
      type: String,
      enum: ['PENDING', 'HELD', 'INSPECTION_PENDING', 'CLAIM_OPEN', 'REFUND_INITIATED', 'PARTIAL_REFUND', 'REFUNDED'],
      default: 'PENDING',
    },
    depositRefundedAmount: { type: Number, default: 0 },
    handoverNotes: { type: String, default: '' },
    returnNotes: { type: String, default: '' },
    handoverAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
    inspectionDeadlineAt: { type: Date, default: null },
    damageClaim: {
      amount: { type: Number, default: 0 },
      description: { type: String, default: '' },
      evidenceUrls: [{ type: String }],
      status: { type: String, enum: ['NONE', 'OPEN', 'RESOLVED'], default: 'NONE' },
      approvedDeduction: { type: Number, default: 0 },
    },
    timeline: [
      {
        status: String,
        note: String,
        actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const RentalRequest = mongoose.model('RentalRequest', rentalRequestSchema);
