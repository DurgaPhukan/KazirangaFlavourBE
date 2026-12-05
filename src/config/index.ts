import 'dotenv/config';

interface Config {
  env: string;
  port: number;
  host: string;
  mongodb: {
    uri: string;
  };
  jwt: {
    secret: string;
    expiresIn: string;
    refreshSecret: string;
    refreshExpiresIn: string;
  };
  cors: {
    origin: string | string[];
  };
  upload: {
    maxFileSize: number;
    uploadDir: string;
  };
  /** Where uploaded product photos live: the local ./uploads folder (dev) or an S3-compatible bucket (production). */
  storage: {
    driver: 'local' | 's3';
    s3: {
      bucket?: string;
      region: string;
      /** Public base URL that serves the bucket (CloudFront domain, or the bucket's own URL). No trailing slash. */
      publicBaseUrl?: string;
      /** Only for non-AWS S3-compatible stores such as Cloudflare R2. */
      endpoint?: string;
      keyPrefix: string;
    };
  };
  /** Public https address of this API, used in the API docs. */
  publicApiUrl?: string;
  /** Swagger UI at /documentation. Off by default in production. */
  enableDocs: boolean;
  pagination: {
    defaultPageSize: number;
    maxPageSize: number;
  };
  admin: {
    email: string;
    password: string;
  };
  mail: {
    host?: string;
    port: number;
    user?: string;
    pass?: string;
    from: string;
  };
}

export const config: Config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3001', 10),
  host: process.env.HOST || 'localhost',
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/kaziranga-flavours',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.REFRESH_TOKEN_SECRET || 'your-refresh-secret',
    refreshExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '30d',
  },
  cors: {
    origin: (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((o) => o.trim()),
  },
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880', 10),
    uploadDir: process.env.UPLOAD_DIR || './uploads',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    s3: {
      bucket: process.env.S3_BUCKET,
      region: process.env.S3_REGION || process.env.AWS_REGION || 'ap-south-1',
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL?.replace(/\/+$/, ''),
      endpoint: process.env.S3_ENDPOINT,
      keyPrefix: (process.env.S3_KEY_PREFIX ?? 'products/').replace(/^\/+/, ''),
    },
  },
  publicApiUrl: process.env.PUBLIC_API_URL?.replace(/\/+$/, ''),
  enableDocs: process.env.ENABLE_DOCS ? process.env.ENABLE_DOCS === 'true' : (process.env.NODE_ENV || 'development') !== 'production',
  pagination: {
    defaultPageSize: parseInt(process.env.DEFAULT_PAGE_SIZE || '12', 10),
    maxPageSize: parseInt(process.env.MAX_PAGE_SIZE || '100', 10),
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@kazirangaflavours.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456',
  },
  // Any SMTP provider works (Amazon SES, Resend, SendGrid, Gmail app password...). Unset = emails are only logged.
  mail: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'Kaziranga Flavours <no-reply@kazirangaflavours.com>',
  },
};

// Fail fast on insecure production configuration
if (config.env === 'production') {
  const weak = (v: string) => !v || v.startsWith('your-') || v.length < 32;
  if (weak(config.jwt.secret) || weak(config.jwt.refreshSecret)) {
    throw new Error('JWT_SECRET and REFRESH_TOKEN_SECRET must be set to random strings of 32+ characters in production');
  }
  if (config.admin.password === 'Admin@123456') {
    throw new Error('Set a strong ADMIN_PASSWORD in production');
  }
  if (config.mongodb.uri.startsWith('mongodb://localhost')) {
    throw new Error('MONGODB_URI must point at your production database (it is still the localhost default)');
  }
  const origins = Array.isArray(config.cors.origin) ? config.cors.origin : [config.cors.origin];
  if (origins.some((o) => !o.startsWith('https://'))) {
    throw new Error('FRONTEND_URL must be the https:// address of your storefront in production (comma-separate several)');
  }
}

// Storage must be fully configured whenever S3 is selected, in any environment
if (config.storage.driver === 's3') {
  const { bucket, publicBaseUrl } = config.storage.s3;
  if (!bucket || !publicBaseUrl) {
    throw new Error('STORAGE_DRIVER=s3 needs S3_BUCKET and S3_PUBLIC_BASE_URL (and AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY)');
  }
} else if (config.env === 'production') {
  console.warn('⚠️  STORAGE_DRIVER is "local": uploaded photos live on this server disk and are lost if the server is rebuilt. Use STORAGE_DRIVER=s3.');
}
