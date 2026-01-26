import 'dotenv/config';
import mongoose from 'mongoose';
import { 
  User, 
  Product, 
  Category, 
  Vendor, 
  Address, 
  Cart, 
  Order, 
  Review, 
  Wishlist, 
  Payment, 
  Notification, 
  SupportTicket, 
  Coupon 
} from '../models/index.js';
import { config } from '../config/index.js';

/**
 * Production Sandbox Seeding Script
 * 
 * This script CLEARS all existing data and creates ONLY the admin account.
 * All other data (vendors, customers, products, categories, orders, etc.) should be created manually.
 * 
 * ⚠️  WARNING: This will DELETE all existing data in the database!
 * 
 * Usage: npm run seed:prod
 */

const seedProductionDatabase = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB');

    console.log('\n⚠️  WARNING: This will clear ALL existing data!\n');
    console.log('🔄 Starting production sandbox seeding...\n');

    // Clear ALL existing data
    console.log('🗑️  Clearing all existing data...');
    await Order.deleteMany({});
    await Payment.deleteMany({});
    await Review.deleteMany({});
    await Wishlist.deleteMany({});
    await Cart.deleteMany({});
    await Address.deleteMany({});
    await Product.deleteMany({});
    await Category.deleteMany({});
    await Vendor.deleteMany({});
    await Notification.deleteMany({});
    await SupportTicket.deleteMany({});
    await Coupon.deleteMany({});
    await User.deleteMany({ role: { $ne: 'admin' } }); // Delete all non-admin users
    console.log('✅ Cleared all existing data (orders, payments, reviews, wishlists, carts, addresses, products, categories, vendors, notifications, support tickets, coupons, and non-admin users)\n');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: config.admin.email });
    
    if (existingAdmin) {
      console.log('ℹ️  Admin account already exists');
      console.log(`   Email: ${config.admin.email}`);
      console.log('   Skipping creation...\n');
    } else {
      // Create admin user
      const adminUser = new User({
        email: config.admin.email,
        password: config.admin.password,
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        phoneNumber: '9999999999',
        isActive: true,
        isEmailVerified: true,
      });

      await adminUser.save();
      console.log('✅ Created admin account');
      console.log(`   Email: ${config.admin.email}`);
      console.log(`   Password: ${config.admin.password}`);
      console.log(`   Role: admin\n`);
    }

    // Create basic categories
    console.log('🔄 Creating basic product categories...');
    const basicCategories = [
      { name: 'Spices & Seasonings', slug: 'spices-seasonings', description: 'Fresh and aromatic spices from Assam', isActive: true },
      { name: 'Tea & Beverages', slug: 'tea-beverages', description: 'Authentic Assam tea and beverages', isActive: true },
      { name: 'Handicrafts', slug: 'handicrafts', description: 'Traditional handicrafts and artworks', isActive: true },
      { name: 'Textiles', slug: 'textiles', description: 'Handwoven textiles and fabrics', isActive: true },
      { name: 'Traditional Wear', slug: 'traditional-wear', description: 'Traditional Assamese clothing', isActive: true },
      { name: 'Food & Snacks', slug: 'food-snacks', description: 'Local food items and snacks', isActive: true },
    ];

    await Category.insertMany(basicCategories);
    console.log(`✅ Created ${basicCategories.length} basic categories\n`);

    console.log('═══════════════════════════════════════════════════════');
    console.log('✅ Production sandbox seeding completed successfully!');
    console.log('═══════════════════════════════════════════════════════');
    console.log('\n📝 Next Steps:');
    console.log('   1. Login to admin dashboard');
    console.log('   2. Manually create vendor accounts');
    console.log('   3. Manually create product categories');
    console.log('   4. Manually create products');
    console.log('   5. Manually create customer accounts for testing');
    console.log('\n💡 This ensures a clean production-like environment');
    console.log('   where you control all the test data.\n');

    // Close connection
    await mongoose.connection.close();
    console.log('✅ Database connection closed\n');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ Error seeding database:', error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

// Run the seed function
seedProductionDatabase();
