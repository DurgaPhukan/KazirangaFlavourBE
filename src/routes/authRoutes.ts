import type { FastifyInstance } from 'fastify';
import { forgotPassword, resetPassword } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { register, login, getMe, logout } from '../controllers/authController.js';

export default async function authRoutes(fastify: FastifyInstance) {
  // Public routes
  fastify.post('/register', {
    config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    schema: {
      tags: ['Authentication'],
      summary: 'Register a new user',
      description: 'Create a new user account with email, password, and personal information',
      body: {
        type: 'object',
        required: ['email', 'password', 'firstName', 'lastName', 'phoneNumber'],
        properties: {
          email: { type: 'string', format: 'email', description: 'User email address' },
          password: { type: 'string', minLength: 6, description: 'User password (min 6 characters)' },
          firstName: { type: 'string', minLength: 2, description: 'User first name' },
          lastName: { type: 'string', minLength: 2, description: 'User last name' },
          phoneNumber: { type: 'string', pattern: '^[0-9]{10}$', description: '10-digit phone number' },
          role: { type: 'string', enum: ['customer', 'vendor'], description: 'User role (default: customer)' },
        },
      },
      response: {
        201: {
          description: 'User registered successfully',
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
                token: { type: 'string' },
              },
            },
          },
        },
        400: {
          description: 'Validation error or user already exists',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, register);

  fastify.post('/login', {
    config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    schema: {
      tags: ['Authentication'],
      summary: 'Login user',
      description: 'Authenticate user with email and password',
      body: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', description: 'User email' },
          password: { type: 'string', description: 'User password' },
        },
      },
      response: {
        200: {
          description: 'Login successful',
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
                token: { type: 'string' },
              },
            },
          },
        },
        401: {
          description: 'Invalid credentials',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, login);

  // Protected routes
  fastify.get('/me', {
    onRequest: [authenticate],
    schema: {
      tags: ['Authentication'],
      summary: 'Get current user',
      description: 'Retrieve authenticated user information',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'User details',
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
        401: {
          description: 'Unauthorized',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, getMe);

  fastify.post('/logout', {
    onRequest: [authenticate],
    schema: {
      tags: ['Authentication'],
      summary: 'Logout user',
      description: 'Logout current user',
      security: [{ bearerAuth: [] }],
      response: {
        200: {
          description: 'Logout successful',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, logout);

  fastify.post('/forgot-password', {
    config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
    schema: {
      tags: ['Authentication'],
      summary: 'Request a password reset email',
      body: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } },
    },
  }, forgotPassword);

  fastify.post('/reset-password', {
    config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    schema: {
      tags: ['Authentication'],
      summary: 'Set a new password using the emailed token',
      body: { type: 'object', required: ['token', 'password'], properties: { token: { type: 'string', minLength: 20 }, password: { type: 'string', minLength: 8, maxLength: 72 } } },
    },
  }, resetPassword);
}
