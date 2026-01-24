import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middleware/auth.js';
import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} from '../controllers/cartController.js';

export default async function cartRoutes(fastify: FastifyInstance) {
  // All cart routes require authentication
  fastify.addHook('onRequest', authenticate);

  fastify.get('/', {
    schema: {
      tags: ['Cart'],
      summary: 'Get user cart',
      description: 'Retrieve the shopping cart for the authenticated user',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Cart retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              properties: {
                cart: { type: 'object' },
                items: { type: 'array' }
              }
            },
          },
        },
      },
    },
  }, getCart);

  fastify.post('/add', {
    schema: {
      tags: ['Cart'],
      summary: 'Add item to cart',
      description: 'Add a product to the shopping cart',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['productId', 'quantity'],
        properties: {
          productId: { type: 'string', description: 'Product ID to add' },
          quantity: { type: 'integer', minimum: 1, description: 'Quantity to add' },
        },
      },
      response: {
        200: {
          description: 'Item added to cart',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                cartItem: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, addToCart);

  fastify.put('/update', {
    schema: {
      tags: ['Cart'],
      summary: 'Update cart item',
      description: 'Update the quantity of an item in the cart',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['productId', 'quantity'],
        properties: {
          productId: { type: 'string' },
          quantity: { type: 'integer', minimum: 1 },
        },
      },
      response: {
        200: {
          description: 'Cart updated',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                cartItem: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, updateCartItem);

  fastify.delete('/remove/:productId', {
    schema: {
      tags: ['Cart'],
      summary: 'Remove item from cart',
      description: 'Remove a specific item from the cart',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['productId'],
        properties: {
          productId: { type: 'string', description: 'Product ID to remove' },
        },
      },
      response: {
        200: {
          description: 'Item removed from cart',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                cart: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, removeFromCart);

  fastify.delete('/clear', {
    schema: {
      tags: ['Cart'],
      summary: 'Clear cart',
      description: 'Remove all items from the cart',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Cart cleared',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                cart: { type: 'object' }
              }
            },
          },
        },
      },
    },
  }, clearCart);
}
