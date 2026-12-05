import type { FastifyRequest, FastifyReply } from 'fastify';
import { createHash, randomBytes } from 'crypto';
import { notifyAdmins } from '../utils/notificationHelper.js';
import { emailPasswordReset } from '../services/emails.js';
import { siteUrl } from '../services/mailer.js';
import { User, Vendor } from '../models/index.js';
import { registerSchema, loginSchema } from '../utils/validation.js';

export const register = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = registerSchema.parse(request.body);

    // Check if user already exists
    const existingUser = await User.findOne({ email: validatedData.email });
    if (existingUser) {
      return reply.status(400).send({
        success: false,
        message: 'User already exists with this email',
      });
    }

    // Create new user (vendors start as inactive until verified)
    const userData = {
      ...validatedData,
      isActive: validatedData.role === 'vendor' ? false : true,
    };
    const user = await User.create(userData);

    // If user is a vendor, create vendor profile with unverified status
    if (user.role === 'vendor') {
      await Vendor.create({
        userId: user._id!.toString(),
        shopName: `${user.firstName} ${user.lastName}'s Shop`,
        shopDescription: 'New vendor - pending verification',
        isVerified: false,
        verificationStatus: 'pending',
        rating: 0,
        totalReviews: 0,
      });
      void notifyAdmins({ type: 'vendor', title: 'New seller application', message: `${user.firstName} ${user.lastName} (${user.email}) applied to sell`, actionUrl: '/admin/vendors', priority: 'high' });
    }

    // Generate JWT token
    const token = request.server.jwt.sign({
      id: user._id!.toString(),
      email: user.email,
      role: user.role,
    });

    // Create a plain object for response (Fastify serialization fix)
    // Use JSON.parse(JSON.stringify()) to ensure complete serialization
    const userResponse = JSON.parse(JSON.stringify({
      id: user._id!.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      phoneNumber: user.phoneNumber,
      wishlist: user.wishlist || [],
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      addresses: user.addresses || [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));

    reply.status(201).send({
      success: true,
      message: 'User registered successfully',
      data: {
        user: userResponse,
        token,
      },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const login = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = loginSchema.parse(request.body);

    // Find user
    const user = await User.findOne({ email: validatedData.email });
    if (!user) {
      return reply.status(401).send({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      const message = user.role === 'vendor' 
        ? 'Your vendor account is pending admin verification. Please wait for approval.'
        : 'Your account has been deactivated';
      
      return reply.status(403).send({
        success: false,
        message,
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(validatedData.password);
    
    if (!isPasswordValid) {
      return reply.status(401).send({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Generate JWT token
    const token = request.server.jwt.sign({
      id: user._id!.toString(),
      email: user.email,
      role: user.role,
    });

    // Create a plain object for response (Fastify serialization fix)
    // Use JSON.parse(JSON.stringify()) to ensure complete serialization
    const userResponse = JSON.parse(JSON.stringify({
      id: user._id!.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      phoneNumber: user.phoneNumber,
      wishlist: user.wishlist || [],
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      addresses: user.addresses || [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));
    
    reply.send({
      success: true,
      message: 'Login successful',
      data: {
        user: userResponse,
        token,
      },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const getMe = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const user = await User.findById(request.user.id);
    
    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    const userResponse = JSON.parse(JSON.stringify({
      id: user._id!.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      phoneNumber: user.phoneNumber,
      wishlist: user.wishlist || [],
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
      addresses: user.addresses || [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));

    reply.send({
      success: true,
      data: { user: userResponse },
    });
  } catch (error) {
    throw error;
  }
};

export const logout = async (_request: FastifyRequest, reply: FastifyReply) => {
  reply.send({
    success: true,
    message: 'Logged out successfully',
  });
};

// ---------- Password reset (email link) ----------
const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export const forgotPassword = async (request: FastifyRequest, reply: FastifyReply) => {
  const { email } = request.body as { email: string };
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  // A link was issued less than 2 minutes ago (it expires after 60): answer the same, send nothing,
  // so nobody can flood one inbox by pressing the button repeatedly.
  const issuedRecently = !!user?.passwordResetExpires && user.passwordResetExpires.getTime() - Date.now() > 58 * 60 * 1000;
  if (user && user.isActive && !issuedRecently) {
    const token = randomBytes(32).toString('hex');
    user.passwordResetToken = hashToken(token); // only the hash is stored
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    void emailPasswordReset(user.email, user.firstName, `${siteUrl()}/reset-password?token=${token}`);
  }
  // Same answer whether or not the account exists (prevents email enumeration)
  reply.send({ success: true, message: 'If an account exists for that email, a reset link is on its way.' });
};

export const resetPassword = async (request: FastifyRequest, reply: FastifyReply) => {
  const { token, password } = request.body as { token: string; password: string };
  const user = await User.findOne({ passwordResetToken: hashToken(token), passwordResetExpires: { $gt: new Date() } });
  if (!user) {
    return reply.status(400).send({ success: false, message: 'This reset link is invalid or has expired. Please request a new one.' });
  }
  user.password = password; // hashed by the pre-save hook
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  reply.send({ success: true, message: 'Password updated. You can now sign in.' });
};
