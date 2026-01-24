import mongoose, { Schema } from 'mongoose';

export interface IWishlist {
  userId: string;
  productId: string;
  addedAt: Date;
  notifyOnDiscount: boolean;
  notifyOnStock: boolean;
}

const wishlistSchema = new Schema<IWishlist>(
  {
    userId: {
      type: String,
      required: true,
      ref: 'User',
      index: true,
    },
    productId: {
      type: String,
      required: true,
      ref: 'Product',
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
    notifyOnDiscount: {
      type: Boolean,
      default: true,
    },
    notifyOnStock: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to prevent duplicate wishlist items
wishlistSchema.index({ userId: 1, productId: 1 }, { unique: true });
wishlistSchema.index({ userId: 1, createdAt: -1 });

export const Wishlist = mongoose.model<IWishlist>('Wishlist', wishlistSchema);
