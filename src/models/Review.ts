import mongoose, { Schema } from 'mongoose';
import type { IReview } from '../types/index.js';

const reviewSchema = new Schema<IReview>(
  {
    productId: {
      type: String,
      required: true,
      ref: 'Product',
    },
    userId: {
      type: String,
      required: true,
      ref: 'User',
    },
    orderId: {
      type: String,
      required: true,
      ref: 'Order',
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    comment: {
      type: String,
      required: true,
    },
    images: [String],
    helpful: {
      type: Number,
      default: 0,
    },
    notHelpful: {
      type: Number,
      default: 0,
    },
    isVerifiedPurchase: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
reviewSchema.index({ productId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1 });
reviewSchema.index({ rating: -1 });

// Compound index to ensure one review per user per product per order
reviewSchema.index({ productId: 1, userId: 1, orderId: 1 }, { unique: true });

export const Review = mongoose.model<IReview>('Review', reviewSchema);
