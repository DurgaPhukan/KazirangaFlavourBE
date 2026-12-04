import type { FastifyRequest, FastifyReply } from 'fastify';
import { Order, Product, Cart, Vendor } from '../models/index.js';
import { createOrderSchema, updateOrderStatusSchema } from '../utils/validation.js';
import { getPaginationParams } from '../utils/helpers.js';
import { emailOrderPlaced } from '../services/emails.js';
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

    // Calculate amounts (kept in sync with the storefront: free shipping from ₹499, flat ₹49, 5% GST)
    const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingCost = totalAmount >= 499 ? 0 : 49;
    const taxAmount = Math.round(totalAmount * 0.05);
    const finalPrice = totalAmount + shippingCost + taxAmount;

    // Create order (release reserved stock if it fails)
    let order;
    try {
      order = await Order.create({
      customerId: request.user.id,
      items: orderItems,
      shippingAddress: validatedData.shippingAddress,
      billingAddress: billingAddress,
      paymentMethod: validatedData.paymentMethod,
      totalAmount,
      shippingCost,
      discount: 0,
      taxAmount,
      finalPrice,
      notes: validatedData.notes,
      // Payment status: COD stays as 'cod', online payments are 'processing' until confirmed
      paymentStatus: validatedData.paymentMethod === 'cod' ? 'cod' : 'processing',
      // Every order starts as 'pending' until the seller confirms it
      status: 'pending',
      statusHistory: [{ status: 'pending', at: new Date(), note: 'Order placed', byRole: 'customer' }],
      });
    } catch (err) {
      for (const r of reserved) await Product.updateOne({ _id: r.id }, { $inc: { stock: r.qty } });
      throw err;
    }

    // Low-stock alerts (stock was already reserved above)
    for (const item of orderItems) {
      const product = await Product.findById(item.productId);
      if (product && product.stock === 0) {
        void notifyAdmins({ type: 'system', title: 'Out of stock', message: `${product.name} just sold out`, actionUrl: '/admin/products', priority: 'high' });
      }

      // Notify vendor if stock is low (below 10 units)
      if (product && product.stock <= 10 && product.stock > 0) {
        try {
          const vendor = await Vendor.findById(product.vendorId);
          if (vendor) {
            await notifyLowStock(
              vendor.userId.toString(),
              product._id.toString(),
              product.name,
              product.stock
            );
          }
        } catch (notifError) {
          console.error('Failed to send low stock notification:', notifError);
        }
      }
    }

    announce(order, 'order:new', 'New order received');
    void notifyAdmins({ type: 'order', title: 'New order', message: `Order #${order.orderId} for ₹${Math.round(order.finalPrice)} was just placed`, actionUrl: '/admin/orders', priority: 'medium' });
    User.findById(request.user.id).select('email firstName').then((u) => { if (u) void emailOrderPlaced(u.email, u.firstName, order); }).catch(() => undefined);

    // Clear cart
    await Cart.findOneAndUpdate(
      { userId: request.user.id },
      { items: [], totalPrice: 0 }
    );

    // Send notifications
    try {
      console.log('🔔 Sending order creation notifications...');
      
      // Notify customer about order confirmation
      await createNotification({
        userId: request.user.id,
        type: 'order',
        title: 'Order Placed Successfully',
        message: `Your order #${order.orderId} has been placed successfully. Total: ₹${finalPrice.toFixed(2)}`,
        data: { orderId: order._id.toString() },
        actionUrl: `/orders/${order._id}`,
        priority: 'high',
      });
      console.log('✅ Customer notification sent');

      // Notify all vendors who have items in this order
      const vendorIds = [...new Set(orderItems.map(item => item.vendorId.toString()))];
      console.log('📦 Notifying vendors:', vendorIds);
      
      for (const vendorId of vendorIds) {
        const vendor = await Vendor.findById(vendorId);
        if (vendor) {
          console.log('Vendor found:', { vendorId, userId: vendor.userId });
          await notifyNewOrder(
            vendor.userId.toString(),
            order._id.toString(),
            order.orderId
          );
        } else {
          console.warn('⚠️ Vendor not found:', vendorId);
        }
      }
      console.log('✅ All order notifications sent');
    } catch (notifError) {
      console.error('❌ Failed to send order notifications:', notifError);
      // Don't fail the order creation if notification fails
    }

    reply.status(201).send({
      success: true,
      message: 'Order created successfully',
      data: { order },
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

    // Explicitly map to ensure all fields are included
    const plainOrders = orders.map((order: any) => ({
      _id: order._id?.toString(),
      orderId: order.orderId,
      customerId: order.customerId,
      items: order.items?.map((item: any) => ({
        productId: item.productId,
        vendorId: item.vendorId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
      })) || [],
      shippingAddress: order.shippingAddress,
      billingAddress: order.billingAddress,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      status: order.status,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    }));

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

    reply.send({
      success: true,
      data: { order },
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
