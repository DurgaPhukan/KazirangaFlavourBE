import { Product, User, Vendor } from '../models/index.js';
import { emailOrderStatus } from './emails.js';
import { notifyOrderStatusUpdate } from '../utils/notificationHelper.js';
import { emitTo } from './events.js';

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned';

/** Allowed next steps for every status. */
export const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'returned'],
  out_for_delivery: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export class TransitionError extends Error {}

const DEFAULT_NOTE: Partial<Record<OrderStatus, string>> = {
  pending: 'Order placed',
  confirmed: 'Seller confirmed your order',
  processing: 'Your order is being packed',
  shipped: 'Your order has left our warehouse',
  out_for_delivery: 'Your order is out for delivery',
  delivered: 'Your order was delivered',
  cancelled: 'Order cancelled',
  returned: 'Order returned',
};

/** Who should hear about this order live: its customer, each seller involved, and all admins. */
export const audienceFor = async (order: any) => {
  const vendorIds = [...new Set(order.items.map((i: any) => String(i.vendorId)))];
  const vendors = await Vendor.find({ _id: { $in: vendorIds } }).select('userId').lean();
  return [String(order.customerId?._id ?? order.customerId), ...vendors.map((v: any) => String(v.userId))];
};

export const announce = async (order: any, type: 'order:new' | 'order:updated', message?: string) => {
  try {
    emitTo(
      { type, orderId: String(order._id), orderNumber: order.orderId, status: order.status, message: message ?? DEFAULT_NOTE[order.status as OrderStatus] },
      await audienceFor(order)
    );
  } catch (err) {
    console.error('Live event failed:', err);
  }
};

export interface TransitionOptions {
  byRole: 'customer' | 'vendor' | 'admin';
  note?: string;
  trackingNumber?: string;
  courier?: string;
  estimatedDelivery?: string | Date;
}

/** The ONLY place order status changes. Validates the move, keeps history, restores stock, notifies, pushes live updates. */
export const transitionOrder = async (order: any, to: OrderStatus, opts: TransitionOptions) => {
  const from = order.status as OrderStatus;
  if (from === to) return order;
  if (!NEXT[from]?.includes(to)) {
    throw new TransitionError(`An order that is ${from.replace(/_/g, ' ')} cannot move to ${to.replace(/_/g, ' ')}`);
  }

  order.status = to;
  if (opts.trackingNumber) order.trackingNumber = opts.trackingNumber;
  if (opts.courier) order.courier = opts.courier;
  if (opts.estimatedDelivery) order.estimatedDelivery = new Date(opts.estimatedDelivery);

  if (to === 'delivered') {
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'cod') order.paymentStatus = 'paid'; // cash collected
  }
  if (to === 'cancelled') {
    order.cancelledAt = new Date();
    for (const item of order.items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.quantity } });
    }
  }

  order.statusHistory.push({ status: to, at: new Date(), note: opts.note || DEFAULT_NOTE[to], byRole: opts.byRole });
  await order.save();

  try {
    await notifyOrderStatusUpdate(String(order.customerId?._id ?? order.customerId), String(order._id), order.orderId, to);
  } catch (err) {
    console.error('Order notification failed:', err);
  }
  try {
    const customer = await User.findById(order.customerId?._id ?? order.customerId).select('email firstName');
    if (customer) void emailOrderStatus(customer.email, customer.firstName, order, to);
  } catch (err) {
    console.error('Status email failed:', err);
  }
  await announce(order, 'order:updated');
  return order;
};
