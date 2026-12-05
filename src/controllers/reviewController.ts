import type { FastifyRequest, FastifyReply } from 'fastify';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Review, ReviewComment, Product, Order, User, Vendor } from '../models/index.js';
import { notifyNewReview } from '../utils/notificationHelper.js';

const reviewBody = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().default(''),
  comment: z.string().trim().min(3, 'Please write at least 3 characters').max(2000),
});
const reviewPatch = reviewBody.partial();
const commentBody = z.object({ text: z.string().trim().min(1, 'Comment cannot be empty').max(1000) });

const isId = (id: string) => mongoose.isValidObjectId(id);
const fail = (reply: FastifyReply, status: number, message: string, errors?: unknown) =>
  reply.status(status).send({ success: false, message, ...(errors ? { errors } : {}) });

const handleError = (reply: FastifyReply, error: unknown, fallback: string) => {
  if (error instanceof z.ZodError) {
    return fail(reply, 400, error.issues[0]?.message || 'Validation error', error.issues);
  }
  if ((error as any)?.code === 11000) return fail(reply, 400, 'You have already reviewed this product');
  console.error(fallback, error);
  return fail(reply, 500, fallback);
};

/** Token is optional on public endpoints: returns the user id if a valid token was sent. */
const optionalUserId = async (req: FastifyRequest): Promise<string | undefined> => {
  if (!req.headers.authorization) return undefined;
  try {
    await req.jwtVerify();
    return req.user?.id;
  } catch {
    return undefined;
  }
};

const recalcProductRating = async (productId: string) => {
  const [agg] = await Review.aggregate([
    { $match: { productId } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const rating = agg ? Math.round(agg.avg * 10) / 10 : 0;
  const reviewCount = agg?.count ?? 0;
  const product = await Product.findByIdAndUpdate(productId, { rating, reviewCount }, { new: true });
  return { rating, reviewCount, product };
};

const shapeReview = (r: any, me?: string, commentCount = 0, verified = false) => {
  const u = r.userId && typeof r.userId === 'object' ? r.userId : undefined;
  const ownerId = String(u?._id ?? r.userId);
  const likedBy: string[] = r.likedBy ?? [];
  return {
    _id: String(r._id),
    productId: r.productId,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    isVerifiedPurchase: !!r.isVerifiedPurchase || verified,
    userId: u ? { _id: ownerId, firstName: u.firstName, lastName: u.lastName } : { _id: ownerId },
    likeCount: likedBy.length,
    likedByMe: !!me && likedBy.includes(me),
    commentCount,
    isMine: !!me && ownerId === me,
  };
};

const commentCounts = async (reviewIds: string[]) => {
  const rows = await ReviewComment.aggregate([
    { $match: { reviewId: { $in: reviewIds } } },
    { $group: { _id: '$reviewId', count: { $sum: 1 } } },
  ]);
  return new Map<string, number>(rows.map((x: any) => [x._id, x.count]));
};

// ---------- Reviews ----------

export const getProductReviews = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { productId } = req.params as { productId: string };
    if (!isId(productId)) return fail(reply, 400, 'Invalid product id');
    const { page = 1, limit = 10, sort = 'recent' } = req.query as { page?: number; limit?: number; sort?: string };
    const me = await optionalUserId(req);
    const pageN = Math.max(1, Number(page) || 1);
    const limitN = Math.min(50, Math.max(1, Number(limit) || 10));

    const sortBy: Record<string, 1 | -1> =
      sort === 'top' ? { rating: -1, createdAt: -1 } : sort === 'low' ? { rating: 1, createdAt: -1 } : { createdAt: -1 };

    const [docs, total, grouped, mine] = await Promise.all([
      Review.find({ productId })
        .populate('userId', 'firstName lastName')
        .sort(sortBy)
        .skip((pageN - 1) * limitN)
        .limit(limitN)
        .lean(),
      Review.countDocuments({ productId }),
      Review.aggregate([{ $match: { productId } }, { $group: { _id: '$rating', count: { $sum: 1 } } }]),
      me ? Review.findOne({ productId, userId: me }).populate('userId', 'firstName lastName').lean() : null,
    ]);

    const breakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    grouped.forEach((g: any) => { breakdown[g._id] = g.count; sum += g._id * g.count; });

    const counts = await commentCounts(docs.map((d: any) => String(d._id)));
    const reviews = docs.map((d: any) => shapeReview(d, me, counts.get(String(d._id)) ?? 0));

    let canReview = false;
    if (me) canReview = !mine;

    reply.send({
      success: true,
      data: {
        reviews,
        ratingBreakdown: breakdown,
        summary: { average: total ? Math.round((sum / total) * 10) / 10 : 0, count: total },
        myReview: mine ? shapeReview(mine, me, 0) : null,
        canReview,
        pagination: { total, page: pageN, limit: limitN, totalPages: Math.ceil(total / limitN) },
      },
    });
  } catch (error) {
    handleError(reply, error, 'Failed to fetch reviews');
  }
};

export const addProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { productId } = req.params as { productId: string };
    if (!isId(productId)) return fail(reply, 400, 'Invalid product id');
    const body = reviewBody.parse(req.body);

    const product = await Product.findById(productId);
    if (!product) return fail(reply, 404, 'Product not found');

    const vendor = await Vendor.findById(product.vendorId);
    if (vendor && vendor.userId.toString() === req.user.id) {
      return fail(reply, 403, 'You cannot review your own product');
    }

    if (await Review.exists({ productId, userId: req.user.id })) {
      return fail(reply, 400, 'You have already reviewed this product. You can edit your review instead.');
    }

    // Anyone signed in can review; purchasers get a "Verified purchase" badge.
    const order = await Order.findOne({ customerId: req.user.id, 'items.productId': productId, status: 'delivered' }).select('_id');

    const review = await Review.create({
      userId: req.user.id,
      productId,
      orderId: order ? String(order._id) : undefined,
      isVerifiedPurchase: !!order,
      ...body,
    });
    const populated = await Review.findById(review._id).populate('userId', 'firstName lastName').lean();
    const { product: updated } = await recalcProductRating(productId);

    if (updated && vendor) {
      try {
        const user = await User.findById(req.user.id);
        const reviewerName = user ? `${user.firstName} ${user.lastName}` : 'A customer';
        await notifyNewReview(vendor.userId.toString(), productId, updated.name, body.rating, reviewerName);
      } catch (e) {
        console.error('Failed to send review notification:', e);
      }
    }

    reply.status(201).send({
      success: true,
      message: 'Thanks for your feedback!',
      data: { review: shapeReview(populated, req.user.id, 0) },
    });
  } catch (error) {
    handleError(reply, error, 'Failed to add review');
  }
};

export const updateProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    if (!isId(id)) return fail(reply, 400, 'Invalid review id');
    const patch = reviewPatch.parse(req.body);

    const review = await Review.findOneAndUpdate({ _id: id, userId: req.user.id }, patch, { new: true, runValidators: true })
      .populate('userId', 'firstName lastName')
      .lean();
    if (!review) return fail(reply, 404, 'Review not found');

    await recalcProductRating(review.productId);
    const counts = await commentCounts([String(review._id)]);
    reply.send({ success: true, message: 'Review updated', data: { review: shapeReview(review, req.user.id, counts.get(String(review._id)) ?? 0) } });
  } catch (error) {
    handleError(reply, error, 'Failed to update review');
  }
};

export const deleteProductReview = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    if (!isId(id)) return fail(reply, 400, 'Invalid review id');

    const filter: Record<string, unknown> = { _id: id };
    if (req.user.role !== 'admin') filter.userId = req.user.id;
    const review = await Review.findOneAndDelete(filter);
    if (!review) return fail(reply, 404, 'Review not found');

    await ReviewComment.deleteMany({ reviewId: String(review._id) });
    await recalcProductRating(review.productId);
    reply.send({ success: true, message: 'Review deleted' });
  } catch (error) {
    handleError(reply, error, 'Failed to delete review');
  }
};

// ---------- Likes ----------

export const toggleReviewLike = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    if (!isId(id)) return fail(reply, 400, 'Invalid review id');
    const uid = req.user.id;

    const review = await Review.findById(id).select('likedBy userId');
    if (!review) return fail(reply, 404, 'Review not found');

    const liked = (review.likedBy ?? []).includes(uid);
    const updated = await Review.findByIdAndUpdate(
      id,
      liked ? { $pull: { likedBy: uid } } : { $addToSet: { likedBy: uid } },
      { new: true }
    ).select('likedBy');

    reply.send({ success: true, data: { liked: !liked, likeCount: updated?.likedBy?.length ?? 0 } });
  } catch (error) {
    handleError(reply, error, 'Failed to update like');
  }
};

// ---------- Comments ----------

const shapeComment = (c: any, me?: string, role?: string) => {
  const u = c.userId && typeof c.userId === 'object' ? c.userId : undefined;
  const ownerId = String(u?._id ?? c.userId);
  return {
    _id: String(c._id),
    reviewId: c.reviewId,
    text: c.text,
    createdAt: c.createdAt,
    user: { _id: ownerId, firstName: u?.firstName ?? 'User', lastName: u?.lastName ?? '', role: u?.role },
    canDelete: !!me && (ownerId === me || role === 'admin'),
  };
};

export const getReviewComments = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    if (!isId(id)) return fail(reply, 400, 'Invalid review id');
    const me = await optionalUserId(req);
    const docs = await ReviewComment.find({ reviewId: id }).populate('userId', 'firstName lastName role').sort({ createdAt: 1 }).limit(200).lean();
    reply.send({ success: true, data: { comments: docs.map((c) => shapeComment(c, me, req.user?.role)) } });
  } catch (error) {
    handleError(reply, error, 'Failed to fetch comments');
  }
};

export const addReviewComment = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    if (!isId(id)) return fail(reply, 400, 'Invalid review id');
    const { text } = commentBody.parse(req.body);

    const review = await Review.findById(id).select('productId');
    if (!review) return fail(reply, 404, 'Review not found');

    const created = await ReviewComment.create({ reviewId: id, productId: review.productId, userId: req.user.id, text });
    const populated = await ReviewComment.findById(created._id).populate('userId', 'firstName lastName role').lean();
    reply.status(201).send({ success: true, data: { comment: shapeComment(populated, req.user.id, req.user.role) } });
  } catch (error) {
    handleError(reply, error, 'Failed to add comment');
  }
};

export const deleteReviewComment = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { commentId } = req.params as { commentId: string };
    if (!isId(commentId)) return fail(reply, 400, 'Invalid comment id');
    const filter: Record<string, unknown> = { _id: commentId };
    if (req.user.role !== 'admin') filter.userId = req.user.id;
    const deleted = await ReviewComment.findOneAndDelete(filter);
    if (!deleted) return fail(reply, 404, 'Comment not found');
    reply.send({ success: true, message: 'Comment deleted' });
  } catch (error) {
    handleError(reply, error, 'Failed to delete comment');
  }
};
