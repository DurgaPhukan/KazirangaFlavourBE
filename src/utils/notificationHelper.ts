import { Notification, User } from '../models/index.js';
import { emitTo } from '../services/events.js';

interface CreateNotificationParams {
  userId: string;
  type: 'order' | 'payment' | 'promotion' | 'system' | 'review' | 'vendor';
  title: string;
  message: string;
  data?: Record<string, any>;
  actionUrl?: string;
  priority?: 'low' | 'medium' | 'high';
}

/**
 * Create a notification for a user
 */
export const createNotification = async (params: CreateNotificationParams) => {
  try {
    console.log('Creating notification:', {
      userId: params.userId,
      type: params.type,
      title: params.title,
    });

    const notification = await Notification.create({
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      data: params.data,
      actionUrl: params.actionUrl,
      priority: params.priority || 'medium',
    });

    emitTo({ type: 'notification', kind: params.type, title: params.title, message: params.message, actionUrl: params.actionUrl }, [params.userId], false);
    return notification;
  } catch (error) {
    console.error('❌ Error creating notification:', error);
    throw error;
  }
};

/**
 * Create notification for new order (for vendor)
 */
export const notifyNewOrder = async (vendorId: string, orderId: string, orderNumber: string) => {
  const actionUrl = '/vendor/orders';
  console.log('📦 Notifying vendor about new order:', { 
    vendorId, 
    orderId, 
    orderNumber,
    actionUrl 
  });
  return createNotification({
    userId: vendorId,
    type: 'order',
    title: 'New Order Received',
    message: `You have a new order #${orderNumber}`,
    data: { orderId },
    actionUrl,
    priority: 'high',
  });
};

/**
 * Create notification for order status update (for customer)
 */
export const notifyOrderStatusUpdate = async (
  customerId: string,
  orderId: string,
  orderNumber: string,
  status: string
) => {
  const actionUrl = `/orders/${orderId}`;
  console.log('📬 Notifying customer about order status:', { 
    customerId, 
    orderId, 
    orderNumber, 
    status,
    actionUrl 
  });
  const statusMessages: Record<string, string> = {
    confirmed: 'Your order has been confirmed',
    processing: 'Your order is being processed',
    shipped: 'Your order has been shipped',
    out_for_delivery: 'Your order is out for delivery',
    delivered: 'Your order has been delivered',
    cancelled: 'Your order has been cancelled',
  };

  return createNotification({
    userId: customerId,
    type: 'order',
    title: 'Order Status Updated',
    message: `Order #${orderNumber}: ${statusMessages[status] || 'Status updated'}`,
    data: { orderId, status },
    actionUrl,
    priority: status === 'delivered' || status === 'cancelled' ? 'high' : 'medium',
  });
};

/**
 * Create notification for payment (for customer)
 */
export const notifyPaymentStatus = async (
  customerId: string,
  orderId: string,
  orderNumber: string,
  paymentStatus: string,
  amount: number
) => {
  const statusMessages: Record<string, string> = {
    paid: `Payment of ₹${amount.toLocaleString()} successful`,
    failed: `Payment of ₹${amount.toLocaleString()} failed`,
    refunded: `Refund of ₹${amount.toLocaleString()} processed`,
  };

  return createNotification({
    userId: customerId,
    type: 'payment',
    title: 'Payment Update',
    message: `Order #${orderNumber}: ${statusMessages[paymentStatus] || 'Payment status updated'}`,
    data: { orderId, paymentStatus, amount },
    actionUrl: `/orders/${orderId}`,
    priority: paymentStatus === 'failed' ? 'high' : 'medium',
  });
};

/**
 * Create notification for vendor verification (for vendor)
 */
export const notifyVendorVerification = async (
  vendorUserId: string,
  status: 'approved' | 'rejected',
  reason?: string
) => {
  return createNotification({
    userId: vendorUserId,
    type: 'vendor',
    title: status === 'approved' ? 'Vendor Account Approved' : 'Vendor Application Rejected',
    message:
      status === 'approved'
        ? 'Congratulations! Your vendor account has been approved. You can now start selling.'
        : `Your vendor application was rejected. ${reason || 'Please contact support for more details.'}`,
    data: { status, reason },
    actionUrl: '/vendor/dashboard',
    priority: 'high',
  });
};

/**
 * Create notification for product review (for vendor)
 */
export const notifyNewReview = async (
  vendorId: string,
  productId: string,
  productName: string,
  rating: number,
  reviewerName: string
) => {
  return createNotification({
    userId: vendorId,
    type: 'review',
    title: 'New Product Review',
    message: `${reviewerName} left a ${rating}-star review on ${productName}`,
    data: { productId, rating },
    actionUrl: `/vendor/products/${productId}`,
    priority: rating <= 2 ? 'high' : 'medium',
  });
};

/**
 * Create notification for low stock (for vendor)
 */
export const notifyLowStock = async (
  vendorId: string,
  productId: string,
  productName: string,
  currentStock: number
) => {
  return createNotification({
    userId: vendorId,
    type: 'system',
    title: 'Low Stock Alert',
    message: `${productName} is running low on stock (${currentStock} remaining)`,
    data: { productId, currentStock },
    actionUrl: `/vendor/products/${productId}`,
    priority: 'high',
  });
};

/**
 * Create notification for promotion/offer
 */
export const notifyPromotion = async (userId: string, title: string, message: string, actionUrl?: string) => {
  return createNotification({
    userId,
    type: 'promotion',
    title,
    message,
    actionUrl: actionUrl || '/products',
    priority: 'low',
  });
};

/**
 * Bulk create notifications for multiple users
 */
export const createBulkNotifications = async (userIds: string[], params: Omit<CreateNotificationParams, 'userId'>) => {
  try {
    const notifications = userIds.map(userId => ({
      userId,
      type: params.type,
      title: params.title,
      message: params.message,
      data: params.data,
      actionUrl: params.actionUrl,
      priority: params.priority || 'medium',
    }));

    return await Notification.insertMany(notifications);
  } catch (error) {
    console.error('Error creating bulk notifications:', error);
    throw error;
  }
};

/** Notify every active admin (new orders, seller applications, stock problems...). */
export const notifyAdmins = async (params: Omit<CreateNotificationParams, 'userId'>) => {
  try {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
    await Promise.all(admins.map((a: any) => createNotification({ ...params, userId: String(a._id) }).catch(() => undefined)));
  } catch (err) {
    console.error('notifyAdmins failed:', err);
  }
};
