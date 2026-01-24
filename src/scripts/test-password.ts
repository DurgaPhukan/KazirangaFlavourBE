import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { config } from '../config/index.js';

const testPassword = async () => {
  try {
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB');

    // Find the customer user
    const user = await User.findOne({ email: 'customer@kazirangaflavours.com' });
    
    if (!user) {
      console.log('❌ User not found');
      process.exit(1);
    }

    console.log('\n📋 User Info:');
    console.log('Email:', user.email);
    console.log('Hashed password in DB:', user.password);
    console.log('Password length:', user.password.length);

    // Test password comparison
    const testPasswords = [
      'Customer@123',
      'customer@123',
      'CUSTOMER@123',
    ];

    console.log('\n🔍 Testing passwords:');
    for (const pwd of testPasswords) {
      const isValid = await user.comparePassword(pwd);
      console.log(`  "${pwd}": ${isValid ? '✅ VALID' : '❌ INVALID'}`);
    }

    // Also test direct bcrypt compare
    console.log('\n🔬 Direct bcrypt test:');
    const directCompare = await bcrypt.compare('Customer@123', user.password);
    console.log('Direct bcrypt.compare result:', directCompare);

    // Create a new hash and compare
    console.log('\n🔨 Creating new hash for "Customer@123":');
    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash('Customer@123', salt);
    console.log('New hash:', newHash);
    const newHashCompare = await bcrypt.compare('Customer@123', newHash);
    console.log('New hash compares correctly:', newHashCompare);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

testPassword();
