import type { FastifyRequest, FastifyReply } from 'fastify';
import { Order, Product, Cart, Vendor } from '../models/index.js';
import { createOrderSchema, updateOrderStatusSchema } from '../utils/validation.js';
import { getPaginationParams } from '../utils/helpers.js';
import { emailCheckoutPlaced } from '../services/emails.js';
import { nanoid } from 'nanoid';
import mongoose from 'mongoose';
import { User } from '../models/index.js';
import { transitionOrder, announce, TransitionError } from '../services/orderLifecycle.js';
import { notifyAdmins, notifyNewOrder, createNotification, notifyLowStock } from '../utils/notificationHelper.js';

export const createOrder = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = createOrderSchema.parse(request.body);

    // Use shippingAddress as billingAddress if not provided
    const billingAddress = validatedData.billingAddress || validatedData.shippingAddress;

    // Merge duplicate lines and load products — prices ALWAYS come from the database, never the client
    const wanted = new Map<string, number>();
    for (const item of validatedData.items) {
      wanted.set(item.productId, (wanted.get(item.productId) || 0) + item.quantity);
    }
    const products = await Product.find({ _id: { $in: [...wanted.keys()] }, isActive: true });

    if (products.length !== wanted.size) {
      return reply.status(400).send({
        success: false,
        message: 'Some products are no longer available',
      });
    }

    const orderItems = products.map((product) => {
      const quantity = wanted.get(product._id!.toString())!;
      if (product.stock < quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }
      return {
        productId: product._id,
        vendorId: product.vendorId,
        name: product.name,
        price: product.discountPrice && product.discountPrice < product.price ? product.discountPrice : product.price,
        quantity,
        image: product.images[0],
      };
    });

    // Reserve stock atomically (guards against overselling under concurrent orders)
    const reserved: { id: string; qty: number }[] = [];
    for (const item of orderItems) {
      const res = await Product.updateOne(
        { _id: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (res.modifiedCount !== 1) {
        for (const r of reserved) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
        throw new Error(`Insufficient stock for ${item.name}`);
      }
      reserved.push({ id: String(item.productId), qty: item.quantity });
    }

    // Split the cart into one order ("parcel") per seller. Each seller accepts, packs, ships and tracks
    // only their own parcel, so one slow seller never holds up another.
    const byVendor = new Map<string, typeof orderItems>();
    for (const item of orderItems) {
      const key = String(item.vendorId);
      byVendor.set(key, [...(byVendor.get(key) ?? []), item]);
    }
    const groups = [...byVendor.entries()];

    // Cart-level totals (kept in sync with the storefront: free shipping from ₹499, flat ₹49, 5% GST),
    // then shared out across parcels in proportion to their value so the grand total is unchanged.
    const cartTotal = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const cartShipping = cartTotal >= 499 ? 0 : 49;
    const cartTax = Math.round(cartTotal * 0.05);
    const share = (amount: number, part: number, isLast: boolean, usedSoFar: number) =>
      isLast ? amount - usedSoFar : Math.round((amount * part) / cartTotal);

    const checkoutId = `CHK-${nanoid(8).toUpperCase()}`;
    const base = nanoid(10).toUpperCase();
    const vendorDocs = await Vendor.find({ _id: { $in: groups.map(([id]) => id) } }).select('userId shopName').lean();
    const vendorById = new Map(vendorDocs.map((v: any) => [String(v._id), v]));

    const created: any[] = [];
    try {
      let shipUsed = 0;
      let taxUsed = 0;
      for (let i = 0; i < groups.length; i++) {
        const [vendorId, items] = groups[i];
        const subtotal = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
        const last = i === groups.length - 1;
        const shippingCost = share(cartShipping, subtotal, last, shipUsed);
        const taxAmount = share(cartTax, subtotal, last, taxUsed);
        shipUsed += shippingCost;
        taxUsed += taxAmount;
        const doc = await Order.create({
          orderId: groups.length > 1 ? `ORD-${base}-${i + 1}` : `ORD-${base}`,
          checkoutId,
          vendorId,
          parcelIndex: i + 1,
          parcelCount: groups.length,
          customerId: request.user.id,
          items,
          shippingAddress: validatedData.shippingAddress,
          billingAddress,
          paymentMethod: validatedData.paymentMethod,
          totalAmount: subtotal,
          shippingCost,
          discount: 0,
          taxAmount,
          finalPrice: subtotal + shippingCost + taxAmount,
          notes: validatedData.notes,
          // COD stays 'cod' (collected per parcel on delivery); online payments are 'processing' until confirmed
          paymentStatus: validatedData.paymentMethod === 'cod' ? 'cod' : 'processing',
          // Every parcel starts as 'pending' until ITS seller confirms it
          status: 'pending',
          statusHistory: [{ status: 'pending', at: new Date(), note: 'Order placed', byRole: 'customer' }],
        });
        created.push(doc);
      }
    } catch (err) {
      // all-or-nothing: undo any parcels created and release the reserved stock
      if (created.length) await Order.deleteMany({ _id: { $in: created.map((c) => c._id) } });
      for (const r of reserved) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
      throw err;
    }
    const order = created[0];
    const finalPrice = created.reduce((sum, o) => sum + o.finalPrice, 0);

    // Low-stock alerts (stock was already reserved above)
    for (const item of orderItems) {
      const product = await Product.findById(item.productId);
      if (product && product.stock === 0) {
        void notifyAdmins({ type: 'system', title: 'Out of stock', message: `${product.name} just sold out`, actionUrl: '/admin/products', priority: 'high' });
      }
      if (product && product.stock <= 10 && product.stock > 0) {
        try {
          const vendor = await Vendor.findById(product.vendorId);
          if (vendor) await notifyLowStock(vendor.userId.toString(), product._id.toString(), product.name, product.stock);
        } catch (notifError) {
          console.error('Failed to send low stock notification:', notifError);
        }
      }
    }

    // Live updates: each parcel reaches the customer and ONLY its own seller
    for (const o of created) void announce(o, 'order:new', 'New order received');
    void notifyAdmins({
      type: 'order', title: 'New order',
      message: `Order #${order.orderId}${created.length > 1 ? ` (+${created.length - 1} more parcels)` : ''} for ₹${Math.round(finalPrice)} was just placed`,
      actionUrl: '/admin/orders', priority: 'medium',
    });
    const emailOrders = created.map((o) => ({ ...o.toObject(), sellerName: (vendorById.get(String(o.vendorId)) as any)?.shopName }));
    User.findById(request.user.id).select('email firstName').then((u) => { if (u) void emailCheckoutPlaced(u.email, u.firstName, emailOrders); }).catch(() => undefined);

    // Clear cart
    await Cart.findOneAndUpdate({ userId: request.user.id }, { items: [], totalPrice: 0 });

    // Notifications
    try {
      await createNotification({
        userId: request.user.id,
        type: 'order',
        title: 'Order Placed Successfully',
        message: created.length > 1
          ? `Your order was split into ${created.length} parcels from different sellers (total ₹${finalPrice.toFixed(2)}). Each parcel is confirmed and tracked separately.`
          : `Your order #${order.orderId} has been placed successfully. Total: ₹${finalPrice.toFixed(2)}`,
        data: { orderId: order._id.toString() },
        actionUrl: created.length > 1 ? `/order-success/${checkoutId}` : `/orders/${order._id}`,
        priority: 'high',
      });
      for (const o of created) {
        const vendor: any = vendorById.get(String(o.vendorId));
        if (vendor) await notifyNewOrder(String(vendor.userId), o._id.toString(), o.orderId);
      }
    } catch (notifError) {
      console.error('❌ Failed to send order notifications:', notifError);
      // Don't fail the order creation if notification fails
    }

    reply.status(201).send({
      success: true,
      message: created.length > 1 ? `Order placed — split into ${created.length} parcels` : 'Order created successfully',
      // `order` is the first parcel (kept for older clients); `orders` has every parcel
      data: { order, orders: created, checkoutId },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    if (error.message.includes('Insufficient stock')) {
      return reply.status(400).send({
        success: false,
        message: error.message,
      });
    }
    throw error;
  }
};

const sellerOf = (order: any): string | undefined => {
  const v = order.items?.[0]?.vendorId;
  return v && typeof v === 'object' ? v.shopName : undefined;
};
const withSeller = (order: any) => ({ ...order, _id: String(order._id), sellerName: sellerOf(order) });

/**
 * All parcels of one checkout. `ref` is the checkoutId, or the _id of any parcel
 * (older orders placed before parcels existed have no checkoutId and are returned alone).
 */
export const getOrderGroup = async (request: FastifyRequest<{ Params: { ref: string } }>, reply: FastifyReply) => {
  const { ref } = request.params;
  let filter: any;
  if (mongoose.isValidObjectId(ref)) {
    const one: any = await Order.findOne({ _id: ref, customerId: request.user.id }).select('checkoutId').lean();
    if (!one) return reply.status(404).send({ success: false, message: 'Order not found' });
    filter = one.checkoutId ? { checkoutId: one.checkoutId, customerId: request.user.id } : { _id: ref };
  } else {
    filter = { checkoutId: ref, customerId: request.user.id };
  }
  const orders = await Order.find(filter)
    .sort({ parcelIndex: 1, createdAt: 1 })
    .populate('items.productId', 'name images price')
    .populate('items.vendorId', 'shopName')
    .lean();
  if (!orders.length) return reply.status(404).send({ success: false, message: 'Order not found' });
  reply.send({ success: true, data: { checkoutId: (orders[0] as any).checkoutId ?? null, orders: orders.map(withSeller) } });
};

export const getOrders = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const query: any = request.query || {};
    const { skip, limit, sort } = getPaginationParams(query);

    const filter: any = { customerId: request.user.id };

    const orders = await Order.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('items.productId', 'name images price')
      .populate('items.vendorId', 'shopName')
      .lean()
      .exec();

    const total = await Order.countDocuments(filter);

    const plainOrders = orders.map(withSeller);

    return reply.send({
      success: true,
      data: {
        orders: plainOrders,
        pagination: {
          total,
          page: query.page || 1,
          limit,
          totalPages: Math.ceil(total / limit),
        }
      }
    });
  } catch (error) {
    return reply.status(500).send({
      success: false,
      message: 'Failed to fetch orders',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getOrderById = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  try {
    const order = await Order.findById(request.params.id)
      .populate('items.productId', 'name images price')
      .populate('items.vendorId', 'shopName')
      .populate('customerId', 'firstName lastName email phoneNumber')
      .lean();

    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    // Check if user has permission to view this order
    if (request.user.role === 'customer') {
      const orderCustomerId = typeof order.customerId === 'object' && order.customerId !== null
        ? (order.customerId as any)._id?.toString() || (order.customerId as any).toString()
        : order.customerId.toString();
      
      if (orderCustomerId !== request.user.id) {
        return reply.status(403).send({
          success: false,
          message: 'You do not have permission to view this order',
        });
      }
    }

    let siblings: any[] = [];
    if ((order as any).checkoutId && (order as any).parcelCount > 1) {
      const others = await Order.find({ checkoutId: (order as any).checkoutId, _id: { $ne: order._id } })
        .sort({ parcelIndex: 1 })
        .populate('items.vendorId', 'shopName')
        .select('orderId status parcelIndex parcelCount items finalPrice')
        .lean();
      siblings = others.map((o: any) => ({
        _id: String(o._id), orderId: o.orderId, status: o.status, parcelIndex: o.parcelIndex, parcelCount: o.parcelCount,
        sellerName: sellerOf(o), itemCount: o.items.reduce((n: number, i: any) => n + i.quantity, 0), finalPrice: o.finalPrice,
      }));
    }

    reply.send({
      success: true,
      data: { order: { ...order, sellerName: sellerOf(order), siblings } },
    });
  } catch (error) {
    throw error;
  }
};

export const updateOrderStatus = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  const data = updateOrderStatusSchema.parse(request.body) as any;
  const order = await Order.findById(request.params.id);
  if (!order) {
    return reply.status(404).send({ success: false, message: 'Order not found' });
  }
  // A seller may only move parcels that contain their own products
  if (request.user.role === 'vendor') {
    const vendor = await Vendor.findOne({ userId: request.user.id }).select('_id');
    if (!vendor || !order.items.some((i: any) => String(i.vendorId) === String(vendor._id))) {
      return reply.status(403).send({ success: false, message: 'This order does not contain your products' });
    }
  }
  try {
    await transitionOrder(order, data.status, {
      byRole: request.user.role === 'admin' ? 'admin' : 'vendor',
      trackingNumber: data.trackingNumber,
    });
  } catch (err) {
    if (err instanceof TransitionError) return reply.status(400).send({ success: false, message: err.message });
    throw err;
  }
  reply.send({ success: true, message: 'Order status updated successfully', data: { order } });
};

// Customer cancels their own order (only before it ships)
export const cancelMyOrder = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  const order = await Order.findOne({ _id: request.params.id, customerId: request.user.id });
  if (!order) {
    return reply.status(404).send({ success: false, message: 'Order not found' });
  }
  try {
    await transitionOrder(order, 'cancelled', { byRole: 'customer', note: 'Cancelled by you' });
  } catch (err) {
    if (err instanceof TransitionError) {
      return reply.status(400).send({ success: false, message: `Orders that are ${order.status.replace(/_/g, ' ')} can no longer be cancelled` });
    }
    throw err;
  }
  reply.send({ success: true, message: 'Order cancelled', data: { order } });
};
