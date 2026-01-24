import type { FastifyRequest, FastifyReply } from 'fastify';
import { Vendor, Product, Order } from '../models/index.js';

// Get vendor dashboard stats
export const getDashboard = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    // Get vendor info
    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Get product stats
    const totalProducts = await Product.countDocuments({ vendorId: vendor._id });
    const activeProducts = await Product.countDocuments({ vendorId: vendor._id, isActive: true });
    const outOfStockProducts = await Product.countDocuments({ vendorId: vendor._id, stock: 0 });

    // Get order stats
    const orders = await Order.find({
      'items.vendorId': vendor._id,
    });

    const totalOrders = orders.length;
    const pendingOrders = orders.filter((o: any) => o.status === 'pending').length;
    const totalRevenue = orders
      .filter((o: any) => o.paymentStatus === 'paid')
      .reduce((sum: number, o: any) => sum + o.totalAmount, 0);

    reply.send({
      success: true,
      data: {
        vendor,
        stats: {
          totalProducts,
          activeProducts,
          outOfStockProducts,
          totalOrders,
          pendingOrders,
          totalRevenue,
        },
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

// Get vendor products
export const getVendorProducts = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    const { page = 1, limit = 20 } = req.query as { page?: number; limit?: number };

    const products = await Product.find({ vendorId: vendor._id })
      .populate('categoryId')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit));

    const total = await Product.countDocuments({ vendorId: vendor._id });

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

// Get vendor orders
export const getVendorOrders = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    const { page = 1, limit = 20, status } = req.query as {
      page?: number;
      limit?: number;
      status?: string;
    };

    const filter: any = { 'items.vendorId': vendor._id };
    if (status) {
      filter.status = status;
    }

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

// Update vendor profile
export const updateVendorProfile = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    const {
      businessName,
      businessDescription,
      businessAddress,
      gstNumber,
      bankDetails,
    } = req.body as Partial<{
      businessName: string;
      businessDescription: string;
      businessAddress: string;
      gstNumber: string;
      bankDetails: {
        accountNumber: string;
        ifscCode: string;
        accountHolderName: string;
        bankName: string;
      };
    }>;

    const vendor = await Vendor.findOneAndUpdate(
      { userId: vendorId },
      {
        businessName,
        businessDescription,
        businessAddress,
        gstNumber,
        bankDetails,
      },
      { new: true, runValidators: true }
    );

    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    reply.send({
      success: true,
      message: 'Vendor profile updated successfully',
      data: { vendor },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update vendor profile',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get vendor analytics
export const getAnalytics = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Get revenue by month (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const orders = await Order.find({
      'items.vendorId': vendor._id,
      createdAt: { $gte: sixMonthsAgo },
      paymentStatus: 'paid',
    });

    const revenueByMonth = orders.reduce((acc: any, order: any) => {
      const month = order.createdAt.toISOString().slice(0, 7); // YYYY-MM
      acc[month] = (acc[month] || 0) + order.totalAmount;
      return acc;
    }, {});

    // Top selling products
    const products = await Product.find({ vendorId: vendor._id })
      .sort({ soldCount: -1 })
      .limit(5);

    // Order status breakdown
    const allOrders = await Order.find({ 'items.vendorId': vendor._id });
    const ordersByStatus = allOrders.reduce((acc: any, order: any) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {});

    reply.send({
      success: true,
      data: {
        revenueByMonth,
        topProducts: products,
        ordersByStatus,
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

// Update inventory
export const updateInventory = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;
    const { id } = req.params as { id: string };
    const { stock } = req.body as { stock: number };

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    const product = await Product.findOneAndUpdate(
      { _id: id, vendorId: vendor._id },
      { stock },
      { new: true }
    );

    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    reply.send({
      success: true,
      message: 'Inventory updated successfully',
      data: { product },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update inventory',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
