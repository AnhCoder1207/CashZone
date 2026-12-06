import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExportText } from './importOrders.js';

test('nhận diện CSV AccessTrade và map tracking TikTok', () => {
  const csv = [
    'transaction_id,order_amount,pub_commission,utm_source,utm_content,campaign,product_name',
    'AT-1001,250000,18000,buyer@example.com,U12_DEMO,TikTok Shop,Áo thun',
  ].join('\n');

  const parsed = parseExportText(csv, { platform: 'tiktok' });

  assert.equal(parsed.meta.format, 'accesstrade_csv');
  assert.equal(parsed.rows.length, 1);
  assert.deepEqual(parsed.rows[0], {
    orderId: 'AT-1001',
    amount: 250000,
    commission: 18000,
    subId: 'U12_DEMO',
    email: 'buyer@example.com',
    productName: 'Áo thun',
    status: 'Hoàn thành',
    lineCount: 1,
    platform: 'tiktok',
  });
});

test('đọc đúng tiền Việt dùng dấu chấm phân tách hàng nghìn', () => {
  const csv = [
    'transaction_id;order_amount;pub_commission;utm_source;utm_content;campaign',
    'AT-1002;250.000;18.000;buyer@example.com;U12_DEMO;TikTok Shop',
  ].join('\n');

  const parsed = parseExportText(csv, { platform: 'tiktok' });
  assert.equal(parsed.rows[0].amount, 250000);
  assert.equal(parsed.rows[0].commission, 18000);
});
