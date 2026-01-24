# API Endpoints Documentation

Base URL: `http://localhost:3001/api`

## Authentication

### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "phoneNumber": "9876543210",
  "role": "customer" // or "vendor"
}
```

### Login
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### Get Current User
```http
GET /api/auth/me
Authorization: Bearer {token}
```

## Products

### Get All Products
```http
GET /api/products?page=1&limit=12&category=Spices&minPrice=100&maxPrice=1000
```

Query Parameters:
- `page` (number): Page number
- `limit` (number): Items per page
- `category` (string): Filter by category
- `search` (string): Search term
- `minPrice` (number): Minimum price
- `maxPrice` (number): Maximum price
- `rating` (number): Minimum rating
- `inStock` (boolean): Only in-stock items
- `sort` (string): Sort field
- `order` (asc|desc): Sort order

### Get Product by ID
```http
GET /api/products/{id}
```

### Create Product (Vendor/Admin)
```http
POST /api/products
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "Organic Turmeric Powder",
  "description": "Premium quality organic turmeric powder",
  "price": 299,
  "discountPrice": 249,
  "category": "Spices & Seasonings",
  "images": ["image1.jpg", "image2.jpg"],
  "weight": "500g",
  "stock": 100,
  "tags": ["organic", "turmeric", "spice"]
}
```

### Update Product (Vendor/Admin)
```http
PUT /api/products/{id}
Authorization: Bearer {token}
Content-Type: application/json

{
  "price": 279,
  "stock": 150
}
```

### Delete Product (Vendor/Admin)
```http
DELETE /api/products/{id}
Authorization: Bearer {token}
```

## Cart

### Get Cart
```http
GET /api/cart
Authorization: Bearer {token}
```

### Add to Cart
```http
POST /api/cart/add
Authorization: Bearer {token}
Content-Type: application/json

{
  "productId": "product_id_here",
  "quantity": 2
}
```

### Update Cart Item
```http
PUT /api/cart/update
Authorization: Bearer {token}
Content-Type: application/json

{
  "productId": "product_id_here",
  "quantity": 3
}
```

### Remove from Cart
```http
DELETE /api/cart/remove/{productId}
Authorization: Bearer {token}
```

### Clear Cart
```http
DELETE /api/cart/clear
Authorization: Bearer {token}
```

## Orders

### Create Order
```http
POST /api/orders
Authorization: Bearer {token}
Content-Type: application/json

{
  "items": [
    {
      "productId": "product_id_here",
      "quantity": 2,
      "price": 299
    }
  ],
  "shippingAddress": {
    "addressLine1": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "postalCode": "400001",
    "country": "India"
  },
  "billingAddress": {
    "addressLine1": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "postalCode": "400001",
    "country": "India"
  },
  "paymentMethod": "upi",
  "notes": "Please deliver before 6 PM"
}
```

### Get User Orders
```http
GET /api/orders?page=1&limit=10
Authorization: Bearer {token}
```

### Get Order by ID
```http
GET /api/orders/{id}
Authorization: Bearer {token}
```

### Update Order Status (Vendor/Admin)
```http
PUT /api/orders/{id}/status
Authorization: Bearer {token}
Content-Type: application/json

{
  "status": "shipped",
  "trackingNumber": "TRACK123456"
}
```

Order Status Values:
- `pending` - Order placed
- `confirmed` - Order confirmed
- `processing` - Being prepared
- `shipped` - On the way
- `delivered` - Delivered
- `cancelled` - Cancelled
- `returned` - Returned

## Health Check
```http
GET /api/health
```

## Authentication Headers

All protected routes require JWT token:
```
Authorization: Bearer {your_jwt_token}
```

## Response Format

### Success Response
```json
{
  "success": true,
  "message": "Success message",
  "data": { }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error message",
  "error": "Error details"
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 12,
    "pages": 9
  }
}
```

## Error Codes

- `400` - Bad Request (validation error)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

## Default Admin Credentials

```
Email: admin@kazirangaflavours.com
Password: Admin@123456
```

⚠️ Change these credentials in production!
