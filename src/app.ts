import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import rateLimit from '@fastify/rate-limit';
import helmet from '@fastify/helmet';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { config } from './config/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import routes from './routes/index.js';
import { LOCAL_UPLOAD_ROOT } from './services/storage.js';

export const buildApp = async () => {
  const fastify = Fastify({
    trustProxy: true,
    logger: config.env === 'production' ? true : {
      level: 'info',
    },
  });

  // Register Swagger
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'KazirangaFlavours API',
        description: 'E-commerce API for KazirangaFlavours platform with authentication, products, cart, and order management',
        version: '1.0.0',
        contact: {
          name: 'API Support',
          email: 'support@kazirangaflavours.com',
        },
      },
      servers: [
        config.publicApiUrl
          ? { url: config.publicApiUrl, description: 'Public API' }
          : { url: `http://${config.host}:${config.port}`, description: 'Development server' },
      ],
      tags: [
        { name: 'Authentication', description: 'User authentication endpoints' },
        { name: 'Products', description: 'Product management endpoints' },
        { name: 'Cart', description: 'Shopping cart endpoints' },
        { name: 'Orders', description: 'Order management endpoints' },
        { name: 'Health', description: 'Health check endpoint' },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Enter your JWT token',
          },
        },
      },
    },
  });

  // Register Swagger UI (off by default in production: ENABLE_DOCS=true to expose it)
  if (config.enableDocs) {
    await fastify.register(swaggerUi, {
      routePrefix: '/documentation',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: true,
      },
      staticCSP: true,
      transformStaticCSP: (header) => header,
    });
  }

  // Security headers (images are served cross-origin to the storefront)
  await fastify.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // Register CORS
  await fastify.register(cors, {
    origin: config.cors.origin,
    credentials: true,
  });

  // Register JWT
  await fastify.register(jwt, {
    secret: config.jwt.secret,
  });

  // Register multipart for file uploads
  await fastify.register(multipart, {
    limits: {
      fileSize: config.upload.maxFileSize,
    },
  });

  // Serve uploaded photos from disk only when they are stored locally (dev); with S3 they come from the bucket's URL
  if (config.storage.driver === 'local') {
    await fastify.register(fastifyStatic, {
      root: LOCAL_UPLOAD_ROOT,
      prefix: '/uploads/',
    });
  }

  // Register rate limiting
  await fastify.register(rateLimit, {
    max: config.env === 'production' ? 300 : 1000,
    timeWindow: '15 minutes',
  });

  // Register routes
  await fastify.register(routes, { prefix: '/api' });

  // Error handler
  fastify.setErrorHandler(errorHandler);

  // 404 handler
  fastify.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({
      success: false,
      message: 'Route not found',
      error: 'Not Found',
    });
  });

  return fastify;
};
