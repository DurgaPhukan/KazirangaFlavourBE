# KazirangaFlavours Backend API

Backend API for KazirangaFlavours E-commerce Platform built with Fastify, TypeScript, and MongoDB.

## Tech Stack

- **Framework**: Fastify 5
- **Language**: TypeScript
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT (@fastify/jwt)
- **Validation**: Zod
- **File Upload**: @fastify/multipart
- **Rate Limiting**: @fastify/rate-limit

## Features

- 🔐 JWT-based authentication with refresh tokens
- 👥 Role-based access control (Customer, Vendor, Admin)
- 📦 Product management with image uploads
- 🛒 Shopping cart functionality
- 📋 Order management and tracking
- ⭐ Product reviews and ratings
- 📊 Analytics for vendors and admins
- 🔍 Advanced search and filtering
- 📄 Pagination support

## Project Structure

```
src/
├── config/          # Configuration files
├── models/          # Mongoose models
├── routes/          # API routes
├── controllers/     # Route handlers
├── middleware/      # Custom middleware
├── services/        # Business logic
├── utils/           # Helper functions
├── types/           # TypeScript types
├── app.ts           # Fastify app setup
└── server.ts        # Server entry point
```

## Getting Started

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- npm/yarn/pnpm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Configure environment:
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. Start MongoDB (if local):
```bash
mongod
```

4. Run development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3001`

### Build for Production

```bash
npm run build
npm start
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout user

### Products
- `GET /api/products` - Get all products (with filters)
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create product (Vendor)
- `PUT /api/products/:id` - Update product (Vendor)
- `DELETE /api/products/:id` - Delete product (Vendor/Admin)

### Cart
- `GET /api/cart` - Get user cart
- `POST /api/cart/add` - Add item to cart
- `PUT /api/cart/update` - Update cart item
- `DELETE /api/cart/remove/:productId` - Remove item from cart
- `DELETE /api/cart/clear` - Clear cart

### Orders
- `GET /api/orders` - Get user orders
- `GET /api/orders/:id` - Get order by ID
- `POST /api/orders` - Create order
- `PUT /api/orders/:id/status` - Update order status (Vendor/Admin)

### Users (Admin)
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Vendors
- `POST /api/vendors/register` - Register as vendor
- `GET /api/vendors` - Get all vendors
- `GET /api/vendors/:id` - Get vendor details
- `PUT /api/vendors/:id/verify` - Verify vendor (Admin)

### Categories
- `GET /api/categories` - Get all categories
- `POST /api/categories` - Create category (Admin)
- `PUT /api/categories/:id` - Update category (Admin)
- `DELETE /api/categories/:id` - Delete category (Admin)

### Reviews
- `GET /api/products/:id/reviews` - Get product reviews
- `POST /api/products/:id/reviews` - Create review
- `PUT /api/reviews/:id` - Update review
- `DELETE /api/reviews/:id` - Delete review

## Environment Variables

See `.env.example` for all available environment variables.

## License

MIT
