import type { PaginatedResponse } from '../types/index.js';
import { config } from '../config/index.js';

export const getPaginationParams = (query: any): { skip: number; limit: number; sort: any } => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(
    config.pagination.maxPageSize,
    parseInt(query.limit) || config.pagination.defaultPageSize
  );
  const skip = (page - 1) * limit;

  // Build sort object
  const sort: any = {};
  if (query.sort) {
    // Handle sort formats like 'price_asc', 'rating_desc', etc.
    const sortParts = query.sort.split('_');
    if (sortParts.length === 2) {
      let [field, direction] = sortParts;
      
      // Map frontend field names to backend field names
      const fieldMap: Record<string, string> = {
        'soldCount': 'isFeatured', // Featured products
        'createdAt': 'createdAt',
        'price': 'price',
        'rating': 'rating',
      };
      
      const mappedField = fieldMap[field] || field;
      const sortDirection = direction === 'asc' ? 1 : -1;
      
      // For featured sorting, also sort by rating and reviewCount as secondary criteria
      if (mappedField === 'isFeatured') {
        sort[mappedField] = sortDirection;
        sort.rating = -1;
        sort.reviewCount = -1;
      } else {
        sort[mappedField] = sortDirection;
      }
    } else {
      // Fallback: use sort as field name with order parameter
      const order = query.order === 'asc' ? 1 : -1;
      sort[query.sort] = order;
    }
  } else {
    sort.createdAt = -1; // Default sort by newest
  }

  return { skip, limit, sort };
};

export const buildPaginatedResponse = <T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> => {
  return {
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    },
  };
};

export const generateSlug = (text: string): string => {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const calculateDiscountPercent = (price: number, discountPrice: number): number => {
  return Math.round(((price - discountPrice) / price) * 100);
};

export const formatPrice = (price: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(price);
};

export const isValidObjectId = (id: string): boolean => {
  return /^[0-9a-fA-F]{24}$/.test(id);
};

export const sanitizeUser = (user: any) => {
  // Convert Mongoose document to plain object
  const obj = user.toObject ? user.toObject() : user;
  
  // Return a clean object with explicit properties
  return {
    id: obj._id.toString(),
    email: obj.email,
    firstName: obj.firstName,
    lastName: obj.lastName,
    role: obj.role,
    phoneNumber: obj.phoneNumber,
    wishlist: obj.wishlist || [],
    isActive: obj.isActive,
    isEmailVerified: obj.isEmailVerified,
    addresses: obj.addresses || [],
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};
