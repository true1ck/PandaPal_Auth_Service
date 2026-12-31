-- Only the tables the sign-in routes touch, in the shape of
-- db/farmmarket-db/init.sql plus db/migrations/001-003. Safe to run twice.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_role_enum') THEN
    CREATE TYPE listing_role_enum AS ENUM ('user', 'admin', 'moderator');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_type_enum') THEN
    CREATE TYPE user_type_enum AS ENUM ('seller', 'buyer', 'service_provider');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number      VARCHAR(20) UNIQUE,
  email             TEXT,
  name              VARCHAR(255),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at     TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  role              listing_role_enum NOT NULL DEFAULT 'user',
  user_type         user_type_enum,
  avatar_url        TEXT,
  language          VARCHAR(10),
  timezone          VARCHAR(50),
  token_version     INT NOT NULL DEFAULT 1,
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  google_id         TEXT,
  partner_tier_id   INT NOT NULL DEFAULT 1,
  country_code      VARCHAR(10),
  deleted           BOOLEAN NOT NULL DEFAULT FALSE,
  source_app        TEXT NOT NULL DEFAULT 'panda_ai'
);

CREATE TABLE IF NOT EXISTS otp_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number  VARCHAR(20),
  email         TEXT,
  type          VARCHAR(20) NOT NULL DEFAULT 'phone',
  country_code  VARCHAR(10),
  otp_hash      VARCHAR(255) NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  consumed_at   TIMESTAMPTZ,
  attempt_count INT NOT NULL DEFAULT 0,
  deleted       BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_devices (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_identifier TEXT,
  device_platform   TEXT NOT NULL,
  device_model      TEXT,
  os_version        TEXT,
  app_version       TEXT,
  language_code     TEXT,
  timezone          TEXT,
  fcm_token         TEXT,
  first_seen_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at      TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, device_identifier)
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_id          UUID NOT NULL UNIQUE,
  token_hash        VARCHAR(255) NOT NULL,
  device_id         VARCHAR(255) NOT NULL,
  user_agent        TEXT,
  ip_address        VARCHAR(45),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at        TIMESTAMPTZ NOT NULL,
  last_used_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at        TIMESTAMPTZ,
  reuse_detected_at TIMESTAMPTZ,
  rotated_from_id   UUID REFERENCES refresh_tokens(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS auth_audit (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  action     VARCHAR(100) NOT NULL,
  status     VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  device_id  VARCHAR(255),
  meta       JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
