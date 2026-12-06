import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTikTokAffiliateLink,
  TikTokAffiliateError,
} from './tiktok.js';
import { analyzeProduct, detectPlatform } from './product.js';

const originalFetch = global.fetch;
const originalEnv = {
  AT_API_KEY: process.env.AT_API_KEY,
  ACCESSTRADE_API_KEY: process.env.ACCESSTRADE_API_KEY,
  ACCESS_TRADE_API_KEY: process.env.ACCESS_TRADE_API_KEY,
  ACCESSTRADE_TIKTOK_API_URL: process.env.ACCESSTRADE_TIKTOK_API_URL,
};

afterEach(() => {
  global.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
});

test('gửi đúng tracking và chuẩn hóa dữ liệu AccessTrade v2', async () => {
  process.env.AT_API_KEY = 'test-token';
  process.env.ACCESSTRADE_TIKTOK_API_URL = 'https://example.test/create_link';
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return new Response(
      JSON.stringify({
        status: true,
        message: '',
        data: {
          aff_url: 'https://go.example/affiliate',
          aff_short_url: 'https://short.example/a',
          product_id: '1731928656336816836',
          product_name: 'Khăn giấy TikTok',
          product_image: 'https://img.example/product.webp',
          product_price: {
            maximum_amount: '109000',
            minimum_amount: '99000',
            currency: 'VND',
          },
          product_commission: { amount: '5900', currency: 'VND' },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const result = await createTikTokAffiliateLink({
    productUrl: 'https://shop.tiktok.com/view/product/1731928656336816836',
    userEmail: 'buyer@example.com',
    subId: 'U12-ABC',
  });

  assert.equal(request.url, 'https://example.test/create_link');
  assert.equal(request.options.headers.Authorization, 'Token test-token');
  assert.deepEqual(JSON.parse(request.options.body), {
    product_url:
      'https://shop.tiktok.com/view/product/1731928656336816836',
    utm_source: 'buyer@example.com',
    utm_medium: 'tiktok',
    utm_campaign: 'cashback',
    utm_content: 'U12-ABC',
  });
  assert.equal(result.affiliateUrl, 'https://go.example/affiliate');
  assert.equal(result.productPrice, 109000);
  assert.equal(result.commissionAmount, 5900);
  assert.equal(result.productId, '1731928656336816836');
});

test('báo lỗi cấu hình khi thiếu API key', async () => {
  delete process.env.AT_API_KEY;
  delete process.env.ACCESSTRADE_API_KEY;
  delete process.env.ACCESS_TRADE_API_KEY;

  await assert.rejects(
    () =>
      createTikTokAffiliateLink({
        productUrl: 'https://shop.tiktok.com/view/product/1',
        userEmail: 'buyer@example.com',
      }),
    (error) =>
      error instanceof TikTokAffiliateError &&
      error.statusCode === 503 &&
      error.code === 'TIKTOK_NOT_CONFIGURED'
  );
});

test('dịch lỗi chính sách sản phẩm sang thông báo người dùng', async () => {
  process.env.AT_API_KEY = 'test-token';
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        status: false,
        message: 'Product failed to be processed due to policy',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  await assert.rejects(
    () =>
      createTikTokAffiliateLink({
        productUrl: 'https://shop.tiktok.com/view/product/1',
        userEmail: 'buyer@example.com',
      }),
    (error) =>
      error.statusCode === 400 &&
      error.message.includes('chính sách sản phẩm')
  );
});

test('analyzeProduct dùng dữ liệu thật từ AccessTrade cho TikTok', async () => {
  process.env.AT_API_KEY = 'test-token';
  global.fetch = async () =>
    new Response(
      JSON.stringify({
        status: true,
        data: {
          aff_url: 'https://go.example/tiktok',
          product_id: '1731928656336816836',
          product_name: 'Sản phẩm TikTok',
          product_price: { maximum_amount: '100000' },
          product_commission: { amount: '10000' },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  const result = await analyzeProduct(
    'https://shop.tiktok.com/view/product/1731928656336816836',
    {
      createAffiliate: true,
      userEmail: 'buyer@example.com',
      subId: 'U12_DEMO',
    }
  );

  assert.equal(result.platform, 'tiktok');
  assert.equal(result.dataSource, 'accesstrade_v2');
  assert.equal(result.affiliateUrl, 'https://go.example/tiktok');
  assert.equal(result.commissionRate, 0.1);
  assert.equal(result.estimatedCashback, 7000);
});

test('không nhận hostname giả mạo TikTok', () => {
  assert.equal(detectPlatform('https://tiktok.example.com/product/1'), null);
  assert.equal(
    detectPlatform('https://shop.tiktok.com/view/product/1'),
    'tiktok'
  );
});
