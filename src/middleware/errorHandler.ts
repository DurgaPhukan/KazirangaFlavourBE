import type { FastifyError, FastifyRequest, FastifyReply } from 'fastify';

export const errorHandler = (
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) => {
  request.log.error(error);

  // Mongoose validation error
  if (error.name === 'ValidationError') {
    reply.status(400).send({
      success: false,
      message: 'Validation error',
      error: error.message,
    });
    return;
  }

  // Mongoose duplicate key error
  if (error.name === 'MongoServerError' && (error as any).code === 11000) {
    const field = Object.keys((error as any).keyPattern)[0];
    reply.status(400).send({
      success: false,
      message: `${field} already exists`,
      error: 'Duplicate key error',
    });
    return;
  }

  // Mongoose cast error
  if (error.name === 'CastError') {
    reply.status(400).send({
      success: false,
      message: 'Invalid ID format',
      error: error.message,
    });
    return;
  }

  // JWT errors
  if (error.name === 'JsonWebTokenError') {
    reply.status(401).send({
      success: false,
      message: 'Invalid token',
      error: 'Unauthorized',
    });
    return;
  }

  if (error.name === 'TokenExpiredError') {
    reply.status(401).send({
      success: false,
      message: 'Token expired',
      error: 'Unauthorized',
    });
    return;
  }

  // Fastify validation error
  if (error.validation) {
    reply.status(400).send({
      success: false,
      message: 'Validation error',
      error: error.message,
      details: error.validation,
    });
    return;
  }

  // Default error
  const statusCode = error.statusCode || 500;
  const hide = statusCode >= 500 && process.env.NODE_ENV === 'production';
  reply.status(statusCode).send({
    success: false,
    message: hide ? 'Internal server error' : error.message || 'Internal server error',
    error: statusCode === 500 ? 'Internal Server Error' : error.message,
  });
};
