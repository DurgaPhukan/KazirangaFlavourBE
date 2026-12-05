import type { Types } from 'mongoose';

export interface IUser {
  _id?: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  role: 'customer' | 'vendor' | 'admin';
  phoneNumber: string;
  avatar?: string;
  addresses?: IAddress[];
  wishlist?: string[];
  isActive: boolean;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAddress {
  _id?: string;
  name?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  type: 'home' | 'office' | 'other';
}

export interface IVendor {
  _id?: string;
  userId: string;
  shopName: string;
  shopDescription: string;
  shopImage?: string;
  shopLogo?: string;
  bankDetails: {
    accountHolderName: string;
    accountNumber: string;
    bankName: string;
    ifscCode: string;
  };
  isVerified: boolean;
  verificationStatus: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  verificationDocuments?: string[];
  rating: number;
  totalReviews: number;
  totalProducts: number;
  totalSales: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IProduct {
  _id?: Types.ObjectId;
  name: string;
  description: string;
  price: number;
  discountPrice?: number;
  discountPercent?: number;
  category: Types.ObjectId | string;
  subcategory?: string;
  images: string[];
  weight?: string;
  unit?: string;
  stock: number;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  vendorId: Types.ObjectId;
  tags: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICart {
  _id?: string;
  userId: string;
  items: ICartItem[];
  totalPrice: number;
  updatedAt: Date;
}

export interface ICartItem {
  productId: string;
  quantity: number;
  price: number;
}

export interface IOrder {
  _id?: string;
  orderId: string;
  customerId: string;
  checkoutId?: string;
  vendorId?: string;
  parcelIndex?: number;
  parcelCount?: number;
  items: IOrderItem[];
  shippingAddress: IAddress;
  billingAddress: IAddress;
  paymentMethod: 'card' | 'upi' | 'netbanking' | 'wallet' | 'cod';
  paymentStatus: 'pending' | 'processing' | 'paid' | 'failed' | 'refunded' | 'cod';
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'returned';
  totalAmount: number;
  shippingCost: number;
  discount: number;
  taxAmount: number;
  finalPrice: number;
  notes?: string;
  trackingNumber?: string;
  courier?: string;
  statusHistory: { status: string; at: Date; note?: string; byRole?: string }[];
  estimatedDelivery?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IOrderItem {
  productId: string;
  vendorId: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

export interface ICategory {
  _id?: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  parentId?: string;
  isActive: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IReview {
  _id?: string;
  productId: string;
  userId: string;
  orderId?: string;
  likedBy?: string[];
  rating: number;
  title?: string;
  comment: string;
  images?: string[];
  helpful: number;
  notHelpful: number;
  isVerifiedPurchase: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}
