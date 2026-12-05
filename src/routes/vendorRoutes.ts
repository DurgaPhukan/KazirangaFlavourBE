import type { FastifyInstance } from 'fastify';
import { authenticate, requireVendor } from '../middleware/auth.js';
import {
  getDashboard,
  getVendorProducts,
  getVendorOrders,
  getOrderForEdit,
  updateOrderStatus,
  updateVendorProfile,
  getAnalytics,
  updateInventory,
  getEarnings,
} from '../controllers/vendorController.js';
import { uploadImage } from '../controllers/uploadController.js';

export default async function vendorRoutes(fastify: FastifyInstance) {
  // All vendor routes require authentication and vendor role
  fastify.addHook('onRequest', authenticate);
  fastify.addHook('onRequest', requireVendor);

  // Dashboard
  fastify.get('/dashboard', getDashboard);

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
          status: { type: 'string', enum: ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'] },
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

  // Get order details for editing
  fastify.get('/orders/:orderId', {
    schema: {
      tags: ['Vendor'],
      summary: 'Get order details for editing',
      description: 'Get order details with available status options',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['orderId'],
        properties: {
          orderId: { type: 'string' },
        },
      },
    },
  }, getOrderForEdit);

  // Update order status
  fastify.put('/orders/:orderId/status', {
    schema: {
      tags: ['Vendor'],
      summary: 'Update order status',
      description: 'Update the status of an order',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['orderId'],
        properties: {
          orderId: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { 
            type: 'string', 
            enum: ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'] 
          },
          notes: { type: 'string' },
          trackingNumber: { type: 'string' },
          courier: { type: 'string' },
          estimatedDelivery: { type: 'string' },
          note: { type: 'string' },
        },
      },
    },
  }, updateOrderStatus);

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
  // Analytics
  fastify.get('/analytics', getAnalytics);

  // Product image upload (JPG/PNG/WebP/GIF, one file per request)
  fastify.post('/upload-image', {
    config: { rateLimit: { max: 60, timeWindow: '15 minutes' } },
    schema: { tags: ['Vendor'], summary: 'Upload a product image', security: [{ bearerAuth: [] }], consumes: ['multipart/form-data'] },
  }, uploadImage);

  // Earnings
  fastify.get('/earnings', getEarnings);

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
