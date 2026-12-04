import type { FastifyInstance } from 'fastify';
import { authenticate } from '../middleware/auth.js';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllRead,
  createNotification,
} from '../controllers/notificationController.js';

export default async function notificationRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook('onRequest', authenticate);

  // Get notifications
  fastify.get('/', {
    schema: {
      tags: ['Notification'],
      summary: 'Get notifications',
      description: 'Get paginated notifications for current user',
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          limit: { type: 'number', default: 20 },
          page: { type: 'number', default: 1 },
          unreadOnly: { type: 'boolean', default: false },
          type: { type: 'string' },
        },
      },
    },
  }, getNotifications);

  // Get unread count
  fastify.get('/unread-count', {
    schema: {
      tags: ['Notification'],
      summary: 'Get unread count',
      description: 'Get count of unread notifications',
      security: [{ bearerAuth: [] }],
    },
  }, getUnreadCount);

  // Mark as read
  fastify.put('/:id/read', {
    schema: {
      tags: ['Notification'],
      summary: 'Mark notification as read',
      description: 'Mark a specific notification as read',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
    },
  }, markAsRead);

  // Mark all as read
  fastify.put('/read-all', {
    schema: {
      tags: ['Notification'],
      summary: 'Mark all as read',
      description: 'Mark all notifications as read',
      security: [{ bearerAuth: [] }],
    },
  }, markAllAsRead);

  // Delete notification
  fastify.delete('/:id', {
    schema: {
      tags: ['Notification'],
      summary: 'Delete notification',
      description: 'Delete a specific notification',
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string' },
        },
      },
    },
  }, deleteNotification);

  // Delete all read
  fastify.delete('/read', {
    schema: {
      tags: ['Notification'],
      summary: 'Delete all read',
      description: 'Delete all read notifications',
      security: [{ bearerAuth: [] }],
    },
  }, deleteAllRead);

  // Create notification (for system use)
  fastify.post('/', {
    schema: {
      tags: ['Notification'],
      summary: 'Create notification',
      description: 'Create a new notification',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['userId', 'type', 'title', 'message'],
        properties: {
          userId: { type: 'string' },
          type: { type: 'string', enum: ['order', 'payment', 'promotion', 'system', 'review', 'vendor'] },
          title: { type: 'string' },
          message: { type: 'string' },
          data: { type: 'object' },
          actionUrl: { type: 'string' },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
      },
    },
  }, createNotification);
}
