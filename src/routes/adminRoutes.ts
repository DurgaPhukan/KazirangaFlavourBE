import type { FastifyInstance } from 'fastify';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  getDashboard,
  getAllUsers,
  getAllVendors,
  verifyVendor,
  getAllProducts,
  toggleProductStatus,
  getAllOrders,
  getAnalytics,
} from '../controllers/adminController.js';

export default async function adminRoutes(fastify: FastifyInstance) {
  // All admin routes require authentication and admin role
  fastify.addHook('onRequest', authenticate);
  fastify.addHook('onRequest', requireAdmin);

  // Dashboard
  fastify.get('/dashboard', {
    schema: {
      tags: ['Admin'],
      summary: 'Get admin dashboard',
      description: 'Retrieve admin dashboard with stats',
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
                stats: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getDashboard);

  // Users
  fastify.get('/users', {
    schema: {
      tags: ['Admin'],
      summary: 'Get all users',
      description: 'Retrieve all users with pagination and filters',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          role: { type: 'string', enum: ['customer', 'vendor', 'admin'] },
          search: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Users retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                users: { type: 'array' },
                pagination: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getAllUsers);

  // Vendors
  fastify.get('/vendors', {
    schema: {
      tags: ['Admin'],
      summary: 'Get all vendors',
      description: 'Retrieve all vendors with pagination and filters',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          status: { type: 'string', enum: ['pending', 'verified', 'rejected'] },
        },
      },
      response: {
        200: {
          description: 'Vendors retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                vendors: { type: 'array' },
                pagination: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, getAllVendors);

  fastify.put('/vendors/:id/verify', {
    schema: {
      tags: ['Admin'],
      summary: 'Verify vendor',
      description: 'Verify or reject a vendor',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Vendor ID' },
        },
      },
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['verified', 'rejected'] },
          rejectionReason: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Vendor verification updated successfully',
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
  }, verifyVendor);

  // Products
  fastify.get('/products', {
    schema: {
      tags: ['Admin'],
      summary: 'Get all products',
      description: 'Retrieve all products with pagination and filters',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          categoryId: { type: 'string' },
          search: { type: 'string' },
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
  }, getAllProducts);

  fastify.put('/products/:id/toggle-status', {
    schema: {
      tags: ['Admin'],
      summary: 'Toggle product status',
      description: 'Activate or deactivate a product',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Product ID' },
        },
      },
      response: {
        200: {
          description: 'Product status toggled successfully',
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
  }, toggleProductStatus);

  // Orders
  fastify.get('/orders', {
    schema: {
      tags: ['Admin'],
      summary: 'Get all orders',
      description: 'Retrieve all orders with pagination and filters',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          status: { type: 'string', enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] },
          paymentStatus: { type: 'string', enum: ['pending', 'paid', 'failed', 'refunded'] },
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
  }, getAllOrders);

  // Analytics
  fastify.get('/analytics', {
    schema: {
      tags: ['Admin'],
      summary: 'Get analytics',
      description: 'Retrieve platform analytics and insights',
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
}
