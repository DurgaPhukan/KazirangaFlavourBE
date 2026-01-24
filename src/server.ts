import { buildApp } from './app.js';
import { connectDB } from './config/database.js';
import { config } from './config/index.js';
import { User } from './models/index.js';

const startServer = async () => {
  try {
    console.log('🔄 Starting server...');
    
    // Connect to MongoDB
    console.log('🔄 Connecting to MongoDB...');
    await connectDB();

    // Create default admin user if not exists
    console.log('🔄 Checking for admin user...');
    const adminExists = await User.findOne({ email: config.admin.email });
    if (!adminExists) {
      console.log('🔄 Creating admin user...');
      await User.create({
        email: config.admin.email,
        password: config.admin.password,
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        phoneNumber: '9999999999',
        isActive: true,
        isEmailVerified: true,
      });
      console.log('✅ Default admin user created');
      console.log(`   Email: ${config.admin.email}`);
      console.log(`   Password: ${config.admin.password}`);
    } else {
      console.log('✅ Admin user already exists');
    }

    // Build Fastify app
    console.log('🔄 Building Fastify app...');
    const fastify = await buildApp();

    // Start server
    console.log('🔄 Starting Fastify server...');
    await fastify.listen({
      port: config.port,
      host: '0.0.0.0',
    });

    console.log(`\n🚀 Server is running on http://${config.host}:${config.port}`);
    console.log(`📝 API Documentation: http://${config.host}:${config.port}/documentation`);
    console.log(`🏥 Health Check: http://${config.host}:${config.port}/api/health\n`);
    
    console.log('✅ Server started successfully and is now listening for requests');
  } catch (error) {
    console.error('❌ Error starting server:', error);
    process.exit(1);
  }
};

startServer();

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});
