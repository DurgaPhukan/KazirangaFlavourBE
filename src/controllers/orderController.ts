import type { FastifyRequest, FastifyReply } from 'fastify';
import { Order, Product, Cart, Vendor } from '../models/index.js';
import { createOrderSchema, updateOrderStatusSchema } from '../utils/validation.js';
import { getPaginationParams } from '../utils/helpers.js';
import { notifyNewOrder, notifyOrderStatusUpdate, createNotification, notifyLowStock } from '../utils/notificationHelper.js';

export const createOrder = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = createOrderSchema.parse(request.body);

    // Use shippingAddress as billingAddress if not provided
    const billingAddress = validatedData.billingAddress || validatedData.shippingAddress;

    // Verify all products exist and have sufficient stock
    const productIds = validatedData.items.map(item => item.productId);
    const products = await Product.find({ _id: { $in: productIds } });

    if (products.length !== validatedData.items.length) {
      return reply.status(400).send({
        success: false,
        message: 'Some products not found',
      });
    }

    // Build order items with vendor info
    const orderItems = validatedData.items.map(item => {
      const product = products.find(p => p._id!.toString() === item.productId);
      if (!product) {
        throw new Error('Product not found');
      }

      if (product.stock < item.quantity) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      return {
        productId: item.productId,
        vendorId: product.vendorId,
        name: product.name,
        price: item.price,
        quantity: item.quantity,
        image: product.images[0],
      };
    });

    // Calculate amounts
    const totalAmount = validatedData.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shippingCost = totalAmount > 500 ? 0 : 50; // Free shipping over ₹500
    const taxAmount = totalAmount * 0.18; // 18% GST
    const finalPrice = totalAmount + shippingCost + taxAmount;

    // Create order
    const order = await Order.create({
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
      // Order status: COD orders are confirmed immediately, online payments wait for payment confirmation
      status: validatedData.paymentMethod === 'cod' ? 'confirmed' : 'pending',
    });

    // Update product stock and check for low stock
    for (const item of validatedData.items) {
      const product = await Product.findByIdAndUpdate(
        item.productId,
        { $inc: { stock: -item.quantity } },
        { new: true }
      );
      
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
  try {
    const validatedData = updateOrderStatusSchema.parse(request.body);

    const order = await Order.findById(request.params.id);
    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    const oldStatus = order.status;

    // Update order status
    order.status = validatedData.status;
    if (validatedData.trackingNumber) {
      order.trackingNumber = validatedData.trackingNumber;
    }

    if (validatedData.status === 'delivered') {
      order.deliveredAt = new Date();
    }

    if (validatedData.status === 'cancelled') {
      order.cancelledAt = new Date();
      // Restore product stock
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: item.quantity },
        });
      }
    }

    await order.save();

    // Send notification to customer about status change
    if (oldStatus !== validatedData.status) {
      try {
        console.log('🔔 Sending order status notification:', {
          customerId: order.customerId,
          orderId: order._id,
          status: validatedData.status
        });
        await notifyOrderStatusUpdate(
          order.customerId.toString(),
          order._id.toString(),
          order.orderId,
          validatedData.status
        );
        console.log('✅ Order status notification sent');
      } catch (notifError) {
        console.error('❌ Failed to send order status notification:', notifError);
      }
    }

    reply.send({
      success: true,
      message: 'Order status updated successfully',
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
    throw error;
  }
};
