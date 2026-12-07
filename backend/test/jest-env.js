// Runs before every test file: a predictable environment that never touches real services.
process.env.NODE_ENV = 'test';
process.env.THROTTLE_DISABLED = process.env.THROTTLE_DISABLED || 'true';
process.env.SECRET_LOGIN_TOKEN = process.env.SECRET_LOGIN_TOKEN || 'test-login-secret-0123456789';
process.env.SECRET_VERIFICATION_TOKEN = process.env.SECRET_VERIFICATION_TOKEN || 'test-verify-secret-0123456789';
// the throwaway test database is local (MySQL 8 in Docker or CI), so key retrieval is safe here
process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL = process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL || 'true';
process.env.PREFIX_LOGIN_TOKEN = 'moqataa_';
process.env.ADMIN_INVITE_CODE = 'test-invite-code';
process.env.MAX_LOGIN_ATTEMPTS = '3';
process.env.SALT_ROUNDS = '4';
process.env.SMTP_HOST = '';
process.env.CLOUD_NAME = '';
process.env.API_KEY = '';
process.env.API_SECRET = '';
// Safety net: the e2e suite wipes tables. Point it at a throwaway database with TEST_DB_NAME.
if (process.env.TEST_DB_NAME) process.env.DB_NAME = process.env.TEST_DB_NAME;
