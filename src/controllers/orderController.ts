import type { FastifyRequest, FastifyReply } from 'fastify';
import { Order, Product, Cart } from '../models/index.js';
import { createOrderSchema, updateOrderStatusSchema } from '../utils/validation.js';
import { getPaginationParams, buildPaginatedResponse } from '../utils/helpers.js';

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
      paymentStatus: validatedData.paymentMethod === 'cod' ? 'pending' : 'paid',
      orderStatus: 'pending',
    });

    // Update product stock
    for (const item of validatedData.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: -item.quantity },
      });
    }

    // Clear cart
    await Cart.findOneAndUpdate(
      { userId: request.user.id },
      { items: [], totalPrice: 0 }
    );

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

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('items.productId', 'name images')
        .lean(),
      Order.countDocuments(filter),
    ]);

    const paginatedResponse = buildPaginatedResponse(orders, total, query.page || 1, limit);
    
    reply.send({
      success: true,
      data: {
        orders: paginatedResponse.data,
        pagination: paginatedResponse.pagination
      }
    });
  } catch (error) {
    throw error;
  }
};

export const getOrderById = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  try {
    const order = await Order.findById(request.params.id)
      .populate('items.productId', 'name images')
      .populate('customerId', 'firstName lastName email phoneNumber')
      .lean();

    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    // Check if user has permission to view this order
    if (request.user.role === 'customer' && order.customerId.toString() !== request.user.id) {
      return reply.status(403).send({
        success: false,
        message: 'You do not have permission to view this order',
      });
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

    // Update order status
    order.orderStatus = validatedData.status;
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
