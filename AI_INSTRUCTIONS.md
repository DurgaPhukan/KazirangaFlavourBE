# 🤖 AI Coding Instructions for Kaziranga Flavours Backend

## Purpose
These instructions help AI assistants (like Claude, ChatGPT, GitHub Copilot) understand the backend architecture, patterns, and standards for accurate code generation.

---

## 🏗️ Project Architecture Overview

### Tech Stack
- **Framework**: Fastify 5 (High-performance Node.js framework)
- **Language**: TypeScript (strict mode, ES modules)
- **Database**: MongoDB 7 with Mongoose ODM
- **Authentication**: JWT (@fastify/jwt) with refresh tokens
- **Validation**: Fastify JSON Schema + Zod
- **File Upload**: @fastify/multipart
- **Security**: @fastify/cors, @fastify/helmet, @fastify/rate-limit
- **Documentation**: Fastify Swagger (@fastify/swagger)

### Project Structure
```
src/
├── app.ts                 # Fastify app initialization
├── server.ts              # Server entry point
├── config/                # Configuration files
│   └── database.ts        # MongoDB connection
├── models/                # Mongoose models (14 models)
│   ├── User.ts            # User model (customer/vendor/admin)
│   ├── Vendor.ts          # Vendor profile
│   ├── Product.ts         # Product catalog
│   ├── Order.ts           # Order management
│   ├── Cart.ts            # Shopping cart
│   ├── Category.ts        # Product categories
│   ├── Notification.ts    # Notification system
│   ├── Review.ts          # Product reviews
│   ├── Payment.ts         # Payment records
│   ├── Coupon.ts          # Discount coupons
│   ├── Wishlist.ts        # User wishlist
│   ├── Address.ts         # Delivery addresses
│   └── SupportTicket.ts   # Customer support
├── controllers/           # Request handlers (business logic)
│   ├── authController.ts          # Authentication & authorization
│   ├── userController.ts          # User profile management
│   ├── productController.ts       # Product CRUD
│   ├── vendorController.ts        # Vendor operations & analytics
│   ├── adminController.ts         # Admin operations
│   ├── cartController.ts          # Cart operations
│   ├── orderController.ts         # Order processing
│   ├── categoryController.ts      # Category management
│   ├── reviewController.ts        # Review system
│   └── notificationController.ts  # Notification system
├── routes/                # API route definitions
│   ├── index.ts           # Route aggregator
│   ├── authRoutes.ts      # /auth routes
│   ├── userRoutes.ts      # /user routes
│   ├── productRoutes.ts   # /products routes
│   ├── vendorRoutes.ts    # /vendor routes (protected)
│   ├── adminRoutes.ts     # /admin routes (protected)
│   ├── cartRoutes.ts      # /cart routes
│   ├── orderRoutes.ts     # /orders routes
│   ├── categoryRoutes.ts  # /categories routes
│   └── notificationRoutes.ts # /notifications routes
├── middleware/            # Custom middleware
│   ├── auth.ts            # JWT authentication & role checking
│   └── errorHandler.ts    # Global error handling
├── utils/                 # Utility functions
│   ├── notificationHelper.ts  # Notification creation helpers
│   └── validators.ts      # Zod validation schemas
├── types/                 # TypeScript type definitions
│   └── index.ts           # All interface definitions
└── scripts/               # Database scripts
    └── seedDatabase.ts    # Seed initial data
```

---

## 🔐 Authentication & Authorization

### User Roles
```typescript
type UserRole = 'customer' | 'vendor' | 'admin';

// Role hierarchy:
// customer - Can browse, order, review
// vendor   - Customer + manage products, view analytics
// admin    - Full system access
```

### Authentication Flow
```typescript
// 1. Register/Login → JWT token generated
POST /auth/register
POST /auth/login
Response: {
  accessToken: string;   // Short-lived (1h)
  refreshToken: string;  // Long-lived (7d)
  user: { id, email, role, ... }
}

// 2. Protected routes use authenticate middleware
// 3. Role-specific routes use requireAdmin/requireVendor
// 4. Refresh token on 401
POST /auth/refresh-token
```

### Middleware Usage
```typescript
import { authenticate, requireAdmin, requireVendor } from '../middleware/auth.js';

// Public route (no auth)
fastify.get('/products', getAllProducts);

// Authenticated route (any logged-in user)
fastify.get('/profile', { onRequest: [authenticate] }, getProfile);

// Admin-only route
fastify.post('/admin/users', 
  { onRequest: [authenticate, requireAdmin] }, 
  createUser
);

// Vendor-only route
fastify.post('/vendor/products', 
  { onRequest: [authenticate, requireVendor] }, 
  createProduct
);
```

---

## 💾 Database Models & Schemas

### Model Patterns
```typescript
// ✅ DO: Use proper Mongoose schema
import mongoose, { Schema } from 'mongoose';
import type { IProduct } from '../types/index.js';

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category' },
    images: [{ type: String }],
    stock: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,  // Adds createdAt, updatedAt
  }
);

// Add indexes for performance
productSchema.index({ vendorId: 1, isActive: 1 });
productSchema.index({ category: 1 });

export const Product = mongoose.model<IProduct>('Product', productSchema);

// ✅ DO: Define TypeScript interface in types/index.ts
export interface IProduct {
  _id?: Types.ObjectId;
  name: string;
  price: number;
  vendorId: Types.ObjectId;
  category?: Types.ObjectId | string;
  images: string[];
  stock: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### Key Models
```typescript
// User Model - Customer, Vendor, Admin
IUser {
  email, password, firstName, lastName, role, phoneNumber
  addresses, wishlist, isActive, isEmailVerified
}

// Vendor Model - Vendor business profile
IVendor {
  userId, shopName, shopDescription, shopImage
  bankDetails, isVerified, verificationStatus
  rating, totalReviews, totalProducts, totalSales
}

// Order Model - Order management
IOrder {
  orderId, userId, items[], totalAmount, deliveryCharge
  deliveryAddress, status, paymentStatus, paymentMethod
}

// Notification Model - Real-time notifications
INotification {
  userId, type, title, message, data
  isRead, actionUrl, priority, expiresAt
}
```

---

## 🎯 Controller Patterns

### Standard Controller Structure
```typescript
import type { FastifyRequest, FastifyReply } from 'fastify';
import { Product } from '../models/index.js';

// ✅ DO: Proper error handling with try-catch
export const getProducts = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    // 1. Extract and validate query parameters
    const { page = 1, limit = 20, category } = req.query as {
      page?: number;
      limit?: number;
      category?: string;
    };

    // 2. Build query filter
    const filter: any = { isActive: true };
    if (category) filter.category = category;

    // 3. Execute database query with pagination
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name slug')
        .populate('vendorId', 'shopName')
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({ createdAt: -1 })
        .lean(),
      Product.countDocuments(filter),
    ]);

    // 4. Send successful response
    reply.send({
      success: true,
      data: {
        products,
        pagination: {
          total,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    // 5. Handle errors
    console.error('Get products error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch products',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// ✅ DO: Validate user ownership for updates
export const updateProduct = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const userId = (req.user as any)?._id;
    const updates = req.body as Partial<IProduct>;

    // Find product and check ownership
    const product = await Product.findById(id);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    // Verify vendor owns this product
    const vendor = await Vendor.findOne({ userId });
    if (!vendor || product.vendorId.toString() !== vendor._id.toString()) {
      return reply.status(403).send({
        success: false,
        message: 'Unauthorized to update this product',
      });
    }

    // Update product
    Object.assign(product, updates);
    await product.save();

    reply.send({
      success: true,
      message: 'Product updated successfully',
      data: { product },
    });
  } catch (error) {
    console.error('Update product error:', error);
    reply.status(500).send({
      success: false,
      message: 'Failed to update product',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
```

### Response Format Standards
```typescript
// ✅ Success Response
{
  success: true,
  message?: string,
  data: {
    // Response data
  }
}

// ✅ Error Response
{
  success: false,
  message: string,
  error?: string
}

// ✅ Paginated Response
{
  success: true,
  data: {
    items: [...],
    pagination: {
      total: number,
      page: number,
      limit: number,
      totalPages: number
    }
  }
}
```

---

## 🛣️ Route Definition Patterns

### Route with Schema Validation
```typescript
import type { FastifyInstance } from 'fastify';
import { authenticate, requireVendor } from '../middleware/auth.js';
import { createProduct, updateProduct } from '../controllers/productController.js';

export default async function productRoutes(fastify: FastifyInstance) {
  // Public route with schema
  fastify.get('/', {
    schema: {
      tags: ['Product'],
      summary: 'Get all products',
      description: 'Retrieve paginated product list with filters',
      querystring: {
        type: 'object',
        properties: {
          page: { type: 'number', default: 1 },
          limit: { type: 'number', default: 20 },
          category: { type: 'string' },
          search: { type: 'string' },
        },
      },
      response: {
        200: {
          description: 'Products retrieved successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: { type: 'object' },
          },
        },
      },
    },
  }, getAllProducts);

  // Protected route (vendor only)
  fastify.post('/', {
    onRequest: [authenticate, requireVendor],
    schema: {
      tags: ['Product'],
      summary: 'Create product',
      description: 'Create a new product (Vendor only)',
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['name', 'price', 'description'],
        properties: {
          name: { type: 'string', minLength: 2 },
          price: { type: 'number', minimum: 0 },
          description: { type: 'string' },
          stock: { type: 'number', minimum: 0 },
        },
      },
      response: {
        201: {
          description: 'Product created successfully',
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            message: { type: 'string' },
            data: { type: 'object' },
          },
        },
      },
    },
  }, createProduct);

  // Route with path parameters
  fastify.put('/:id', {
    onRequest: [authenticate, requireVendor],
    schema: {
      tags: ['Product'],
      summary: 'Update product',
      params: {
        type: 'object',
        required: ['id'],
        properties: {
          id: { type: 'string', description: 'Product ID' },
        },
      },
    },
  }, updateProduct);
}
```

---

## 🔔 Notification System

### Creating Notifications
```typescript
import { notifyNewOrder, notifyOrderStatusUpdate } from '../utils/notificationHelper.js';

// When order is created
await notifyNewOrder(vendorId, orderId, orderNumber);

// When order status changes
await notifyOrderStatusUpdate(customerId, orderId, orderNumber, 'shipped');

// When vendor is verified
await notifyVendorVerification(vendorUserId, 'approved');

// Custom notification
await createNotification({
  userId: 'user123',
  type: 'system',
  title: 'Welcome!',
  message: 'Welcome to Kaziranga Flavours',
  actionUrl: '/dashboard',
  priority: 'medium',
});
```

### Notification Types
```typescript
type NotificationType = 
  | 'order'      // Order updates (new order, status change)
  | 'payment'    // Payment updates (success, failure, refund)
  | 'promotion'  // Marketing & promotions
  | 'system'     // System messages
  | 'review'     // Product reviews
  | 'vendor';    // Vendor-specific (verification, etc.)

type NotificationPriority = 'low' | 'medium' | 'high';
```

---

## 📊 Analytics & Reporting

### Vendor Analytics
```typescript
// Endpoint: GET /vendor/analytics?dateRange=7days
// Returns comprehensive analytics for vendor dashboard

Response {
  totalRevenue, totalOrders, avgOrderValue
  conversionRate, customerRetention
  revenueData: {
    labels: ['Mon', 'Tue', ...],
    data: [1200, 1500, ...]
  },
  topProducts: [...],
  categoryRevenue: {...}
}
```

### Admin Analytics
```typescript
// Endpoint: GET /admin/dashboard
// Returns system-wide statistics

Response {
  totalUsers, totalVendors, totalProducts, totalOrders
  totalRevenue, pendingVendors, activeVendors
  recentActivities: [...],
  pendingActions: [...]
}
```

---

## 🔍 Search & Filtering Patterns

### Advanced Query Building
```typescript
// ✅ DO: Build dynamic filters
const filter: any = { isActive: true };

if (category) filter.category = category;
if (minPrice || maxPrice) {
  filter.price = {};
  if (minPrice) filter.price.$gte = minPrice;
  if (maxPrice) filter.price.$lte = maxPrice;
}

if (search) {
  filter.$or = [
    { name: { $regex: new RegExp(search, 'i') } },
    { description: { $regex: new RegExp(search, 'i') } },
    { tags: { $in: [new RegExp(search, 'i')] } },
  ];
}

// Execute with pagination
const products = await Product.find(filter)
  .skip((page - 1) * limit)
  .limit(limit)
  .sort({ createdAt: -1 });
```

---

## 🚀 Performance Optimization

### Database Queries
```typescript
// ✅ DO: Use Promise.all for parallel queries
const [products, total, categories] = await Promise.all([
  Product.find(filter).limit(20),
  Product.countDocuments(filter),
  Category.find({ isActive: true }),
]);

// ✅ DO: Use .lean() for read-only operations
const products = await Product.find().lean(); // Returns plain JS objects

// ✅ DO: Use select() to limit fields
const users = await User.find().select('firstName lastName email');

// ✅ DO: Add indexes for frequently queried fields
productSchema.index({ vendorId: 1, isActive: 1 });
productSchema.index({ category: 1 });

// ❌ DON'T: Load full documents unnecessarily
const user = await User.findById(id); // Loads everything
const user = await User.findById(id).select('firstName lastName'); // Better
```

### Aggregation Pipelines
```typescript
// Calculate revenue by category
const categoryRevenue = await Order.aggregate([
  { $match: { paymentStatus: 'paid' } },
  { $unwind: '$items' },
  {
    $lookup: {
      from: 'products',
      localField: 'items.productId',
      foreignField: '_id',
      as: 'product',
    },
  },
  { $unwind: '$product' },
  {
    $group: {
      _id: '$product.category',
      totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      totalOrders: { $sum: 1 },
    },
  },
  { $sort: { totalRevenue: -1 } },
]);
```

---

## 🔒 Security Best Practices

### Password Handling
```typescript
// ✅ DO: Hash passwords before saving
import bcrypt from 'bcrypt';

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// ✅ DO: Never send passwords in responses
const user = await User.findById(id).select('-password');
```

### Input Validation
```typescript
// ✅ DO: Validate all inputs
const { email, password } = req.body as { email: string; password: string };

if (!email || !password) {
  return reply.status(400).send({
    success: false,
    message: 'Email and password are required',
  });
}

// ✅ DO: Sanitize user inputs
const sanitizedName = name.trim();
```

### Rate Limiting
```typescript
// Applied globally in app.ts
await fastify.register(import('@fastify/rate-limit'), {
  max: 100,            // 100 requests
  timeWindow: '1 minute',
});

// Route-specific rate limiting
fastify.post('/auth/login', {
  config: {
    rateLimit: {
      max: 5,
      timeWindow: '1 minute',
    },
  },
}, login);
```

---

## 🛠️ Utility Functions

### Notification Helpers (src/utils/notificationHelper.ts)
```typescript
// Auto-create notifications for common events
notifyNewOrder(vendorId, orderId, orderNumber)
notifyOrderStatusUpdate(customerId, orderId, orderNumber, status)
notifyPaymentStatus(customerId, orderId, orderNumber, status, amount)
notifyVendorVerification(vendorUserId, status, reason?)
notifyNewReview(vendorId, productId, productName, rating, reviewerName)
notifyLowStock(vendorId, productId, productName, currentStock)
createBulkNotifications(userIds[], params)
```

---

## 📝 Code Review Checklist

Before committing code, ensure:
- [ ] All TypeScript interfaces defined in `src/types/index.ts`
- [ ] Proper error handling with try-catch
- [ ] Authentication middleware applied to protected routes
- [ ] Database indexes added for frequently queried fields
- [ ] Response format follows standards (success, message, data)
- [ ] Passwords never exposed in responses
- [ ] Input validation implemented
- [ ] Console.log replaced with proper logging (console.error for errors)
- [ ] Mongoose queries use .lean() where appropriate
- [ ] No sensitive data logged
- [ ] Proper HTTP status codes (200, 201, 400, 401, 403, 404, 500)

---

## 🔄 Common Workflows

### Adding a New API Endpoint
1. Define interface in `src/types/index.ts`
2. Create/update Mongoose model in `src/models/`
3. Create controller function in `src/controllers/`
4. Add route in `src/routes/`
5. Register route in `src/routes/index.ts`
6. Test with Postman/Thunder Client

### Adding Role-Based Access
```typescript
// For admin-only
fastify.addHook('onRequest', authenticate);
fastify.addHook('onRequest', requireAdmin);

// For vendor-only
fastify.post('/vendor/products', 
  { onRequest: [authenticate, requireVendor] },
  handler
);
```

### Creating Auto-Notifications
```typescript
// In your controller after an event
import { notifyOrderStatusUpdate } from '../utils/notificationHelper.js';

// After updating order status
try {
  await notifyOrderStatusUpdate(userId, orderId, orderNumber, newStatus);
} catch (error) {
  console.error('Failed to send notification:', error);
  // Don't fail the main operation if notification fails
}
```

---

## 📚 API Endpoint Structure

### Base URL
```
http://localhost:3001/api
```

### Available Routes
```
/auth/*           - Authentication (login, register, refresh)
/user/*           - User profile, addresses, wishlist
/products/*       - Product catalog (public + vendor CRUD)
/categories/*     - Product categories
/cart/*           - Shopping cart operations
/orders/*         - Order management
/vendor/*         - Vendor dashboard & analytics (protected)
/admin/*          - Admin operations (protected)
/notifications/*  - Notification system (protected)
```

---

## 🐛 Common Issues & Solutions

### Issue: Mongoose validation errors
```typescript
// ✅ Solution: Handle validation errors properly
try {
  await product.save();
} catch (error: any) {
  if (error.name === 'ValidationError') {
    return reply.status(400).send({
      success: false,
      message: 'Validation failed',
      errors: Object.values(error.errors).map((e: any) => e.message),
    });
  }
  throw error;
}
```

### Issue: JWT token expiration
```typescript
// ✅ Solution: Implement refresh token logic
if (error.message === 'Token expired') {
  // Frontend should call /auth/refresh-token
  // And retry the original request
}
```

---

## 💡 Pro Tips

1. **Always use .lean()** for read-only queries (30-40% faster)
2. **Index your queries** - Check query performance with `.explain()`
3. **Use aggregation pipelines** for complex data transformations
4. **Batch operations** with Promise.all for parallel execution
5. **Monitor MongoDB** indexes and query performance
6. **Never expose full error stacks** to clients (security risk)
7. **Use transactions** for multi-document operations (orders + payment)
8. **Cache frequently accessed data** (categories, featured products)

---

**Last Updated**: January 25, 2026
**Version**: 2.0.0
**API Version**: v1