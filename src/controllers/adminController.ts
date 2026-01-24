import type { FastifyRequest, FastifyReply } from 'fastify';
import { User, Vendor, Product, Order, Category } from '../models/index.js';

// Get admin dashboard stats
export const getDashboard = async (_req: FastifyRequest, reply: FastifyReply) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalVendors = await Vendor.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalCategories = await Category.countDocuments();

    const pendingVendors = await Vendor.countDocuments({ verificationStatus: 'pending' });
    const activeVendors = await Vendor.countDocuments({ verificationStatus: 'verified', isActive: true });

    const totalRevenue = await Order.aggregate([
      { $match: { paymentStatus: 'paid' } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]);

    const recentOrders = await Order.find()
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(10);

    reply.send({
      success: true,
      data: {
        stats: {
          totalUsers,
          totalVendors,
          totalProducts,
          totalOrders,
          totalCategories,
          pendingVendors,
          activeVendors,
          totalRevenue: totalRevenue[0]?.total || 0,
        },
        recentOrders,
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

    const vendor = await Vendor.findByIdAndUpdate(
      id,
      {
        verificationStatus: status,
        rejectionReason: status === 'rejected' ? rejectionReason : undefined,
      },
      { new: true }
    ).populate('userId', 'firstName lastName email');

    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    reply.send({
      success: true,
      message: `Vendor ${status} successfully`,
      data: { vendor },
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
    const { page = 1, limit = 20, categoryId, search } = req.query as {
      page?: number;
      limit?: number;
      categoryId?: string;
      search?: string;
    };

    const filter: any = {};
    if (categoryId) filter.categoryId = categoryId;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const products = await Product.find(filter)
      .populate('categoryId')
      .populate('vendorId')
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
      .populate('userId', 'firstName lastName email')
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
          paymentStatus: 'paid',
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
      .populate('categoryId');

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
