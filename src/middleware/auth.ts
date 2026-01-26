import type { FastifyRequest, FastifyReply } from 'fastify';
import { Vendor } from '../models/index.js';

export const authenticate = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    await request.jwtVerify();
  } catch (error) {
    reply.status(401).send({
      success: false,
      message: 'Authentication required',
      error: 'Unauthorized',
    });
  }
};

export const authorizeRoles = (...roles: string[]) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user) {
      return reply.status(401).send({
        success: false,
        message: 'Authentication required',
        error: 'Unauthorized',
      });
    }

    if (!roles.includes(request.user.role)) {
      return reply.status(403).send({
        success: false,
        message: 'You do not have permission to access this resource',
        error: 'Forbidden',
      });
    }
  };
};

export const requireAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
  if (!request.user) {
    return reply.status(401).send({
      success: false,
      message: 'Authentication required',
      error: 'Unauthorized',
    });
  }

  if (request.user.role !== 'admin') {
    return reply.status(403).send({
      success: false,
      message: 'Admin access required',
      error: 'Forbidden',
    });
  }
};

export const requireVendor = async (request: FastifyRequest, reply: FastifyReply) => {
  if (!request.user) {
    return reply.status(401).send({
      success: false,
      message: 'Authentication required',
      error: 'Unauthorized',
    });
  }

  if (request.user.role !== 'vendor') {
    return reply.status(403).send({
      success: false,
      message: 'Vendor access required',
      error: 'Forbidden',
    });
  }

  // Check if vendor profile exists and is verified
  const vendor = await Vendor.findOne({ userId: request.user.id });
  if (!vendor) {
    return reply.status(403).send({
      success: false,
      message: 'Vendor profile not found. Please complete your vendor registration.',
      error: 'Forbidden',
    });
  }

  if (!vendor.isVerified || vendor.verificationStatus !== 'approved') {
    return reply.status(403).send({
      success: false,
      message: 'Your vendor account is pending verification. Please wait for admin approval.',
      error: 'Vendor Not Verified',
    });
  }
};
