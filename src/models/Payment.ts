import mongoose, { Schema } from 'mongoose';
import { nanoid } from 'nanoid';

export interface IPayment {
  paymentId: string;
  orderId: string;
  customerId: string;
  amount: number;
  currency: string;
  paymentMethod: 'credit_card' | 'debit_card' | 'upi' | 'net_banking' | 'wallet' | 'cod';
  paymentStatus: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded' | 'cancelled';
  transactionId?: string;
  paymentGateway?: string;
  paymentDetails?: {
    cardLast4?: string;
    cardType?: string;
    upiId?: string;
    bankName?: string;
    walletName?: string;
  };
  refundAmount?: number;
  refundReason?: string;
  refundedAt?: Date;
  paidAt?: Date;
  failureReason?: string;
  metadata?: Record<string, any>;
}

const paymentSchema = new Schema<IPayment>(
  {
    paymentId: {
      type: String,
      unique: true,
      default: () => `PAY-${nanoid(12).toUpperCase()}`,
    },
    orderId: {
      type: String,
      required: true,
      ref: 'Order',
    },
    customerId: {
      type: String,
      required: true,
      ref: 'User',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    paymentMethod: {
      type: String,
      enum: ['credit_card', 'debit_card', 'upi', 'net_banking', 'wallet', 'cod'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled'],
      default: 'pending',
    },
    transactionId: String,
    paymentGateway: String,
    paymentDetails: {
      cardLast4: String,
      cardType: String,
      upiId: String,
      bankName: String,
      walletName: String,
    },
    refundAmount: {
      type: Number,
      min: 0,
    },
    refundReason: String,
    refundedAt: Date,
    paidAt: Date,
    failureReason: String,
    metadata: Schema.Types.Mixed,
  },
  {
    timestamps: true,
  }
);

// Indexes
paymentSchema.index({ paymentId: 1 });
paymentSchema.index({ orderId: 1 });
paymentSchema.index({ customerId: 1 });
paymentSchema.index({ paymentStatus: 1 });
paymentSchema.index({ createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
