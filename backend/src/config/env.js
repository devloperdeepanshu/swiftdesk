const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Order numbers, "today" and reports follow the restaurant's clock, not the host's UTC.
process.env.TZ = process.env.APP_TZ || 'Asia/Kolkata';

const DEFAULT_LIVE_FRONTEND = 'https://swiftdesk-oxa9.onrender.com';
const DEFAULT_CORS_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  DEFAULT_LIVE_FRONTEND,
];

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const mergedCorsOrigins = Array.from(
  new Set([
    ...DEFAULT_CORS_ORIGINS,
    ...(process.env.CLIENT_URL ? [normalizeOrigin(process.env.CLIENT_URL)] : []),
    ...configuredOrigins,
  ])
);

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/swiftdesk',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET || 'unsafe_dev_secret_change_me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  superAdminJwtSecret: process.env.SUPER_ADMIN_JWT_SECRET || 'unsafe_dev_sa_secret_change_me',
  superAdminJwtExpiresIn: process.env.SUPER_ADMIN_JWT_EXPIRES_IN || '1d',
  clientUrl: normalizeOrigin(
    process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? DEFAULT_LIVE_FRONTEND : 'http://localhost:3000')
  ),
  corsOrigins: mergedCorsOrigins,
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
  cloudinaryCloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
  cloudinaryApiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
  cloudinaryApiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
  cloudinaryUrl: (process.env.CLOUDINARY_URL || '').trim(),
  gmailScriptUrl: (process.env.GMAIL_SCRIPT_URL || '').trim(),
  gmailScriptSecret: (process.env.GMAIL_SCRIPT_SECRET || '').trim(),
  brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
  smtpPort: parseInt(process.env.SMTP_PORT || '587', 10),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: (process.env.SMTP_USER || '').trim(),
  smtpPass: (process.env.SMTP_PASS || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || process.env.SMTP_USER || 'SwiftDesk <noreply@swiftdesk.in>').trim(),
  superAdminEmail: process.env.SUPER_ADMIN_EMAIL || 'admin@swiftdesk.in',
  superAdminPassword: process.env.SUPER_ADMIN_PASSWORD || 'SwiftDeskAdmin@2026!',
  superAdminName: process.env.SUPER_ADMIN_NAME || 'SwiftDesk Platform Admin',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  maxUploadMb: parseInt(process.env.MAX_UPLOAD_MB || '5', 10),
};

function isOriginAllowed(origin) {
  if (!origin) return true;
  const clean = normalizeOrigin(origin);
  if (env.corsOrigins.includes(clean)) return true;
  if (clean.startsWith('http://localhost:') || clean.startsWith('http://127.0.0.1:')) return true;
  return false;
}

if (env.isProd) {
  if (!process.env.JWT_SECRET || !process.env.SUPER_ADMIN_JWT_SECRET) {
    throw new Error('JWT_SECRET and SUPER_ADMIN_JWT_SECRET must be set in production.');
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be set in production.');
  }
  if (env.useInMemoryDb) {
    throw new Error('USE_IN_MEMORY_DB cannot be enabled in production.');
  }
}

env.isOriginAllowed = isOriginAllowed;
module.exports = env;
