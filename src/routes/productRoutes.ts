import type { FastifyInstance } from 'fastify';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getVendorProducts,
  getTrendingProducts,
  searchProducts,
  getProductsByCategory,
} from '../controllers/productController.js';
import {
  getProductReviews,
  addProductReview,
  updateProductReview,
  deleteProductReview,
  toggleReviewLike,
  getReviewComments,
  addReviewComment,
  deleteReviewComment,
} from '../controllers/reviewController.js';

export default async function productRoutes(fastify: FastifyInstance) {
  // Public routes
  fastify.get('/', {
    schema: {
      tags: ['Products'],
      summary: 'Get all products',
      description: 'Retrieve paginated list of products with optional filters',
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'integer', minimum: 1, description: 'Page number' },
          limit: { type: 'integer', minimum: 1, maximum: 100, description: 'Items per page' },
          category: { type: 'string', description: 'Filter by category' },
          search: { type: 'string', description: 'Search term' },
          minPrice: { type: 'number', description: 'Minimum price' },
          maxPrice: { type: 'number', description: 'Maximum price' },
          rating: { type: 'integer', minimum: 1, maximum: 5, description: 'Minimum rating' },
          inStock: { type: 'boolean', description: 'Only in-stock items' },
          sort: { type: 'string', description: 'Sort field' },
          order: { type: 'string', enum: ['asc', 'desc'], description: 'Sort order' },
        },
      },
      response: {
        200: {
          description: 'Products retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true
              }
            },
            pagination: {
              type: 'object',
              properties: {
                total: { type: 'integer' },
                page: { type: 'integer' },
                limit: { type: 'integer' },
                pages: { type: 'integer' },
              },
            },
          },
        },
      },
    },
  }, getProducts);

  fastify.get('/:id', {
    schema: {
      tags: ['Products'],
      summary: 'Get product by ID',
      description: 'Retrieve detailed information about a specific product',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Product ID' },
        },
      },
      response: {
        200: {
          description: 'Product details',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { type: 'object', additionalProperties: true },
          },
        },
        404: {
          description: 'Product not found',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, getProductById);

  // Vendor routes
  fastify.get('/vendor/my-products', {
    onRequest: [authenticate, authorizeRoles('vendor', 'admin')],
    schema: {
      tags: ['Products'],
      summary: 'Get vendor products',
      description: 'Retrieve all products created by the authenticated vendor',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Vendor products retrieved',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { type: 'array' },
            pagination: { type: 'object' },
          },
        },
      },
    },
  }, getVendorProducts);

  fastify.post('/', {
    onRequest: [authenticate, authorizeRoles('vendor', 'admin')],
    schema: {
      tags: ['Products'],
      summary: 'Create product',
      description: 'Create a new product (Vendor/Admin only)',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name', 'description', 'price', 'category', 'images', 'stock'],
        properties: {
          name: { type: 'string', minLength: 3 },
          description: { type: 'string', minLength: 10 },
          price: { type: 'number', minimum: 0 },
          discountPrice: { type: 'number', minimum: 0 },
          category: { type: 'string' },
          subcategory: { type: 'string' },
          images: { type: 'array', items: { type: 'string' } },
          weight: { type: 'string' },
          unit: { type: 'string' },
          stock: { type: 'integer', minimum: 0 },
          tags: { type: 'array', items: { type: 'string' } },
          isFeatured: { type: 'boolean' },
        },
      },
      response: {
        201: {
          description: 'Product created successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                product: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, createProduct);

  fastify.put('/:id', {
    onRequest: [authenticate, authorizeRoles('vendor', 'admin')],
    schema: {
      tags: ['Products'],
      summary: 'Update product',
      description: 'Update an existing product (Vendor/Admin only)',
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
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          price: { type: 'number' },
          stock: { type: 'integer' },
        },
      },
      response: {
        200: {
          description: 'Product updated',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                product: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, async (request, reply) => await updateProduct(request as any, reply));

  fastify.delete('/:id', {
    onRequest: [authenticate, authorizeRoles('vendor', 'admin')],
    schema: {
      tags: ['Products'],
      summary: 'Delete product',
      description: 'Delete a product (Vendor/Admin only)',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Product deleted',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request, reply) => await deleteProduct(request as any, reply));

  // Additional product endpoints
  fastify.get('/trending', {
    schema: {
      tags: ['Products'],
      summary: 'Get trending products',
      description: 'Retrieve trending products based on sales and ratings',
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'number', default: 10, description: 'Number of products to return' },
        },
      },
    },
  }, getTrendingProducts);

  fastify.get('/search', {
    schema: {
      tags: ['Products'],
      summary: 'Search products',
      description: 'Search products by name, description, or tags',
      querystring: {
        type: 'object',
        required: ['q'],
        properties: {
          q: { type: 'string', description: 'Search query' },
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
        },
      },
    },
  }, searchProducts);

  fastify.get('/category/:categoryId', {
    schema: {
      tags: ['Products'],
      summary: 'Get products by category',
      description: 'Retrieve products filtered by category',
      params: {
        type: 'object',
        required: ['categoryId'],
        properties: {
          categoryId: { type: 'string', description: 'Category ID' },
        },
      },
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
        },
      },
    },
  }, getProductsByCategory);

  // Review routes
  fastify.get('/:productId/reviews', {
    schema: {
      tags: ['Products'],
      summary: 'Get product reviews',
      description: 'Retrieve reviews for a specific product',
      params: {
        type: 'object',
        required: ['productId'],
        properties: {
          productId: { type: 'string', description: 'Product ID' },
        },
      },
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 10 },
        },
      },
      response: {
        200: {
          description: 'Reviews retrieved',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { 
              type: 'object',
              additionalProperties: true,
              properties: {
                reviews: { type: 'array', items: { type: 'object', additionalProperties: true } },
                pagination: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, getProductReviews);

  fastify.post('/:productId/reviews', {
    onRequest: [authenticate],
    schema: {
      tags: ['Products'],
      summary: 'Add product review',
      description: 'Add a review for a purchased product',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['productId'],
        properties: {
          productId: { type: 'string', description: 'Product ID' },
        },
      },
      body: {
        type: 'object',
        required: ['rating', 'comment'],
        properties: {
          rating: { type: 'number', minimum: 1, maximum: 5 },
          title: { type: 'string', maxLength: 120 },
          comment: { type: 'string', minLength: 3, maxLength: 2000 },
        },
      },
      response: {
        201: {
          description: 'Review added',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                review: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, addProductReview);

  fastify.put('/reviews/:id', {
    onRequest: [authenticate],
    schema: {
      tags: ['Products'],
      summary: 'Update review',
      description: 'Update your own review',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Review ID' },
        },
      },
      body: {
        type: 'object',
        properties: {
          rating: { type: 'number', minimum: 1, maximum: 5 },
          title: { type: 'string', maxLength: 120 },
          comment: { type: 'string', minLength: 3, maxLength: 2000 },
        },
      },
      response: {
        200: {
          description: 'Review updated',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                review: { type: 'object', additionalProperties: true }
              }
            },
          },
        },
      },
    },
  }, updateProductReview);

  fastify.delete('/reviews/:id', {
    onRequest: [authenticate],
    schema: {
      tags: ['Products'],
      summary: 'Delete review',
      description: 'Delete your own review',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Review ID' },
        },
      },
      response: {
        200: {
          description: 'Review deleted',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, deleteProductReview);

  // Review likes & comments
  fastify.post('/reviews/:id/like', {
    onRequest: [authenticate],
    schema: { tags: ['Products'], summary: 'Like / unlike a review', security: [{ bearerAuth: [] }] },
  }, toggleReviewLike);

  fastify.get('/reviews/:id/comments', {
    schema: { tags: ['Products'], summary: 'List comments on a review' },
  }, getReviewComments);

  fastify.post('/reviews/:id/comments', {
    onRequest: [authenticate],
    schema: {
      tags: ['Products'], summary: 'Comment on a review', security: [{ bearerAuth: [] }],
      body: { type: 'object', required: ['text'], properties: { text: { type: 'string', minLength: 1, maxLength: 1000 } } },
    },
  }, addReviewComment);

  fastify.delete('/review-comments/:commentId', {
    onRequest: [authenticate],
    schema: { tags: ['Products'], summary: 'Delete your comment', security: [{ bearerAuth: [] }] },
  }, deleteReviewComment);
}
