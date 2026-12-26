import express from 'express';
import { Listing, User } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadImagesMiddleware } from '../middleware/upload.js';
import { uploadListingImage } from '../services/storageService.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

// GET /api/users/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: { user: req.user.toSafeJSON() } });
  })
);

// PATCH /api/users/me
router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, city, bio, profileImage } = req.body || {};
    if (name !== undefined && String(name).trim().length >= 2) req.user.name = String(name).trim();
    if (city !== undefined) req.user.city = String(city).trim();
    if (bio !== undefined) req.user.bio = String(bio).slice(0, 300);
    if (profileImage !== undefined) req.user.profileImage = String(profileImage);
    await req.user.save();
    res.json({ success: true, data: { user: req.user.toSafeJSON() } });
  })
);

// POST /api/users/me/avatar
router.post(
  '/me/avatar',
  requireAuth,
  uploadImagesMiddleware.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, 'IMAGE_REQUIRED', 'Please attach an image file.');
    const url = await uploadListingImage(req.file);
    req.user.profileImage = url;
    await req.user.save();
    res.json({ success: true, data: { profileImage: url, user: req.user.toSafeJSON() } });
  })
);

// GET /api/users/me/saved
router.get(
  '/me/saved',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).populate({
      path: 'savedListings',
      match: { status: 'ACTIVE' },
      populate: [
        { path: 'category', select: 'name slug icon' },
        { path: 'owner', select: 'name isPhoneVerified isEmailVerified ratingAvg ratingCount profileImage' },
      ],
    });
    const items = (user?.savedListings || []).map((l) => {
      const obj = l.toObject();
      if (obj.location) delete obj.location.pickupAddress;
      return obj;
    });
    res.json({ success: true, data: { items } });
  })
);

// POST /api/users/me/saved/:listingId
router.post(
  '/me/saved/:listingId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const exists = await Listing.exists({ _id: req.params.listingId, status: 'ACTIVE' });
    if (!exists) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    await User.updateOne({ _id: req.user._id }, { $addToSet: { savedListings: req.params.listingId } });
    res.json({ success: true, data: { saved: true } });
  })
);

// DELETE /api/users/me/saved/:listingId
router.delete(
  '/me/saved/:listingId',
  requireAuth,
  asyncHandler(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $pull: { savedListings: req.params.listingId } });
    res.json({ success: true, data: { saved: false } });
  })
);

// POST /api/users/:id/block
router.post(
  '/:id/block',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user._id.toString()) {
      throw new ApiError(400, 'CANNOT_BLOCK_SELF', 'You cannot block yourself.');
    }
    await User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: req.params.id } });
    res.json({ success: true, data: { blocked: true } });
  })
);

export default router;
