# 📚 Swagger API Documentation

## ✅ Swagger Integration Complete!

Your KazirangaFlavours API now has **interactive Swagger documentation** with a beautiful UI to explore and test all endpoints.

---

## 🚀 Access Swagger UI

### Start the Server
```bash
npm run dev
```

### Open Swagger Documentation
Navigate to: **http://localhost:3001/documentation**

You'll see an interactive API documentation with:
- ✅ All endpoints organized by tags
- ✅ Request/response schemas
- ✅ Try it out functionality
- ✅ Authentication support
- ✅ Example values
- ✅ Real-time testing

---

## 📋 Available Endpoints in Swagger

### 🔐 Authentication
- **POST** `/api/auth/register` - Register new user
- **POST** `/api/auth/login` - Login user
- **GET** `/api/auth/me` - Get current user (🔒 Protected)
- **POST** `/api/auth/logout` - Logout (🔒 Protected)

### 📦 Products
- **GET** `/api/products` - Get all products (with filters)
- **GET** `/api/products/{id}` - Get product by ID
- **GET** `/api/products/vendor/my-products` - Get vendor products (🔒)
- **POST** `/api/products` - Create product (🔒 Vendor/Admin)
- **PUT** `/api/products/{id}` - Update product (🔒 Vendor/Admin)
- **DELETE** `/api/products/{id}` - Delete product (🔒 Vendor/Admin)

### 🛒 Cart
- **GET** `/api/cart` - Get user cart (🔒 Protected)
- **POST** `/api/cart/add` - Add item to cart (🔒 Protected)
- **PUT** `/api/cart/update` - Update cart item (🔒 Protected)
- **DELETE** `/api/cart/remove/{productId}` - Remove from cart (🔒)
- **DELETE** `/api/cart/clear` - Clear cart (🔒 Protected)

### 📋 Orders
- **POST** `/api/orders` - Create order (🔒 Protected)
- **GET** `/api/orders` - Get user orders (🔒 Protected)
- **GET** `/api/orders/{id}` - Get order by ID (🔒 Protected)
- **PUT** `/api/orders/{id}/status` - Update order status (🔒 Vendor/Admin)

### 🏥 Health
- **GET** `/api/health` - Server health check

---

## 🔑 How to Use Swagger UI

### 1. Testing Public Endpoints

**Example: Register a User**

1. Navigate to **http://localhost:3001/documentation**
2. Expand **Authentication** section
3. Click on **POST /api/auth/register**
4. Click **"Try it out"** button
5. Edit the request body:
```json
{
  "email": "test@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phoneNumber": "9876543210"
}
```
6. Click **"Execute"**
7. View the response below

### 2. Testing Protected Endpoints

**Step 1: Login to Get Token**

1. Expand **Authentication** → **POST /api/auth/login**
2. Click **"Try it out"**
3. Enter credentials:
```json
{
  "email": "admin@kazirangaflavours.com",
  "password": "Admin@123456"
}
```
4. Click **"Execute"**
5. Copy the `token` from the response

**Step 2: Authorize in Swagger**

1. Click the **"Authorize" 🔓** button at the top right
2. In the dialog, enter: `Bearer YOUR_TOKEN_HERE`
   - Example: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
3. Click **"Authorize"**
4. Click **"Close"**

**Step 3: Test Protected Endpoints**

1. Now all protected endpoints (with 🔒 lock icon) will work
2. Try **GET /api/auth/me** to get current user
3. Try **GET /api/cart** to see your cart
4. All requests will automatically include the JWT token

### 3. Testing Different Scenarios

**Get Products with Filters:**
```
GET /api/products
Query Parameters:
- page: 1
- limit: 10
- category: Spices & Seasonings
- minPrice: 100
- maxPrice: 500
```

**Create a Product (as Vendor):**
```json
{
  "name": "Organic Turmeric",
  "description": "Premium quality turmeric powder",
  "price": 299,
  "discountPrice": 249,
  "category": "Spices & Seasonings",
  "images": ["image1.jpg"],
  "stock": 100,
  "tags": ["organic", "spice"]
}
```

**Add to Cart:**
```json
{
  "productId": "65abc123def456...",
  "quantity": 2
}
```

---

## 📊 Swagger Features

### Request Schemas
Each endpoint shows:
- Required fields
- Data types
- Validation rules
- Example values
- Field descriptions

### Response Schemas
View possible responses:
- Success responses (200, 201)
- Error responses (400, 401, 403, 404)
- Response structure
- Example data

### Try It Out
- Interactive testing
- Real API calls
- Live responses
- Response time
- HTTP status codes

### Authentication
- JWT Bearer token support
- Easy authorization
- Persistent token across requests
- Security scheme documentation

### Tags & Organization
Endpoints grouped by:
- 🔐 Authentication
- 📦 Products
- 🛒 Cart
- 📋 Orders
- 🏥 Health

---

## 🎨 Swagger UI Features

### Visual Interface
- Clean, modern design
- Collapsible sections
- Color-coded methods (GET, POST, PUT, DELETE)
- Dark mode support (via browser)

### Code Examples
- Request examples
- Response examples
- Multiple programming languages
- cURL commands

### Schema Visualization
- JSON schema display
- Required vs optional fields
- Data type information
- Validation constraints

---

## 📝 OpenAPI Specification

The Swagger documentation follows **OpenAPI 3.0** specification.

### Export API Specification

Access the raw OpenAPI JSON:
```
http://localhost:3001/documentation/json
```

Access the OpenAPI YAML:
```
http://localhost:3001/documentation/yaml
```

Use these files to:
- Generate client SDKs
- Import into Postman
- Share with team members
- Version control
- Generate documentation

---

## 🔧 Configuration

The Swagger setup in `src/app.ts` includes:

### OpenAPI Info
```typescript
{
  title: 'KazirangaFlavours API',
  version: '1.0.0',
  description: 'E-commerce API documentation',
  contact: {
    name: 'API Support',
    email: 'support@kazirangaflavours.com'
  }
}
```

### Servers
```typescript
servers: [
  {
    url: 'http://localhost:3001',
    description: 'Development server'
  }
]
```

### Security Schemes
```typescript
securitySchemes: {
  bearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT'
  }
}
```

---

## 🎯 Quick Testing Guide

### 1. Complete User Flow

**Register → Login → Browse → Add to Cart → Checkout**

1. **POST /api/auth/register** - Create account
2. **POST /api/auth/login** - Get JWT token
3. Click **Authorize** → Add token
4. **GET /api/products** - Browse products
5. **POST /api/cart/add** - Add items
6. **GET /api/cart** - View cart
7. **POST /api/orders** - Create order
8. **GET /api/orders** - View orders

### 2. Vendor Flow

**Login → Create Product → Manage Products**

1. Login as vendor (or admin)
2. **POST /api/products** - Add new product
3. **GET /api/products/vendor/my-products** - View my products
4. **PUT /api/products/{id}** - Update product
5. **DELETE /api/products/{id}** - Delete product

### 3. Admin Flow

**Login → Manage Orders → Verify Vendors**

1. Login as admin
2. **GET /api/orders** - View all orders
3. **PUT /api/orders/{id}/status** - Update order status
4. **GET /api/products** - View all products
5. **DELETE /api/products/{id}** - Remove products

---

## 📱 Import to Other Tools

### Postman
1. Open Postman
2. Click **Import**
3. Enter URL: `http://localhost:3001/documentation/json`
4. Click **Import**
5. All endpoints imported!

### Insomnia
1. Open Insomnia
2. Click **Import/Export** → **Import Data**
3. Select **From URL**
4. Enter: `http://localhost:3001/documentation/json`
5. Click **Fetch and Import**

### VS Code Thunder Client
1. Install Thunder Client extension
2. Click **Collections**
3. Click **Import**
4. Paste: `http://localhost:3001/documentation/json`

---

## 🎓 Benefits of Swagger Documentation

### For Developers
✅ Interactive testing without Postman
✅ Clear endpoint documentation
✅ Request/response examples
✅ Validation rules visible
✅ Quick debugging

### For Frontend Developers
✅ Know exact API structure
✅ See all available endpoints
✅ Understand data models
✅ Test edge cases
✅ Copy exact request formats

### For Team Collaboration
✅ Single source of truth
✅ Always up-to-date
✅ Self-documenting code
✅ Easy onboarding
✅ Consistent API design

### For API Consumers
✅ Try before implementing
✅ Understand authentication
✅ See error responses
✅ Test with real data
✅ Generate client code

---

## 🔥 Advanced Features

### Custom Schemas
Each route includes detailed schemas for:
- Request body validation
- Query parameters
- Path parameters
- Response structures
- Error formats

### Security Documentation
- JWT authentication explained
- Bearer token format
- Authorization header
- Protected endpoints marked

### Response Examples
View example responses for:
- Successful requests
- Validation errors
- Authentication errors
- Not found errors
- Server errors

---

## 📚 Additional Resources

### Swagger/OpenAPI
- [Swagger UI Docs](https://swagger.io/tools/swagger-ui/)
- [OpenAPI Specification](https://swagger.io/specification/)
- [Fastify Swagger Plugin](https://github.com/fastify/fastify-swagger)

### Testing Tools
- [Postman](https://www.postman.com/)
- [Insomnia](https://insomnia.rest/)
- [Thunder Client](https://www.thunderclient.com/)
- [REST Client (VS Code)](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)

---

## 🎊 Summary

Your API now includes:

✅ **Interactive Swagger UI** at `/documentation`
✅ **OpenAPI 3.0 specification**
✅ **All 20+ endpoints documented**
✅ **Request/response schemas**
✅ **JWT authentication support**
✅ **Try it out functionality**
✅ **Organized by tags**
✅ **Export to JSON/YAML**
✅ **Import to Postman/Insomnia**
✅ **Professional documentation**

**Access it now:** http://localhost:3001/documentation

Happy API testing! 🚀
