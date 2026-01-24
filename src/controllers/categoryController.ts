import type { FastifyRequest, FastifyReply } from 'fastify';
import { Category, Product } from '../models/index.js';

// Get all categories
export const getAllCategories = async (_req: FastifyRequest, reply: FastifyReply) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
    
    // For each category, get the image from the most sold/highest rated product
    const categoriesWithImages = await Promise.all(
      categories.map(async (category) => {
        // If category already has an image, use it; otherwise get from top product
        if (!category.image) {
          const topProduct = await Product.findOne({
            category: category.name,
            isActive: true,
          })
            .sort({ reviewCount: -1, rating: -1 }) // Most reviewed and highest rated
            .select('images')
            .lean();

          if (topProduct && topProduct.images && topProduct.images.length > 0) {
            category.image = topProduct.images[0];
          }
        }
        return category;
      })
    );

    reply.send({
      success: true,
      data: { categories: categoriesWithImages },
    });
  } catch (error) {
    console.error('Category fetch error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch categories',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get category by ID
export const getCategoryById = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const category = await Category.findById(id);

    if (!category) {
      return reply.status(404).send({
        success: false,
        message: 'Category not found',
      });
    }

    reply.send({
      success: true,
      data: { category },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch category',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Create category (Admin only)
export const createCategory = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { name, description, image } = req.body as {
      name: string;
      description?: string;
      image?: string;
    };

    // Check if category already exists
    const existing = await Category.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (existing) {
      return reply.status(400).send({
        success: false,
        message: 'Category already exists',
      });
    }

    const category = await Category.create({
      name,
      description,
      image,
    });

    reply.status(201).send({
      success: true,
      message: 'Category created successfully',
      data: { category },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to create category',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update category (Admin only)
export const updateCategory = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const { name, description, image, isActive } = req.body as {
      name?: string;
      description?: string;
      image?: string;
      isActive?: boolean;
    };

    // If updating name, check if it already exists
    if (name) {
      const existing = await Category.findOne({
        name: { $regex: new RegExp(`^${name}$`, 'i') },
        _id: { $ne: id },
      });
      if (existing) {
        return reply.status(400).send({
          success: false,
          message: 'Category name already exists',
        });
      }
    }

    const category = await Category.findByIdAndUpdate(
      id,
      { name, description, image, isActive },
      { new: true, runValidators: true }
    );

    if (!category) {
      return reply.status(404).send({
        success: false,
        message: 'Category not found',
      });
    }

    reply.send({
      success: true,
      message: 'Category updated successfully',
      data: { category },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update category',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete category (Admin only)
export const deleteCategory = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    // Check if category has products
    const productsCount = await Product.countDocuments({ categoryId: id });
    if (productsCount > 0) {
      return reply.status(400).send({
        success: false,
        message: `Cannot delete category with ${productsCount} products. Please reassign or delete the products first.`,
      });
    }

    const category = await Category.findByIdAndDelete(id);

    if (!category) {
      return reply.status(404).send({
        success: false,
        message: 'Category not found',
      });
    }

    reply.send({
      success: true,
      message: 'Category deleted successfully',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to delete category',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
