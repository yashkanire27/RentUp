import express from 'express';
import {
  AdminLog,
  Listing,
  Promotion,
  RentalRequest,
  Report,
  User,
} from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

router.use(requireAuth, requireRole('ADMIN', 'MODERATOR'));

// GET /api/admin/overview
router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [
      totalUsers,
      verifiedUsers,
      totalListings,
      featuredListings,
      totalRentals,
      activeRentals,
      openReports,
      openDisputes,
      promotionsAgg,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isPhoneVerified: true, isEmailVerified: true }),
      Listing.countDocuments({ status: { $ne: 'REMOVED' } }),
      Listing.countDocuments({ status: 'ACTIVE', isFeatured: true }),
      RentalRequest.countDocuments(),
      RentalRequest.countDocuments({ status: 'ACTIVE' }),
      Report.countDocuments({ status: 'OPEN' }),
      RentalRequest.countDocuments({ status: 'DISPUTED' }),
      Promotion.aggregate([{ $group: { _id: null, revenue: { $sum: '$price' } } }]),
    ]);

    res.json({
      success: true,
      data: {
        totalUsers,
        verifiedUsers,
        totalListings,
        featuredListings,
        totalRentals,
        activeRentals,
        openReports,
        openDisputes,
        promotionRevenue: promotionsAgg[0]?.revenue ?? 0,
      },
    });
  })
);

router.get(
  '/users',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, data: { users: users.map((u) => u.toSafeJSON()) } });
  })
);

router.patch(
  '/users/:id/suspend',
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { isSuspended } = req.body || {};
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isSuspended: Boolean(isSuspended) },
      { new: true }
    );
    if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: isSuspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
      entityType: 'User',
      entityId: user._id.toString(),
    });
    res.json({ success: true, data: { user: user.toSafeJSON() } });
  })
);

router.get(
  '/listings',
  asyncHandler(async (_req, res) => {
    const listings = await Listing.find({ status: { $ne: 'REMOVED' } })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('category', 'name')
      .populate('owner', 'name email isPhoneVerified isEmailVerified');
    res.json({ success: true, data: { listings } });
  })
);

router.patch(
  '/listings/:id',
  asyncHandler(async (req, res) => {
    const updates = {};
    if (req.body.status && ['ACTIVE', 'PAUSED', 'REJECTED', 'REMOVED'].includes(req.body.status)) {
      updates.status = req.body.status;
    }
    if (req.body.isFeatured !== undefined) updates.isFeatured = Boolean(req.body.isFeatured);
    const listing = await Listing.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'LISTING_MODERATED',
      entityType: 'Listing',
      entityId: listing._id.toString(),
      details: updates,
    });
    res.json({ success: true, data: { listing } });
  })
);

router.get(
  '/reports',
  asyncHandler(async (_req, res) => {
    const reports = await Report.find().sort({ createdAt: -1 }).limit(100).populate('reporter', 'name email');
    res.json({ success: true, data: { reports } });
  })
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const { status, resolutionNote = '' } = req.body || {};
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      { status, resolutionNote, reviewedBy: req.user._id },
      { new: true }
    );
    if (!report) throw new ApiError(404, 'REPORT_NOT_FOUND', 'Report not found.');
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: `REPORT_${status}`,
      entityType: 'Report',
      entityId: report._id.toString(),
    });
    res.json({ success: true, data: { report } });
  })
);

router.get(
  '/disputes',
  asyncHandler(async (_req, res) => {
    const disputes = await RentalRequest.find({ status: 'DISPUTED' })
      .sort({ updatedAt: -1 })
      .populate('listing', 'title')
      .populate('owner', 'name')
      .populate('renter', 'name');
    res.json({ success: true, data: { disputes } });
  })
);

router.post(
  '/disputes/:rentalId/resolve',
  asyncHandler(async (req, res) => {
    const { approvedDeduction = 0 } = req.body || {};
    const rental = await RentalRequest.findById(req.params.rentalId);
    if (!rental) throw new ApiError(404, 'NOT_FOUND', 'Rental not found.');
    const deduction = Math.min(rental.securityDeposit, Math.max(0, Number(approvedDeduction)));
    rental.damageClaim.approvedDeduction = deduction;
    rental.damageClaim.status = 'RESOLVED';
    rental.depositRefundedAmount = rental.securityDeposit - deduction;
    rental.depositStatus = deduction > 0 ? 'PARTIAL_REFUND' : 'REFUND_INITIATED';
    rental.status = 'COMPLETED';
    rental.timeline.push({
      status: 'COMPLETED',
      note: `Dispute resolved. Deposit refund: ₹${rental.depositRefundedAmount}, deduction: ₹${deduction}.`,
      actor: req.user._id,
    });
    await rental.save();
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'DISPUTE_RESOLVED',
      entityType: 'RentalRequest',
      entityId: rental._id.toString(),
      details: { deduction, refunded: rental.depositRefundedAmount },
    });
    res.json({ success: true, data: { rental } });
  })
);

router.get(
  '/promotions',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const promotions = await Promotion.find()
      .sort({ createdAt: -1 })
      .populate('listing', 'title')
      .populate('owner', 'name');
    res.json({ success: true, data: { promotions } });
  })
);

router.get(
  '/logs',
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const logs = await AdminLog.find().sort({ createdAt: -1 }).limit(100).populate('actor', 'name role');
    res.json({ success: true, data: { logs } });
  })
);

export default router;
