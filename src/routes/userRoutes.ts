import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middleware/auth.js';
import {
  getProfile,
  updateProfile,
  changePassword,
  getAddresses,
  getAddress,
  addAddress,
  updateAddress,
  deleteAddress,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from '../controllers/userController.js';

export default async function userRoutes(fastify: FastifyInstance) {
  // All user routes require authentication
  fastify.addHook('onRequest', authenticate);

  // Profile routes
  fastify.get('/profile', {
    schema: {
      tags: ['User'],
      summary: 'Get user profile',
      description: 'Retrieve authenticated user profile information',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Profile retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                user: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    email: { type: 'string' },
                    firstName: { type: 'string' },
                    lastName: { type: 'string' },
                    role: { type: 'string' },
                    phoneNumber: { type: 'string' },
                    wishlist: { type: 'array', items: { type: 'string' } },
                    isActive: { type: 'boolean' },
                    isEmailVerified: { type: 'boolean' },
                    addresses: { type: 'array', items: { type: 'object' } },
                    createdAt: { type: 'string' },
                    updatedAt: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  }, getProfile);

  fastify.put('/profile', {
    schema: {
      tags: ['User'],
      summary: 'Update user profile',
      description: 'Update user profile information',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        properties: {
          firstName: { type: 'string', minLength: 2 },
          lastName: { type: 'string', minLength: 2 },
          phoneNumber: { type: 'string', pattern: '^[0-9]{10}$' },
          avatar: { type: 'string' },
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
                user: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    email: { type: 'string' },
                    firstName: { type: 'string' },
                    lastName: { type: 'string' },
                    role: { type: 'string' },
                    phoneNumber: { type: 'string' },
                    wishlist: { type: 'array', items: { type: 'string' } },
                    isActive: { type: 'boolean' },
                    isEmailVerified: { type: 'boolean' },
                    addresses: { type: 'array', items: { type: 'object' } },
                    createdAt: { type: 'string' },
                    updatedAt: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  }, updateProfile);

  fastify.post('/change-password', {
    schema: {
      tags: ['User'],
      summary: 'Change password',
      description: 'Change user password',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string' },
          newPassword: { type: 'string', minLength: 8, maxLength: 72 },
        },
      },
      response: {
        200: {
          description: 'Password changed successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, changePassword);

  // Address routes
  fastify.get('/addresses', {
    schema: {
      tags: ['User'],
      summary: 'Get user addresses',
      description: 'Retrieve all addresses for the authenticated user',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Addresses retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                addresses: { 
                  type: 'array', 
                  items: { 
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      userId: { type: 'string' },
                      name: { type: 'string' },
                      phoneNumber: { type: 'string' },
                      addressLine1: { type: 'string' },
                      addressLine2: { type: 'string' },
                      landmark: { type: 'string' },
                      city: { type: 'string' },
                      state: { type: 'string' },
                      postalCode: { type: 'string' },
                      country: { type: 'string' },
                      type: { type: 'string' },
                      isDefault: { type: 'boolean' },
                    }
                  } 
                },
              },
            },
          },
        },
      },
    },
  }, getAddresses);

  fastify.get('/addresses/:id', {
    schema: {
      tags: ['User'],
      summary: 'Get single address',
      description: 'Retrieve a specific address by ID',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Address ID' },
        },
      },
      response: {
        200: {
          description: 'Address retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                address: { 
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    userId: { type: 'string' },
                    name: { type: 'string' },
                    phoneNumber: { type: 'string' },
                    addressLine1: { type: 'string' },
                    addressLine2: { type: 'string' },
                    landmark: { type: 'string' },
                    city: { type: 'string' },
                    state: { type: 'string' },
                    postalCode: { type: 'string' },
                    country: { type: 'string' },
                    type: { type: 'string' },
                    isDefault: { type: 'boolean' },
                  }
                },
              },
            },
          },
        },
      },
    },
  }, getAddress);

  fastify.post('/addresses', {
    schema: {
      tags: ['User'],
      summary: 'Add new address',
      description: 'Add a new delivery address',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name', 'phoneNumber', 'addressLine1', 'city', 'state', 'postalCode', 'type'],
        properties: {
          name: { type: 'string' },
          phoneNumber: { type: 'string', pattern: '^[0-9]{10}$' },
          addressLine1: { type: 'string' },
          addressLine2: { type: 'string' },
          landmark: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          postalCode: { type: 'string', pattern: '^[0-9]{6}$' },
          country: { type: 'string' },
          type: { type: 'string', enum: ['home', 'office', 'other'] },
          isDefault: { type: 'boolean' },
        },
      },
      response: {
        201: {
          description: 'Address added successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                address: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    userId: { type: 'string' },
                    name: { type: 'string' },
                    phoneNumber: { type: 'string' },
                    addressLine1: { type: 'string' },
                    addressLine2: { type: 'string' },
                    landmark: { type: 'string' },
                    city: { type: 'string' },
                    state: { type: 'string' },
                    postalCode: { type: 'string' },
                    country: { type: 'string' },
                    type: { type: 'string' },
                    isDefault: { type: 'boolean' },
                  }
                }
              }
            },
          },
        },
      },
    },
  }, addAddress);

  fastify.put('/addresses/:id', {
    schema: {
      tags: ['User'],
      summary: 'Update address',
      description: 'Update an existing address',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Address ID' },
        },
      },
      body: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          phoneNumber: { type: 'string', pattern: '^[0-9]{10}$' },
          addressLine1: { type: 'string' },
          addressLine2: { type: 'string' },
          landmark: { type: 'string' },
          city: { type: 'string' },
          state: { type: 'string' },
          postalCode: { type: 'string', pattern: '^[0-9]{6}$' },
          country: { type: 'string' },
          type: { type: 'string', enum: ['home', 'office', 'other'] },
          isDefault: { type: 'boolean' },
        },
      },
      response: {
        200: {
          description: 'Address updated successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                address: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    userId: { type: 'string' },
                    name: { type: 'string' },
                    phoneNumber: { type: 'string' },
                    addressLine1: { type: 'string' },
                    addressLine2: { type: 'string' },
                    landmark: { type: 'string' },
                    city: { type: 'string' },
                    state: { type: 'string' },
                    postalCode: { type: 'string' },
                    country: { type: 'string' },
                    type: { type: 'string' },
                    isDefault: { type: 'boolean' },
                  }
                }
              }
            },
          },
        },
      },
    },
  }, updateAddress);

  fastify.delete('/addresses/:id', {
    schema: {
      tags: ['User'],
      summary: 'Delete address',
      description: 'Delete an address',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Address ID' },
        },
      },
      response: {
        200: {
          description: 'Address deleted successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, deleteAddress);

  // Wishlist routes
  fastify.get('/wishlist', {
    schema: {
      tags: ['User'],
      summary: 'Get wishlist',
      description: 'Retrieve user wishlist',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Wishlist retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                wishlist: { 
                  type: 'array', 
                  items: { 
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      userId: { type: 'string' },
                      productId: { type: 'string' },
                      product: { type: 'object' },
                      createdAt: { type: 'string' },
                    }
                  } 
                },
              },
            },
          },
        },
      },
    },
  }, getWishlist);

  fastify.post('/wishlist', {
    schema: {
      tags: ['User'],
      summary: 'Add to wishlist',
      description: 'Add a product to wishlist',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['productId'],
        properties: {
          productId: { type: 'string', description: 'Product ID' },
        },
      },
      response: {
        201: {
          description: 'Added to wishlist successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { 
              type: 'object',
              properties: {
                wishlistItem: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    userId: { type: 'string' },
                    productId: { type: 'string' },
                    product: { type: 'object' },
                    createdAt: { type: 'string' },
                  }
                }
              }
            },
          },
        },
      },
    },
  }, addToWishlist);

  fastify.delete('/wishlist/:id', {
    schema: {
      tags: ['User'],
      summary: 'Remove from wishlist',
      description: 'Remove a product from wishlist',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Wishlist item ID' },
        },
      },
      response: {
        200: {
          description: 'Removed from wishlist successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, removeFromWishlist);
}
