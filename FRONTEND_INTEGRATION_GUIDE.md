# Quick Start Guide for Frontend Integration

## 🚀 Server Information

- **Base URL:** `http://localhost:3001/api`
- **Documentation:** `http://localhost:3001/documentation`
- **Health Check:** `http://localhost:3001/api/health`

---

## 🔑 Authentication

### 1. Register a New User
```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phoneNumber": "9876543210",
  "role": "customer"  // or "vendor"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": { ... },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### 2. Login
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### 3. Use JWT Token in Requests
```bash
GET /api/user/profile
Authorization: Bearer <your_jwt_token>
```

---

## 📦 Test Credentials (From Seeded Data)

### Customer Accounts
```
Email: aarav.sharma@example.com
Password: customer123

Email: priya.das@example.com  
Password: customer123
```

### Vendor Accounts
```
Email: ravi.saikia@example.com
Password: vendor123

Email: maya.gogoi@example.com
Password: vendor123
```

### Admin Account
```
Email: admin@kazirangaflavours.com
Password: admin123
```

---

## 🛍️ Sample API Calls

### Get All Products
```bash
GET /api/products?page=1&limit=20
```

### Get Products by Category
```bash
GET /api/products/category/<categoryId>
```

### Search Products
```bash
GET /api/products/search?q=tea&page=1
```

### Get Trending Products
```bash
GET /api/products/trending?limit=10
```

### Add to Cart (Requires Auth)
```bash
POST /api/cart/add
Authorization: Bearer <token>
Content-Type: application/json

{
  "productId": "6789abcd1234ef5678901234",
  "quantity": 2
}
```

### Get User Cart (Requires Auth)
```bash
GET /api/cart
Authorization: Bearer <token>
```

### Create Order (Requires Auth)
```bash
POST /api/orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "shippingAddress": {
    "fullName": "John Doe",
    "phoneNumber": "9876543210",
    "addressLine1": "123 Main St",
    "city": "Guwahati",
    "state": "Assam",
    "pincode": "781001"
  },
  "paymentMethod": "cod"
}
```

### Get User Profile (Requires Auth)
```bash
GET /api/user/profile
Authorization: Bearer <token>
```

### Add Product Review (Requires Auth + Purchase)
```bash
POST /api/products/<productId>/reviews
Authorization: Bearer <token>
Content-Type: application/json

{
  "rating": 5,
  "title": "Excellent product!",
  "comment": "Very authentic Assamese tea. Loved it!"
}
```

---

## 🏪 Vendor Endpoints (Requires Vendor Role)

### Get Vendor Dashboard
```bash
GET /api/vendor/dashboard
Authorization: Bearer <vendor_token>
```

### Get Vendor Products
```bash
GET /api/vendor/products?page=1&limit=20
Authorization: Bearer <vendor_token>
```

### Get Vendor Orders
```bash
GET /api/vendor/orders?status=pending
Authorization: Bearer <vendor_token>
```

### Update Inventory
```bash
PUT /api/vendor/inventory/<productId>
Authorization: Bearer <vendor_token>
Content-Type: application/json

{
  "stock": 50
}
```

---

## 👑 Admin Endpoints (Requires Admin Role)

### Get Admin Dashboard
```bash
GET /api/admin/dashboard
Authorization: Bearer <admin_token>
```

### Get All Users
```bash
GET /api/admin/users?page=1&limit=20&role=customer
Authorization: Bearer <admin_token>
```

### Verify Vendor
```bash
PUT /api/admin/vendors/<vendorId>/verify
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "status": "verified"  // or "rejected"
}
```

### Get All Products (Admin)
```bash
GET /api/admin/products?page=1&limit=20
Authorization: Bearer <admin_token>
```

### Toggle Product Status
```bash
PUT /api/admin/products/<productId>/toggle-status
Authorization: Bearer <admin_token>
```

---

## 📱 Frontend axios Configuration (Already Set Up)

Your frontend already has the axios client configured correctly:

```typescript
// File: src/api/client.ts
const apiClient = axios.create({
  baseURL: 'http://localhost:3001/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// JWT token is automatically added from localStorage
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

---

## 🔄 Migration Steps

### 1. Remove Dummy Data
Remove or comment out files like:
- `src/constants/dummyData.ts`
- Any hardcoded product/user arrays

### 2. Update API Calls
Replace dummy data fetches with real API calls:

**Before:**
```typescript
const products = dummyProducts;
```

**After:**
```typescript
const response = await apiClient.get('/products');
const products = response.data.data.products;
```

### 3. Handle Authentication
Store JWT token after login:
```typescript
const response = await apiClient.post('/auth/login', credentials);
const { token, user } = response.data.data;
localStorage.setItem('token', token);
localStorage.setItem('user', JSON.stringify(user));
```

### 4. Handle Pagination
The API returns pagination data:
```typescript
{
  "success": true,
  "data": {
    "products": [...],
    "pagination": {
      "total": 100,
      "page": 1,
      "limit": 20,
      "totalPages": 5
    }
  }
}
```

---

## 🐛 Common Issues & Solutions

### Issue: CORS Error
**Solution:** Backend already has CORS enabled for all origins. If you see CORS errors, check that:
- Backend server is running on port 3001
- Frontend is using `http://localhost:3001/api` as base URL

### Issue: 401 Unauthorized
**Solution:** 
- Check that JWT token is in localStorage
- Token might be expired (default: 7 days)
- Re-login to get a fresh token

### Issue: 404 Not Found
**Solution:**
- Check endpoint URL matches backend routes
- Verify route prefix is `/api` not just `/`
- Check Swagger docs for correct endpoint path

### Issue: Empty Response
**Solution:**
- Database might be empty
- Run seed script: `npm run seed:full`
- Check MongoDB Atlas connection

---

## 📊 Available Seeded Data

After running the seed script, you'll have:
- **6 Categories:** Assamese Tea, Traditional Snacks, Spices, Rice, Sweets, Bamboo Products
- **12 Products:** Authentic Assamese products with images and descriptions
- **6 Users:** 4 customers, 2 vendors
- **Sample Orders:** 6 orders with different statuses
- **Reviews:** 8 product reviews

---

## 🧪 Testing Workflow

1. **Start Backend Server**
   ```bash
   cd KazirangaFlavoursBE
   npm start
   ```

2. **Verify Server**
   ```bash
   curl http://localhost:3001/api/health
   ```

3. **Test Authentication**
   - Register a new user via Swagger or Postman
   - Login and save the JWT token
   - Use token in subsequent requests

4. **Test Protected Routes**
   - Try accessing `/api/user/profile` without token (should fail)
   - Add Authorization header with token (should succeed)

5. **Test Role-Based Access**
   - Login as customer: Can't access `/api/vendor/dashboard`
   - Login as vendor: Can access vendor routes
   - Login as admin: Can access all routes

---

## 📚 Resources

- **Swagger UI:** http://localhost:3001/documentation
  - Interactive API testing
  - Request/response examples
  - Schema definitions

- **Postman Collection:** Create one from Swagger export
  - File → Export → OpenAPI 3.0 JSON
  - Import into Postman

---

## ✅ Ready to Integrate!

Your backend is fully functional and waiting for frontend connections. Start by:

1. Testing health endpoint
2. Logging in with test credentials
3. Fetching products
4. Building your first feature (e.g., product listing page)

Happy coding! 🚀
