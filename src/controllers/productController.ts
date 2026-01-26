import type { FastifyRequest, FastifyReply } from 'fastify';
import { Product, Vendor } from '../models/index.js';
import { createProductSchema, updateProductSchema, productQuerySchema } from '../utils/validation.js';
import { getPaginationParams, buildPaginatedResponse, calculateDiscountPercent } from '../utils/helpers.js';

export const getProducts = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const query = productQuerySchema.parse(request.query);
    const { skip, limit, sort } = getPaginationParams(query);

    // Build filter
    const filter: any = { isActive: true };

    if (query.category) {
      filter.category = query.category;
    }

    // Support both 'search' and 'q' parameters
    const searchTerm = query.search || query.q;
    if (searchTerm) {
      const searchRegex = new RegExp(searchTerm.trim(), 'i');
      filter.$or = [
        { name: searchRegex },
        { description: searchRegex },
        { tags: searchRegex },
        { category: searchRegex },
      ];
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

    // Execute query
    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('vendorId', 'shopName shopLogo rating')
        .lean(),
      Product.countDocuments(filter),
    ]);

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

    // Calculate discount percent if needed
    if (validatedData.discountPrice && validatedData.price) {
      validatedData.discountPercent = calculateDiscountPercent(
        validatedData.price,
        validatedData.discountPrice
      );
    }

    // Update product
    const updatedProduct = await Product.findByIdAndUpdate(
      request.params.id,
      validatedData,
      { new: true, runValidators: true }
    );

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

    const filter: any = {
      isActive: true,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { tags: { $in: [new RegExp(q, 'i')] } },
      ],
    };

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
      Product.find({ categoryId, isActive: true })
        .populate('vendorId', 'shopName shopLogo')
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Product.countDocuments({ categoryId, isActive: true }),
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
