import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isAllowedAffiliateRedirect,
  sanitizeInternalPath,
  timingSafeEqualString,
} from './security.js';
import {
  canAssignRole,
  canManageRole,
  hasPermission,
} from '../services/rbac.js';
import { detectPlatform, parseShopeeUrl } from '../services/product.js';
import { getSslConfig } from '../db/pg.js';

test('chỉ cho redirect tới host affiliate hợp lệ', () => {
  assert.equal(
    isAllowedAffiliateRedirect('https://go.isclix.com/deep_link/1/2?url=x'),
    true
  );
  assert.equal(
    isAllowedAffiliateRedirect('https://s.shopee.vn/an_redir?origin_link=x'),
    true
  );
  assert.equal(
    isAllowedAffiliateRedirect('https://go.isclix.com.evil.example/phish'),
    false
  );
  assert.equal(isAllowedAffiliateRedirect('javascript:alert(1)'), false);
  assert.equal(
    isAllowedAffiliateRedirect('https://user:pass@go.isclix.com/deep_link'),
    false
  );
});

test('không nhận hostname giả mạo Shopee', () => {
  assert.equal(detectPlatform('https://shopee.vn/product/1/2'), 'shopee');
  assert.equal(detectPlatform('https://evilshopee.vn/product/1/2'), null);
  assert.equal(parseShopeeUrl('https://evilshp.ee/product/1/2'), null);
});

test('chặn đường dẫn điều hướng ngoài ứng dụng', () => {
  assert.equal(sanitizeInternalPath('/orders'), '/orders');
  assert.equal(sanitizeInternalPath('//evil.example'), '/dashboard');
  assert.equal(sanitizeInternalPath('/\\evil.example'), '/dashboard');
  assert.equal(sanitizeInternalPath('https://evil.example'), '/dashboard');
});

test('so sánh secret và phân cấp RBAC đúng', () => {
  assert.equal(timingSafeEqualString('secret', 'secret'), true);
  assert.equal(timingSafeEqualString('secret', 'other'), false);
  assert.equal(hasPermission('support', 'orders.release'), false);
  assert.equal(hasPermission('finance', 'withdraw.process'), true);
  assert.equal(canAssignRole('admin', 'admin'), false);
  assert.equal(canAssignRole('admin', 'support'), true);
  assert.equal(canManageRole('support', 'admin'), false);
  assert.equal(canManageRole('support', 'user'), true);
});

test('cấu hình PostgreSQL xác thực TLS mặc định và chỉ hạ cấp khi chủ động bật', () => {
  const previousCa = process.env.PGSSL_CA;
  const previousCaB64 = process.env.PGSSL_CA_B64;
  const previousInsecure = process.env.PGSSL_INSECURE;
  try {
    delete process.env.PGSSL_CA;
    delete process.env.PGSSL_CA_B64;
    delete process.env.PGSSL_INSECURE;
    assert.deepEqual(getSslConfig('postgresql://db.example.com/app'), {
      rejectUnauthorized: true,
    });
    assert.equal(getSslConfig('postgresql://localhost/app'), false);

    const certificate = '-----BEGIN CERTIFICATE-----\ntest\n-----END CERTIFICATE-----';
    process.env.PGSSL_CA_B64 = Buffer.from(certificate).toString('base64');
    assert.deepEqual(getSslConfig('postgresql://db.example.com/app'), {
      rejectUnauthorized: true,
      ca: certificate,
    });

    process.env.PGSSL_INSECURE = '1';
    assert.deepEqual(getSslConfig('postgresql://db.example.com/app'), {
      rejectUnauthorized: false,
    });
  } finally {
    if (previousCa === undefined) delete process.env.PGSSL_CA;
    else process.env.PGSSL_CA = previousCa;
    if (previousCaB64 === undefined) delete process.env.PGSSL_CA_B64;
    else process.env.PGSSL_CA_B64 = previousCaB64;
    if (previousInsecure === undefined) delete process.env.PGSSL_INSECURE;
    else process.env.PGSSL_INSECURE = previousInsecure;
  }
});
