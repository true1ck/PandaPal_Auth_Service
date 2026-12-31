// Runs the real /auth routes against a disposable local Postgres. No email or
// SMS leaves the process: the two senders are replaced and the codes are kept
// in `outbox`.
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) {
  throw new Error('Set TEST_DATABASE_URL to a disposable local database, for example postgres://postgres@127.0.0.1:5432/auth_test');
}
const parsed = new URL(databaseUrl);
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
  parsed.searchParams.has('host') ||
  !parsed.pathname.includes('test')
) {
  throw new Error('TEST_DATABASE_URL must be on this machine and have "test" in the database name');
}

// config.js loads .env from the working directory. Move to an empty one so no
// real setting (database, mail account, alert webhook) is ever picked up.
process.chdir(fs.mkdtempSync(path.join(os.tmpdir(), 'auth-test-')));

Object.assign(process.env, {
  NODE_ENV: 'test',
  DATABASE_URL: databaseUrl,
  DATABASE_SSL: 'false',
  USE_AWS_SSM: 'false',
  DB_ACCESS_LOGGING_ENABLED: 'false',
  JWT_ACCESS_SECRET: crypto.randomBytes(32).toString('hex'),
  JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
  JWT_KEYS_JSON: '',
  ENABLE_TEST_BACKDOORS: 'false',
  ENABLE_EMAIL_OTP: 'true',
  ENABLE_PHONE_OTP: 'true',
  ENCRYPTION_ENABLED: 'false',
  EMAIL_HOST: '',
  EMAIL_USER: '',
  EMAIL_PASS: '',
  TWILIO_ACCOUNT_SID: '',
  TWILIO_AUTH_TOKEN: '',
  SECURITY_ALERT_WEBHOOK_URL: '',
  // Nothing listens on port 1, so rate limits use the in-memory store.
  REDIS_URL: '',
  REDIS_HOST: '127.0.0.1',
  REDIS_PORT: '1',
  // Every test request comes from one address.
  OTP_REQ_IP_10MIN_LIMIT: '1000',
  OTP_REQ_IP_DAY_LIMIT: '1000',
  ENUMERATION_MAX_PHONES_PER_IP_10MIN: '1000',
  ENUMERATION_MAX_PHONES_PER_IP_HOUR: '1000',
  ENUMERATION_ALERT_THRESHOLD_10MIN: '1000',
  ENUMERATION_ALERT_THRESHOLD_HOUR: '1000',
  OTP_REQUEST_MIN_DELAY: '0',
  OTP_VERIFY_MIN_DELAY: '0',
  TIMING_MAX_JITTER: '0',
});

if (!process.env.TEST_VERBOSE) {
  console.log = console.info = console.warn = console.error = () => {};
}

const outbox = new Map();
const keep = async (to, code) => {
  outbox.set(to, code);
  return { success: true };
};
require('../../src/services/emailService').sendOtpEmail = keep;
require('../../src/services/smsService').sendOtpSms = keep;

const express = require('express');
const db = require('../../src/db');
const authRoutes = require('../../src/routes/authRoutes');

async function startTestApp() {
  await db.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));

  const app = express();
  // The service refuses loopback and private addresses, so look like it does in
  // production: behind a proxy, with a public client address (a documentation one).
  app.set('trust proxy', true);
  app.use(express.json());
  app.use('/auth', authRoutes);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;

  return {
    db,
    outbox,
    async post(route, body) {
      const res = await fetch(base + route, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.10' },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    },
    async stop() {
      server.closeAllConnections();
      server.close();
      await db.pool.end();
    },
  };
}

module.exports = { startTestApp };
