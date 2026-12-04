import type { FastifyInstance } from 'fastify';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelMyOrder,
} from '../controllers/orderController.js';

export default async function orderRoutes(fastify: FastifyInstance) {
  // All order routes require authentication
  fastify.addHook('onRequest', authenticate);

  // Customer routes
  fastify.post('/', {
    schema: {
      tags: ['Orders'],
      summary: 'Create order',
      description: 'Create a new order from cart items',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['items', 'shippingAddress', 'paymentMethod'],
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                quantity: { type: 'integer', minimum: 1 },
                price: { type: 'number', minimum: 0 },
              },
            },
          },
          shippingAddress: { type: 'object' },
          billingAddress: { type: 'object' },
          paymentMethod: {
            type: 'string',
            enum: ['card', 'upi', 'netbanking', 'wallet', 'cod'],
          },
          notes: { type: 'string' },
        },
      },
    },
  }, createOrder);

  fastify.get('/', {
    schema: {
      tags: ['Orders'],
      summary: 'Get user orders',
      description: 'Retrieve all orders for the authenticated user',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
        },
      },
    },
  }, getOrders);

  fastify.get('/:id', {
    schema: {
      tags: ['Orders'],
      summary: 'Get order by ID',
      description: 'Retrieve detailed information about a specific order',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Order ID' },
        },
      },
    },
  }, getOrderById);

  fastify.post('/:id/cancel', {
    schema: {
      tags: ['Orders'],
      summary: 'Cancel my order',
      description: 'Customers can cancel their own order until it ships',
      security: [{ bearerAuth: [] }],
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
    },
  }, async (request, reply) => await cancelMyOrder(request as any, reply));

  // Vendor/Admin routes
  fastify.put('/:id/status', {
    onRequest: [authorizeRoles('vendor', 'admin')],
    schema: {
      tags: ['Orders'],
      summary: 'Update order status',
      description: 'Update the status of an order (Vendor/Admin only)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: {
            type: 'string',
            enum: ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'],
          },
          trackingNumber: { type: 'string' },
        },
      },
    },
  }, async (request, reply) => await updateOrderStatus(request as any, reply));
}
