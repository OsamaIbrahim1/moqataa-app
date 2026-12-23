import * as dotenv from 'dotenv';

dotenv.config();

const bool = (value: string | undefined, fallback: boolean) =>
    value === undefined || value === '' ? fallback : value === 'true';

export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PRODUCTION = NODE_ENV === 'production';
export const IS_TEST = NODE_ENV === 'test';

export const PORT = +process.env.PORT || 3000;
export const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);

export const DB_HOST = process.env.DB_HOST;
export const DB_PORT = +process.env.DB_PORT || 3306;
export const DB_USERNAME = process.env.DB_USERNAME;
export const DB_PASSWORD = process.env.DB_PASSWORD;
export const DB_NAME = process.env.DB_NAME;
// Create missing tables on boot. Convenient in development; in production run it once, then turn it off.
// MySQL 8 + caching_sha2_password over a plain connection: only enable for a local or private-network database
export const DB_ALLOW_PUBLIC_KEY_RETRIEVAL = bool(process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL, false);
// TLS to the database (TiDB Cloud, PlanetScale-style hosts). Certificate is always verified against Node's built-in CA list
export const DB_SSL = bool(process.env.DB_SSL, false);
export const DB_SYNC = bool(process.env.DB_SYNC, !IS_PRODUCTION);

export const SALT_ROUNDS = +process.env.SALT_ROUNDS || 10;

export const SECRET_VERIFICATION_TOKEN = process.env.SECRET_VERIFICATION_TOKEN;
export const SECRET_LOGIN_TOKEN = process.env.SECRET_LOGIN_TOKEN;
export const PREFIX_LOGIN_TOKEN = process.env.PREFIX_LOGIN_TOKEN || 'moqataa_';
export const TIME_EXPIRE_TOKEN = process.env.TIME_EXPIRE_TOKEN || '12h';

// Only people holding this code can create admin accounts through POST /admin/signUp.
export const ADMIN_INVITE_CODE = process.env.ADMIN_INVITE_CODE || '';
export const MAX_LOGIN_ATTEMPTS = +process.env.MAX_LOGIN_ATTEMPTS || 5;
export const LOGIN_LOCK_MINUTES = +process.env.LOGIN_LOCK_MINUTES || 15;

export const THROTTLE_DISABLED = bool(process.env.THROTTLE_DISABLED, false);
export const THROTTLE_LIMIT = +process.env.THROTTLE_LIMIT || 120; // requests per minute per IP

export const CLOUD_NAME = process.env.CLOUD_NAME;
export const API_KEY = process.env.API_KEY;
export const API_SECRET = process.env.API_SECRET;
export const MAIN_FOLDER = process.env.MAIN_FOLDER || 'moqataa';
export const CLOUDINARY_CONFIGURED = Boolean(CLOUD_NAME && API_KEY && API_SECRET);

export const SMTP_HOST = process.env.SMTP_HOST;
export const SMTP_PORT = +process.env.SMTP_PORT || 587;
export const SMTP_SECURE = bool(process.env.SMTP_SECURE, false);
export const SMTP_USER = process.env.SMTP_USER;
export const SMTP_PASS = process.env.SMTP_PASS;
export const MAIL_FROM = process.env.MAIL_FROM || process.env.SMTP_USER;

export const SWAGGER_SERVER_URL = process.env.SWAGGER_SERVER_URL || '';
export const SWAGGER_ENABLED = bool(process.env.SWAGGER_ENABLED, !IS_PRODUCTION);
export const STATS_TIMEZONE = process.env.STATS_TIMEZONE || 'Africa/Cairo';

// Used only by `npm run seed`
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
// optional read-only demo account, created by the seed script
export const DEMO_EMAIL = process.env.DEMO_EMAIL;
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD;

// Fails fast with a readable message instead of a confusing error on the first request.
export function validateEnv() {
    const required = ['DB_HOST', 'DB_USERNAME', 'DB_NAME', 'SECRET_LOGIN_TOKEN', 'SECRET_VERIFICATION_TOKEN'];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')} (see .env.example)`);
    }
    for (const key of ['SECRET_LOGIN_TOKEN', 'SECRET_VERIFICATION_TOKEN']) {
        if (process.env[key].length < 16) throw new Error(`${key} must be at least 16 characters`);
    }
}
