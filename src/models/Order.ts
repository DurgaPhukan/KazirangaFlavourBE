import mongoose, { Schema } from 'mongoose';
import { nanoid } from 'nanoid';
import type { IOrder } from '../types/index.js';

const addressSchema = new Schema({
  name: String,
  addressLine1: { type: String, required: true },
  addressLine2: String,
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
  country: { type: String, required: true, default: 'India' },
  type: { type: String, enum: ['home', 'office', 'other'], default: 'home' },
});

const orderItemSchema = new Schema({
  productId: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'Product',
  },
  vendorId: {
    type: Schema.Types.ObjectId,
    required: true,
    ref: 'Vendor',
  },
  name: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
    min: 0,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  image: String,
});

const statusEventSchema = new Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    note: String,
    byRole: { type: String, enum: ['customer', 'vendor', 'admin', 'system'], default: 'system' },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderId: {
      type: String,
      default: () => `ORD-${nanoid(10).toUpperCase()}`,
    },
    customerId: {
      type: String,
      required: true,
      ref: 'User',
    },
    // One checkout becomes one order ("parcel") per seller. Parcels of the same checkout share checkoutId.
    checkoutId: { type: String, index: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor' },
    parcelIndex: { type: Number, default: 1 },
    parcelCount: { type: Number, default: 1 },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: function (v: any[]) {
          return v && v.length > 0;
        },
        message: 'Order must have at least one item',
      },
    },
    shippingAddress: {
      type: addressSchema,
      required: true,
    },
    billingAddress: {
      type: addressSchema,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['card', 'upi', 'netbanking', 'wallet', 'cod'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed', 'refunded', 'cod'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'],
      default: 'pending',
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    finalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    notes: String,
    trackingNumber: String,
    courier: String,
    statusHistory: { type: [statusEventSchema], default: [] },
    estimatedDelivery: Date,
    deliveredAt: Date,
    cancelledAt: Date,
  },
  {
    timestamps: true,
  }
);

// Indexes
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ orderId: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ 'items.vendorId': 1 });

export const Order = mongoose.model<IOrder>('Order', orderSchema);
