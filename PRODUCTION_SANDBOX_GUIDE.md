# Production Sandbox Setup Guide

This guide explains how to set up a clean production sandbox environment for manual testing.

## 🚀 Quick Start

Run the production seeding script to create only the admin account:

```bash
npm run seed:prod
```

## 🔐 Admin Credentials

After running the seed script, you'll have:

- **Email:** `admin@kazirangaflavours.com`
- **Password:** `Admin@123456`
- **Role:** Admin
- **Access:** Full system access

## 📝 Manual Setup Steps

### 1. Login as Admin
Use the admin credentials to access the admin dashboard.

### 2. Create Vendor Account
- Register a new vendor through the registration flow
- Or create vendor directly from admin panel
- Verify the vendor from admin dashboard
- Login as vendor to set up shop details

### 3. Create Categories
From admin dashboard:
- Navigate to Categories section
- Create product categories (e.g., Spices, Rice, Teas, etc.)
- Set category images and descriptions

### 4. Create Products (as Vendor)
Login as vendor:
- Navigate to Products section
- Add new products with details
- Set prices, stock levels, images
- Publish products

### 5. Create Customer Accounts
- Register new customer accounts through the registration flow
- Test email verification flow
- Add delivery addresses
- Test complete shopping experience

## 🧪 Testing Workflows

### Customer Journey Testing
1. Browse products
2. Add items to cart
3. Proceed to checkout
4. Place order
5. Track order status

### Vendor Journey Testing
1. Add new products
2. Update inventory
3. Manage orders
4. View analytics
5. Update shop profile

### Admin Journey Testing
1. Verify vendors
2. Manage users
3. Monitor orders
4. View system analytics
5. Manage categories

## 🔄 Reset Database

To start fresh, you can drop the database and run the seed script again:

```bash
# Connect to MongoDB shell
mongosh

# Use your database
use kaziranga-flavours

# Drop database
db.dropDatabase()

# Exit shell
exit

# Re-run production seed
npm run seed:prod
```

## ⚠️ Important Notes

- This script creates ONLY the admin account
- No test data is pre-loaded
- You manually control all data creation
- Perfect for production-like testing
- Closer to real-world scenario

## 📊 Data You Need to Create Manually

- ✅ Admin Account (created by script)
- ⬜ Vendor Accounts
- ⬜ Customer Accounts
- ⬜ Product Categories
- ⬜ Products
- ⬜ Addresses
- ⬜ Orders (through checkout flow)

## 💡 Benefits of Manual Setup

1. **Real-world Testing**: Experience the actual setup process
2. **Clean Data**: Control exactly what data exists
3. **Production-like**: Mimics actual production deployment
4. **Better Understanding**: Learn the complete flow
5. **Quality Assurance**: Test all creation flows thoroughly

## 🆚 Seed Script Comparison

| Script | Admin | Vendors | Customers | Products | Use Case |
|--------|-------|---------|-----------|----------|----------|
| `seed:prod` | ✅ | ❌ | ❌ | ❌ | Production/Manual Testing |
| `seed` | ✅ | ✅ | ✅ | ✅ | Development (150+ products) |
| `seed:full` | ✅ | ✅ | ✅ | ✅ | Complete demo data |

## 📞 Need Help?

If you need to quickly populate with test data during development:
```bash
npm run seed
```

This will create the full test dataset with 150+ products.
