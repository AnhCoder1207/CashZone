import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.DISABLE_BACKGROUND_JOBS = '1';
process.env.ADDLIVETAG_API_KEY = 'test-addlivetag-key';
process.env.ADDLIVETAG_SYNC_ENABLED = '1';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `cashzone-addlivetag-${crypto.randomUUID()}.db`
);

const db = await import('../db/schema.js');
const sync = await import('./addLiveTagSync.js');
const wallet = await import('./wallet.js');

await db.initDb();
await db.setSetting('growth_new_user_enabled', '0');
await db.setSetting('cashback_share_ratio', '0.70');
await db.setSetting('affiliate_tax_rate', '0');

const dayAgo = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

function item(overrides = {}) {
  return {
    purchase_time: Math.floor(Date.now() / 1000),
    click_time: Math.floor(Date.now() / 1000) - 30,
    checkout_id: 'checkout-test',
    order_sn: 'ORDER-TEST',
    status: 'Pending',
    image: 'https://cf.shopee.vn/file/test',
    item_name: 'Sản phẩm test',
    price: 120000,
    qty: 1,
    order_value: 100000,
    commission: 10000,
    mcn_fee: 0,
    utm: '',
    sub_id1: 'U1_TEST',
    item_url: 'https://addlivetag.com/product/?item_id=1',
    ...overrides,
  };
}

async function createUser() {
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  const referralCode = `T${suffix}`.toUpperCase();
  const inserted = await db.run(
    `INSERT INTO users
     (email, password_hash, name, referral_code, email_verified_at)
     VALUES (?, 'hash', 'AddLiveTag Test', ?, ?)`,
    [`${suffix}@example.test`, referralCode, new Date().toISOString()]
  );
  return db.one('SELECT * FROM users WHERE id = ?', [inserted.lastInsertRowid]);
}

test('chuẩn hóa đúng trạng thái Shopee từ API', () => {
  assert.equal(sync.normalizeProviderStatus('ALL'), 'all');
  assert.equal(sync.normalizeProviderStatus('UNPAID'), 'unpaid');
  assert.equal(sync.normalizeProviderStatus('Pending'), 'pending');
  assert.equal(sync.normalizeProviderStatus('COMPLETED'), 'completed');
  assert.equal(sync.normalizeProviderStatus('CANCELLED'), 'cancelled');
  assert.equal(sync.normalizeProviderStatus('Approved'), 'completed');
  assert.equal(sync.normalizeProviderStatus('Rejected'), 'cancelled');
  // Trạng thái lạ được giữ ở 'pending' để không bỏ sót đơn
  assert.equal(sync.normalizeProviderStatus('Trạng thái mới'), 'pending');
});

test('gom nhiều item cùng order và loại item bị từ chối khỏi số tiền hợp lệ', () => {
  const result = sync.aggregateAddLiveTagItems([
    item({ order_sn: 'ORDER-GROUP', status: 'COMPLETED', commission: 9000 }),
    item({
      order_sn: 'ORDER-GROUP',
      status: 'CANCELLED',
      commission: 4000,
      order_value: 50000,
      item_name: 'Sản phẩm bị hủy',
    }),
  ]);
  assert.equal(result.invalid.length, 0);
  assert.equal(result.orders.length, 1);
  assert.equal(result.orders[0].providerStatus, 'completed');
  assert.equal(result.orders[0].commission, 9000);
  assert.equal(result.orders[0].orderAmount, 100000);
  assert.equal(result.orders[0].itemCount, 2);
});

test('phân trang API bằng header key và dừng đúng theo meta.total', async () => {
  const requests = [];
  const rows = Array.from({ length: 150 }, (_, index) => ({
    order_sn: `PAGINATION-${index + 1}`,
  }));
  const fetchImpl = async (url, options) => {
    requests.push({
      url: new URL(url),
      key: options.headers['X-API-Key'],
    });
    const page = Number(new URL(url).searchParams.get('page'));
    const data = page === 1 ? rows.slice(0, 100) : rows.slice(100);
    return new Response(
      JSON.stringify({
        ok: true,
        meta: { type: 'items', page, page_size: 100, total: 150 },
        data,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };

  const result = await sync.fetchAddLiveTagItems({
    from: '2026-07-01',
    to: '2026-07-29',
    key: 'header-secret',
    fetchImpl,
  });
  assert.equal(result.items.length, 150);
  assert.equal(result.pages, 2);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].key, 'header-secret');
  assert.equal(requests[0].url.searchParams.get('type'), 'items');
  assert.equal(requests[0].url.searchParams.get('source'), 'shopee');
  assert.equal(requests[0].url.searchParams.has('api_key'), false);
});

test('cron kép vẫn không gọi provider dày hơn chu kỳ tối thiểu', async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    return new Response(
      JSON.stringify({
        ok: true,
        meta: { type: 'items', page: 1, page_size: 100, total: 0 },
        data: [],
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  };
  const first = await sync.syncShopeeConversions({
    triggerSource: 'cron',
    from: dayAgo(3),
    to: dayAgo(2),
    key: 'test-key',
    fetchImpl,
  });
  const second = await sync.syncShopeeConversions({
    triggerSource: 'external_cron',
    from: dayAgo(3),
    to: dayAgo(2),
    key: 'test-key',
    fetchImpl,
  });
  assert.equal(first.ok, true);
  assert.equal(first.skipped, false);
  assert.equal(second.skipped, true);
  assert.equal(second.reason, 'recent_run');
  assert.equal(calls, 1);
});

test('UNPAID → PENDING → COMPLETED → CANCELLED cập nhật đúng pending/held balance', async () => {
  const user = await createUser();
  const base = item({
    order_sn: `FLOW-${crypto.randomUUID().slice(0, 8)}`,
    status: 'UNPAID',
    sub_id1: `U${user.id}_${user.referral_code}`,
  });

  const unpaid = sync.aggregateAddLiveTagItems([base]).orders;
  const unpaidResult = await sync.reconcileAddLiveTagOrders(unpaid);
  assert.equal(unpaidResult[0].kind, 'created');

  let order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    base.order_sn,
  ]);
  let currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  assert.equal(order.status, 'pending');
  assert.equal(order.provider_status, 'unpaid');
  assert.equal(Number(order.cashback_amount), 7000);
  assert.equal(Number(currentUser.pending_balance), 7000);
  assert.equal(Number(currentUser.held_balance), 0);

  const duplicateUnpaid = await sync.reconcileAddLiveTagOrders(unpaid);
  assert.equal(duplicateUnpaid[0].kind, 'updated');
  currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  const pendingTransactions = await db.one(
    `SELECT COUNT(*) AS count FROM wallet_transactions
     WHERE reference_type = 'order' AND reference_id = ?
       AND type = 'cashback' AND status = 'pending'`,
    [order.id]
  );
  assert.equal(Number(currentUser.pending_balance), 7000);
  assert.equal(Number(pendingTransactions.count), 1);

  const pending = sync.aggregateAddLiveTagItems([
    {
      ...base,
      status: 'PENDING',
      commission: 12000,
    },
  ]).orders;
  const pendingResult = await sync.reconcileAddLiveTagOrders(pending);
  assert.equal(pendingResult[0].kind, 'held');

  order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    base.order_sn,
  ]);
  currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  assert.equal(order.status, 'held');
  assert.equal(order.provider_status, 'pending');
  assert.equal(Number(order.cashback_amount), 8400);
  assert.equal(Number(currentUser.pending_balance), 0);
  assert.equal(Number(currentUser.held_balance), 8400);

  const holdStartedAt = order.hold_until;
  const duplicatePending = await sync.reconcileAddLiveTagOrders(pending);
  assert.equal(duplicatePending[0].kind, 'updated');
  currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  const holdTransactions = await db.one(
    `SELECT COUNT(*) AS count FROM wallet_transactions
     WHERE reference_type = 'order' AND reference_id = ?
       AND type = 'cashback_hold' AND status = 'pending'`,
    [order.id]
  );
  assert.equal(Number(currentUser.held_balance), 8400);
  assert.equal(Number(holdTransactions.count), 1);

  const completed = sync.aggregateAddLiveTagItems([
    { ...base, status: 'COMPLETED', commission: 14000 },
  ]).orders;
  const completedResult = await sync.reconcileAddLiveTagOrders(completed);
  assert.equal(completedResult[0].kind, 'updated');

  order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    base.order_sn,
  ]);
  currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  assert.equal(order.status, 'held');
  assert.equal(order.provider_status, 'completed');
  assert.equal(order.hold_until, holdStartedAt);
  assert.equal(Number(order.cashback_amount), 9800);
  assert.equal(Number(currentUser.held_balance), 9800);

  const cancelled = sync.aggregateAddLiveTagItems([
    { ...base, status: 'CANCELLED', commission: 14000 },
  ]).orders;
  const cancelledResult = await sync.reconcileAddLiveTagOrders(cancelled);
  assert.equal(cancelledResult[0].kind, 'cancelled');

  order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    base.order_sn,
  ]);
  currentUser = await db.one('SELECT * FROM users WHERE id = ?', [user.id]);
  assert.equal(order.status, 'rejected');
  assert.equal(order.provider_status, 'cancelled');
  assert.equal(Number(currentUser.pending_balance), 0);
  assert.equal(Number(currentUser.held_balance), 0);
  assert.equal(Number(currentUser.balance), 0);
  const openTransactions = await db.one(
    `SELECT COUNT(*) AS count FROM wallet_transactions
     WHERE reference_type = 'order' AND reference_id = ? AND status = 'pending'`,
    [order.id]
  );
  assert.equal(Number(openTransactions.count), 0);
});

test('cron không nhả đơn AddLiveTag khi nguồn vẫn Pending', async () => {
  const user = await createUser();
  const sourceItem = item({
    order_sn: `SAFE-${crypto.randomUUID().slice(0, 8)}`,
    sub_id1: `U${user.id}_${user.referral_code}`,
  });
  const aggregate = sync.aggregateAddLiveTagItems([sourceItem]).orders;
  await sync.reconcileAddLiveTagOrders(aggregate);
  const order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    sourceItem.order_sn,
  ]);
  assert.equal(order.status, 'held');
  await db.run(
    `UPDATE orders
     SET hold_until = datetime('now', '-60 seconds'), provider_status = 'pending'
     WHERE id = ?`,
    [order.id]
  );

  const result = await wallet.releaseHeldOrders();
  assert.equal(result.released, 0);
  const after = await db.one('SELECT status FROM orders WHERE id = ?', [
    order.id,
  ]);
  assert.equal(after.status, 'held');
});

test('rejects impossible calendar dates before calling AddLiveTag', async () => {
  await assert.rejects(
    sync.determineSyncWindow({ from: '2026-02-30', to: '2026-03-01' }),
    (error) => error?.code === 'INVALID_DATE_RANGE'
  );
});

test('cron releases COMPLETED orders only after a fresh successful unlocked sync', async () => {
  const user = await createUser();
  const sourceItem = item({
    order_sn: `LOCK-${crypto.randomUUID().slice(0, 8)}`,
    status: 'COMPLETED',
    sub_id1: `U${user.id}_${user.referral_code}`,
  });
  await sync.reconcileAddLiveTagOrders(
    sync.aggregateAddLiveTagItems([sourceItem]).orders
  );
  const order = await db.one('SELECT * FROM orders WHERE order_id = ?', [
    sourceItem.order_sn,
  ]);
  await db.run(
    `UPDATE orders
     SET hold_until = datetime('now', '-60 seconds'),
         provider_status = 'completed',
         provider_synced_at = datetime('now')
     WHERE id = ?`,
    [order.id]
  );
  await db.run(
    `UPDATE affiliate_sync_state
     SET lock_owner = 'test-lock', lock_until = datetime('now', '+60 seconds')
     WHERE provider = 'addlivetag'`
  );

  const whileLocked = await wallet.releaseHeldOrders();
  assert.equal(whileLocked.released, 0);
  assert.equal(
    (await db.one('SELECT status FROM orders WHERE id = ?', [order.id])).status,
    'held'
  );

  await db.run(
    `UPDATE affiliate_sync_state
     SET lock_owner = NULL, lock_until = NULL, last_status = 'error'
     WHERE provider = 'addlivetag'`
  );
  const afterFailedSync = await wallet.releaseHeldOrders();
  assert.equal(afterFailedSync.released, 0);

  await db.run(
    `UPDATE affiliate_sync_state
     SET last_status = 'success', last_success_at = datetime('now')
     WHERE provider = 'addlivetag'`
  );
  const afterUnlock = await wallet.releaseHeldOrders();
  assert.equal(afterUnlock.released, 1);
  assert.equal(
    (await db.one('SELECT status FROM orders WHERE id = ?', [order.id])).status,
    'paid'
  );
});
