import express from 'express';
import { Conversation, Listing, Message } from '../models/index.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { requireAuth } from '../middleware/auth.js';
import { analyzeMessageForBypass } from '../utils/antiBypass.js';
import { ApiError } from '../utils/apiError.js';

const router = express.Router();

export function createMessagesRouter(getIo) {
  // POST /api/messages/conversations — Start or get conversation
  router.post(
    '/conversations',
    requireAuth,
    asyncHandler(async (req, res) => {
      const { listingId } = req.body || {};
      const listing = await Listing.findById(listingId);
      if (!listing) throw new ApiError(404, 'LISTING_NOT_FOUND', 'Listing not found.');
      if (listing.owner.toString() === req.user._id.toString()) {
        throw new ApiError(400, 'SELF_CHAT', 'You cannot message yourself.');
      }

      const conversation = await Conversation.findOneAndUpdate(
        { listing: listing._id, renter: req.user._id, owner: listing.owner },
        { $setOnInsert: { listing: listing._id, renter: req.user._id, owner: listing.owner } },
        { new: true, upsert: true }
      ).populate('listing', 'title images location');

      res.status(201).json({ success: true, data: { conversation } });
    })
  );

  // GET /api/messages/conversations
  router.get(
    '/conversations',
    requireAuth,
    asyncHandler(async (req, res) => {
      const conversations = await Conversation.find({
        $or: [{ renter: req.user._id }, { owner: req.user._id }],
      })
        .sort({ lastMessageAt: -1 })
        .populate('listing', 'title images location')
        .populate('renter', 'name profileImage')
        .populate('owner', 'name profileImage');

      res.json({ success: true, data: { conversations } });
    })
  );

  // GET /api/messages/:conversationId
  router.get(
    '/:conversationId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const conv = await Conversation.findById(req.params.conversationId);
      if (!conv) throw new ApiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
      const isPart =
        conv.renter.toString() === req.user._id.toString() ||
        conv.owner.toString() === req.user._id.toString();
      if (!isPart) throw new ApiError(403, 'FORBIDDEN', 'Unauthorized conversation.');

      const messages = await Message.find({ conversation: conv._id }).sort({ createdAt: 1 }).limit(200);
      await Message.updateMany(
        { conversation: conv._id, sender: { $ne: req.user._id }, readAt: null },
        { $set: { readAt: new Date() } }
      );
      res.json({ success: true, data: { messages } });
    })
  );

  // POST /api/messages/:conversationId
  router.post(
    '/:conversationId',
    requireAuth,
    asyncHandler(async (req, res) => {
      const conv = await Conversation.findById(req.params.conversationId);
      if (!conv) throw new ApiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
      const isPart =
        conv.renter.toString() === req.user._id.toString() ||
        conv.owner.toString() === req.user._id.toString();
      if (!isPart) throw new ApiError(403, 'FORBIDDEN', 'Unauthorized conversation.');

      const body = String(req.body?.body || '').trim();
      if (!body) throw new ApiError(400, 'EMPTY_MESSAGE', 'Message cannot be empty.');

      const analysis = analyzeMessageForBypass(body);
      const isBlocked = analysis.moderationAction === 'BLOCK';

      const message = await Message.create({
        conversation: conv._id,
        sender: req.user._id,
        body: isBlocked
          ? '[Message removed: sharing phone numbers, emails, UPI IDs or external payment info is not allowed.]'
          : body,
        moderationAction: analysis.moderationAction,
        riskScore: analysis.riskScore,
        flaggedReasons: analysis.reasons,
        isRedacted: isBlocked,
      });

      conv.lastMessageText = message.body.slice(0, 100);
      conv.lastMessageAt = new Date();
      await conv.save();

      if (isBlocked) {
        throw new ApiError(
          400,
          'MESSAGE_BLOCKED',
          'For your safety, sharing phone numbers, emails, UPI handles, or direct payment links is not permitted inside chat.',
          analysis.reasons
        );
      }

      const io = getIo?.();
      io?.of('/chat').to(`conv:${conv._id}`).emit('message:new', message);

      res.status(201).json({
        success: true,
        data: {
          message,
          warning:
            analysis.moderationAction === 'FLAG'
              ? 'Keep all bookings and payments inside RentUp for deposit protection.'
              : null,
        },
      });
    })
  );

  return router;
}
