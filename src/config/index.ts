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
}
