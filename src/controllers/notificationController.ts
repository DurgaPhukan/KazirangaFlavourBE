import type { FastifyRequest, FastifyReply } from 'fastify';
import { Notification } from '../models/index.js';

// Get notifications for current user
export const getNotifications = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;
    console.log('📬 Fetching notifications for user:', userId);
    
    const { limit = 20, page = 1, unreadOnly = false, type } = req.query as {
      limit?: number;
      page?: number;
      unreadOnly?: boolean;
      type?: string;
    };

    const query: any = { userId };
    if (unreadOnly) {
      query.isRead = false;
    }
    if (type) {
      query.type = type;
    }

    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(query),
      Notification.countDocuments({ userId, isRead: false }),
    ]);

    console.log(`✅ Found ${notifications.length} notifications, ${unreadCount} unread`);

    reply.send({
      success: true,
      data: {
        notifications,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
        unreadCount,
      },
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch notifications',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get unread count
export const getUnreadCount = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;

    const unreadCount = await Notification.countDocuments({ userId, isRead: false });
    
    console.log(`📊 User ${userId} has ${unreadCount} unread notifications`);

    reply.send({
      success: true,
      data: { unreadCount },
    });
  } catch (error) {
    console.error('Get unread count error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch unread count',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Mark notification as read
export const markAsRead = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;
    const { id } = req.params as { id: string };

    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return reply.status(404).send({
        success: false,
        message: 'Notification not found',
      });
    }

    console.log(`✅ Marked notification ${id} as read for user ${userId}`);

    reply.send({
      success: true,
      data: { notification },
    });
  } catch (error) {
    console.error('Mark as read error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to mark notification as read',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Mark all as read
export const markAllAsRead = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;

    const result = await Notification.updateMany(
      { userId, isRead: false },
      { isRead: true, readAt: new Date() }
    );

    console.log(`✅ Marked ${result.modifiedCount} notifications as read for user ${userId}`);

    reply.send({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (error) {
    console.error('Mark all as read error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to mark all notifications as read',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete notification
export const deleteNotification = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;
    const { id } = req.params as { id: string };

    const notification = await Notification.findOneAndDelete({ _id: id, userId });

    if (!notification) {
      return reply.status(404).send({
        success: false,
        message: 'Notification not found',
      });
    }

    console.log(`✅ Deleted notification ${id} for user ${userId}`);

    reply.send({
      success: true,
      message: 'Notification deleted successfully',
    });
  } catch (error) {
    console.error('Delete notification error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to delete notification',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete all read notifications
export const deleteAllRead = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const userId = req.user.id;

    const result = await Notification.deleteMany({ userId, isRead: true });

    console.log(`✅ Deleted ${result.deletedCount} read notifications for user ${userId}`);

    reply.send({
      success: true,
      message: `Deleted ${result.deletedCount} read notifications`,
      data: { deletedCount: result.deletedCount },
    });
  } catch (error) {
    console.error('Delete all read error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to delete read notifications',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Create notification (internal use)
export const createNotification = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { userId, type, title, message, data, actionUrl, priority } = req.body as {
      userId: string;
      type: string;
      title: string;
      message: string;
      data?: any;
      actionUrl?: string;
      priority?: string;
    };

    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      data,
      actionUrl,
      priority: priority || 'medium',
    });

    reply.status(201).send({
      success: true,
      data: { notification },
    });
  } catch (error) {
    console.error('Create notification error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to create notification',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
