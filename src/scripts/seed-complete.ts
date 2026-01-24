import 'dotenv/config';
import mongoose from 'mongoose';
import { config } from '../config/index.js';
import {
  User,
  Vendor,
  Product,
  Category,
  Order,
  Cart,
  Review,
  Coupon,
  Payment,
  Address,
  Wishlist,
  Notification,
  SupportTicket,
} from '../models/index.js';

const categories = [
  {
    name: 'Assam Tea',
    slug: 'assam-tea',
    description: 'Premium Assam tea varieties',
    image: 'https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=400',
    isActive: true,
  },
  {
    name: 'Spices',
    slug: 'spices',
    description: 'Authentic Assamese spices',
    image: 'https://images.unsplash.com/photo-1596040033229-a0b4b7fd4c58?w=400',
    isActive: true,
  },
  {
    name: 'Rice',
    slug: 'rice',
    description: 'Traditional Assamese rice varieties',
    image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400',
    isActive: true,
  },
  {
    name: 'Pickles & Chutneys',
    slug: 'pickles-chutneys',
    description: 'Homemade pickles and chutneys',
    image: 'https://images.unsplash.com/photo-1589621316382-008455b857cd?w=400',
    isActive: true,
  },
  {
    name: 'Sweets',
    slug: 'sweets',
    description: 'Traditional Assamese sweets',
    image: 'https://images.unsplash.com/photo-1580915411954-282cb1b0d780?w=400',
    isActive: true,
  },
  {
    name: 'Handicrafts',
    slug: 'handicrafts',
    description: 'Authentic Assamese handicrafts',
    image: 'https://images.unsplash.com/photo-1582735689369-4fe89db7114c?w=400',
    isActive: true,
  },
];

const users = [
  {
    email: 'customer1@example.com',
    password: 'Customer@123',
    firstName: 'Ravi',
    lastName: 'Sharma',
    role: 'customer' as const,
    phoneNumber: '9876543210',
    isActive: true,
    isEmailVerified: true,
  },
  {
    email: 'customer2@example.com',
    password: 'Customer@123',
    firstName: 'Priya',
    lastName: 'Devi',
    role: 'customer' as const,
    phoneNumber: '9876543211',
    isActive: true,
    isEmailVerified: true,
  },
  {
    email: 'customer3@example.com',
    password: 'Customer@123',
    firstName: 'Amit',
    lastName: 'Kumar',
    role: 'customer' as const,
    phoneNumber: '9876543212',
    isActive: true,
    isEmailVerified: true,
  },
  {
    email: 'vendor1@example.com',
    password: 'Vendor@123',
    firstName: 'Bhaskar',
    lastName: 'Das',
    role: 'vendor' as const,
    phoneNumber: '9876543213',
    isActive: true,
    isEmailVerified: true,
  },
  {
    email: 'vendor2@example.com',
    password: 'Vendor@123',
    firstName: 'Manjula',
    lastName: 'Gogoi',
    role: 'vendor' as const,
    phoneNumber: '9876543214',
    isActive: true,
    isEmailVerified: true,
  },
];

const vendors = [
  {
    userId: '',
    shopName: 'Assam Tea House',
    shopDescription: 'Premium Assam tea directly from tea gardens',
    shopLogo: 'https://images.unsplash.com/photo-1556710807-f4b05e6b7c30?w=200',
    shopBanner: 'https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=800',
    businessType: 'individual' as const,
    gstin: 'GSTIN1234567890',
    pan: 'ABCDE1234F',
    bankDetails: {
      accountNumber: '1234567890',
      ifscCode: 'SBIN0001234',
      accountHolderName: 'Bhaskar Das',
      bankName: 'State Bank of India',
    },
    address: {
      addressLine1: 'Tea Garden Road',
      city: 'Jorhat',
      state: 'Assam',
      postalCode: '785001',
      country: 'India',
    },
    isVerified: true,
    rating: 4.8,
    totalOrders: 150,
  },
  {
    userId: '',
    shopName: 'Assam Flavours',
    shopDescription: 'Authentic Assamese spices and food products',
    shopLogo: 'https://images.unsplash.com/photo-1505253758473-96b7015fcd40?w=200',
    shopBanner: 'https://images.unsplash.com/photo-1596040033229-a0b4b7fd4c58?w=800',
    businessType: 'individual' as const,
    gstin: 'GSTIN0987654321',
    pan: 'FGHIJ5678K',
    bankDetails: {
      accountNumber: '0987654321',
      ifscCode: 'HDFC0001234',
      accountHolderName: 'Manjula Gogoi',
      bankName: 'HDFC Bank',
    },
    address: {
      addressLine1: 'GS Road',
      city: 'Guwahati',
      state: 'Assam',
      postalCode: '781001',
      country: 'India',
    },
    isVerified: true,
    rating: 4.6,
    totalOrders: 120,
  },
];

const products = [
  // Assam Tea products
  {
    name: 'Premium Assam CTC Tea',
    description: 'Strong and robust CTC tea from Assam tea gardens. Perfect for morning chai with rich malty flavor.',
    price: 299,
    discountPrice: 249,
    discountPercent: 17,
    category: 'Assam Tea',
    images: [
      'https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=500',
      'https://images.unsplash.com/photo-1556710807-f4b05e6b7c30?w=500',
    ],
    weight: '500',
    unit: 'grams',
    stock: 100,
    vendorId: '',
    rating: 4.5,
    reviewCount: 45,
    isActive: true,
    tags: ['tea', 'assam', 'ctc', 'premium'],
  },
  {
    name: 'Assam Orthodox Black Tea',
    description: 'Premium orthodox black tea with delicate aroma and smooth taste. Hand-picked from finest tea estates.',
    price: 499,
    discountPrice: 399,
    discountPercent: 20,
    category: 'Assam Tea',
    images: [
      'https://images.unsplash.com/photo-1563823251941-b9989d1e8d97?w=500',
      'https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=500',
    ],
    weight: '250',
    unit: 'grams',
    stock: 75,
    vendorId: '',
    rating: 4.7,
    reviewCount: 62,
    isActive: true,
    tags: ['tea', 'orthodox', 'black tea', 'premium'],
  },
  {
    name: 'Assam Green Tea',
    description: 'Healthy green tea from Assam with natural antioxidants. Light and refreshing taste.',
    price: 349,
    discountPrice: 299,
    discountPercent: 14,
    category: 'Assam Tea',
    images: ['https://images.unsplash.com/photo-1627435601361-ec71706c57d5?w=500'],
    weight: '200',
    unit: 'grams',
    stock: 50,
    vendorId: '',
    rating: 4.3,
    reviewCount: 28,
    isActive: true,
    tags: ['green tea', 'healthy', 'antioxidant'],
  },
  // Spices
  {
    name: 'Bhut Jolokia (Ghost Pepper)',
    description: 'World famous Assam ghost pepper. Extremely hot chili for spice lovers. Use with caution!',
    price: 199,
    discountPrice: 149,
    discountPercent: 25,
    category: 'Spices',
    images: [
      'https://images.unsplash.com/photo-1583063161551-62fad4db522c?w=500',
      'https://images.unsplash.com/photo-1532336414038-cf19250c5757?w=500',
    ],
    weight: '50',
    unit: 'grams',
    stock: 80,
    vendorId: '',
    rating: 4.8,
    reviewCount: 95,
    isActive: true,
    tags: ['spices', 'hot', 'ghost pepper', 'bhut jolokia'],
  },
  {
    name: 'Assam Panch Phoron Mix',
    description: 'Traditional five-spice blend used in Assamese cuisine. Perfect for tempering and flavoring.',
    price: 129,
    category: 'Spices',
    images: ['https://images.unsplash.com/photo-1596040033229-a0b4b7fd4c58?w=500'],
    weight: '100',
    unit: 'grams',
    stock: 120,
    vendorId: '',
    rating: 4.4,
    reviewCount: 34,
    isActive: true,
    tags: ['spices', 'mix', 'panch phoron', 'traditional'],
  },
  {
    name: 'Dry Ginger Powder',
    description: 'Pure Assamese dry ginger powder. Great for tea, cooking, and health benefits.',
    price: 159,
    discountPrice: 139,
    discountPercent: 13,
    category: 'Spices',
    images: ['https://images.unsplash.com/photo-1576076636169-0d223f1b6d4a?w=500'],
    weight: '100',
    unit: 'grams',
    stock: 90,
    vendorId: '',
    rating: 4.5,
    reviewCount: 41,
    isActive: true,
    tags: ['ginger', 'powder', 'healthy'],
  },
  // Rice
  {
    name: 'Joha Rice (Aromatic)',
    description: 'Premium aromatic Joha rice from Assam. Known for its unique fragrance and taste.',
    price: 449,
    discountPrice: 399,
    discountPercent: 11,
    category: 'Rice',
    images: ['https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500'],
    weight: '1',
    unit: 'kg',
    stock: 60,
    vendorId: '',
    rating: 4.9,
    reviewCount: 78,
    isActive: true,
    tags: ['rice', 'joha', 'aromatic', 'premium'],
  },
  {
    name: 'Bora Rice (Sticky Rice)',
    description: 'Traditional sticky Bora rice used in making pithas and traditional sweets.',
    price: 199,
    category: 'Rice',
    images: ['https://images.unsplash.com/photo-1516684732162-798a0062be99?w=500'],
    weight: '1',
    unit: 'kg',
    stock: 45,
    vendorId: '',
    rating: 4.6,
    reviewCount: 52,
    isActive: true,
    tags: ['rice', 'sticky', 'bora', 'traditional'],
  },
  // Pickles
  {
    name: 'Khar (Traditional Assamese)',
    description: 'Authentic Assamese khar made from banana peel ash. Unique alkaline dish.',
    price: 179,
    discountPrice: 149,
    discountPercent: 17,
    category: 'Pickles & Chutneys',
    images: ['https://images.unsplash.com/photo-1589621316382-008455b857cd?w=500'],
    weight: '200',
    unit: 'grams',
    stock: 35,
    vendorId: '',
    rating: 4.2,
    reviewCount: 23,
    isActive: true,
    tags: ['khar', 'traditional', 'assamese'],
  },
  {
    name: 'Bamboo Shoot Pickle',
    description: 'Spicy and tangy bamboo shoot pickle. A delicacy from Assam.',
    price: 229,
    discountPrice: 199,
    discountPercent: 13,
    category: 'Pickles & Chutneys',
    images: ['https://images.unsplash.com/photo-1628777184281-22cfe5b9d2c8?w=500'],
    weight: '250',
    unit: 'grams',
    stock: 70,
    vendorId: '',
    rating: 4.7,
    reviewCount: 67,
    isActive: true,
    tags: ['pickle', 'bamboo shoot', 'spicy'],
  },
  // Sweets
  {
    name: 'Til Pitha (Sesame Sweet)',
    description: 'Traditional Assamese sesame sweet pitha. Perfect for Bihu festival.',
    price: 299,
    discountPrice: 249,
    discountPercent: 17,
    category: 'Sweets',
    images: ['https://images.unsplash.com/photo-1580915411954-282cb1b0d780?w=500'],
    weight: '500',
    unit: 'grams',
    stock: 40,
    vendorId: '',
    rating: 4.6,
    reviewCount: 38,
    isActive: true,
    tags: ['pitha', 'sweet', 'sesame', 'bihu'],
  },
  {
    name: 'Narikol Laru (Coconut Ladoo)',
    description: 'Sweet coconut ladoos made with jaggery. Traditional Assamese sweet.',
    price: 349,
    category: 'Sweets',
    images: ['https://images.unsplash.com/photo-1606312618916-5a663e8c0b26?w=500'],
    weight: '500',
    unit: 'grams',
    stock: 55,
    vendorId: '',
    rating: 4.5,
    reviewCount: 44,
    isActive: true,
    tags: ['ladoo', 'coconut', 'sweet', 'jaggery'],
  },
];

const coupons = [
  {
    code: 'WELCOME10',
    description: 'Welcome discount for new users',
    discountType: 'percentage' as const,
    discountValue: 10,
    minOrderValue: 500,
    maxDiscountAmount: 100,
    usageLimit: 1000,
    validFrom: new Date(),
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    isActive: true,
    userLimit: 1,
    createdBy: '',
  },
  {
    code: 'FESTIVE20',
    description: 'Festival special discount',
    discountType: 'percentage' as const,
    discountValue: 20,
    minOrderValue: 1000,
    maxDiscountAmount: 300,
    usageLimit: 500,
    validFrom: new Date(),
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    isActive: true,
    applicableCategories: ['Assam Tea', 'Sweets'],
    createdBy: '',
  },
  {
    code: 'FLAT100',
    description: 'Flat ₹100 off on orders above ₹1500',
    discountType: 'fixed' as const,
    discountValue: 100,
    minOrderValue: 1500,
    usageLimit: 300,
    validFrom: new Date(),
    validUntil: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    isActive: true,
    createdBy: '',
  },
];

async function seedDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(config.mongodb.uri);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    console.log('🔄 Clearing existing data...');
    await Promise.all([
      User.deleteMany({}),
      Vendor.deleteMany({}),
      Product.deleteMany({}),
      Category.deleteMany({}),
      Order.deleteMany({}),
      Cart.deleteMany({}),
      Review.deleteMany({}),
      Coupon.deleteMany({}),
      Payment.deleteMany({}),
      Address.deleteMany({}),
      Wishlist.deleteMany({}),
      Notification.deleteMany({}),
      SupportTicket.deleteMany({}),
    ]);
    console.log('✅ Cleared existing data');

    // Seed Categories
    console.log('🔄 Seeding categories...');
    const createdCategories = await Category.insertMany(categories);
    console.log(`✅ Created ${createdCategories.length} categories`);

    // Seed Admin User
    console.log('🔄 Creating admin user...');
    const adminUser = await User.create({
      email: config.admin.email,
      password: config.admin.password,
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin',
      phoneNumber: '9999999999',
      isActive: true,
      isEmailVerified: true,
    });
    console.log('✅ Admin user created');

    // Seed Users
    console.log('🔄 Seeding users...');
    const createdUsers = await User.insertMany(users);
    console.log(`✅ Created ${createdUsers.length} users`);

    // Get vendor users
    const vendorUsers = createdUsers.filter((u) => u.role === 'vendor');
    const customerUsers = createdUsers.filter((u) => u.role === 'customer');

    // Seed Vendors
    console.log('🔄 Seeding vendors...');
    vendors[0].userId = vendorUsers[0]._id.toString();
    vendors[1].userId = vendorUsers[1]._id.toString();
    const createdVendors = await Vendor.insertMany(vendors);
    console.log(`✅ Created ${createdVendors.length} vendors`);

    // Seed Products
    console.log('🔄 Seeding products...');
    products.forEach((product, index) => {
      product.vendorId = createdVendors[index % 2]._id.toString();
    });
    const createdProducts = await Product.insertMany(products);
    console.log(`✅ Created ${createdProducts.length} products`);

    // Seed Coupons
    console.log('🔄 Seeding coupons...');
    coupons.forEach((coupon) => {
      coupon.createdBy = adminUser._id.toString();
    });
    const createdCoupons = await Coupon.insertMany(coupons);
    console.log(`✅ Created ${createdCoupons.length} coupons`);

    // Seed Addresses
    console.log('🔄 Seeding addresses...');
    const addresses = customerUsers.flatMap((user, index) => [
      {
        userId: user._id.toString(),
        name: `${user.firstName} ${user.lastName}`,
        phoneNumber: user.phoneNumber,
        addressLine1: `House ${100 + index}, Street ${index + 1}`,
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781001',
        country: 'India',
        type: 'home' as const,
        isDefault: true,
      },
      {
        userId: user._id.toString(),
        name: `${user.firstName} ${user.lastName}`,
        phoneNumber: user.phoneNumber,
        addressLine1: `Office ${200 + index}, GS Road`,
        city: 'Guwahati',
        state: 'Assam',
        postalCode: '781005',
        country: 'India',
        type: 'office' as const,
        isDefault: false,
      },
    ]);
    const createdAddresses = await Address.insertMany(addresses);
    console.log(`✅ Created ${createdAddresses.length} addresses`);

    // Seed Wishlist
    console.log('🔄 Seeding wishlists...');
    const wishlists = customerUsers.flatMap((user, userIndex) =>
      createdProducts.slice(userIndex * 2, userIndex * 2 + 3).map((product) => ({
        userId: user._id.toString(),
        productId: product._id.toString(),
        notifyOnDiscount: true,
        notifyOnStock: true,
      }))
    );
    const createdWishlists = await Wishlist.insertMany(wishlists);
    console.log(`✅ Created ${createdWishlists.length} wishlist items`);

    // Seed Carts
    console.log('🔄 Seeding carts...');
    const carts = customerUsers.map((user, index) => ({
      userId: user._id.toString(),
      items: createdProducts.slice(index * 2, index * 2 + 2).map((product) => ({
        productId: product._id.toString(),
        quantity: 1 + (index % 3),
        price: product.discountPrice || product.price,
      })),
    }));
    const createdCarts = await Cart.insertMany(carts);
    console.log(`✅ Created ${createdCarts.length} carts`);

    // Seed Orders
    console.log('🔄 Seeding orders...');
    const orders = customerUsers.flatMap((user, userIndex) => {
      const userAddress = createdAddresses.find((addr) => addr.userId === user._id.toString() && addr.isDefault);
      return [1, 2].map((orderNum) => {
        const orderProducts = createdProducts.slice(userIndex * 2, userIndex * 2 + 2);
        const items = orderProducts.map((product) => ({
          productId: product._id.toString(),
          vendorId: product.vendorId,
          name: product.name,
          price: product.discountPrice || product.price,
          quantity: 1 + (orderNum % 2),
          image: product.images[0],
        }));

        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const shippingCost = subtotal > 500 ? 0 : 50;
        const tax = subtotal * 0.05;
        const totalAmount = subtotal + shippingCost + tax;

        return {
          customerId: user._id.toString(),
          items,
          shippingAddress: {
            name: userAddress?.name || user.firstName,
            addressLine1: userAddress?.addressLine1 || 'Default Address',
            city: userAddress?.city || 'Guwahati',
            state: userAddress?.state || 'Assam',
            postalCode: userAddress?.postalCode || '781001',
            country: 'India',
          },
          billingAddress: {
            name: userAddress?.name || user.firstName,
            addressLine1: userAddress?.addressLine1 || 'Default Address',
            city: userAddress?.city || 'Guwahati',
            state: userAddress?.state || 'Assam',
            postalCode: userAddress?.postalCode || '781001',
            country: 'India',
          },
          paymentMethod: (['card', 'upi', 'cod'] as const)[orderNum % 3],
          paymentStatus: orderNum === 1 ? ('paid' as const) : ('pending' as const),
          orderStatus: orderNum === 1 ? ('delivered' as const) : ('confirmed' as const),
          totalAmount: subtotal,
          shippingCost,
          discount: 0,
          taxAmount: tax,
          finalPrice: totalAmount,
          deliveredAt: orderNum === 1 ? new Date() : undefined,
        };
      });
    });
    const createdOrders = await Order.insertMany(orders);
    console.log(`✅ Created ${createdOrders.length} orders`);

    // Seed Payments
    console.log('🔄 Seeding payments...');
    const payments = createdOrders.map((order) => ({
      orderId: order._id.toString(),
      customerId: order.customerId,
      amount: order.finalPrice,
      currency: 'INR',
      paymentMethod: order.paymentMethod === 'card' ? ('credit_card' as const) : (order.paymentMethod as any),
      paymentStatus: order.paymentStatus === 'paid' ? ('completed' as const) : ('pending' as const),
      transactionId:
        order.paymentStatus === 'paid'
          ? `TXN${Date.now()}${Math.random().toString(36).substr(2, 9).toUpperCase()}`
          : undefined,
      paymentGateway: order.paymentMethod === 'cod' ? undefined : 'Razorpay',
      paidAt: order.paymentStatus === 'paid' ? new Date() : undefined,
    }));
    const createdPayments = await Payment.insertMany(payments);
    console.log(`✅ Created ${createdPayments.length} payments`);

    // Seed Reviews (after orders)
    console.log('🔄 Seeding reviews...');
    const reviews = createdProducts.slice(0, 8).map((product, index) => {
      const customerIndex = index % customerUsers.length;
      const customerOrder = createdOrders.find(
        (order) => order.customerId === customerUsers[customerIndex]._id.toString()
      );

      return {
        productId: product._id.toString(),
        userId: customerUsers[customerIndex]._id.toString(),
        orderId: customerOrder?._id.toString() || createdOrders[0]._id.toString(),
        rating: 4 + Math.random(),
        title: ['Excellent Product', 'Great Quality', 'Highly Recommended', 'Worth Buying'][index % 4],
        comment: `Great product! Really enjoyed the quality and authentic taste. ${
          index % 2 === 0 ? 'Highly recommended!' : 'Will buy again.'
        }`,
        isVerifiedPurchase: true,
      };
    });
    const createdReviews = await Review.insertMany(reviews);
    console.log(`✅ Created ${createdReviews.length} reviews`);

    // Seed Notifications
    console.log('🔄 Seeding notifications...');
    const notifications = customerUsers.flatMap((user) => [
      {
        userId: user._id.toString(),
        type: 'order' as const,
        title: 'Order Placed Successfully',
        message: 'Your order has been placed and is being processed.',
        priority: 'high' as const,
        isRead: false,
      },
      {
        userId: user._id.toString(),
        type: 'promotion' as const,
        title: 'Special Discount Available',
        message: 'Get 20% off on all Assam Tea products!',
        priority: 'medium' as const,
        isRead: true,
        readAt: new Date(),
      },
    ]);
    const createdNotifications = await Notification.insertMany(notifications);
    console.log(`✅ Created ${createdNotifications.length} notifications`);

    // Seed Support Tickets
    console.log('🔄 Seeding support tickets...');
    const tickets = customerUsers.slice(0, 2).map((user, index) => ({
      userId: user._id.toString(),
      orderId: createdOrders[index]._id.toString(),
      subject: index === 0 ? 'Product quality issue' : 'Delivery delay inquiry',
      category: index === 0 ? ('product' as const) : ('delivery' as const),
      priority: 'medium' as const,
      status: index === 0 ? ('resolved' as const) : ('open' as const),
      messages: [
        {
          sender: user._id.toString(),
          senderRole: 'customer' as const,
          message: index === 0 ? 'The product packaging was damaged.' : 'My order is delayed by 2 days.',
          timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
      ],
      resolvedAt: index === 0 ? new Date() : undefined,
    }));
    const createdTickets = await SupportTicket.insertMany(tickets);
    console.log(`✅ Created ${createdTickets.length} support tickets`);

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   Categories: ${createdCategories.length}`);
    console.log(`   Users: ${createdUsers.length + 1} (including admin)`);
    console.log(`   Vendors: ${createdVendors.length}`);
    console.log(`   Products: ${createdProducts.length}`);
    console.log(`   Coupons: ${createdCoupons.length}`);
    console.log(`   Addresses: ${createdAddresses.length}`);
    console.log(`   Reviews: ${createdReviews.length}`);
    console.log(`   Wishlists: ${createdWishlists.length}`);
    console.log(`   Carts: ${createdCarts.length}`);
    console.log(`   Orders: ${createdOrders.length}`);
    console.log(`   Payments: ${createdPayments.length}`);
    console.log(`   Notifications: ${createdNotifications.length}`);
    console.log(`   Support Tickets: ${createdTickets.length}`);

    console.log('\n👤 Test Credentials:');
    console.log('   Admin: admin@kazirangaflavours.com / Admin@123456');
    console.log('   Customer: customer1@example.com / Customer@123');
    console.log('   Vendor: vendor1@example.com / Vendor@123');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ Database connection closed');
    process.exit(0);
  }
}

seedDatabase();
