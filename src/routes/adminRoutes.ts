import type { FastifyInstance } from 'fastify';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  getDashboard,
  getAllUsers,
  updateUser,
  deleteUser,
  getAllVendors,
  verifyVendor,
  getAllProducts,
  toggleProductStatus,
  getAllOrders,
  updateOrderStatus,
  getOrderDetails,
  getAnalytics,
  getInsights,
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
                stats: { 
                  type: 'object',
                  additionalProperties: true
                },
                recentActivities: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                },
                pendingActions: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                }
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

  fastify.put('/users/:id', {
    schema: {
      tags: ['Admin'],
      summary: 'Update user',
      description: 'Update user details (Admin only)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'User ID' },
        },
      },
      body: {
        type: 'object',
        properties: {
          isActive: { type: 'boolean' },
          role: { type: 'string', enum: ['customer', 'vendor', 'admin'] },
        },
      },
      response: {
        200: {
          description: 'User updated successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                user: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, updateUser);

  fastify.delete('/users/:id', {
    schema: {
      tags: ['Admin'],
      summary: 'Delete user',
      description: 'Delete a user (Admin only, cannot delete admin users)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'User ID' },
        },
      },
      response: {
        200: {
          description: 'User deleted successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, deleteUser);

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
                vendors: { 
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                },
                pagination: { 
                  type: 'object',
                  additionalProperties: true
                }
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

  // Get order details
  fastify.get('/orders/:id', {
    schema: {
      tags: ['Admin'],
      summary: 'Get order details',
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
  }, getOrderDetails);

  // Update order status
  fastify.put('/orders/:id', {
    schema: {
      tags: ['Admin'],
      summary: 'Update order status',
      description: 'Update order status or payment status',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Order ID' },
        },
      },
      body: {
        type: 'object',
        properties: {
          status: { 
            type: 'string',
            enum: ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned']
          },
          paymentStatus: {
            type: 'string',
            enum: ['pending', 'processing', 'paid', 'failed', 'refunded', 'cod']
          },
          trackingNumber: { type: 'string' },
          courier: { type: 'string' },
          estimatedDelivery: { type: 'string' },
          note: { type: 'string' },
        },
      },
    },
  }, updateOrderStatus);

  fastify.get('/insights', { schema: { tags: ['Admin'], summary: 'Dashboard insights (trends, top products, alerts)', security: [{ bearerAuth: [] }] } }, getInsights);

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
                revenueByMonth: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                },
                topProducts: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                },
                ordersByStatus: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                },
                userGrowth: {
                  type: 'array',
                  items: { type: 'object', additionalProperties: true }
                }
              }
            },
          },
        },
      },
    },
  }, getAnalytics);
}
