import type { FastifyInstance } from 'fastify';
import { authenticate, requireVendor } from '../middleware/auth.js';
import {
  getDashboard,
  getVendorProducts,
  getVendorOrders,
  updateVendorProfile,
  getAnalytics,
  updateInventory,
} from '../controllers/vendorController.js';

export default async function vendorRoutes(fastify: FastifyInstance) {
  // All vendor routes require authentication and vendor role
  fastify.addHook('onRequest', authenticate);
  fastify.addHook('onRequest', requireVendor);

  // Dashboard
  fastify.get('/dashboard', {
    schema: {
      tags: ['Vendor'],
      summary: 'Get vendor dashboard',
      description: 'Retrieve vendor dashboard with stats',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Dashboard retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                stats: { type: 'object' },
                recentOrders: { type: 'array' },
                lowStock: { type: 'array' }
              }
            },
          },
        },
      },
    },
  }, getDashboard);

  // Products
  fastify.get('/products', {
    schema: {
      tags: ['Vendor'],
      summary: 'Get vendor products',
      description: 'Retrieve all products for the vendor',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
        },
      },
      response: {
        200: {
          description: 'Products retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                products: { type: 'array' },
                pagination: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getVendorProducts);

  // Orders
  fastify.get('/orders', {
    schema: {
      tags: ['Vendor'],
      summary: 'Get vendor orders',
      description: 'Retrieve all orders for the vendor',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          status: { type: 'string', enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] },
        },
      },
      response: {
        200: {
          description: 'Orders retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                orders: { type: 'array' },
                pagination: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getVendorOrders);

  // Profile
  fastify.put('/profile', {
    schema: {
      tags: ['Vendor'],
      summary: 'Update vendor profile',
      description: 'Update vendor business information',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        properties: {
          businessName: { type: 'string' },
          businessDescription: { type: 'string' },
          businessAddress: { type: 'string' },
          gstNumber: { type: 'string' },
          bankDetails: {
            type: 'object',
            properties: {
              accountNumber: { type: 'string' },
              ifscCode: { type: 'string' },
              accountHolderName: { type: 'string' },
              bankName: { type: 'string' },
            },
          },
        },
      },
      response: {
        200: {
          description: 'Profile updated successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                vendor: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, updateVendorProfile);

  // Analytics
  fastify.get('/analytics', {
    schema: {
      tags: ['Vendor'],
      summary: 'Get vendor analytics',
      description: 'Retrieve vendor analytics and insights',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Analytics retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                analytics: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getAnalytics);

  // Inventory
  fastify.put('/inventory/:id', {
    schema: {
      tags: ['Vendor'],
      summary: 'Update product inventory',
      description: 'Update stock for a specific product',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Product ID' },
        },
      },
      body: {
        type: 'object',
        required: ['stock'],
        properties: {
          stock: { type: 'number', minimum: 0 },
        },
      },
      response: {
        200: {
          description: 'Inventory updated successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                product: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, updateInventory);
}
