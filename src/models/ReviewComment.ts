import mongoose, { Schema } from 'mongoose';

const reviewCommentSchema = new Schema(
  {
    reviewId: { type: String, required: true, index: true },
    productId: { type: String, required: true },
    userId: { type: String, required: true, ref: 'User' },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

reviewCommentSchema.index({ reviewId: 1, createdAt: 1 });

export const ReviewComment = mongoose.model('ReviewComment', reviewCommentSchema);
