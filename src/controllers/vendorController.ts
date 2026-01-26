import type { FastifyRequest, FastifyReply } from 'fastify';
import { Vendor, Product, Order } from '../models/index.js';
import { notifyOrderStatusUpdate } from '../utils/notificationHelper.js';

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
    const pendingOrders = orders.filter((o: any) => 
      o.status === 'pending' || o.status === 'confirmed'
    ).length;
    
    // Calculate revenue from vendor's items only
    // For COD: only count delivered orders (payment collected on delivery)
    // For online: count paid orders (payment already received)
    const totalRevenue = orders
      .filter((o: any) => 
        o.paymentStatus === 'paid' || 
        (o.paymentStatus === 'cod' && o.status === 'delivered')
      )
      .reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

    // Sales data for the last 7 days
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const salesByDay = Array.from({ length: 7 }, (_, i) => {
      const date = new Date(sevenDaysAgo);
      date.setDate(date.getDate() + i);
      const dayOrders = orders.filter((o: any) => {
        const orderDate = new Date(o.createdAt);
        return orderDate.toDateString() === date.toDateString() &&
          (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
      });
      
      const dayRevenue = dayOrders.reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

      return {
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        value: dayRevenue,
      };
    });

    // Order status distribution
    const orderStatusData = [
      { label: 'Confirmed', value: orders.filter((o: any) => o.status === 'confirmed').length },
      { label: 'Processing', value: orders.filter((o: any) => o.status === 'processing').length },
      { label: 'Shipped', value: orders.filter((o: any) => o.status === 'shipped').length },
      { label: 'Out for Delivery', value: orders.filter((o: any) => o.status === 'out_for_delivery').length },
      { label: 'Delivered', value: orders.filter((o: any) => o.status === 'delivered').length },
      { label: 'Cancelled', value: orders.filter((o: any) => o.status === 'cancelled').length },
    ].filter(item => item.value > 0);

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
        charts: {
          salesByDay,
          orderStatusData,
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
      .populate('vendorId', 'shopName shopLogo')
      .populate('category', 'name slug')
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
      .populate('customerId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();

    const total = await Order.countDocuments(filter);

    // Filter each order to show only vendor's items and calculate vendor-specific amounts
    const vendorOrders = orders.map((order: any) => {
      const vendorItems = order.items.filter(
        (item: any) => item.vendorId.toString() === vendor._id.toString()
      );
      const vendorTotal = vendorItems.reduce(
        (sum: number, item: any) => sum + (item.price * item.quantity), 
        0
      );

      return {
        ...order,
        items: vendorItems,
        vendorTotal,
        itemCount: vendorItems.length,
      };
    });

    reply.send({
      success: true,
      data: {
        orders: vendorOrders,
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

// Update order status
export const updateOrderStatus = async (req: FastifyRequest<{ 
  Params: { orderId: string };
  Body: { status: string; notes?: string };
}>, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;
    const { orderId } = req.params;
    const { status, notes } = req.body;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Validate status - vendors can only update order status, not payment status
    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'];
    if (!validStatuses.includes(status)) {
      return reply.status(400).send({
        success: false,
        message: 'Invalid order status. Valid statuses: ' + validStatuses.join(', '),
      });
    }

    // Find order and verify vendor has items in it
    const order = await Order.findById(orderId);
    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    // Check if vendor has items in this order
    const hasVendorItems = order.items.some(
      (item: any) => item.vendorId.toString() === vendor._id.toString()
    );

    if (!hasVendorItems) {
      return reply.status(403).send({
        success: false,
        message: 'You do not have permission to update this order',
      });
    }

    // Prevent status update if payment is not confirmed (except for cancellation)
    const isPaymentConfirmed = order.paymentStatus === 'paid' || order.paymentStatus === 'cod';
    if (status !== 'cancelled' && !isPaymentConfirmed) {
      return reply.status(400).send({
        success: false,
        message: 'Cannot update order status. Payment is not confirmed yet.',
      });
    }

    const oldStatus = order.status;

    // Update order status
    order.status = status as any;
    if (notes) {
      order.notes = notes;
    }
    await order.save();

    // Fetch the updated order with population
    const updatedOrder = await Order.findById(orderId)
      .populate('customerId', 'firstName lastName email')
      .lean()
      .exec();

    // Send notification to customer about status change
    if (oldStatus !== status && updatedOrder) {
      try {
        console.log('🔔 Sending order status notification to customer...');
        let customerId: string;
        if (typeof updatedOrder.customerId === 'object' && updatedOrder.customerId !== null) {
          customerId = (updatedOrder.customerId as any)._id?.toString() || (updatedOrder.customerId as any).toString();
        } else {
          customerId = updatedOrder.customerId as string;
        }
        
        console.log('Customer ID:', customerId, 'Status:', status);
        await notifyOrderStatusUpdate(
          customerId,
          updatedOrder._id.toString(),
          updatedOrder.orderId || updatedOrder._id.toString().slice(-8),
          status
        );
        console.log('✅ Order status notification sent to customer');
      } catch (notifError) {
        console.error('❌ Failed to send order status notification:', notifError);
      }
    }

    reply.send({
      success: true,
      message: 'Order status updated successfully',
      data: { 
        order: {
          ...updatedOrder,
          _id: updatedOrder?._id?.toString(),
          orderId: updatedOrder?.orderId,
          status: updatedOrder?.status,
          customerId: updatedOrder?.customerId,
          items: updatedOrder?.items || [],
          totalAmount: updatedOrder?.totalAmount,
          paymentMethod: updatedOrder?.paymentMethod,
          paymentStatus: updatedOrder?.paymentStatus,
          createdAt: updatedOrder?.createdAt,
          updatedAt: updatedOrder?.updatedAt,
        }
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update order status',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get order details for editing
export const getOrderForEdit = async (req: FastifyRequest<{ 
  Params: { orderId: string };
}>, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;
    const { orderId } = req.params;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Find order
    const order = await Order.findById(orderId)
      .populate('customerId', 'firstName lastName email')
      .lean()
      .exec();

    if (!order) {
      return reply.status(404).send({
        success: false,
        message: 'Order not found',
      });
    }

    // Check if vendor has items in this order
    const hasVendorItems = order.items.some(
      (item: any) => item.vendorId.toString() === vendor._id.toString()
    );

    if (!hasVendorItems) {
      return reply.status(403).send({
        success: false,
        message: 'You do not have permission to view this order',
      });
    }

    // Get available statuses - vendor can manage these order statuses
    const availableStatuses = ['confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

    reply.send({
      success: true,
      data: {
        order: {
          _id: order._id?.toString(),
          orderId: order.orderId,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          customerId: order.customerId,
          items: order.items,
          totalAmount: order.totalAmount,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
        availableStatuses: availableStatuses.map(status => ({
          value: status,
          label: status.replace('_', ' ').split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
        })),
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch order details',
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
    const { dateRange = '30days', startDate: customStart, endDate: customEnd } = req.query as { 
      dateRange?: string; 
      startDate?: string; 
      endDate?: string; 
    };

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Calculate date range
    const now = new Date();
    let startDate = new Date();
    let endDate = new Date();
    let rangeDays = 30;

    // Check for custom date range
    if (customStart && customEnd) {
      startDate = new Date(customStart);
      endDate = new Date(customEnd);
      endDate.setHours(23, 59, 59, 999); // Include the entire end date
      rangeDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    } else {
      // Use preset ranges
      switch (dateRange) {
        case '7days':
          startDate.setDate(now.getDate() - 7);
          rangeDays = 7;
          break;
        case '30days':
          startDate.setDate(now.getDate() - 30);
          rangeDays = 30;
          break;
        case '90days':
          startDate.setDate(now.getDate() - 90);
          rangeDays = 90;
          break;
        case '1year':
          startDate.setFullYear(now.getFullYear() - 1);
          rangeDays = 365;
          break;
        default:
          startDate.setDate(now.getDate() - 30);
          rangeDays = 30;
      }
    }

    // Get current period orders
    const orders = await Order.find({
      'items.vendorId': vendor._id,
      createdAt: { $gte: startDate, $lte: endDate },
    });

    // Get previous period orders for comparison
    const previousStartDate = new Date(startDate);
    previousStartDate.setDate(previousStartDate.getDate() - rangeDays);
    const previousEndDate = new Date(startDate);
    
    const previousOrders = await Order.find({
      'items.vendorId': vendor._id,
      createdAt: { $gte: previousStartDate, $lt: previousEndDate },
    });

    // Calculate current period metrics
    const totalRevenue = orders
      .filter((o: any) => o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'))
      .reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

    const totalOrders = orders.length;
    const activeCustomers = new Set(orders.map((o: any) => o.customerId.toString())).size;
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Calculate previous period metrics for comparison
    const previousTotalRevenue = previousOrders
      .filter((o: any) => o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'))
      .reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

    const previousTotalOrders = previousOrders.length;
    const previousActiveCustomers = new Set(previousOrders.map((o: any) => o.customerId.toString())).size;
    const previousAvgOrderValue = previousTotalOrders > 0 ? previousTotalRevenue / previousTotalOrders : 0;

    // Calculate percentage changes
    const calculateChange = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Number(((current - previous) / previous * 100).toFixed(1));
    };

    const revenueChange = calculateChange(totalRevenue, previousTotalRevenue);
    const ordersChange = calculateChange(totalOrders, previousTotalOrders);
    const customersChange = calculateChange(activeCustomers, previousActiveCustomers);
    const avgOrderChange = calculateChange(avgOrderValue, previousAvgOrderValue);

    // Dynamic revenue data based on date range
    let revenueData: any[] = [];
    let revenueTitle = 'Revenue Trend';
    
    if (rangeDays <= 7) {
      // Daily data for 7 days or less - always show 7 days for consistency
      const daysToShow = 7;
      const currentDate = new Date();
      revenueData = Array.from({ length: daysToShow }, (_, i) => {
        const date = new Date(currentDate);
        date.setDate(date.getDate() - (daysToShow - 1 - i));
        date.setHours(0, 0, 0, 0);
        
        // Only include days within the selected range
        const isInRange = date >= startDate && date <= endDate;
        
        const dayOrders = isInRange ? orders.filter((o: any) => {
          const orderDate = new Date(o.createdAt);
          orderDate.setHours(0, 0, 0, 0);
          return orderDate.getTime() === date.getTime() &&
                 (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
        }) : [];
        
        const revenue = dayOrders.reduce((sum: number, order: any) => {
          const vendorItemsTotal = order.items
            .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
            .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
          return sum + vendorItemsTotal;
        }, 0);

        return {
          label: date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
          value: revenue,
          date: date.toISOString().split('T')[0],
        };
      });
      revenueTitle = 'Daily Revenue Trend (Last 7 Days)';
    } else if (rangeDays <= 30) {
      // Weekly data for 30 days or less
      const weeks = Math.ceil(rangeDays / 7);
      revenueData = Array.from({ length: weeks }, (_, i) => {
        const weekStart = new Date(startDate);
        weekStart.setDate(startDate.getDate() + (i * 7));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        if (weekEnd > endDate) weekEnd.setTime(endDate.getTime());

        const weekOrders = orders.filter((o: any) => {
          const orderDate = new Date(o.createdAt);
          return orderDate >= weekStart && orderDate <= weekEnd &&
                 (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
        });

        const revenue = weekOrders.reduce((sum: number, order: any) => {
          const vendorItemsTotal = order.items
            .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
            .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
          return sum + vendorItemsTotal;
        }, 0);

        const startLabel = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const endLabel = weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        return {
          label: `${startLabel} - ${endLabel}`,
          value: revenue,
          dateRange: `${weekStart.toISOString().split('T')[0]} to ${weekEnd.toISOString().split('T')[0]}`,
        };
      });
      revenueTitle = 'Weekly Revenue Trend';
    } else if (rangeDays <= 90) {
      // Weekly data for up to 90 days
      const weeks = Math.ceil(rangeDays / 7);
      revenueData = Array.from({ length: weeks }, (_, i) => {
        const weekStart = new Date(startDate);
        weekStart.setDate(startDate.getDate() + (i * 7));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        if (weekEnd > endDate) weekEnd.setTime(endDate.getTime());

        const weekOrders = orders.filter((o: any) => {
          const orderDate = new Date(o.createdAt);
          return orderDate >= weekStart && orderDate <= weekEnd &&
                 (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
        });

        const revenue = weekOrders.reduce((sum: number, order: any) => {
          const vendorItemsTotal = order.items
            .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
            .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
          return sum + vendorItemsTotal;
        }, 0);

        return {
          label: `Week ${i + 1}`,
          value: revenue,
          dateRange: `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
        };
      });
      revenueTitle = 'Weekly Revenue Trend (90 Days)';
    } else {
      // Monthly data for longer periods
      const months = Math.min(Math.ceil(rangeDays / 30), 12);
      revenueData = Array.from({ length: months }, (_, i) => {
        const monthStart = new Date(startDate);
        monthStart.setMonth(startDate.getMonth() + i);
        monthStart.setDate(1);
        const monthEnd = new Date(monthStart);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        monthEnd.setDate(0); // Last day of month
        if (monthEnd > endDate) monthEnd.setTime(endDate.getTime());

        const monthOrders = orders.filter((o: any) => {
          const orderDate = new Date(o.createdAt);
          return orderDate >= monthStart && orderDate <= monthEnd &&
                 (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
        });
        
        const revenue = monthOrders.reduce((sum: number, order: any) => {
          const vendorItemsTotal = order.items
            .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
            .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
          return sum + vendorItemsTotal;
        }, 0);

        return {
          label: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          value: revenue,
          month: monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        };
      });
      revenueTitle = 'Monthly Revenue Trend';
    }

    // Sales data (weekly for last 4 weeks)
    const salesData = Array.from({ length: 4 }, (_, i) => {
      const weekStart = new Date();
      weekStart.setDate(now.getDate() - (3 - i) * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      const weekOrders = orders.filter((o: any) => {
        const orderDate = new Date(o.createdAt);
        return orderDate >= weekStart && orderDate <= weekEnd &&
               (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
      });

      return {
        label: `Week ${i + 1}`,
        value: weekOrders.length,
      };
    });

    // Category data
    const categoryRevenue = new Map();
    for (const order of orders) {
      if (order.paymentStatus === 'paid' || (order.paymentStatus === 'cod' && order.status === 'delivered')) {
        for (const item of order.items) {
          if (item.vendorId.toString() === vendor._id.toString()) {
            const product = await Product.findById(item.productId);
            if (product) {
              const category = product.category || 'Uncategorized';
              const current = categoryRevenue.get(category) || 0;
              categoryRevenue.set(category, current + (item.price * item.quantity));
            }
          }
        }
      }
    }

    const categoryData = Array.from(categoryRevenue.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // Daily orders (last 7 days)
    const dailyOrders = Array.from({ length: 7 }, (_, i) => {
      const date = new Date();
      date.setDate(now.getDate() - (6 - i));
      const dayOrders = orders.filter((o: any) => {
        const orderDate = new Date(o.createdAt);
        return orderDate.toDateString() === date.toDateString();
      });

      return {
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        value: dayOrders.length,
      };
    });

    // Top products by revenue
    const productRevenue = new Map();
    for (const order of orders) {
      if (order.paymentStatus === 'paid' || (order.paymentStatus === 'cod' && order.status === 'delivered')) {
        for (const item of order.items) {
          if (item.vendorId.toString() === vendor._id.toString()) {
            const current = productRevenue.get(item.name) || 0;
            productRevenue.set(item.name, current + (item.price * item.quantity));
          }
        }
      }
    }

    const topProducts = Array.from(productRevenue.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // Calculate KPIs for current period
    const currentCustomers = new Set(orders.map((o: any) => o.customerId.toString()));
    const currentRepeatCustomers = new Set();
    const currentCustomerOrderCount = new Map();
    
    orders.forEach((order: any) => {
      const customerId = order.customerId.toString();
      const count = (currentCustomerOrderCount.get(customerId) || 0) + 1;
      currentCustomerOrderCount.set(customerId, count);
      if (count > 1) {
        currentRepeatCustomers.add(customerId);
      }
    });

    const retentionRate = currentCustomers.size > 0 ? (currentRepeatCustomers.size / currentCustomers.size) * 100 : 0;
    const conversionRate = currentCustomers.size > 0 ? (orders.length / currentCustomers.size) * 100 : 0;

    // Calculate previous period KPIs
    const prevCustomers = new Set(previousOrders.map((o: any) => o.customerId.toString()));
    const prevRepeatCustomers = new Set();
    const prevCustomerOrderCount = new Map();
    
    previousOrders.forEach((order: any) => {
      const customerId = order.customerId.toString();
      const count = (prevCustomerOrderCount.get(customerId) || 0) + 1;
      prevCustomerOrderCount.set(customerId, count);
      if (count > 1) {
        prevRepeatCustomers.add(customerId);
      }
    });

    const prevRetentionRate = prevCustomers.size > 0 ? (prevRepeatCustomers.size / prevCustomers.size) * 100 : 0;
    const prevConversionRate = prevCustomers.size > 0 ? (previousOrders.length / prevCustomers.size) * 100 : 0;

    const retentionChange = calculateChange(retentionRate, prevRetentionRate);
    const conversionChange = calculateChange(conversionRate, prevConversionRate);

    const keyMetrics = {
      avgOrderValue: {
        value: Math.round(avgOrderValue),
        change: avgOrderChange,
        percentage: Math.min((avgOrderValue / 5000) * 100, 100), // Assuming 5000 is target
      },
      conversionRate: {
        value: Math.min(conversionRate, 100).toFixed(1),
        change: conversionChange,
        percentage: Math.min(conversionRate, 100),
      },
      customerRetention: {
        value: Math.min(retentionRate, 100).toFixed(0),
        change: retentionChange,
        percentage: Math.min(retentionRate, 100),
      },
    };

    // Performance metrics with real percentage changes
    const performanceMetrics = [
      {
        title: 'Total Revenue',
        value: `₹${totalRevenue.toLocaleString()}`,
        change: revenueChange,
        icon: 'DollarSign',
        bgColor: 'bg-primary',
      },
      {
        title: 'Total Orders',
        value: totalOrders.toString(),
        change: ordersChange,
        icon: 'ShoppingBag',
        bgColor: 'bg-info',
      },
      {
        title: 'Active Customers',
        value: activeCustomers.toString(),
        change: customersChange,
        icon: 'Users',
        bgColor: 'bg-success',
      },
      {
        title: 'Avg. Order Value',
        value: `₹${Math.round(avgOrderValue).toLocaleString()}`,
        change: avgOrderChange,
        icon: 'TrendingUp',
        bgColor: 'bg-warning',
      },
    ];

    reply.send({
      success: true,
      data: {
        performanceMetrics,
        revenueData,
        revenueTitle,
        salesData,
        categoryData,
        dailyOrders,
        topProducts,
        keyMetrics,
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

// Get vendor earnings
export const getEarnings = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const vendorId = req.user?.id;

    const vendor = await Vendor.findOne({ userId: vendorId });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor not found',
      });
    }

    // Get all orders for this vendor
    const allOrders = await Order.find({
      'items.vendorId': vendor._id,
    }).sort({ createdAt: -1 });

    // Calculate total earnings
    const totalEarnings = allOrders
      .filter((o: any) => o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'))
      .reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

    // Platform commission (10%)
    const platformCommissionRate = 0.10;
    const totalCommission = totalEarnings * platformCommissionRate;
    
    // GST on commission (18%)
    const gst = totalCommission * 0.18;
    
    // Net payout
    const totalPayout = totalEarnings - totalCommission - gst;

    // Calculate outstanding balance (orders in last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const recentOrders = allOrders.filter((o: any) => new Date(o.createdAt) >= thirtyDaysAgo);
    const outstandingBalance = recentOrders
      .filter((o: any) => o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'))
      .reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + (vendorItemsTotal - vendorItemsTotal * platformCommissionRate - (vendorItemsTotal * platformCommissionRate * 0.18));
      }, 0);

    // Monthly earnings breakdown (last 12 months)
    const now = new Date();
    const monthlyEarnings = Array.from({ length: 12 }, (_, i) => {
      const date = new Date(now);
      date.setMonth(now.getMonth() - (11 - i));
      
      const monthOrders = allOrders.filter((o: any) => {
        const orderDate = new Date(o.createdAt);
        return orderDate.getMonth() === date.getMonth() && 
               orderDate.getFullYear() === date.getFullYear() &&
               (o.paymentStatus === 'paid' || (o.paymentStatus === 'cod' && o.status === 'delivered'));
      });

      const monthTotal = monthOrders.reduce((sum: number, order: any) => {
        const vendorItemsTotal = order.items
          .filter((item: any) => item.vendorId.toString() === vendor._id.toString())
          .reduce((itemSum: number, item: any) => itemSum + (item.price * item.quantity), 0);
        return sum + vendorItemsTotal;
      }, 0);

      const monthCommission = monthTotal * platformCommissionRate;
      const monthGst = monthCommission * 0.18;
      const monthPayout = monthTotal - monthCommission - monthGst;

      return {
        month: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        total: Math.round(monthTotal),
        commission: Math.round(monthCommission + monthGst),
        payout: Math.round(monthPayout),
        orders: monthOrders.length,
      };
    }).filter(m => m.total > 0);

    // Mock payout history (replace with actual payout tracking in production)
    const payouts = monthlyEarnings.slice(-3).map((earning, idx) => ({
      date: new Date(now.getFullYear(), now.getMonth() - (2 - idx), 5),
      amount: earning.payout,
      method: 'Bank Transfer',
      status: 'completed',
      transactionId: `TXN${Date.now() + idx}`,
    }));

    reply.send({
      success: true,
      data: {
        totalEarnings: Math.round(totalEarnings),
        totalCommission: Math.round(totalCommission + gst),
        totalPayout: Math.round(totalPayout),
        outstandingBalance: Math.round(outstandingBalance),
        totalOrders: allOrders.length,
        monthlyEarnings,
        payouts,
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch earnings',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
