import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.JWT_SECRET = 'email-verification-test-secret-at-least-32-characters';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `cashzone-email-verification-${crypto.randomUUID()}.db`
);

const db = await import('../db/schema.js');
const auth = await import('../utils/auth.js');
const verification = await import('./emailVerification.js');

await db.initDb();

async function createUnverifiedUser() {
  const unique = crypto.randomUUID().replace(/-/g, '');
  const inserted = await db.run(
    `INSERT INTO users
     (email, password_hash, name, referral_code, email_verified_at)
     VALUES (?, 'hash', 'Email Test', ?, NULL)`,
    [`${unique}@example.test`, unique.slice(0, 8).toUpperCase()]
  );
  return db.one('SELECT * FROM users WHERE id = ?', [inserted.lastInsertRowid]);
}

test('mã email luôn gồm 6 chữ số và database chỉ lưu hash', async () => {
  const user = await createUnverifiedUser();
  const code = verification.__testing.generateCode();
  const hash = verification.__testing.hashCode(user.id, code);

  assert.match(code, /^\d{6}$/);
  assert.equal(hash.length, 64);
  assert.equal(hash.includes(code), false);
  assert.equal(
    verification.__testing.equalHash(
      verification.__testing.hashCode(user.id, code),
      hash
    ),
    true
  );
});

test('nhập sai tăng attempts, nhập đúng xác minh và mã chỉ dùng một lần', async () => {
  const user = await createUnverifiedUser();
  const challenge = auth.signEmailVerificationToken(user);
  const code = '123456';
  const inserted = await db.run(
    `INSERT INTO email_verification_codes
     (user_id, code_hash, expires_at)
     VALUES (?, ?, ?)`,
    [
      user.id,
      verification.__testing.hashCode(user.id, code),
      new Date(Date.now() + 10 * 60_000).toISOString(),
    ]
  );

  await assert.rejects(
    verification.verifyEmailCode(challenge, '000000'),
    /còn 4 lần thử/
  );
  const afterWrong = await db.one(
    'SELECT attempts FROM email_verification_codes WHERE id = ?',
    [inserted.lastInsertRowid]
  );
  assert.equal(Number(afterWrong.attempts), 1);

  const result = await verification.verifyEmailCode(challenge, code);
  assert.equal(Boolean(result.user.email_verified_at), true);
  const used = await db.one(
    'SELECT used_at FROM email_verification_codes WHERE id = ?',
    [inserted.lastInsertRowid]
  );
  assert.equal(Boolean(used.used_at), true);

  const repeated = await verification.verifyEmailCode(challenge, code);
  assert.equal(repeated.alreadyVerified, true);
});

test('challenge thường không thể dùng thay challenge xác minh email', async () => {
  const user = await createUnverifiedUser();
  const normalToken = auth.signToken(user);
  await assert.rejects(
    verification.emailVerificationStatus(normalToken),
    /Phiên xác minh/
  );
});

test('timestamp SQLite không có timezone vẫn được hiểu là UTC', () => {
  assert.equal(
    verification.__testing.timestampMillis('2026-07-27 12:34:56'),
    Date.parse('2026-07-27T12:34:56Z')
  );
});
