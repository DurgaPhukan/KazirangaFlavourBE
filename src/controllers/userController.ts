import type { FastifyRequest, FastifyReply } from 'fastify';
import { User, Address, Wishlist } from '../models/index.js';
import bcrypt from 'bcryptjs';

// Get user profile
export const getProfile = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const user = await User.findById(req.user?.id).select('-password');
    
    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    reply.send({
      success: true,
      data: { user },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch profile',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update user profile
export const updateProfile = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { firstName, lastName, phoneNumber, avatar } = req.body as {
      firstName?: string;
      lastName?: string;
      phoneNumber?: string;
      avatar?: string;
    };

    const user = await User.findByIdAndUpdate(
      req.user?.id,
      { firstName, lastName, phoneNumber, avatar },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    reply.send({
      success: true,
      message: 'Profile updated successfully',
      data: { user },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update profile',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Change password
export const changePassword = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    const user = await User.findById(req.user?.id);
    
    if (!user) {
      return reply.status(404).send({
        success: false,
        message: 'User not found',
      });
    }

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return reply.status(400).send({
        success: false,
        message: 'Current password is incorrect',
      });
    }

    // Hash and update new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    reply.send({
      success: true,
      message: 'Password changed successfully',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to change password',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get user addresses
export const getAddresses = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const addresses = await Address.find({ userId: req.user?.id }).sort({ isDefault: -1, createdAt: -1 });
    
    // Transform _id to id for frontend compatibility
    const transformedAddresses = addresses.map(addr => ({
      id: addr._id.toString(),
      userId: addr.userId,
      name: addr.name,
      phoneNumber: addr.phoneNumber,
      addressLine1: addr.addressLine1,
      addressLine2: addr.addressLine2,
      landmark: addr.landmark,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
      type: addr.type,
      isDefault: addr.isDefault,
    }));

    reply.send({
      success: true,
      data: { addresses: transformedAddresses },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch addresses',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get single address
export const getAddress = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const address = await Address.findOne({ _id: id, userId: req.user?.id });

    if (!address) {
      return reply.status(404).send({
        success: false,
        message: 'Address not found',
      });
    }

    reply.send({
      success: true,
      data: {
        address: {
          id: address._id.toString(),
          userId: address.userId,
          name: address.name,
          phoneNumber: address.phoneNumber,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          landmark: address.landmark,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          type: address.type,
          isDefault: address.isDefault,
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch address',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Add new address
export const addAddress = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const addressData = req.body as {
      name: string;
      phoneNumber: string;
      addressLine1: string;
      addressLine2?: string;
      landmark?: string;
      city: string;
      state: string;
      postalCode: string;
      country?: string;
      type: 'home' | 'office' | 'other';
      isDefault?: boolean;
    };

    // Validate required fields
    if (!addressData.name?.trim()) {
      return reply.status(400).send({
        success: false,
        message: 'Name is required',
      });
    }

    if (!addressData.phoneNumber?.match(/^[0-9]{10}$/)) {
      return reply.status(400).send({
        success: false,
        message: 'Valid 10-digit phone number is required',
      });
    }

    if (!addressData.postalCode?.match(/^[0-9]{6}$/)) {
      return reply.status(400).send({
        success: false,
        message: 'Valid 6-digit postal code is required',
      });
    }

    // Check if this is the first address, make it default automatically
    const existingAddresses = await Address.countDocuments({ userId: req.user?.id });
    const shouldBeDefault = addressData.isDefault || existingAddresses === 0;

    // If this is set as default, unset other default addresses
    if (shouldBeDefault) {
      await Address.updateMany(
        { userId: req.user?.id },
        { isDefault: false }
      );
    }

    const address = await Address.create({
      ...addressData,
      userId: req.user?.id,
      country: addressData.country || 'India',
      isDefault: shouldBeDefault,
    });

    reply.status(201).send({
      success: true,
      message: 'Address added successfully',
      data: {
        address: {
          id: address._id.toString(),
          userId: address.userId,
          name: address.name,
          phoneNumber: address.phoneNumber,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          landmark: address.landmark,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          type: address.type,
          isDefault: address.isDefault,
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to add address',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Update address
export const updateAddress = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };
    const addressData = req.body as Partial<{
      name: string;
      phoneNumber: string;
      addressLine1: string;
      addressLine2: string;
      landmark: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
      type: 'home' | 'office' | 'other';
      isDefault: boolean;
    }>;

    // If setting as default, unset other default addresses
    if (addressData.isDefault) {
      await Address.updateMany(
        { userId: req.user?.id, _id: { $ne: id } },
        { isDefault: false }
      );
    }

    const address = await Address.findOneAndUpdate(
      { _id: id, userId: req.user?.id },
      addressData,
      { new: true, runValidators: true }
    );

    if (!address) {
      return reply.status(404).send({
        success: false,
        message: 'Address not found',
      });
    }

    reply.send({
      success: true,
      message: 'Address updated successfully',
      data: {
        address: {
          id: address._id.toString(),
          userId: address.userId,
          name: address.name,
          phoneNumber: address.phoneNumber,
          addressLine1: address.addressLine1,
          addressLine2: address.addressLine2,
          landmark: address.landmark,
          city: address.city,
          state: address.state,
          postalCode: address.postalCode,
          country: address.country,
          type: address.type,
          isDefault: address.isDefault,
        },
      },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to update address',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Delete address
export const deleteAddress = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const address = await Address.findOne({
      _id: id,
      userId: req.user?.id,
    });

    if (!address) {
      return reply.status(404).send({
        success: false,
        message: 'Address not found',
      });
    }

    // If deleting the default address, make another one default
    if (address.isDefault) {
      const otherAddress = await Address.findOne({
        userId: req.user?.id,
        _id: { $ne: id },
      });

      if (otherAddress) {
        otherAddress.isDefault = true;
        await otherAddress.save();
      }
    }

    await Address.deleteOne({ _id: id });

    reply.send({
      success: true,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to delete address',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Get user wishlist
export const getWishlist = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const wishlist = await Wishlist.find({ userId: req.user?.id })
      .populate('productId');

    reply.send({
      success: true,
      data: { wishlist },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to fetch wishlist',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Add to wishlist
export const addToWishlist = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { productId } = req.body as { productId: string };

    // Check if already in wishlist
    const existing = await Wishlist.findOne({
      userId: req.user?.id,
      productId,
    });

    if (existing) {
      return reply.status(400).send({
        success: false,
        message: 'Product already in wishlist',
      });
    }

    const wishlistItem = await Wishlist.create({
      userId: req.user?.id,
      productId,
    });

    const populated = await wishlistItem.populate('productId');

    reply.status(201).send({
      success: true,
      message: 'Added to wishlist',
      data: { wishlistItem: populated },
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to add to wishlist',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};

// Remove from wishlist
export const removeFromWishlist = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const { id } = req.params as { id: string };

    const wishlistItem = await Wishlist.findOneAndDelete({
      _id: id,
      userId: req.user?.id,
    });

    if (!wishlistItem) {
      return reply.status(404).send({
        success: false,
        message: 'Wishlist item not found',
      });
    }

    reply.send({
      success: true,
      message: 'Removed from wishlist',
    });
  } catch (error) {
    reply.status(500).send({
      success: false,
      message: 'Failed to remove from wishlist',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
