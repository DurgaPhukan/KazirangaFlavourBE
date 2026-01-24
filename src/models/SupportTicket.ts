import mongoose, { Schema } from 'mongoose';
import { nanoid } from 'nanoid';

export interface ISupportTicket {
  ticketId: string;
  userId: string;
  orderId?: string;
  subject: string;
  category: 'order' | 'product' | 'payment' | 'delivery' | 'return' | 'other';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  messages: {
    sender: string;
    senderRole: 'customer' | 'vendor' | 'admin' | 'support';
    message: string;
    attachments?: string[];
    timestamp: Date;
  }[];
  assignedTo?: string;
  resolvedAt?: Date;
  closedAt?: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketId: {
      type: String,
      unique: true,
      default: () => `TKT-${nanoid(10).toUpperCase()}`,
    },
    userId: {
      type: String,
      required: true,
      ref: 'User',
      index: true,
    },
    orderId: {
      type: String,
      ref: 'Order',
    },
    subject: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: ['order', 'product', 'payment', 'delivery', 'return', 'other'],
      required: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed'],
      default: 'open',
    },
    messages: [
      {
        sender: {
          type: String,
          ref: 'User',
          required: true,
        },
        senderRole: {
          type: String,
          enum: ['customer', 'vendor', 'admin', 'support'],
          required: true,
        },
        message: {
          type: String,
          required: true,
        },
        attachments: [String],
        timestamp: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    assignedTo: {
      type: String,
      ref: 'User',
    },
    resolvedAt: Date,
    closedAt: Date,
  },
  {
    timestamps: true,
  }
);

// Indexes
supportTicketSchema.index({ ticketId: 1 });
supportTicketSchema.index({ userId: 1, status: 1 });
supportTicketSchema.index({ status: 1, priority: 1 });
supportTicketSchema.index({ createdAt: -1 });

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
