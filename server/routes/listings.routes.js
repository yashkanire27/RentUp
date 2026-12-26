import express from 'express';
import { Category, Listing, Review } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireBothVerified } from '../middleware/auth.js';
import { uploadImagesMiddleware } from '../middleware/upload.js';
import { uploadListingImage } from '../services/storageService.js';
import { assertListingRules } from '../utils/listingRules.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

function stripPrivateAddress(listing) {
  const obj = typeof listing.toObject === 'function' ? listing.toObject() : { ...listing };
  if (obj.location) {
    obj.location = { city: obj.location.city, area: obj.location.area };
  }
  return obj;
}

// GET /api/listings — Public search & faceted filtering (browse without login!)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const {
      q,
      category,
      city,
      minPrice,
      maxPrice,
      featured,
      available,
      startDate,
      endDate,
      sort = 'relevance',
      page = '1',
      limit = '24',
    } = req.query;

    const filter = { status: 'ACTIVE' };

    if (city) filter['location.city'] = new RegExp(`^${String(city).trim()}$`, 'i');
    if (featured === 'true') filter.isFeatured = true;
    if (available === 'true') filter['availability.isAvailable'] = true;

    if (category) {
      const catDoc = await Category.findOne({ slug: String(category).trim() });
      if (catDoc) filter.category = catDoc._id;
      else return res.json({ success: true, data: { items: [], total: 0 } });
    }

    if (minPrice || maxPrice) {
      filter.rentalPrice = {};
      if (minPrice) filter.rentalPrice.$gte = Number(minPrice);
      if (maxPrice) filter.rentalPrice.$lte = Number(maxPrice);
    }

    if (q && String(q).trim()) {
      const rx = new RegExp(String(q).trim(), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { subcategory: rx }, { 'location.area': rx }];
    }

    if (startDate && endDate) {
      const s = new Date(startDate);
      const e = new Date(endDate);
      filter['availability.blockedRanges'] = {
        $not: { $elemMatch: { startDate: { $lte: e }, endDate: { $gte: s } } },
      };
    }

    let sortObj = { isFeatured: -1, createdAt: -1 };
    if (sort === 'price_asc') sortObj = { rentalPrice: 1 };
    else if (sort === 'price_desc') sortObj = { rentalPrice: -1 };
    else if (sort === 'newest') sortObj = { createdAt: -1 };

    const pg = Math.max(1, Number(page) || 1);
    const lim = Math.min(50, Math.max(1, Number(limit) || 24));

    const [total, rows] = await Promise.all([
      Listing.countDocuments(filter),
      Listing.find(filter)
        .sort(sortObj)
        .skip((pg - 1) * lim)
        .limit(lim)
        .populate('category', 'name slug icon')
        .populate('owner', 'name profileImage city isPhoneVerified isEmailVerified ratingAvg ratingCount createdAt'),
    ]);

    res.json({
      success: true,
      data: {
        items: rows.map(stripPrivateAddress),
        total,
        page: pg,
        limit: lim,
      },
    });
  })
);

// GET /api/listings/mine — Authenticated owner listings
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const listings = await Listing.find({ owner: req.user._id, status: { $ne: 'REMOVED' } })
      .sort({ createdAt: -1 })
      .populate('category', 'name slug');
    res.json({ success: true, data: { listings } });
  })
);

// POST /api/listings/upload-images — Upload up to 6 listing images (Cloudinary or local dev fallback)
router.post(
  '/upload-images',
  requireAuth,
  uploadImagesMiddleware.array('images', 6),
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length) throw new ApiError(400, 'FILES_REQUIRED', 'Please select at least one image.');
    const urls = await Promise.all(files.map((f) => uploadListingImage(f)));
    res.json({ success: true, data: { urls } });
  })
);

// GET /api/listings/:id — Public listing detail (strips private pickup address)
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const listing = await Listing.findOne({ _id: req.params.id, status: { $ne: 'REMOVED' } })
      .populate('category', 'name slug icon restrictionNote commissionPercent')
      .populate('owner', 'name profileImage city bio isPhoneVerified isEmailVerified ratingAvg ratingCount createdAt');

    if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');

    // Increment views asynchronously
    Listing.updateOne({ _id: listing._id }, { $inc: { viewsCount: 1 } }).catch(() => {});

    const reviews = await Review.find({ listing: listing._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('reviewer', 'name profileImage');

    res.json({
      success: true,
      data: { listing: stripPrivateAddress(listing), reviews },
    });
  })
);

// POST /api/listings — Create listing (REQUIRES Phone Verified + Email Verified; NO Aadhaar/PAN!)
router.post(
  '/',
  requireAuth,
  requireBothVerified,
  asyncHandler(async (req, res) => {
    const {
      title,
      description,
      categoryId,
      subcategory,
      images,
      city,
      area,
      pickupAddress,
      condition,
      replacementValue,
      rentalPrice,
      rentalPriceUnit,
      securityDeposit,
      minDurationDays,
      maxDurationDays,
      includedAccessories,
    } = req.body || {};

    const cat = await Category.findById(categoryId);
    if (!cat || !cat.isActive) throw new ApiError(400, 'INVALID_CATEGORY', 'Selected category is invalid.');

    assertListingRules({
      title,
      description,
      categorySlug: cat.slug,
      replacementValue: Number(replacementValue),
      rentalPrice: Number(rentalPrice),
      securityDeposit: Number(securityDeposit),
    });

    const listing = await Listing.create({
      owner: req.user._id,
      title: String(title).trim(),
      description: String(description).trim(),
      category: cat._id,
      subcategory: String(subcategory || '').trim(),
      images: Array.isArray(images) ? images : [],
      location: {
        city: String(city || req.user.city || 'Mumbai').trim(),
        area: String(area || '').trim(),
        pickupAddress: String(pickupAddress || '').trim(),
      },
      condition: condition || 'EXCELLENT',
      replacementValue: Number(replacementValue),
      rentalPrice: Number(rentalPrice),
      rentalPriceUnit: rentalPriceUnit || 'DAY',
      securityDeposit: Number(securityDeposit),
      minDurationDays: Number(minDurationDays || 1),
      maxDurationDays: Number(maxDurationDays || 14),
      includedAccessories: Array.isArray(includedAccessories) ? includedAccessories : [],
      status: 'ACTIVE',
    });

    res.status(201).json({ success: true, data: { listing } });
  })
);

// PATCH /api/listings/:id — Owner edits listing (re-enforces ₹15,000 cap & non-zero deposit)
router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const listing = await Listing.findById(req.params.id).populate('category');
    if (!listing || listing.status === 'REMOVED') {
      throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    }
    if (listing.owner.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'You can only edit your own listings.');
    }

    const nextRep = req.body.replacementValue !== undefined ? Number(req.body.replacementValue) : listing.replacementValue;
    const nextPrice = req.body.rentalPrice !== undefined ? Number(req.body.rentalPrice) : listing.rentalPrice;
    const nextDep = req.body.securityDeposit !== undefined ? Number(req.body.securityDeposit) : listing.securityDeposit;

    assertListingRules({
      title: req.body.title ?? listing.title,
      description: req.body.description ?? listing.description,
      categorySlug: listing.category.slug,
      replacementValue: nextRep,
      rentalPrice: nextPrice,
      securityDeposit: nextDep,
    });

    const editable = ['title', 'description', 'subcategory', 'images', 'condition', 'rentalPriceUnit', 'minDurationDays', 'maxDurationDays', 'includedAccessories', 'status'];
    for (const k of editable) {
      if (req.body[k] !== undefined) listing[k] = req.body[k];
    }
    listing.replacementValue = nextRep;
    listing.rentalPrice = nextPrice;
    listing.securityDeposit = nextDep;
    if (req.body.city) listing.location.city = req.body.city;
    if (req.body.area) listing.location.area = req.body.area;
    if (req.body.pickupAddress !== undefined) listing.location.pickupAddress = req.body.pickupAddress;
    if (req.body.isAvailable !== undefined) listing.availability.isAvailable = Boolean(req.body.isAvailable);

    await listing.save();
    res.json({ success: true, data: { listing } });
  })
);

// DELETE /api/listings/:id
router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const listing = await Listing.findById(req.params.id);
    if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    if (listing.owner.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'Not authorized.');
    }
    listing.status = 'REMOVED';
    await listing.save();
    res.json({ success: true, data: { removed: true } });
  })
);

export default router;
