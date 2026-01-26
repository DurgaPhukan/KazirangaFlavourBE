import mongoose, { Schema } from 'mongoose';
import type { IVendor } from '../types/index.js';

const vendorSchema = new Schema<IVendor>(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      ref: 'User',
    },
    shopName: {
      type: String,
      required: true,
      trim: true,
    },
    shopDescription: {
      type: String,
      default: '',
    },
    shopImage: String,
    shopLogo: String,
    bankDetails: {
      accountHolderName: String,
      accountNumber: String,
      bankName: String,
      ifscCode: String,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    verificationDocuments: [String],
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
    },
    totalProducts: {
      type: Number,
      default: 0,
    },
    totalSales: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const Vendor = mongoose.model<IVendor>('Vendor', vendorSchema);
