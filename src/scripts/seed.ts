import 'dotenv/config';
import mongoose from 'mongoose';
import { User, Product, Category, Vendor, Address, Cart } from '../models/index.js';
import { config } from '../config/index.js';
import { largeProductDataset } from './large-products-data.js';
import { largeProductDatasetPart2 } from './large-products-data-part2.js';

const categories = [
  {
    name: 'Spices & Seasonings',
    slug: 'spices-seasonings',
    description: 'Premium quality spices from Assam',
    image: 'https://plus.unsplash.com/premium_photo-1675716443562-b771d72a3da7?w=400',
    isActive: true,
    order: 1,
  },
  {
    name: 'Rice & Grains',
    slug: 'rice-grains',
    description: 'Fresh rice and grains',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400',
    isActive: true,
    order: 2,
  },
  {
    name: 'Teas',
    slug: 'teas',
    description: 'Authentic Assam teas',
    image: 'https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?w=400',
    isActive: true,
    order: 3,
  },
  {
    name: 'Oils & Ghee',
    slug: 'oils-ghee',
    description: 'Pure and natural oils',
    image: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400',
    isActive: true,
    order: 4,
  },
  {
    name: 'Snacks',
    slug: 'snacks',
    description: 'Traditional Assamese snacks',
    image: 'https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=400',
    isActive: true,
    order: 5,
  },
  {
    name: 'Pickles & Chutneys',
    slug: 'pickles-chutneys',
    description: 'Traditional homemade pickles and chutneys',
    image: 'https://images.unsplash.com/photo-1589621316382-008455b857cd?w=400',
    isActive: true,
    order: 6,
  },
  {
    name: 'Dry Fruits & Nuts',
    slug: 'dry-fruits-nuts',
    description: 'Premium quality dry fruits and nuts',
    image: 'https://images.unsplash.com/photo-1508061253366-f7da158b6d46?w=400',
    isActive: true,
    order: 7,
  },
  {
    name: 'Honey & Jaggery',
    slug: 'honey-jaggery',
    description: 'Natural honey and organic jaggery',
    image: 'https://images.unsplash.com/photo-1471943311424-646960669fbc?w=400',
    isActive: true,
    order: 8,
  },
];

// Combine all products from multiple files (150+ products total)
const sampleProducts = [
  ...largeProductDataset,
  ...largeProductDatasetPart2,
];

const seedDatabase = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB');

    // Clear existing data (keep admin only)
    await Category.deleteMany({});
    await Product.deleteMany({});
    await Vendor.deleteMany({});
    await Address.deleteMany({});
    await Cart.deleteMany({});
    // Clear all users except admin
    await User.deleteMany({ role: { $ne: 'admin' } });
    console.log('🗑️  Cleared existing data');

    // Create categories
    const createdCategories = await Category.insertMany(categories);
    console.log(`✅ Created ${createdCategories.length} categories`);

    // Find or create vendor user
    let vendorUser = await User.findOne({ email: 'vendor@kazirangaflavours.com' });
    if (!vendorUser) {
      vendorUser = new User({
        email: 'vendor@kazirangaflavours.com',
        password: 'Vendor@123',
        firstName: 'Rajesh',
        lastName: 'Kumar',
        role: 'vendor',
        phoneNumber: '9876543210',
        isActive: true,
        isEmailVerified: true,
      });
      await vendorUser.save();
      console.log('✅ Created demo vendor user');
    }

    // Create vendor profile
    let vendorProfile = await Vendor.findOne({ userId: vendorUser._id!.toString() });
    if (!vendorProfile) {
      vendorProfile = await Vendor.create({
        userId: vendorUser._id!.toString(),
        shopName: 'Kaziranga Flavours',
        shopDescription: 'Authentic Assamese products and spices',
        shopLogo: 'https://images.unsplash.com/photo-1556910096-6f5e72db6803?w=200',
        shopImage: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=800',
        bankDetails: {
          accountHolderName: 'Kaziranga Flavours',
          accountNumber: '1234567890',
          bankName: 'State Bank of India',
          ifscCode: 'SBIN0001234',
        },
        isVerified: true,
        verificationStatus: 'approved',
        rating: 4.8,
        totalReviews: 156,
      });
      console.log('✅ Created vendor profile');
    }

    // Create products with vendor ID
    // Product.category is an ObjectId reference → map category names to the created category ids
    const categoryIds = new Map(createdCategories.map((c) => [c.name, c._id!.toString()]));
    const productsWithVendor = sampleProducts.map(product => ({
      ...product,
      category: categoryIds.get(product.category) ?? product.category,
      vendorId: vendorProfile!._id,  // Use ObjectId directly
      isActive: true,
    }));

    const createdProducts = await Product.insertMany(productsWithVendor);
    console.log(`✅ Created ${createdProducts.length} sample products`);

    // Create customer users
    const customerUsers = [
      {
        email: 'customer@kazirangaflavours.com',
        password: 'Customer@123',
        firstName: 'Ananya',
        lastName: 'Borah',
        role: 'customer',
        phoneNumber: '9123456789',
        isActive: true,
        isEmailVerified: true,
      },
      {
        email: 'customer2@kazirangaflavours.com',
        password: 'Customer@123',
        firstName: 'Priya',
        lastName: 'Sharma',
        role: 'customer',
        phoneNumber: '9234567890',
        isActive: true,
        isEmailVerified: true,
      },
      {
        email: 'customer3@kazirangaflavours.com',
        password: 'Customer@123',
        firstName: 'Amit',
        lastName: 'Das',
        role: 'customer',
        phoneNumber: '9345678901',
        isActive: true,
        isEmailVerified: true,
      },
    ];

    const createdCustomers = [];
    for (const customerData of customerUsers) {
      const customer = new User(customerData);
      await customer.save();
      createdCustomers.push(customer);
    }
    console.log(`✅ Created ${createdCustomers.length} customer users`);

    // Create addresses for customers
    const addresses = [
      // Customer 1 addresses
      {
        userId: createdCustomers[0]._id!.toString(),
        name: 'Ananya Borah',
        phoneNumber: '9123456789',
        addressLine1: '123 Fancy Bazar',
        addressLine2: 'Near Sasta Market',
        landmark: 'Opposite City Mall',
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781001',
        country: 'India',
        type: 'home',
        isDefault: true,
      },
      {
        userId: createdCustomers[0]._id!.toString(),
        name: 'Ananya Borah',
        phoneNumber: '9123456789',
        addressLine1: '456 GS Road',
        addressLine2: 'Christian Basti',
        landmark: 'Near Ganeshguri',
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781005',
        country: 'India',
        type: 'office',
        isDefault: false,
      },
      // Customer 2 addresses
      {
        userId: createdCustomers[1]._id!.toString(),
        name: 'Priya Sharma',
        phoneNumber: '9234567890',
        addressLine1: '789 Paltan Bazar',
        addressLine2: 'Lane 3',
        landmark: 'Near Police Station',
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781008',
        country: 'India',
        type: 'home',
        isDefault: true,
      },
      // Customer 3 addresses
      {
        userId: createdCustomers[2]._id!.toString(),
        name: 'Amit Das',
        phoneNumber: '9345678901',
        addressLine1: '321 Uzan Bazar',
        addressLine2: 'Narengi Road',
        landmark: 'Near Railway Station',
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781011',
        country: 'India',
        type: 'home',
        isDefault: true,
      },
    ];

    const createdAddresses = await Address.insertMany(addresses);
    console.log(`✅ Created ${createdAddresses.length} addresses`);

    // Create carts with some products for customers
    const carts = [
      {
        userId: createdCustomers[0]._id!.toString(),
        items: [
          {
            productId: createdProducts[0]._id!.toString(),
            quantity: 2,
            price: createdProducts[0].discountPrice || createdProducts[0].price,
          },
          {
            productId: createdProducts[1]._id!.toString(),
            quantity: 1,
            price: createdProducts[1].discountPrice || createdProducts[1].price,
          },
        ],
        totalPrice: 
          2 * (createdProducts[0].discountPrice || createdProducts[0].price) +
          1 * (createdProducts[1].discountPrice || createdProducts[1].price),
      },
      {
        userId: createdCustomers[1]._id!.toString(),
        items: [
          {
            productId: createdProducts[2]._id!.toString(),
            quantity: 3,
            price: createdProducts[2].discountPrice || createdProducts[2].price,
          },
        ],
        totalPrice: 3 * (createdProducts[2].discountPrice || createdProducts[2].price),
      },
      {
        userId: createdCustomers[2]._id!.toString(),
        items: [
          {
            productId: createdProducts[5]._id!.toString(),
            quantity: 1,
            price: createdProducts[5].discountPrice || createdProducts[5].price,
          },
          {
            productId: createdProducts[10]._id!.toString(),
            quantity: 2,
            price: createdProducts[10].discountPrice || createdProducts[10].price,
          },
        ],
        totalPrice: 
          1 * (createdProducts[5].discountPrice || createdProducts[5].price) +
          2 * (createdProducts[10].discountPrice || createdProducts[10].price),
      },
    ];

    const createdCarts = await Cart.insertMany(carts);
    console.log(`✅ Created ${createdCarts.length} shopping carts`);

    console.log('\n🎉 Database seeded successfully!\n');
    console.log('Demo Accounts:');
    console.log('─────────────────────────────────────────');
    console.log(`Admin:      ${config.admin.email} / ${config.admin.password}`);
    console.log(`Vendor:     vendor@kazirangaflavours.com / Vendor@123`);
    console.log(`Customer 1: customer@kazirangaflavours.com / Customer@123`);
    console.log(`Customer 2: customer2@kazirangaflavours.com / Customer@123`);
    console.log(`Customer 3: customer3@kazirangaflavours.com / Customer@123`);
    console.log('─────────────────────────────────────────');
    console.log(`\n📊 Summary:`);
    console.log(`   Categories: ${createdCategories.length}`);
    console.log(`   Products:   ${createdProducts.length}`);
    console.log(`   Customers:  ${createdCustomers.length}`);
    console.log(`   Addresses:  ${createdAddresses.length}`);
    console.log(`   Carts:      ${createdCarts.length}`);
    console.log('─────────────────────────────────────────\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();
