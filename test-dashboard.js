import mongoose from 'mongoose';
import { User } from './dist/models/User.js';
import { Vendor } from './dist/models/Vendor.js';
import { Product } from './dist/models/Product.js';
import { Order } from './dist/models/Order.js';
import dotenv from 'dotenv';

dotenv.config();

async function testDashboard() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    const totalUsers = await User.countDocuments();
    const totalVendors = await Vendor.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();

    console.log('\n=== Dashboard Stats ===');
    console.log('Total Users:', totalUsers);
    console.log('Total Vendors:', totalVendors);
    console.log('Total Products:', totalProducts);
    console.log('Total Orders:', totalOrders);

    if (totalUsers === 0) {
      console.log('\n⚠️  No users found in database!');
    }

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error);
  }
}

testDashboard();
