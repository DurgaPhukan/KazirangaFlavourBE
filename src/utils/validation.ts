import { z } from 'zod';

// Auth Schemas
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
  firstName: z.string().min(2, 'First name must be at least 2 characters'),
  lastName: z.string().min(2, 'Last name must be at least 2 characters'),
  phoneNumber: z.string().regex(/^[0-9]{10}$/, 'Phone number must be 10 digits'),
  role: z.enum(['customer', 'vendor']).optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// Address Schema
export const addressSchema = z.object({
  name: z.string().optional(),
  addressLine1: z.string().min(1, 'Address line 1 is required'),
  addressLine2: z.string().optional(),
  city: z.string().min(1, 'City is required'),
  state: z.string().min(1, 'State is required'),
  postalCode: z.string().regex(/^[0-9]{6}$/, 'Invalid postal code'),
  country: z.string().default('India'),
  isDefault: z.boolean().default(false),
  type: z.enum(['home', 'office', 'other']).default('home'),
});

// Product Schemas
export const createProductSchema = z.object({
  name: z.string().min(3, 'Product name must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  price: z.number().positive('Price must be positive'),
  discountPrice: z.number().positive().optional(),
  discountPercent: z.number().min(0).max(100).optional(),
  category: z.string().min(1, 'Category is required'),
  subcategory: z.string().optional(),
  // http(s) image URLs (pasted or from our upload endpoint); first one is the main image
  images: z.array(z.string().trim().regex(/^https?:\/\/\S+$/i, 'Each image must be an http(s) URL')).min(1, 'At least one image is required').max(8, 'You can add up to 8 images'),
  weight: z.string().optional(),
  unit: z.string().optional(),
  stock: z.number().int().min(0, 'Stock cannot be negative').default(0),
  tags: z.array(z.string()).default([]),
  isFeatured: z.boolean().default(false),
});

// discountPrice: null removes the sale price
export const updateProductSchema = createProductSchema.partial().extend({ discountPrice: z.number().positive().nullable().optional() });

// Cart Schemas
export const addToCartSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().positive('Quantity must be positive').default(1),
});

export const updateCartItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().positive('Quantity must be positive'),
});

// Order Schemas
export const createOrderSchema = z.object({
  userId: z.string().optional(), // Optional since it comes from auth
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().int().positive(),
      price: z.number().positive(),
    })
  ).min(1, 'Order must have at least one item'),
  shippingAddress: z.object({
    name: z.string(),
    phoneNumber: z.string(),
    addressLine1: z.string(),
    addressLine2: z.string().optional(),
    landmark: z.string().optional(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string(),
    country: z.string().optional(),
  }),
  billingAddress: z.object({
    name: z.string(),
    phoneNumber: z.string(),
    addressLine1: z.string(),
    addressLine2: z.string().optional(),
    landmark: z.string().optional(),
    city: z.string(),
    state: z.string(),
    postalCode: z.string(),
    country: z.string().optional(),
  }).optional(),
  paymentMethod: z.enum(['card', 'upi', 'netbanking', 'wallet', 'cod']),
  notes: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned']),
  trackingNumber: z.string().optional(),
});

// Review Schemas
export const createReviewSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  orderId: z.string().min(1, 'Order ID is required'),
  rating: z.number().int().min(1).max(5),
  title: z.string().min(3, 'Title must be at least 3 characters'),
  comment: z.string().min(10, 'Comment must be at least 10 characters'),
  images: z.array(z.string()).optional(),
});

// Category Schemas
export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters'),
  slug: z.string().min(2, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase with hyphens'),
  description: z.string().optional(),
  image: z.string().optional(),
  parentId: z.string().optional(),
  order: z.number().int().default(0),
});

// Vendor Schemas
export const registerVendorSchema = z.object({
  shopName: z.string().min(3, 'Shop name must be at least 3 characters'),
  shopDescription: z.string().min(10, 'Shop description must be at least 10 characters'),
  shopImage: z.string().optional(),
  shopLogo: z.string().optional(),
  bankDetails: z.object({
    accountHolderName: z.string().min(1, 'Account holder name is required'),
    accountNumber: z.string().min(1, 'Account number is required'),
    bankName: z.string().min(1, 'Bank name is required'),
    ifscCode: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code'),
  }),
});

// Pagination Schema
export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(12),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});

// Query Params
export const productQuerySchema = z.object({
  page: z.union([z.string(), z.number()]).optional().transform(val => val ? (typeof val === 'string' ? parseInt(val) : val) : 1),
  limit: z.union([z.string(), z.number()]).optional().transform(val => val ? (typeof val === 'string' ? parseInt(val) : val) : 12),
  category: z.string().optional(),
  search: z.string().optional(),
  q: z.string().optional(), // Alternative search parameter name
  vendor: z.string().optional(), // only this seller's products
  minPrice: z.union([z.string(), z.number()]).optional().transform(val => val ? (typeof val === 'string' ? parseFloat(val) : val) : undefined),
  maxPrice: z.union([z.string(), z.number()]).optional().transform(val => val ? (typeof val === 'string' ? parseFloat(val) : val) : undefined),
  rating: z.union([z.string(), z.number()]).optional().transform(val => val ? (typeof val === 'string' ? parseInt(val) : val) : undefined),
  inStock: z.union([z.string(), z.boolean()]).optional().transform(val => typeof val === 'string' ? val === 'true' : val),
  sort: z.string().optional(),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
});
