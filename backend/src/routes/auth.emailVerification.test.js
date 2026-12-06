import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.EMAIL_DEV_LOG = '1';
process.env.DISABLE_BACKGROUND_JOBS = '1';
process.env.PORT = '0';
process.env.JWT_SECRET = 'auth-email-route-test-secret-at-least-32-characters';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `cashzone-auth-email-route-${crypto.randomUUID()}.db`
);

let capturedCode = '';
const originalLog = console.log;
console.log = (...args) => {
  if (args[0] === '[email:dev]') {
    const match = String(args[1]?.subject || '').match(/\b(\d{6})\b/);
    if (match) capturedCode = match[1];
  }
  originalLog(...args);
};

const { server } = await import('../index.js');
if (!server.listening) await once(server, 'listening');
const address = server.address();
const baseUrl = `http://127.0.0.1:${address.port}/api`;

after(async () => {
  console.log = originalLog;
  await new Promise((resolve) => server.close(resolve));
});

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return { response, data: await response.json() };
}

test('đăng ký bắt buộc nhập mã email trước khi cấp JWT', async () => {
  const captcha = await request('/auth/captcha');
  assert.equal(captcha.response.status, 200);
  const numbers = captcha.data.question.match(/\d+/g).map(Number);
  const email = `${crypto.randomUUID()}@example.test`;
  const password = 'email-test-password';

  const registered = await request('/auth/register', {
    method: 'POST',
    body: {
      email,
      password,
      name: 'Email Route Test',
      captchaToken: captcha.data.captchaToken,
      captchaAnswer: String(numbers[0] + numbers[1]),
    },
  });
  assert.equal(registered.response.status, 201);
  assert.equal(registered.data.verificationRequired, true);
  assert.equal(typeof registered.data.verificationToken, 'string');
  assert.equal(registered.data.token, undefined);
  assert.match(capturedCode, /^\d{6}$/);

  const verified = await request('/auth/email-verification/verify', {
    method: 'POST',
    body: {
      verificationToken: registered.data.verificationToken,
      code: capturedCode,
    },
  });
  assert.equal(verified.response.status, 200);
  assert.equal(verified.data.user.emailVerified, true);
  assert.equal(typeof verified.data.token, 'string');

  const me = await request('/auth/me', {
    headers: { Authorization: `Bearer ${verified.data.token}` },
  });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.email, email);
  assert.equal(me.data.user.emailVerified, true);

  const login = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(login.response.status, 200);
  assert.equal(typeof login.data.token, 'string');
  assert.equal(login.data.verificationRequired, undefined);
});

