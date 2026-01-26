import type { FastifyRequest, FastifyReply } from 'fastify';
import { User, Vendor, Product, Order, Category } from '../models/index.js';
import { notifyOrderStatusUpdate, notifyPaymentStatus, notifyVendorVerification } from '../utils/notificationHelper.js';

// Get admin dashboard stats
export const getDashboard = async (_req: FastifyRequest, reply: FastifyReply) => {
  try {
    // Basic stats
    const totalUsers = await User.countDocuments();
    const totalVendors = await Vendor.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalCategories = await Category.countDocuments();

    const totalCustomers = await User.countDocuments({ role: 'customer' });
    const pendingVendors = await Vendor.countDocuments({ verificationStatus: 'pending' });
    const activeVendors = await Vendor.countDocuments({ verificationStatus: 'verified', isActive: true });
    const activeProducts = await Product.countDocuments({ isActive: true });
    const inactiveProducts = await Product.countDocuments({ isActive: false });
    const pendingOrders = await Order.countDocuments({ status: 'pending' });

    // Revenue calculation
    const totalRevenue = await Order.aggregate([
      { $match: { $or: [{ paymentStatus: 'paid' }, { paymentStatus: 'cod', status: 'delivered' }] } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]);

    // Recent activities (last 10)
    const recentOrders = await Order.find()
      .populate('customerId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const recentVendors = await Vendor.find()
      .populate('userId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(3)
      .lean();

    const recentProducts = await Product.find()
      .populate('vendorId', 'shopName')
      .sort({ createdAt: -1 })
      .limit(2)
      .lean();

    // Build recent activities
    const activities: any[] = [];

    recentOrders.forEach((order: any) => {
      activities.push({
        type: 'order',
        event: `New order #${order.orderId || order._id.toString().slice(-6)} from ${order.customerId?.firstName || 'User'}`,
        time: getTimeAgo(order.createdAt),
        timestamp: order.createdAt,
      });
    });

    recentVendors.forEach((vendor: any) => {
      activities.push({
        type: 'vendor',
        event: `${vendor.userId?.firstName || 'Vendor'} applied for vendor verification`,
        time: getTimeAgo(vendor.createdAt),
        timestamp: vendor.createdAt,
      });
    });

    recentProducts.forEach((product: any) => {
      activities.push({
        type: 'product',
        event: `New product "${product.name}" added by ${product.vendorId?.shopName || 'Vendor'}`,
        time: getTimeAgo(product.createdAt),
        timestamp: product.createdAt,
      });
    });

    // Sort activities by timestamp and take top 10
    const recentActivities = activities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10)
      .map(({ timestamp, ...activity }) => activity);

    // Pending actions
    const pendingActions = [
      {
        title: 'Pending Vendors',
        count: pendingVendors,
        link: '/admin/vendor-verification',
        color: 'warning',
      },
      {
        title: 'Inactive Products',
        count: inactiveProducts,
        link: '/admin/products',
        color: 'info',
      },
      {
        title: 'Pending Orders',
        count: pendingOrders,
        link: '/admin/orders',
        color: 'error',
      },
    ];

    reply.send({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalCustomers,
          totalVendors,
          activeVendors,
          totalProducts,
          activeProducts,
          totalOrders,
          pendingOrders,
          totalCategories,
          totalRevenue: totalRevenue[0]?.total || 0,
        },
        recentActivities,
        pendingActions,
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch dashboard',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Helper function to get time ago
function getTimeAgo(date: Date): string {
  const seconds = Math.floor((new Date().getTime() - new Date(date).getTime()) / 1000);
  
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + ' years ago';
  
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + ' months ago';
  
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + ' days ago';
  
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + ' hours ago';
  
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + ' minutes ago';
  
  return 'Just now';
}

// Get all users
export const getAllUsers = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query as {
      page?: number;
      limit?: number;
      role?: string;
      search?: string;
    };

    const filter: any = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await User.countDocuments(filter);

    reply.send({
      success: true,
      data: {
        users,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch users',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get all vendors
export const getAllVendors = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { page = 1, limit = 20, status } = req.query as {
      page?: number;
      limit?: number;
      status?: string;
    };

    const filter: any = {};
    if (status) filter.verificationStatus = status;

    const vendors = await Vendor.find(filter)
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await Vendor.countDocuments(filter);

    reply.send({
      success: true,
      data: {
        vendors,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch vendors',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Verify vendor
export const verifyVendor = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const { status, rejectionReason } = req.body as {
      status: 'verified' | 'rejected';
      rejectionReason?: string;
    };

    const vendor = await Vendor.findById(id);
    
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Update vendor verification status
    vendor.verificationStatus = status === 'verified' ? 'approved' : 'rejected';
    vendor.isVerified = status === 'verified';
    if (status === 'rejected' && rejectionReason) {
      vendor.rejectionReason = rejectionReason;
    }
    await vendor.save();

    // Update user account active status
    await User.findByIdAndUpdate(vendor.userId, {
      isActive: status === 'verified',
    });

    // Send notification to vendor
    try {
      await notifyVendorVerification(
        vendor.userId.toString(),
        status === 'verified' ? 'approved' : 'rejected',
        rejectionReason
      );
    } catch (error) {
      console.error('Error sending vendor verification notification:', error);
    }

    const populatedVendor = await Vendor.findById(id).populate('userId', 'firstName lastName email');

    reply.send({
      success: true,
      message: `Vendor ${status} successfully`,
      data: { vendor: populatedVendor },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to verify vendor',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get all products
export const getAllProducts = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { page = 1, limit = 20, category, search } = req.query as {
      page?: number;
      limit?: number;
      category?: string;
      search?: string;
    };

    const filter: any = {};
    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const products = await Product.find(filter)
      .populate('vendorId', 'shopName shopLogo rating')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await Product.countDocuments(filter);

    reply.send({
      success: true,
      data: {
        products,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch products',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Toggle product status
export const toggleProductStatus = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const product = await Product.findById(id);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    product.isActive = !product.isActive;
    await product.save();

    reply.send({
      success: true,
      message: `Product ${product.isActive ? 'activated' : 'deactivated'} successfully`,
      data: { product },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to toggle product status',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get all orders
export const getAllOrders = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { page = 1, limit = 20, status, paymentStatus } = req.query as {
      page?: number;
      limit?: number;
      status?: string;
      paymentStatus?: string;
    };

    const filter: any = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const orders = await Order.find(filter)
      .populate('customerId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await Order.countDocuments(filter);

    reply.send({
      success: true,
      data: {
        orders,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / Number(limit)),
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch orders',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get analytics
export const getAnalytics = async (_req: FastifyRequest, reply: FastifyReply) => {
  try {
    // Revenue by month (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const revenueByMonth = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          revenue: { $sum: '$totalAmount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Top selling products
    const topProducts = await Product.find()
      .sort({ soldCount: -1 })
      .limit(10)
      .populate('category');

    // Orders by status
    const ordersByStatus = await Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    // User growth
    const userGrowth = await User.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    reply.send({
      success: true,
      data: {
        revenueByMonth,
        topProducts,
        ordersByStatus,
        userGrowth,
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch analytics',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update user
export const updateUser = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const updateData = req.body as any;

    const user = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    );

    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    reply.send({
      success: true,
      message: 'User updated successfully',
      data: { user },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update user',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update order status
export const updateOrderStatus = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const { status, paymentStatus } = req.body as {
      status?: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned';
      paymentStatus?: 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'cod';
    };

    const order = await Order.findById(id);
    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    const oldStatus = order.status;
    const oldPaymentStatus = order.paymentStatus;

    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    
    await order.save();

    const updatedOrder = await Order.findById(id)
      .populate('customerId', 'firstName lastName email');

    // Send notifications for status changes
    if (status && status !== oldStatus && updatedOrder) {
      try {
        await notifyOrderStatusUpdate(
          (updatedOrder.customerId as any)._id.toString(),
          updatedOrder._id.toString(),
          updatedOrder.orderId || updatedOrder._id.toString().slice(-8),
          status
        );
      } catch (error) {
        console.error('Error sending order status notification:', error);
      }
    }

    // Send notifications for payment status changes
    if (paymentStatus && paymentStatus !== oldPaymentStatus && updatedOrder) {
      try {
        await notifyPaymentStatus(
          (updatedOrder.customerId as any)._id.toString(),
          updatedOrder._id.toString(),
          updatedOrder.orderId || updatedOrder._id.toString().slice(-8),
          paymentStatus,
          updatedOrder.totalAmount
        );
      } catch (error) {
        console.error('Error sending payment status notification:', error);
      }
    }

    reply.send({
      success: true,
      message: 'Order updated successfully',
      data: { order: updatedOrder },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update order',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get order details
export const getOrderDetails = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const order = await Order.findById(id)
      .populate('customerId', 'firstName lastName email phone')
      .populate('items.vendorId', 'shopName contactNumber')
      .populate('items.productId', 'name images');

    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    reply.send({
      success: true,
      data: { order },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch order details',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete user
export const deleteUser = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const user = await User.findById(id);
    
    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    // Prevent deleting admin users
    if (user.role === 'admin') {
      return reply.status(403).send({
        success: false,
        message: 'Cannot delete admin users',
      });
    }

    await User.findByIdAndDelete(id);

    reply.send({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to delete user',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
