import type { FastifyInstance } from 'fastify';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';

export default async function categoryRoutes(fastify: FastifyInstance) {
  // Public routes
  fastify.get('/', {
    schema: {
      tags: ['Category'],
      summary: 'Get all categories',
      description: 'Retrieve all active categories',
      // Response schema removed to allow all fields to be serialized
    },
  }, getAllCategories);

  fastify.get('/:id', {
    schema: {
      tags: ['Category'],
      summary: 'Get category by ID',
      description: 'Retrieve a specific category by its ID',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Category ID' },
        },
      },
      response: {
        200: {
          description: 'Category retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                category: { type: 'object', additionalProperties: true },
              },
            },
          },
        },
      },
    },
  }, getCategoryById);

  // Admin only routes
  fastify.post('/', {
    onRequest: [authenticate, requireAdmin],
    schema: {
      tags: ['Category'],
      summary: 'Create category',
      description: 'Create a new category (Admin only)',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', minLength: 2 },
          description: { type: 'string' },
          image: { type: 'string' },
        },
      },
      response: {
        201: {
          description: 'Category created successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                category: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, createCategory);

  fastify.put('/:id', {
    onRequest: [authenticate, requireAdmin],
    schema: {
      tags: ['Category'],
      summary: 'Update category',
      description: 'Update an existing category (Admin only)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Category ID' },
        },
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string', minLength: 2 },
          description: { type: 'string' },
          image: { type: 'string' },
          isActive: { type: 'boolean' },
        },
      },
      response: {
        200: {
          description: 'Category updated successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                category: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, updateCategory);

  fastify.delete('/:id', {
    onRequest: [authenticate, requireAdmin],
    schema: {
      tags: ['Category'],
      summary: 'Delete category',
      description: 'Delete a category (Admin only)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Category ID' },
        },
      },
      response: {
        200: {
          description: 'Category deleted successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, deleteCategory);
}
