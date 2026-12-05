import type { FastifyRequest, FastifyReply } from 'fastify';
import { Product, Vendor, Category } from '../models/index.js';
import { createProductSchema, updateProductSchema, productQuerySchema } from '../utils/validation.js';
import { getPaginationParams, buildPaginatedResponse, calculateDiscountPercent } from '../utils/helpers.js';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Every word must match somewhere (name, description, tags, subcategory or category name),
 * so "assam tea" finds "Assam Orthodox Tea". User input is regex-escaped.
 */
const buildSearchClause = async (term: string) => {
  const words = term.split(/\s+/).filter(Boolean).slice(0, 6).map((w) => new RegExp(escapeRegex(w), 'i'));
  const categories = await Category.find({ $or: words.map((w) => ({ name: w })) }).select('_id name').lean();
  return {
    $and: words.map((w) => ({
      $or: [
        { name: w },
        { description: w },
        { tags: w },
        { subcategory: w },
        ...(categories.filter((c: any) => w.test(c.name)).length
          ? [{ category: { $in: categories.filter((c: any) => w.test(c.name)).map((c: any) => c._id) } }]
          : []),
      ],
    })),
  };
};

export const getProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const query = productQuerySchema.parse(request.query);
    const { skip, limit, sort } = getPaginationParams(query);

    // Build filter
    const filter: any = { isActive: true };

    if (query.category) {
      if (!/^[0-9a-fA-F]{24}$/.test(query.category)) {
        return reply.send(buildPaginatedResponse([], 0, query.page, limit));
      }
      filter.category = query.category;
    }

    if (query.vendor && /^[0-9a-fA-F]{24}$/.test(query.vendor)) {
      filter.vendorId = query.vendor;
    }

    // Support both 'search' and 'q' parameters
    const searchTerm = (query.search || query.q || '').trim();
    if (searchTerm) {
      const filterBySearch = await buildSearchClause(searchTerm);
      Object.assign(filter, filterBySearch);
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filter.price = {};
      if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
      if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
    }

    if (query.rating !== undefined) {
      filter.rating = { $gte: query.rating };
    }

    if (query.inStock) {
      filter.stock = { $gt: 0 };
    }

    // Execute query. Searches without an explicit sort are ranked by relevance
    // (name matches beat tag matches beat description matches).
    let products: any[];
    let total: number;
    if (searchTerm && !query.sort) {
      const candidates = await Product.find(filter).select('name tags subcategory createdAt').limit(500).lean();
      const words = searchTerm.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
      const score = (c: any) => {
        const name = String(c.name).toLowerCase();
        return words.reduce((sum, w) => {
          let sc = 0;
          if (name.startsWith(w)) sc += 8;
          else if (new RegExp(`\b${escapeRegex(w)}`).test(name)) sc += 6;
          else if (name.includes(w)) sc += 4;
          if ((c.tags ?? []).some((t: string) => t.toLowerCase().includes(w))) sc += 3;
          if (String(c.subcategory ?? '').toLowerCase().includes(w)) sc += 2;
          return sum + sc;
        }, 0);
      };
      const ranked = candidates
        .map((c: any) => ({ id: c._id, s: score(c), t: new Date(c.createdAt).getTime() }))
        .sort((a, b) => b.s - a.s || b.t - a.t);
      total = ranked.length;
      const pageIds = ranked.slice(skip, skip + limit).map((r) => r.id);
      const docs = await Product.find({ _id: { $in: pageIds } }).populate('vendorId', 'shopName shopLogo rating').lean();
      const byId = new Map(docs.map((d: any) => [String(d._id), d]));
      products = pageIds.map((id) => byId.get(String(id))).filter(Boolean);
    } else {
      [products, total] = await Promise.all([
        Product.find(filter)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .populate('vendorId', 'shopName shopLogo rating')
          .lean(),
        Product.countDocuments(filter),
      ]);
    }

    // Return empty array if page is out of range, don't throw error
    reply.send(buildPaginatedResponse(products, total, query.page, limit));
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    
    console.error('Products fetch error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch products',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

export const getProductById = async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
  try {
    const product = await Product.findById(request.params.id)
      .populate('vendorId', 'shopName shopDescription shopLogo rating totalReviews')
      .lean();

    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    reply.send({
      success: true,
      data: { product },
    });
  } catch (error) {
    throw error;
  }
};

export const createProduct = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = createProductSchema.parse(request.body);

    // Get vendor by userId
    const vendor = await Vendor.findOne({ userId: request.user.id });
    if (!vendor) {
      return reply.status(404).send({
        success: false,
        message: 'Vendor profile not found',
      });
    }

    if (validatedData.discountPrice && validatedData.discountPrice >= validatedData.price) {
      return reply.status(400).send({ success: false, message: 'Sale price must be lower than the regular price' });
    }

    // Calculate discount percent if discountPrice is provided
    if (validatedData.discountPrice) {
      validatedData.discountPercent = calculateDiscountPercent(
        validatedData.price,
        validatedData.discountPrice
      );
    }

    const product = await Product.create({
      ...validatedData,
      vendorId: vendor._id,
    });

    reply.status(201).send({
      success: true,
      message: 'Product created successfully',
      data: { product },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const updateProduct = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  try {
    const validatedData = updateProductSchema.parse(request.body);

    // Find product
    const product = await Product.findById(request.params.id);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    // Check ownership (vendor can only update their own products)
    if (request.user.role === 'vendor') {
      const vendor = await Vendor.findOne({ userId: request.user.id });
      if (!vendor || product.vendorId.toString() !== vendor._id.toString()) {
        return reply.status(403).send({
          success: false,
          message: 'You do not have permission to update this product',
        });
      }
    }

    // Work out the final price pair (an omitted field keeps its stored value; discountPrice: null removes the sale)
    const { discountPrice, ...rest } = validatedData;
    const update: any = { ...rest };
    const price = validatedData.price ?? product.price;
    const sale = discountPrice === undefined ? product.discountPrice : discountPrice;
    if (sale && sale >= price) {
      return reply.status(400).send({ success: false, message: 'Sale price must be lower than the regular price' });
    }
    if (sale) {
      update.discountPrice = sale;
      update.discountPercent = calculateDiscountPercent(price, sale);
    } else if (discountPrice === null || (validatedData.price !== undefined && !product.discountPrice)) {
      update.$unset = { discountPrice: 1, discountPercent: 1 };
    }

    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(request.params.id, update, { new: true, runValidators: true });

    reply.send({
      success: true,
      message: 'Product updated successfully',
      data: { product: updatedProduct },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const deleteProduct = async (
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) => {
  try {
    const product = await Product.findById(request.params.id);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    // Check ownership (vendor can only delete their own products)
    if (request.user.role === 'vendor') {
      const vendor = await Vendor.findOne({ userId: request.user.id });
      if (!vendor || product.vendorId.toString() !== vendor._id.toString()) {
        return reply.status(403).send({
          success: false,
          message: 'You do not have permission to delete this product',
        });
      }
    }

    // Soft delete by setting isActive to false
    await Product.findByIdAndUpdate(request.params.id, { isActive: false });

    reply.send({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    throw error;
  }
};

export const getVendorProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const query = productQuerySchema.parse(request.query);
    const { skip, limit, sort } = getPaginationParams(query);

    const filter: any = { vendorId: request.user.id };

    const [products, total] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);

    reply.send(buildPaginatedResponse(products, total, query.page, limit));
  } catch (error) {
    throw error;
  }
};

// Get trending products
export const getTrendingProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const { limit = 10 } = request.query as { limit?: number };

    const products = await Product.find({ isActive: true })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(Number(limit))
      .populate('vendorId', 'shopName shopLogo')
      .lean();

    reply.send({
      success: true,
      data: { products },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch trending products',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Search products
export const searchProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const { q, page = 1, limit = 20 } = request.query as {
      q: string;
      page?: number;
      limit?: number;
    };

    if (!q) {
      return reply.status(400).send({
        success: false,
        message: 'Search query is required',
      });
    }

    const filter: any = { isActive: true, ...(await buildSearchClause(q.trim())) };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('vendorId', 'shopName shopLogo')
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Product.countDocuments(filter),
    ]);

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
      message: 'Failed to search products',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get products by category
export const getProductsByCategory = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const { categoryId } = request.params as { categoryId: string };
    const { page = 1, limit = 20 } = request.query as { page?: number; limit?: number };

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      Product.find({ category: categoryId, isActive: true })
        .populate('vendorId', 'shopName shopLogo')
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Product.countDocuments({ category: categoryId, isActive: true }),
    ]);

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
      message: 'Failed to fetch products by category',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
