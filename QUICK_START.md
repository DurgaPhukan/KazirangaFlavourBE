# Quick Start Guide

## Prerequisites

Make sure you have installed:
- Node.js 18+ (`node --version`)
- MongoDB (`mongod --version`)

## Setup Steps

### 1. Install Dependencies
```bash
npm install
```

### 2. Start MongoDB

**Option A: Local MongoDB**
```bash
mongod
```

**Option B: MongoDB Atlas (Cloud)**
- Create account at https://www.mongodb.com/cloud/atlas
- Create a cluster
- Get connection string
- Update `.env` file with your connection string

### 3. Configure Environment Variables

The `.env` file is already created with default values. Update if needed:

```env
MONGODB_URI=mongodb://localhost:27017/kaziranga-flavours
JWT_SECRET=your-secret-key
PORT=3001
```

### 4. Start Development Server

```bash
npm run dev
```

The server will start at `http://localhost:3001`

### 5. Test the API

**Health Check:**
```bash
curl http://localhost:3001/api/health
```

**Register a User:**
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User",
    "phoneNumber": "9876543210"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

## Default Admin Account

```
Email: admin@kazirangaflavours.com
Password: Admin@123456
```

The admin account is automatically created on first server start.

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint

## Project Structure

```
src/
├── config/          # Configuration files
├── controllers/     # Route handlers
├── middleware/      # Custom middleware
├── models/          # Mongoose models
├── routes/          # API routes
├── types/           # TypeScript types
├── utils/           # Helper functions
├── app.ts           # Fastify app setup
└── server.ts        # Server entry point
```

## Next Steps

1. Start the frontend: `cd ../KazirangaFlavoursFEWeb && npm run dev`
2. Test API endpoints using the frontend or Postman
3. Check `API_DOCUMENTATION.md` for all available endpoints
4. Add sample products using the vendor account

## Troubleshooting

**MongoDB Connection Error:**
- Ensure MongoDB is running
- Check connection string in `.env`
- For Atlas, whitelist your IP address

**Port Already in Use:**
- Change `PORT` in `.env` file
- Or stop the process using port 3001

**TypeScript Errors:**
- Run `npm run build` to check for compilation errors

## Development Tips

- Use `tsx watch` for automatic restart on file changes
- Check server logs for detailed error information
- Use MongoDB Compass to inspect database
- Test endpoints with Postman or Thunder Client
