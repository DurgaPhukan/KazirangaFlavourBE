import type { FastifyRequest, FastifyReply } from 'fastify';
import { Review, Product, Order, User, Vendor } from '../models/index.js';
import { notifyNewReview } from '../utils/notificationHelper.js';
// Get product reviews
export const getProductReviews = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { productId } = req.params as { productId: string };
    const { page = 1, limit = 10 } = req.query as { page?: number; limit?: number };

    const skip = (Number(page) - 1) * Number(limit);

    const [reviews, total] = await Promise.all([
      Review.find({ productId })
        .populate('userId', 'firstName lastName avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Review.countDocuments({ productId }),
    ]);

    // Calculate rating breakdown
    const ratingBreakdown = await Review.aggregate([
      { $match: { productId } },
      {
        $group: {
          _id: '$rating',
          count: { $sum: 1 },
        },
      },
    ]);

    const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratingBreakdown.forEach((item: any) => {
      breakdown[item._id as keyof typeof breakdown] = item.count;
    });

    reply.send({
      success: true,
      data: {
        reviews,
        ratingBreakdown: breakdown,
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
      message: 'Failed to fetch reviews',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Add product review
export const addProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { productId } = req.params as { productId: string };
    const { rating, title, comment } = req.body as {
      rating: number;
      title: string;
      comment: string;
    };

    // Check if product exists
    const product = await Product.findById(productId);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    // Check if user has purchased this product
    const hasPurchased = await Order.exists({
      customerId: req.user?.id,
      'items.productId': productId,
      status: 'delivered',
    });

    if (!hasPurchased) {
      return reply.status(403).send({
        success: false,
        message: 'You can only review products you have purchased',
      });
    }

    // Check if user has already reviewed this product
    const existingReview = await Review.findOne({
      userId: req.user?.id,
      productId,
    });

    if (existingReview) {
      return reply.status(400).send({
        success: false,
        message: 'You have already reviewed this product',
      });
    }

    // Find the order for this product
    const order = await Order.findOne({
      customerId: req.user?.id,
      'items.productId': productId,
      status: 'delivered',
    });

    // Create review
    const review = await Review.create({
      userId: req.user?.id,
      productId,
      orderId: order?._id,
      rating,
      title,
      comment,
    });

    const populated = await review.populate('userId', 'firstName lastName avatar');

    // Update product rating
    const allReviews = await Review.find({ productId });
    const avgRating = allReviews.reduce((sum: number, r: any) => sum + r.rating, 0) / allReviews.length;
    
    const updatedProduct = await Product.findByIdAndUpdate(productId, {
      rating: Math.round(avgRating * 10) / 10,
      reviewCount: allReviews.length,
    });

    // Notify vendor about new review
    if (updatedProduct) {
      try {
        const vendor = await Vendor.findById(updatedProduct.vendorId);
        if (vendor) {
          const user = await User.findById(req.user?.id);
          const reviewerName = user ? `${user.firstName} ${user.lastName}` : 'A customer';
          await notifyNewReview(
            vendor.userId.toString(),
            productId,
            updatedProduct.name,
            rating,
            reviewerName
          );
        }
      } catch (notifError) {
        console.error('Failed to send review notification:', notifError);
      }
    }

    reply.status(201).send({
      success: true,
      message: 'Review added successfully',
      data: { review: populated },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to add review',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update review
export const updateProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const { rating, title, comment } = req.body as {
      rating?: number;
      title?: string;
      comment?: string;
    };

    const review = await Review.findOneAndUpdate(
      { _id: id, userId: req.user?.id },
      { rating, title, comment },
      { new: true, runValidators: true }
    ).populate('userId', 'firstName lastName avatar');

    if (!review) {
      return reply.status(404).send({
        success: false,
        message: 'Review not found',
      });
    }

    // Update product rating
    const allReviews = await Review.find({ productId: review.productId });
    const avgRating = allReviews.reduce((sum: number, r: any) => sum + r.rating, 0) / allReviews.length;
    
    await Product.findByIdAndUpdate(review.productId, {
      rating: Math.round(avgRating * 10) / 10,
    });

    reply.send({
      success: true,
      message: 'Review updated successfully',
      data: { review },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update review',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete review
export const deleteProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const review = await Review.findOneAndDelete({
      _id: id,
      userId: req.user?.id,
    });

    if (!review) {
      return reply.status(404).send({
        success: false,
        message: 'Review not found',
      });
    }

    // Update product rating
    const allReviews = await Review.find({ productId: review.productId });
    const avgRating = allReviews.length > 0
      ? allReviews.reduce((sum: number, r: any) => sum + r.rating, 0) / allReviews.length
      : 0;
    
    await Product.findByIdAndUpdate(review.productId, {
      rating: Math.round(avgRating * 10) / 10,
      reviewCount: allReviews.length,
    });

    reply.send({
      success: true,
      message: 'Review deleted successfully',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to delete review',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
