-- 002_add_source_app.sql
--
-- Adds app-scoping so this single shared auth service instance can serve
-- multiple products (e.g. 'panda_ai', 'flockivo') without merging their
-- unrelated business data. Existing rows default to 'panda_ai' (this
-- service's original consumer), so nothing changes for it. New signups
-- from a given product pass an `app` field on /auth/request-email-otp and
-- /auth/verify-email-otp, which gets stamped here and echoed as an `app`
-- claim in the JWT (see src/services/tokenService.js signAccessToken),
-- letting each product's backend reject tokens scoped to the other.
ALTER TABLE users ADD COLUMN IF NOT EXISTS source_app TEXT NOT NULL DEFAULT 'panda_ai';
CREATE INDEX IF NOT EXISTS idx_users_source_app ON users (source_app);
