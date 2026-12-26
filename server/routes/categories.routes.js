import express from 'express';
import { AdminLog, Category } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    res.json({ success: true, data: { categories } });
  })
);

router.post(
  '/',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { name, slug, description, icon, subcategories, commissionPercent, restrictionNote } = req.body || {};
    if (!name || !slug) throw new ApiError(400, 'INVALID_CATEGORY', 'Name and slug are required.');
    const category = await Category.create({
      name: String(name).trim(),
      slug: String(slug).trim().toLowerCase(),
      description: description || '',
      icon: icon || 'Package',
      subcategories: Array.isArray(subcategories) ? subcategories : [],
      commissionPercent: Number(commissionPercent ?? 15),
      restrictionNote: restrictionNote || '',
    });
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: category._id.toString(),
      details: { name: category.name },
    });
    res.status(201).json({ success: true, data: { category } });
  })
);

router.patch(
  '/:id',
  requireAuth,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
    await AdminLog.create({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: category._id.toString(),
    });
    res.json({ success: true, data: { category } });
  })
);

export default router;
