import type { FastifyRequest, FastifyReply } from 'fastify';
import { User, Vendor, Product, Order, Category } from '../models/index.js';
import { transitionOrder, announce, TransitionError } from '../services/orderLifecycle.js';
import { notifyPaymentStatus, notifyVendorVerification } from '../utils/notificationHelper.js';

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
    const { page = 1, limit = 20, status, paymentStatus, search } = req.query as {
      page?: number;
      limit?: number;
      status?: string;
      paymentStatus?: string;
      search?: string;
    };

    const filter: any = {};
    if (status) filter.status = status;
    if (paymentStatus) filter.paymentStatus = paymentStatus;
    if (search?.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const people = await User.find({ $or: [{ firstName: rx }, { lastName: rx }, { email: rx }] }).select('_id').lean();
      filter.$or = [{ orderId: rx }, { customerId: { $in: people.map((p: any) => String(p._id)) } }];
    }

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
    const body = req.body as {
      status?: string; paymentStatus?: string; trackingNumber?: string; courier?: string; estimatedDelivery?: string; note?: string;
    };

    const order = await Order.findById(id);
    if (!order) {
      return reply.status(404).send({ success: false, message: 'Order not found' });
    }

    try {
      if (body.status && body.status !== order.status) {
        await transitionOrder(order, body.status as any, {
          byRole: 'admin', note: body.note, trackingNumber: body.trackingNumber, courier: body.courier, estimatedDelivery: body.estimatedDelivery,
        });
      } else if (body.trackingNumber || body.courier || body.estimatedDelivery) {
        if (body.trackingNumber) order.trackingNumber = body.trackingNumber;
        if (body.courier) order.courier = body.courier;
        if (body.estimatedDelivery) order.estimatedDelivery = new Date(body.estimatedDelivery);
        await order.save();
        await announce(order, 'order:updated', 'Delivery details updated');
      }
    } catch (err) {
      if (err instanceof TransitionError) return reply.status(400).send({ success: false, message: err.message });
      throw err;
    }

    if (body.paymentStatus && body.paymentStatus !== order.paymentStatus) {
      order.paymentStatus = body.paymentStatus as any;
      await order.save();
      try {
        await notifyPaymentStatus(String(order.customerId), String(order._id), order.orderId, body.paymentStatus, order.totalAmount);
      } catch (error) {
        console.error('Error sending payment status notification:', error);
      }
      await announce(order, 'order:updated', 'Payment status updated');
    }

    const updatedOrder = await Order.findById(id).populate('customerId', 'firstName lastName email');
    reply.send({ success: true, message: 'Order updated successfully', data: { order: updatedOrder } });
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

// Dashboard insights: trends, charts, alerts
export const getInsights = async (_req: FastifyRequest, reply: FastifyReply) => {
  const DAYS = 14;
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(new Date());
  const since = new Date(today.getTime() - (DAYS - 1) * 86400000);
  const yesterday = new Date(today.getTime() - 86400000);
  const live = { status: { $nin: ['cancelled', 'returned'] } };

  const [daily, statusCounts, topProducts, lowStock, recent, pendingSellers, todayAgg, yesterdayAgg, weekAgg, prevWeekAgg] = await Promise.all([
    Order.aggregate([
      { $match: { createdAt: { $gte: since }, ...live } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, orders: { $sum: 1 }, revenue: { $sum: '$finalPrice' } } },
    ]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: live },
      { $unwind: '$items' },
      { $group: { _id: '$items.productId', name: { $first: '$items.name' }, image: { $first: '$items.image' }, units: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } } } },
      { $sort: { units: -1 } },
      { $limit: 5 },
    ]),
    Product.find({ isActive: true, stock: { $lte: 10 } }).sort({ stock: 1 }).limit(8).select('name stock images').lean(),
    Order.find().sort({ createdAt: -1 }).limit(6).populate('customerId', 'firstName lastName').select('orderId status finalPrice createdAt customerId').lean(),
    Vendor.countDocuments({ verificationStatus: 'pending' }),
    Order.aggregate([{ $match: { createdAt: { $gte: today }, ...live } }, { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$finalPrice' } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: yesterday, $lt: today }, ...live } }, { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$finalPrice' } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: new Date(today.getTime() - 6 * 86400000) }, ...live } }, { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$finalPrice' } } }]),
    Order.aggregate([{ $match: { createdAt: { $gte: new Date(today.getTime() - 13 * 86400000), $lt: new Date(today.getTime() - 6 * 86400000) }, ...live } }, { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$finalPrice' } } }]),
  ]);

  const byDay = new Map(daily.map((d: any) => [d._id, d]));
  const series = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const row: any = byDay.get(key);
    return { date: key, orders: row?.orders ?? 0, revenue: Math.round(row?.revenue ?? 0) };
  });
  const pick = (a: any[]) => ({ orders: a[0]?.orders ?? 0, revenue: Math.round(a[0]?.revenue ?? 0) });

  reply.send({
    success: true,
    data: {
      series,
      today: pick(todayAgg),
      yesterday: pick(yesterdayAgg),
      week: pick(weekAgg),
      prevWeek: pick(prevWeekAgg),
      statusCounts: Object.fromEntries(statusCounts.map((s: any) => [s._id, s.count])),
      topProducts,
      lowStock,
      recentOrders: recent,
      pendingSellers,
    },
  });
};
