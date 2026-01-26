# Test Credentials & Seeded Data

This document contains login credentials and information about the seeded test data for the Kaziranga Flavours application.

## 🔐 Test Accounts

### Admin Account
- **Email:** `admin@kazirangaflavours.com`
- **Password:** `Admin@123456`
- **Role:** Admin
- **Access:** Full system access, user management, vendor verification, analytics

### Vendor Account
- **Email:** `vendor@kazirangaflavours.com`
- **Password:** `Vendor@123`
- **Role:** Vendor
- **Shop Name:** Kaziranga Flavours
- **Status:** Verified & Approved
- **Access:** Product management, order management, inventory updates, analytics

### Customer Accounts

#### Customer 1
- **Email:** `customer@kazirangaflavours.com`
- **Password:** `Customer@123`
- **Role:** Customer
- **Name:** Rahul Sharma
- **Phone:** 9876543210
- **Has:** Pre-configured addresses and cart items

#### Customer 2
- **Email:** `customer2@kazirangaflavours.com`
- **Password:** `Customer@123`
- **Role:** Customer
- **Name:** Priya Devi
- **Phone:** 8765432109
- **Has:** Pre-configured addresses and cart items

#### Customer 3
- **Email:** `customer3@kazirangaflavours.com`
- **Password:** `Customer@123`
- **Role:** Customer
- **Name:** Ankit Bora
- **Phone:** 7654321098
- **Has:** Pre-configured addresses and cart items

---

## 📊 Seeded Data Summary

### Categories
- **Total:** 8 categories
- **Types:** Spices & Seasonings, Rice & Grains, Teas, Oils & Ghee, Snacks, Pickles & Chutneys, Dry Fruits & Nuts, Honey & Jaggery

### Products
- **Total:** 150+ products
- **Vendor:** All products belong to "Kaziranga Flavours" vendor
- **Status:** All active and ready for purchase
- **Data Sources:** 
  - `large-products-data.ts`
  - `large-products-data-part2.ts`

### Addresses
- **Customer 1:** 2 addresses (1 default)
- **Customer 2:** 2 addresses (1 default)
- **Customer 3:** 2 addresses (1 default)
- **Location:** Guwahati, Assam

### Shopping Carts
- Each customer has pre-loaded cart items for testing checkout flow

---

## 🚀 Seeding the Database

### Run the Seed Script
```bash
# From the backend directory
npm run seed
```

### What the Seed Script Does:
1. Connects to MongoDB
2. Clears existing data (except admin user)
3. Creates 8 product categories
4. Creates vendor user and profile
5. Creates 150+ sample products
6. Creates 3 customer accounts
7. Creates addresses for each customer
8. Creates pre-filled shopping carts

### Important Notes:
- The admin account is preserved during seeding (not deleted)
- All passwords use bcrypt hashing with salt rounds = 10
- Vendor profile is automatically verified
- Products are linked to the vendor profile

---

## 🔧 API Endpoints

### Authentication
```
POST /api/auth/register   - Register new user
POST /api/auth/login      - Login user
POST /api/auth/logout     - Logout user
GET  /api/auth/me         - Get current user
```

### Products
```
GET  /api/products              - Get all products (paginated)
GET  /api/products/:id          - Get product by ID
GET  /api/products/trending     - Get trending products
GET  /api/products/search       - Search products
```

### Cart
```
GET    /api/cart                - Get user cart
POST   /api/cart/add            - Add item to cart
PUT    /api/cart/update         - Update cart item
DELETE /api/cart/remove/:id     - Remove item from cart
DELETE /api/cart/clear          - Clear entire cart
```

### Orders
```
GET  /api/orders              - Get user orders
POST /api/orders              - Create new order
GET  /api/orders/:id          - Get order by ID
PUT  /api/orders/:id/status   - Update order status (Vendor/Admin)
```

### User Profile
```
GET    /api/user/profile         - Get user profile
PUT    /api/user/profile         - Update user profile
GET    /api/user/addresses       - Get user addresses
POST   /api/user/addresses       - Add new address
PUT    /api/user/addresses/:id   - Update address
DELETE /api/user/addresses/:id   - Delete address
GET    /api/user/wishlist        - Get wishlist
POST   /api/user/wishlist        - Add to wishlist
DELETE /api/user/wishlist/:id    - Remove from wishlist
```

### Vendor Endpoints (Requires Vendor Role)
```
GET /api/vendor/dashboard        - Get vendor dashboard stats
GET /api/vendor/products         - Get vendor products
GET /api/vendor/orders           - Get vendor orders
PUT /api/vendor/profile          - Update vendor profile
GET /api/vendor/analytics        - Get vendor analytics
```

### Admin Endpoints (Requires Admin Role)
```
GET /api/admin/dashboard         - Get admin dashboard
GET /api/admin/users             - Get all users
GET /api/admin/vendors           - Get all vendors
PUT /api/admin/vendors/:id       - Verify/reject vendor
GET /api/admin/products          - Get all products
GET /api/admin/orders            - Get all orders
GET /api/admin/analytics         - Get system analytics
```

---

## 🧪 Testing Workflows

### 1. Customer Flow
1. Login as customer (`customer@kazirangaflavours.com`)
2. Browse products: `GET /api/products`
3. View product details: `GET /api/products/:id`
4. Add to cart: `POST /api/cart/add`
5. View cart: `GET /api/cart`
6. Checkout: `POST /api/orders`
7. View orders: `GET /api/orders`

### 2. Vendor Flow
1. Login as vendor (`vendor@kazirangaflavours.com`)
2. View dashboard: `GET /api/vendor/dashboard`
3. Manage products: `GET /api/vendor/products`
4. View orders: `GET /api/vendor/orders`
5. Update order status: `PUT /api/orders/:id/status`

### 3. Admin Flow
1. Login as admin (`admin@kazirangaflavours.com`)
2. View dashboard: `GET /api/admin/dashboard`
3. Manage users: `GET /api/admin/users`
4. Verify vendors: `PUT /api/admin/vendors/:id`
5. View all orders: `GET /api/admin/orders`
6. View analytics: `GET /api/admin/analytics`

---

## 📝 Sample API Requests

### Login Request
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "customer@kazirangaflavours.com",
    "password": "Customer@123"
  }'
```

### Get Products
```bash
curl http://localhost:3001/api/products?page=1&limit=12
```

### Add to Cart (Requires Authentication)
```bash
curl -X POST http://localhost:3001/api/cart/add \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "productId": "PRODUCT_ID",
    "quantity": 1
  }'
```

---

## 🔑 JWT Token Usage

After logging in, you'll receive a JWT token in the response:
```json
{
  "success": true,
  "data": {
    "user": { ... },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

Use this token in the `Authorization` header for protected endpoints:
```
Authorization: Bearer YOUR_JWT_TOKEN
```

---

## 🛠️ Environment Variables

Create a `.env` file in the backend root with:

```env
# Server
NODE_ENV=development
PORT=3001

# Database
MONGODB_URI=mongodb://localhost:27017/kaziranga-flavours

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# Admin Account (for seeding)
ADMIN_EMAIL=admin@kazirangaflavours.com
ADMIN_PASSWORD=Admin@123456

# Pagination
DEFAULT_PAGE_SIZE=12
MAX_PAGE_SIZE=100
```

---

## 📞 Support

For issues or questions:
- Check the API documentation
- Review the seed script: `src/scripts/seed.ts`
- Verify MongoDB connection
- Ensure all dependencies are installed: `npm install`

---

## ⚠️ Security Notes

**IMPORTANT:** These are TEST credentials only!
- Never use these credentials in production
- Change all passwords before deploying
- Update JWT_SECRET in production
- Enable proper authentication and rate limiting
- Use environment variables for sensitive data

---

## 📅 Last Updated
January 25, 2026
