import express from 'express';
import { Listing, Notification, Promotion, RentalRequest, Report, Review } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ApiError } from '../utils/apiError.js';

export const notificationsRouter = express.Router();
notificationsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, data: { notifications } });
  })
);
notificationsRouter.post(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { isRead: true } });
    res.json({ success: true, data: { read: true } });
  })
);

export const reviewsRouter = express.Router();
reviewsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { rentalId, rating, comment = '' } = req.body || {};
    const rental = await RentalRequest.findById(rentalId);
    if (!rental) throw new ApiError(404, 'RENTAL_NOT_FOUND', 'Rental not found.');
    if (rental.status !== 'COMPLETED') {
      throw new ApiError(400, 'REVIEW_NOT_ALLOWED', 'Reviews are allowed only after COMPLETED rentals.');
    }
    const isRenter = rental.renter.toString() === req.user._id.toString();
    const isOwner = rental.owner.toString() === req.user._id.toString();
    if (!isRenter && !isOwner) throw new ApiError(403, 'FORBIDDEN', 'Not a participant.');

    const review = await Review.create({
      rental: rental._id,
      listing: isRenter ? rental.listing : null,
      reviewer: req.user._id,
      reviewee: isRenter ? rental.owner : rental.renter,
      rating: Number(rating),
      comment: String(comment).slice(0, 600),
    });

    if (isRenter) {
      const agg = await Review.aggregate([
        { $match: { listing: rental.listing } },
        { $group: { _id: '$listing', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]);
      if (agg[0]) {
        await Listing.updateOne(
          { _id: rental.listing },
          { $set: { ratingAvg: Number(agg[0].avg.toFixed(2)), ratingCount: agg[0].count } }
        );
      }
    }

    res.status(201).json({ success: true, data: { review } });
  })
);

export const reportsRouter = express.Router();
reportsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId, reason } = req.body || {};
    if (!['LISTING', 'USER', 'MESSAGE'].includes(targetType) || !targetId || !reason) {
      throw new ApiError(400, 'INVALID_REPORT', 'targetType, targetId, and reason are required.');
    }
    const report = await Report.create({
      reporter: req.user._id,
      targetType,
      targetId,
      reason: String(reason).slice(0, 500),
    });
    res.status(201).json({ success: true, data: { report } });
  })
);

const PROMO_PRICES = {
  FEATURED: { 3: 99, 7: 199, 15: 349 },
  HOMEPAGE: { 3: 199, 7: 399, 15: 699 },
  CATEGORY: { 3: 79, 7: 149, 15: 269 },
  CITY: { 3: 129, 7: 249, 15: 429 },
};

export const promotionsRouter = express.Router();
promotionsRouter.get('/packages', (_req, res) => {
  res.json({ success: true, data: { pricing: PROMO_PRICES } });
});
promotionsRouter.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const promotions = await Promotion.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .populate('listing', 'title images');
    res.json({ success: true, data: { promotions } });
  })
);
promotionsRouter.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { listingId, type = 'FEATURED', durationDays = 7 } = req.body || {};
    const listing = await Listing.findById(listingId);
    if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    if (listing.owner.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the owner can promote this listing.');
    }
    if (listing.status !== 'ACTIVE') {
      throw new ApiError(400, 'NOT_ELIGIBLE', 'Only ACTIVE listings can be boosted.');
    }
    const price = PROMO_PRICES[type]?.[Number(durationDays)];
    if (!price) throw new ApiError(400, 'INVALID_PACKAGE', 'Invalid promotion type or duration.');

    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + Number(durationDays) * 24 * 60 * 60 * 1000);
    const promotion = await Promotion.create({
      listing: listing._id,
      owner: req.user._id,
      type,
      durationDays: Number(durationDays),
      price,
      startsAt,
      endsAt,
      status: 'ACTIVE',
    });

    listing.isFeatured = true;
    listing.featuredUntil = endsAt;
    await listing.save();

    res.status(201).json({ success: true, data: { promotion } });
  })
);
promotionsRouter.patch(
  '/:id/cancel',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const promo = await Promotion.findByIdAndUpdate(req.params.id, { status: 'CANCELLED' }, { new: true });
    if (!promo) throw new ApiError(404, 'NOT_FOUND', 'Promotion not found.');
    res.json({ success: true, data: { promotion: promo } });
  })
);
