// The email sign-in route must reject a bad code. Run: npm test (no database or network needed).
// verifyOtp() returns {ok, reason}; the route once tested the object itself, so every code passed.
const { test, after } = require('node:test');
const assert = require('node:assert');

// Set before config loads: dotenv never overrides a variable that already exists.
Object.assign(process.env, {
  DATABASE_URL: 'postgres://unused', JWT_ACCESS_SECRET: 'a'.repeat(64), JWT_REFRESH_SECRET: 'r'.repeat(64),
  USE_AWS_SSM: 'false', NODE_ENV: 'test', ENABLE_EMAIL_OTP: 'true', ENABLE_TEST_BACKDOORS: 'false',
  REDIS_URL: '', REDIS_HOST: '', SECURITY_ALERT_WEBHOOK_URL: '',
});

let otpRow = null;
let reachedAccountLookup = false;
const dbPath = require.resolve('../src/db');
require.cache[dbPath] = {
  id: dbPath, filename: dbPath, loaded: true,
  exports: {
    query: async (sql) => {
      if (/SELECT id, otp_hash/.test(sql)) return { rows: otpRow ? [otpRow] : [] };
      if (/FROM users WHERE email/.test(sql)) reachedAccountLookup = true;
      return { rows: [] };
    },
  },
};

const bcrypt = require('bcrypt');
const express = require('express');
const app = express();
app.set('trust proxy', true); // the service refuses private addresses, so send a public one
app.use(express.json());
app.use('/auth', require('../src/routes/authRoutes'));
const server = app.listen(0, '127.0.0.1');
after(() => server.close());

async function verify(email, code, expiresInMs) {
  otpRow = expiresInMs === null ? null : {
    id: 'otp-1', otp_hash: await bcrypt.hash('4321', 4), attempt_count: 0,
    expires_at: new Date(Date.now() + expiresInMs),
  };
  reachedAccountLookup = false;
  const res = await fetch(`http://127.0.0.1:${server.address().port}/auth/verify-email-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': '203.0.113.7' },
    body: JSON.stringify({ email, code, device_id: 'test-device' }),
  });
  return res.status;
}

for (const [name, code, expiresInMs] of [
  ['no code was ever requested', '0000', null],
  ['the code is wrong', '0000', 60_000],
  ['the right code has expired', '4321', -60_000],
]) {
  test(`rejects sign-in when ${name}`, async () => {
    assert.strictEqual(await verify(`${name.replace(/\W/g, '')}@example.com`, code, expiresInMs), 400);
    assert.strictEqual(reachedAccountLookup, false);
  });
}

test('lets the right, unexpired code through', async () => {
  await verify('good@example.com', '4321', 60_000);
  assert.strictEqual(reachedAccountLookup, true);
});
