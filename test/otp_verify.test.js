const nodeTest = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

// These need a real Postgres. Without one they are reported as skipped, so
// `npm test` still works with no database (verify-email-otp.test.js).
const skip = !process.env.TEST_DATABASE_URL && 'set TEST_DATABASE_URL to a local throwaway database';
const test = (name, fn) => nodeTest.test(name, { skip }, fn);

let app;
nodeTest.before(async () => {
  if (!skip) app = await require('./helpers/testApp').startTestApp();
});
nodeTest.after(async () => {
  await app?.stop();
});

// A fresh address or number per test: no shared rows, no resend lock.
const newEmail = () => `otp-${crypto.randomUUID()}@example.test`;
const newPhone = () => `+9198${crypto.randomInt(10000000, 100000000)}`;
// Another four-digit code, so it passes input validation and reaches the check.
const wrong = (code) => String(((Number(code) - 999) % 9000) + 1000);

async function requestEmailCode(email) {
  const res = await app.post('/auth/request-email-otp', { email });
  assert.equal(res.status, 200);
  const code = app.outbox.get(email);
  assert.match(code, /^\d{4}$/);
  return code;
}

const verifyEmail = (email, code) =>
  app.post('/auth/verify-email-otp', { email, code, device_id: 'test-device' });

async function countFor(email) {
  const { rows } = await app.db.query(
    `SELECT (SELECT COUNT(*) FROM users WHERE email = $1)::int AS users,
            (SELECT COUNT(*) FROM refresh_tokens r JOIN users u ON u.id = r.user_id
              WHERE u.email = $1)::int AS sessions`,
    [email]
  );
  return rows[0];
}

function assertRefused(res) {
  assert.equal(res.status, 400, `expected a refusal, got ${res.status}`);
  assert.equal(res.body.access_token, undefined);
  assert.equal(res.body.refresh_token, undefined);
}

test('email: the correct code signs in', async () => {
  const email = newEmail();
  const code = await requestEmailCode(email);

  const res = await verifyEmail(email, code);

  assert.equal(res.status, 200);
  assert.ok(res.body.access_token);
  assert.ok(res.body.refresh_token);
  assert.equal(res.body.user.email, email);
  assert.deepEqual(await countFor(email), { users: 1, sessions: 1 });
});

test('email: a wrong code is refused and creates nothing', async () => {
  const email = newEmail();
  const code = await requestEmailCode(email);

  assertRefused(await verifyEmail(email, wrong(code)));

  assert.deepEqual(await countFor(email), { users: 0, sessions: 0 });
});

test('email: a code that was never requested does not open an existing account', async () => {
  const email = newEmail();
  await app.db.query('INSERT INTO users (email, name) VALUES ($1, $2)', [email, 'Existing Person']);

  assertRefused(await verifyEmail(email, '1234'));

  assert.deepEqual(await countFor(email), { users: 1, sessions: 0 });
});

test('email: a code that was never requested does not create an account', async () => {
  const email = newEmail();

  assertRefused(await verifyEmail(email, '1234'));

  assert.deepEqual(await countFor(email), { users: 0, sessions: 0 });
});

test('email: a request with no code is refused', async () => {
  const email = newEmail();
  await requestEmailCode(email);

  const res = await app.post('/auth/verify-email-otp', { email });

  assertRefused(res);
  assert.equal(res.body.error, 'code is required');
  assert.deepEqual(await countFor(email), { users: 0, sessions: 0 });
});

test('email: an expired code is refused', async () => {
  const email = newEmail();
  const code = await requestEmailCode(email);
  await app.db.query("UPDATE otp_requests SET expires_at = NOW() - INTERVAL '1 second' WHERE email = $1", [email]);

  assertRefused(await verifyEmail(email, code));

  assert.deepEqual(await countFor(email), { users: 0, sessions: 0 });
});

test('email: a used code cannot be used again', async () => {
  const email = newEmail();
  const code = await requestEmailCode(email);
  assert.equal((await verifyEmail(email, code)).status, 200);

  assertRefused(await verifyEmail(email, code));

  assert.deepEqual(await countFor(email), { users: 1, sessions: 1 });
});

test('email: after five wrong codes the right one is refused', async () => {
  const email = newEmail();
  const code = await requestEmailCode(email);
  for (let i = 0; i < 5; i++) {
    assertRefused(await verifyEmail(email, wrong(code)));
  }

  assertRefused(await verifyEmail(email, code));

  assert.deepEqual(await countFor(email), { users: 0, sessions: 0 });
});

test('phone: a wrong code is refused and the correct code signs in', async () => {
  const phone = newPhone();
  const request = await app.post('/auth/request-otp', { phone_number: phone });
  assert.equal(request.status, 200);
  const code = app.outbox.get(phone);
  assert.match(code, /^\d{4}$/);

  assertRefused(await app.post('/auth/verify-otp', { phone_number: phone, code: wrong(code) }));

  const res = await app.post('/auth/verify-otp', { phone_number: phone, code, device_id: 'test-device' });
  assert.equal(res.status, 200);
  assert.ok(res.body.access_token);
  assert.ok(res.body.refresh_token);
});
