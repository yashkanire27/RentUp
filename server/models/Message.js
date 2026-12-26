import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, maxlength: 2000 },
    moderationAction: { type: String, enum: ['ALLOW', 'FLAG', 'BLOCK'], default: 'ALLOW' },
    riskScore: { type: Number, default: 0 },
    flaggedReasons: [{ type: String }],
    isRedacted: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Message = mongoose.model('Message', messageSchema);
