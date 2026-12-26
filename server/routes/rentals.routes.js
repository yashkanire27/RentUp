import crypto from 'node:crypto';
import express from 'express';
import { Listing, RentalRequest } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { notifyUser } from '../services/notificationService.js';
import { calculateCancellationFee, computeInspectionDeadline } from '../utils/listingRules.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

const REVEAL_ADDRESS_STATUSES = new Set([
  'CONFIRMED',
  'ACTIVE',
  'RETURN_PENDING',
  'INSPECTION_PENDING',
  'COMPLETED',
  'DISPUTED',
]);

// POST /api/rentals — Create rental request
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { listingId, startDate, endDate, note = '' } = req.body || {};
    const listing = await Listing.findOne({ _id: listingId, status: 'ACTIVE' })
      .populate('category')
      .populate('owner');

    if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing unavailable.');
    if (listing.owner._id.toString() === req.user._id.toString()) {
      throw new ApiError(400, 'SELF_RENTAL', 'Owners cannot rent their own listings.');
    }

    const s = new Date(startDate);
    const e = new Date(endDate);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) {
      throw new ApiError(400, 'INVALID_DATES', 'End date must be on or after start date.');
    }

    const rentalDays = Math.floor((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (rentalDays < listing.minDurationDays || rentalDays > listing.maxDurationDays) {
      throw new ApiError(
        400,
        'INVALID_DURATION',
        `Rental must be between ${listing.minDurationDays} and ${listing.maxDurationDays} days.`
      );
    }

    // Check overlap against confirmed blocked ranges
    const hasOverlap = (listing.availability.blockedRanges || []).some(
      (b) => b.startDate <= e && b.endDate >= s
    );
    if (hasOverlap) {
      throw new ApiError(409, 'DATES_UNAVAILABLE', 'Selected dates overlap an existing booking.');
    }

    const rentalAmount = listing.rentalPrice * rentalDays;
    const securityDeposit = listing.securityDeposit;
    const commissionPercent = listing.category?.commissionPercent ?? 15;
    const commissionAmount = Math.round((rentalAmount * commissionPercent) / 100);
    const ownerNetEarnings = rentalAmount - commissionAmount;

    const rental = await RentalRequest.create({
      code: `RNT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      listing: listing._id,
      renter: req.user._id,
      owner: listing.owner._id,
      startDate: s,
      endDate: e,
      rentalDays,
      rentalAmount,
      securityDeposit,
      commissionPercentSnapshot: commissionPercent,
      commissionAmount,
      ownerNetEarnings,
      totalPayable: rentalAmount + securityDeposit, // Zero renter platform fee
      note: String(note).slice(0, 300),
      status: 'REQUESTED',
      timeline: [{ status: 'REQUESTED', note: 'Rental request sent by renter.', actor: req.user._id }],
    });

    await notifyUser({
      userId: listing.owner._id,
      email: listing.owner.email,
      title: 'New Rental Request',
      body: `${req.user.name} requested "${listing.title}" (${rental.code}) for ${rentalDays} day(s).`,
      link: `/rentals/${rental._id}`,
      sendMail: true,
    });

    res.status(201).json({ success: true, data: { rental } });
  })
);

// GET /api/rentals/mine
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [asRenter, asOwner] = await Promise.all([
      RentalRequest.find({ renter: req.user._id })
        .sort({ createdAt: -1 })
        .populate('listing', 'title images location rentalPrice securityDeposit')
        .populate('owner', 'name isPhoneVerified isEmailVerified'),
      RentalRequest.find({ owner: req.user._id })
        .sort({ createdAt: -1 })
        .populate('listing', 'title images location rentalPrice securityDeposit')
        .populate('renter', 'name isPhoneVerified isEmailVerified'),
    ]);
    res.json({ success: true, data: { asRenter, asOwner } });
  })
);

// GET /api/rentals/:id
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id)
      .populate('listing')
      .populate('owner', 'name profileImage isPhoneVerified isEmailVerified ratingAvg')
      .populate('renter', 'name profileImage isPhoneVerified isEmailVerified ratingAvg');

    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    const isOwner = rental.owner._id.toString() === req.user._id.toString();
    const isRenter = rental.renter._id.toString() === req.user._id.toString();
    if (!isOwner && !isRenter && req.user.role !== 'ADMIN' && req.user.role !== 'MODERATOR') {
      throw new ApiError(403, 'FORBIDDEN', 'Not authorized to view this rental.');
    }

    const obj = rental.toObject();
    const canReveal = isOwner || req.user.role === 'ADMIN' || REVEAL_ADDRESS_STATUSES.has(obj.status);
    if (!canReveal && obj.listing?.location) {
      delete obj.listing.location.pickupAddress;
    }

    res.json({ success: true, data: { rental: obj, pickupAddressUnlocked: canReveal } });
  })
);

// POST /api/rentals/:id/accept
router.post(
  '/:id/accept',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the owner can accept.');
    }
    if (rental.status !== 'REQUESTED') {
      throw new ApiError(400, 'INVALID_STATUS', `Cannot accept rental in status ${rental.status}.`);
    }
    rental.status = 'ACCEPTED';
    rental.timeline.push({ status: 'ACCEPTED', note: 'Owner accepted request.', actor: req.user._id });
    await rental.save();
    await notifyUser({
      userId: rental.renter,
      title: 'Rental Request Accepted',
      body: `Your request ${rental.code} was accepted! Confirm payment in sandbox mode.`,
      link: `/rentals/${rental._id}`,
    });
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/reject
router.post(
  '/:id/reject',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the owner can reject.');
    }
    if (rental.status !== 'REQUESTED') {
      throw new ApiError(400, 'INVALID_STATUS', 'Only requested rentals can be rejected.');
    }
    rental.status = 'REJECTED';
    rental.timeline.push({ status: 'REJECTED', note: req.body?.reason || 'Owner declined request.', actor: req.user._id });
    await rental.save();
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/confirm-payment — Sandbox UPI-first confirmation (locks dates & unlocks address)
router.post(
  '/:id/confirm-payment',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.renter.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the renter can confirm payment.');
    }
    if (rental.status !== 'ACCEPTED') {
      throw new ApiError(400, 'INVALID_STATUS', 'Rental must be ACCEPTED before payment confirmation.');
    }

    // Lock dates atomically on Listing
    const updatedListing = await Listing.findOneAndUpdate(
      {
        _id: rental.listing,
        'availability.blockedRanges': {
          $not: { $elemMatch: { startDate: { $lte: rental.endDate }, endDate: { $gte: rental.startDate } } },
        },
      },
      {
        $push: {
          'availability.blockedRanges': {
            startDate: rental.startDate,
            endDate: rental.endDate,
            rentalId: rental._id,
          },
        },
      },
      { new: true }
    );
    if (!updatedListing) {
      throw new ApiError(409, 'DATES_TAKEN', 'Dates were just booked by another user.');
    }

    rental.status = 'CONFIRMED';
    rental.depositStatus = 'HELD';
    rental.timeline.push({
      status: 'CONFIRMED',
      note: 'Sandbox UPI payment confirmed. Exact pickup address unlocked.',
      actor: req.user._id,
    });
    await rental.save();
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/handover
router.post(
  '/:id/handover',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.owner.toString() !== req.user._id.toString() && rental.renter.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Not authorized.');
    }
    if (rental.status !== 'CONFIRMED') {
      throw new ApiError(400, 'INVALID_STATUS', 'Rental must be CONFIRMED for handover.');
    }
    rental.status = 'ACTIVE';
    rental.handoverAt = new Date();
    rental.handoverNotes = req.body?.notes || '';
    rental.timeline.push({ status: 'ACTIVE', note: 'Item handed over.', actor: req.user._id });
    await rental.save();
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/return
router.post(
  '/:id/return',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    const isOwner = rental.owner.toString() === req.user._id.toString();
    const isRenter = rental.renter.toString() === req.user._id.toString();
    if (!isOwner && !isRenter) throw new ApiError(403, 'FORBIDDEN', 'Not authorized.');
    if (rental.status !== 'ACTIVE' && rental.status !== 'RETURN_PENDING') {
      throw new ApiError(400, 'INVALID_STATUS', 'Rental must be ACTIVE to confirm return.');
    }

    if (isOwner) {
      const now = new Date();
      rental.status = 'INSPECTION_PENDING';
      rental.returnedAt = now;
      rental.inspectionDeadlineAt = computeInspectionDeadline(now);
      rental.depositStatus = 'INSPECTION_PENDING';
      rental.returnNotes = req.body?.notes || '';
      rental.timeline.push({
        status: 'INSPECTION_PENDING',
        note: 'Owner confirmed return. 12-hour inspection countdown started.',
        actor: req.user._id,
      });
    } else {
      rental.status = 'RETURN_PENDING';
      rental.returnNotes = req.body?.notes || '';
      rental.timeline.push({ status: 'RETURN_PENDING', note: 'Renter marked item returned.', actor: req.user._id });
    }
    await rental.save();
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/damage-claim
router.post(
  '/:id/damage-claim',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the owner can file a damage claim.');
    }
    if (rental.status !== 'INSPECTION_PENDING') {
      throw new ApiError(400, 'INVALID_STATUS', 'Claims are only allowed during INSPECTION_PENDING.');
    }
    if (rental.inspectionDeadlineAt && Date.now() > rental.inspectionDeadlineAt.getTime()) {
      throw new ApiError(400, 'WINDOW_EXPIRED', 'The 12-hour inspection window has expired.');
    }
    const { amount, description } = req.body || {};
    if (!amount || amount <= 0 || amount > rental.securityDeposit || !description) {
      throw new ApiError(400, 'INVALID_CLAIM', 'Provide description and valid amount <= security deposit.');
    }

    rental.status = 'DISPUTED';
    rental.depositStatus = 'CLAIM_OPEN';
    rental.damageClaim = { amount: Number(amount), description, evidenceUrls: [], status: 'OPEN', approvedDeduction: 0 };
    rental.timeline.push({ status: 'DISPUTED', note: `Damage claim opened (₹${amount}).`, actor: req.user._id });
    await rental.save();
    res.json({ success: true, data: { rental } });
  })
);

// POST /api/rentals/:id/cancel
router.post(
  '/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rental = await RentalRequest.findById(req.params.id);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    const isOwner = rental.owner.toString() === req.user._id.toString();
    const isRenter = rental.renter.toString() === req.user._id.toString();
    if (!isOwner && !isRenter) throw new ApiError(403, 'FORBIDDEN', 'Not authorized.');
    if (!['REQUESTED', 'ACCEPTED', 'CONFIRMED'].includes(rental.status)) {
      throw new ApiError(400, 'CANNOT_CANCEL', 'Rental cannot be cancelled after handover.');
    }

    const calc = calculateCancellationFee({
      rentalAmount: rental.rentalAmount,
      securityDeposit: rental.securityDeposit,
      startDate: rental.startDate,
      cancelledAt: new Date(),
      byOwner: isOwner,
    });

    rental.status = 'CANCELLED';
    rental.cancellationFee = calc.feeAmount;
    rental.depositStatus = 'REFUND_INITIATED';
    rental.depositRefundedAmount = calc.depositRefund;
    rental.timeline.push({
      status: 'CANCELLED',
      note: `Cancelled (${calc.chargePercent}% rental fee, 100% deposit refund).`,
      actor: req.user._id,
    });
    await rental.save();

    await Listing.updateOne(
      { _id: rental.listing },
      { $pull: { 'availability.blockedRanges': { rentalId: rental._id } } }
    );

    res.json({ success: true, data: { rental, cancellation: calc } });
  })
);

export default router;
