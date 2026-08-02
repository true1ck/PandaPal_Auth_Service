-- 003_user_devices_fcm_token.sql
--
-- More schema drift catch-up (see 001_schema_catchup.sql): authRoutes.js and
-- userRoutes.js already read/write user_devices.fcm_token (Firebase Cloud
-- Messaging push token), but it isn't in db/farmmarket-db/init.sql.
ALTER TABLE user_devices ADD COLUMN IF NOT EXISTS fcm_token TEXT;
