# Complete Data Models - Kaziranga Flavours Ecommerce

## Overview
Comprehensive data modeling for a full-featured ecommerce platform with 13 Mongoose models covering all aspects of the business.

## Models Structure

### 1. **User** (8 existing)
Core user authentication and profile
- Email, password (bcrypt hashed)
- Roles: customer, vendor, admin
- Personal info: firstName, lastName, phoneNumber, avatar
- Addresses (embedded)
- Wishlist references
- Email verification & password reset tokens

### 2. **Vendor** (8 existing)
Vendor/shop information
- Shop details: name, logo, banner, description
- Business info: GSTIN, PAN, business type
- Bank details for payments
- Verification status
- Rating and total orders

### 3. **Product** (8 existing)
Product catalog
- Basic info: name, description, price
- Pricing: discount price, discount percent
- Category and subcategory
- Images array (minimum 1 required)
- Inventory: stock, weight, unit
- Search: text indexes, tags
- Vendor reference
- Rating and review count

### 4. **Category** (8 existing)
Product categorization
- Name, slug, description
- Image for category display
- Hierarchical support (parent category)
- Active status
- Display order

### 5. **Order** (8 existing)
Order management
- Unique order ID (ORD-XXXXXXXXXX)
- Customer and items references
- Shipping & billing addresses
- Payment: method, status (pending/paid/failed/refunded)
- Status tracking: pending → confirmed → processing → shipped → delivered
- Pricing: subtotal, shipping, tax, discount, finalPrice
- Delivery tracking: number, estimated date, delivered date

### 6. **Cart** (8 existing)
Shopping cart
- User reference
- Cart items with quantity and price
- Auto-calculated total price
- Stock validation on add/update

### 7. **Review** (8 existing)
Product reviews
- Product, user, and order references
- Rating (1-5 stars)
- Title and comment
- Images support
- Helpful/not helpful counts
- Verified purchase flag
- Unique constraint: one review per user per product per order

### 8. **Coupon** (NEW ✨)
Discount coupons and promotions
- Unique code (auto-generated or custom)
- Discount types: percentage or fixed amount
- Min order value requirement
- Max discount cap
- Usage limits: total and per user
- Valid date range
- Category/product applicability
- Excluded products
- Active status

**Features:**
- Auto-generation: `COUP-XXXXXXXX`
- Validation method: `isValid()`
- Usage tracking

### 9. **Payment** (NEW ✨)
Payment transactions
- Unique payment ID (PAY-XXXXXXXXXXXX)
- Order and customer references
- Amount and currency
- Payment methods: credit_card, debit_card, UPI, net banking, wallet, COD
- Status: pending → processing → completed/failed/refunded/cancelled
- Gateway integration: transaction ID, gateway name
- Payment details: card info, UPI ID, bank name
- Refund support: amount, reason, date
- Metadata for additional info

### 10. **Address** (NEW ✨)
Customer addresses (separate collection)
- User reference
- Full address details with landmark
- Contact info: name, phone number
- Address type: home, office, other
- Default address flag
- Auto-management: only one default per user

**Why separate?**
- Better querying and management
- Address versioning for orders
- Reusability across services

### 11. **Wishlist** (NEW ✨)
Customer wishlist
- User and product references
- Added date tracking
- Notification preferences:
  - Notify on discount
  - Notify on back in stock
- Unique constraint: prevents duplicates

### 12. **Notification** (NEW ✨)
User notifications
- User reference
- Types: order, payment, promotion, system, review, vendor
- Title and message
- Additional data (JSON)
- Read status and timestamp
- Action URL for clickable notifications
- Priority levels: low, medium, high
- Auto-expiry support (TTL index)

### 13. **SupportTicket** (NEW ✨)
Customer support system
- Unique ticket ID (TKT-XXXXXXXXXX)
- User and optional order reference
- Subject and category: order, product, payment, delivery, return, other
- Priority: low, medium, high, urgent
- Status: open → in_progress → resolved/closed
- Message thread with attachments
- Sender role tracking: customer, vendor, admin, support
- Assignment to support staff
- Resolution tracking

## Database Relationships

```
User (1) ──────────> (*) Order
User (1) ──────────> (*) Address
User (1) ──────────> (*) Wishlist
User (1) ──────────> (1) Cart
User (1) ──────────> (*) Review
User (1) ──────────> (*) Notification
User (1) ──────────> (*) SupportTicket
User (1) ──────────> (*) Payment

Vendor (1) ────────> (*) Product
Vendor (1) ────────> User (1)

Product (*) ───────> (1) Vendor
Product (*) ───────> (1) Category
Product (1) ───────> (*) Review
Product (1) ───────> (*) Wishlist
Product (*) ───────> (*) Cart.items
Product (*) ───────> (*) Order.items

Order (1) ─────────> (*) Review
Order (1) ─────────> (1) Payment

Coupon (*) ────────> (1) User (creator)
```

## Indexes Strategy

### Performance Indexes
- User: email (unique), role
- Product: vendorId, category, rating, text search
- Order: customerId + createdAt, orderId, status, vendorId
- Review: productId + createdAt, userId, rating
- Cart: userId
- Address: userId + isDefault
- Wishlist: userId + productId (unique compound)
- Notification: userId + isRead, expiresAt (TTL)
- Payment: paymentId, orderId, customerId, status
- Coupon: code (unique), validFrom + validUntil, isActive
- SupportTicket: ticketId, userId + status, status + priority

### Unique Constraints
- User.email
- Product.sku (if added)
- Coupon.code
- Review: userId + productId + orderId (compound)
- Wishlist: userId + productId (compound)
- Payment.paymentId
- SupportTicket.ticketId

## Seeding Data

### Generated Test Data
✅ **6 Categories**: Assam Tea, Spices, Rice, Pickles & Chutneys, Sweets, Handicrafts
✅ **6 Users**: 1 admin, 3 customers, 2 vendors
✅ **2 Vendors**: Assam Tea House, Assam Flavours
✅ **12 Products**: Authentic Assamese products with images from Unsplash
✅ **3 Coupons**: WELCOME10 (10% off), FESTIVE20 (20% off), FLAT100 (₹100 off)
✅ **6 Addresses**: 2 per customer (home + office)
✅ **8 Reviews**: Verified purchase reviews with ratings
✅ **9 Wishlist Items**: 3 per customer
✅ **3 Carts**: Active carts with 2 products each
✅ **6 Orders**: Mix of delivered and confirmed orders
✅ **6 Payments**: Completed and pending payments
✅ **6 Notifications**: Order and promotion notifications
✅ **2 Support Tickets**: 1 resolved, 1 open

### Running Seeds
```bash
# Run comprehensive seed (recommended)
npm run seed:full

# Run basic seed
npm run seed
```

### Test Credentials
```
Admin:
  Email: admin@kazirangaflavours.com
  Password: Admin@123456

Customer:
  Email: customer1@example.com
  Password: Customer@123

Vendor:
  Email: vendor1@example.com
  Password: Vendor@123
```

## Business Logic Features

### Order Workflow
1. **Create Order**: Validate cart → deduct stock → create order → clear cart
2. **Payment**: Create payment record → update order payment status
3. **Fulfillment**: Vendor updates status → tracking number added
4. **Delivery**: Status updates → delivery confirmation
5. **Review**: After delivery, customer can review products

### Coupon System
- Validate coupon code and dates
- Check usage limits (total & per user)
- Verify min order value
- Apply category/product restrictions
- Calculate discount (percentage or fixed)
- Respect max discount cap
- Increment used count

### Inventory Management
- Stock deduction on order creation
- Stock restoration on order cancellation
- Out-of-stock wishlist notifications
- Low stock alerts for vendors

### Notification System
- Order status updates
- Payment confirmations
- Promotional offers
- Review requests
- Support ticket updates
- Wishlist price drops

## Data Validation

### Zod Schemas
All models use Zod for API request validation:
- User registration/login
- Product creation/update
- Order creation
- Cart operations
- Review submissions
- Coupon creation/application

### Mongoose Validation
- Required fields
- Enum validations
- Min/max values
- Custom validators (email, phone, etc.)
- Unique constraints
- Reference validation

## API Integration

All models are fully integrated with:
- ✅ Fastify routes
- ✅ Controllers with business logic
- ✅ Authentication middleware
- ✅ Role-based authorization
- ✅ Swagger/OpenAPI documentation
- ✅ Error handling
- ✅ Pagination support

## Next Steps

### Recommended Enhancements
1. **Analytics Models**
   - Sales reports
   - Vendor performance
   - Product analytics
   - User behavior tracking

2. **Marketing Models**
   - Email campaigns
   - Push notifications
   - Referral system
   - Loyalty points

3. **Advanced Features**
   - Product variants (size, color)
   - Subscription orders
   - Multi-vendor cart checkout
   - Return/refund management
   - Inventory alerts
   - Bulk operations

4. **Media Management**
   - Product image uploads
   - Image optimization
   - CDN integration

5. **Search & Filters**
   - Elasticsearch integration
   - Advanced filtering
   - Faceted search
   - Auto-suggestions

---

**Last Updated**: January 24, 2026
**Total Models**: 13
**Collections Seeded**: All ✅
