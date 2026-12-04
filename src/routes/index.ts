import type { FastifyInstance } from 'fastify';
import authRoutes from './authRoutes.js';
import productRoutes from './productRoutes.js';
import cartRoutes from './cartRoutes.js';
import orderRoutes from './orderRoutes.js';
import userRoutes from './userRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import vendorRoutes from './vendorRoutes.js';
import adminRoutes from './adminRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import eventRoutes from './eventRoutes.js';

export default async function routes(fastify: FastifyInstance) {
  // Health check
  fastify.get('/health', {
    schema: {
      tags: ['Health'],
      summary: 'Health check',
      description: 'Check if the server is running',
      response: {
        200: {
          description: 'Server is healthy',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            timestamp: { type: 'string' },
          },
        },
      },
    },
  }, async () => ({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  }));

  // API routes
  fastify.register(authRoutes, { prefix: '/auth' });
  fastify.register(productRoutes, { prefix: '/products' });
  fastify.register(cartRoutes, { prefix: '/cart' });
  fastify.register(orderRoutes, { prefix: '/orders' });
  fastify.register(userRoutes, { prefix: '/user' });
  fastify.register(categoryRoutes, { prefix: '/categories' });
  fastify.register(vendorRoutes, { prefix: '/vendor' });
  fastify.register(adminRoutes, { prefix: '/admin' });
  fastify.register(notificationRoutes, { prefix: '/notifications' });
  fastify.register(eventRoutes, { prefix: '/events' });
}
