// Quick test script to verify notifications work
import mongoose from 'mongoose';

const MONGODB_URI = 'mongodb://localhost:27017/kaziranga_flavours';

const notificationSchema = new mongoose.Schema({
  userId: String,
  type: String,
  title: String,
  message: String,
  data: mongoose.Schema.Types.Mixed,
  isRead: { type: Boolean, default: false },
  readAt: Date,
  actionUrl: String,
  priority: { type: String, default: 'medium' },
  expiresAt: Date,
}, { timestamps: true });

const Notification = mongoose.model('Notification', notificationSchema);

async function testNotifications() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Get a real user ID from the database
    const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
    const user = await User.findOne();
    
    if (!user) {
      console.log('❌ No users found in database. Please create a user first.');
      process.exit(1);
    }

    console.log('Found user:', user._id);

    // Create a test notification
    console.log('Creating test notification...');
    const notification = await Notification.create({
      userId: user._id.toString(),
      type: 'system',
      title: 'Test Notification',
      message: 'This is a test notification to verify the system is working',
      actionUrl: '/dashboard',
      priority: 'high',
    });

    console.log('✅ Notification created:', notification._id);

    // Fetch notifications for this user
    const notifications = await Notification.find({ userId: user._id.toString() });
    console.log(`Found ${notifications.length} notifications for user ${user._id}`);
    
    notifications.forEach(n => {
      console.log(`- ${n.title}: ${n.message} (${n.isRead ? 'read' : 'unread'})`);
    });

    await mongoose.disconnect();
    console.log('✅ Test completed successfully');
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

testNotifications();
