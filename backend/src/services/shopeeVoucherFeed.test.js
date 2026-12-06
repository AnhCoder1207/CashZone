import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGiangonHeaders,
  decryptGiangonPayload,
  fetchGiangonVouchers,
  normalizeGiangonPayload,
  normalizeGiangonVoucher,
  resetShopeeVoucherFeedForTests,
} from './shopeeVoucherFeed.js';

const NOW = new Date('2026-07-30T10:00:00.000Z');

function rawVoucher(overrides = {}) {
  return {
    promotion_id: '123456789012345',
    voucher_code: 'save25',
    name: 'Shopee voucher',
    description: 'Discount voucher',
    start_time: '2026-07-01T00:00:00+07:00',
    end_time: '2038-01-01T00:00:00+07:00',
    min_spend: '5000000000',
    reward_percentage: 25,
    reward_value: '0',
    reward_cap: '50000000000',
    usage_progress: 89,
    fully_redeemed: false,
    fully_used: false,
    last_updated_at: '2026-07-30T15:00:00+07:00',
    additional_info: ['Restock at 0h, 9h and 20h'],
    usage_progress_history: Array.from({ length: 500 }, () => ({ progress: 99 })),
    ...overrides,
  };
}

test('creates deterministic signed headers for the public Giangon protocol', () => {
  const options = {
    method: 'GET',
    url: 'https://api.giangon.vn/api/v1/data/tracked-vouchers',
    body: {},
    timestamp: 1_785_406_000_000,
    deviceId: '00000000-0000-4000-8000-000000000000',
    userAgent: 'GiangonWeb/26.07.22/10 Server/1.0 Node/1.0',
  };
  const headers = createGiangonHeaders(options);
  assert.equal(headers['x-timestamp'], '1785406000000');
  assert.equal(
    headers['x-content-sha256'],
    '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a'
  );
  assert.match(headers['x-signature'], /^[a-f0-9]{64}$/);
  assert.deepEqual(headers, createGiangonHeaders(options));
});

test('decrypts the CryptoJS-compatible encrypted provider envelope', () => {
  const encrypted =
    'U2FsdGVkX18AESIzRFVmd/uAXlP6F/if9OUWeRHrJCstQ1gFv7Xyrvj1qz11ASef';
  assert.deepEqual(decryptGiangonPayload(encrypted), { error_code: 0, data: [] });
  assert.throws(() => decryptGiangonPayload('not-a-valid-payload'), /không hợp lệ/);
});

test('normalizes Giangon money scale and public fields', () => {
  const voucher = normalizeGiangonVoucher(rawVoucher(), { now: NOW });
  assert.equal(voucher.code, 'SAVE25');
  assert.equal(voucher.minOrder, 50_000);
  assert.equal(voucher.maxDiscount, 500_000);
  assert.equal(voucher.rewardPercentage, 25);
  assert.equal(voucher.usedPercent, 89);
  assert.equal(voucher.status, 'available');
  assert.equal(voucher.available, true);
  assert.deepEqual(voucher.additionalInfo, ['Restock at 0h, 9h and 20h']);
  assert.equal('usage_progress_history' in voucher, false);
});

test('marks provider-exhausted and 100-percent vouchers unavailable', () => {
  const byFlag = normalizeGiangonVoucher(
    rawVoucher({ fully_used: true, usage_progress: 40 }),
    { now: NOW }
  );
  const byProgress = normalizeGiangonVoucher(
    rawVoucher({ promotion_id: '999999999999999', usage_progress: 100 }),
    { now: NOW }
  );
  assert.equal(byFlag.status, 'fully_used');
  assert.equal(byFlag.available, false);
  assert.equal(byProgress.status, 'fully_used');
  assert.equal(byProgress.available, false);
});

test('rejects malformed records and deduplicates by latest provider update', () => {
  const vouchers = normalizeGiangonPayload(
    {
      error_code: 0,
      data: [
        rawVoucher({ last_updated_at: '2026-07-29T00:00:00Z', usage_progress: 20 }),
        rawVoucher({ promotion_id: '999999999999999', last_updated_at: '2026-07-30T00:00:00Z', usage_progress: 91 }),
        rawVoucher({ promotion_id: 'not-numeric', voucher_code: '<script>' }),
      ],
    },
    { now: NOW }
  );
  assert.equal(vouchers.length, 1);
  assert.equal(vouchers[0].usedPercent, 91);
  assert.equal(vouchers[0].status, 'almost_gone');
});

test('fetch validates provider response and strips oversized payloads', async () => {
  resetShopeeVoucherFeedForTests();
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    text: async () => JSON.stringify({ error_code: 0, data: [rawVoucher()] }),
  });
  const vouchers = await fetchGiangonVouchers({ fetchImpl, now: NOW });
  assert.equal(vouchers.length, 1);

  await assert.rejects(
    fetchGiangonVouchers({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        headers: { get: () => '1000001' },
        text: async () => '',
      }),
      now: NOW,
    }),
    /quá lớn/
  );
});

test('rejects provider error envelopes', () => {
  assert.throws(
    () => normalizeGiangonPayload({ error_code: 1, data: [] }),
    /không hợp lệ/
  );
});
