-- 001_schema_catchup.sql
--
-- The application code (src/routes/authRoutes.js, src/middleware/authMiddleware.js,
-- src/services/tokenService.js, src/services/otpService.js) already reads/writes
-- several users/otp_requests columns that are NOT present in
-- db/farmmarket-db/init.sql (that file has drifted from what's actually deployed).
-- This migration catches a fresh database up to what the code expects, additively
-- and idempotently, so `npm start` works against a brand new database.
--
-- Safe to run against a database that already has some/all of these columns.

-- users.phone_number was NOT NULL in init.sql, but the email-OTP signup path
-- (authRoutes.js verify-email-otp) inserts users with phone_number = NULL.
ALTER TABLE users ALTER COLUMN phone_number DROP NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS partner_tier_id INT NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS country_code VARCHAR(10);
ALTER TABLE users ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;

-- Not UNIQUE: the app enforces "one active account per email" itself via
-- `AND deleted = FALSE` filters, same soft-delete pattern used elsewhere.
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- otp_requests: same drift story. phone_number NOT NULL -> nullable for
-- email-only OTP requests; email/type/country_code/deleted are new.
ALTER TABLE otp_requests ALTER COLUMN phone_number DROP NOT NULL;
ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS type VARCHAR(20) NOT NULL DEFAULT 'phone';
ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS country_code VARCHAR(10);
ALTER TABLE otp_requests ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_otp_requests_email ON otp_requests (email);
