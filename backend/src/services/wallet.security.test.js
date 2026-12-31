import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.EMAIL_DEV_LOG = '1';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `cashzone-wallet-test-${crypto.randomUUID()}.db`
);

const db = await import('../db/schema.js');
const wallet = await import('./wallet.js');
const marketing = await import('./marketing.js');
const growth = await import('./growth.js');
const notifications = await import('./notifications.js');
const { rateLimit } = await import('../middleware/rateLimit.js');

await db.initDb();

async function createUser(balance = 0) {
  const unique = crypto.randomUUID().replace(/-/g, '');
  const inserted = await db.run(
    `INSERT INTO users
     (email, password_hash, name, referral_code, balance)
     VALUES (?, 'hash', 'Test User', ?, ?)`,
    [`${unique}@example.test`, unique.slice(0, 8).toUpperCase(), balance]
  );
  return inserted.lastInsertRowid;
}

test('hai lệnh nhả cùng đơn chỉ cộng số dư một lần', async () => {
  const userId = await createUser(0);
  const order = await wallet.recordPendingOrder({
    userId,
    orderId: `ORDER-${crypto.randomUUID()}`,
    productName: 'Sản phẩm test',
    orderAmount: 100000,
    totalCommission: 10000,
    cashbackAmount: 7000,
    status: 'pending',
  });
  await wallet.approveOrderToHold(order.id, 'test');

  const results = await Promise.allSettled([
    wallet.releaseOneOrder(order.id, { force: true }),
    wallet.releaseOneOrder(order.id, { force: true }),
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);

  const user = await db.one(
    'SELECT balance, held_balance FROM users WHERE id = ?',
    [userId]
  );
  const transactions = await db.many(
    `SELECT id FROM wallet_transactions
     WHERE user_id = ? AND type = 'cashback' AND status = 'completed'`,
    [userId]
  );
  assert.equal(Number(user.balance), 7000);
  assert.equal(Number(user.held_balance), 0);
  assert.equal(transactions.length, 1);
});

test('hai yêu cầu rút đồng thời không thể làm âm số dư', async () => {
  const userId = await createUser(100000);
  const payment = {
    bankName: 'Test Bank',
    bankAccount: '123456789',
    bankHolder: 'TEST USER',
  };
  const results = await Promise.allSettled([
    wallet.requestWithdraw(userId, 80000, 'bank', payment),
    wallet.requestWithdraw(userId, 80000, 'bank', payment),
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);

  const user = await db.one('SELECT balance FROM users WHERE id = ?', [userId]);
  const requests = await db.many(
    'SELECT id FROM withdraw_requests WHERE user_id = ?',
    [userId]
  );
  assert.equal(Number(user.balance), 20000);
  assert.equal(requests.length, 1);
});

test('từ chối sau approved hoàn lại tiền đúng một lần', async () => {
  const userId = await createUser(100000);
  const id = await wallet.requestWithdraw(userId, 50000, 'bank', {
    bankName: 'Test Bank',
    bankAccount: '123456789',
    bankHolder: 'TEST USER',
  });
  await wallet.processWithdrawRequest(id, 'approved', 'đã kiểm tra');
  await wallet.processWithdrawRequest(id, 'rejected', 'sai tài khoản');
  await assert.rejects(
    wallet.processWithdrawRequest(id, 'paid', 'không được phép')
  );

  const user = await db.one('SELECT balance FROM users WHERE id = ?', [userId]);
  assert.equal(Number(user.balance), 100000);
});

const TEST_BANK = { bankName: 'Test Bank', bankAccount: '123456789', bankHolder: 'TEST USER' };

test('khách tự hủy lệnh đang chờ: tiền về ví đúng một lần', async () => {
  const userId = await createUser(100000);
  const id = await wallet.requestWithdraw(userId, 50000, 'bank', TEST_BANK);
  const results = await Promise.allSettled([
    wallet.cancelWithdrawByUser(id, userId),
    wallet.cancelWithdrawByUser(id, userId),
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  await assert.rejects(wallet.processWithdrawRequest(id, 'rejected', 'từ chối lần nữa'));
  await assert.rejects(wallet.processWithdrawRequest(id, 'paid', 'chuyển nhầm'));
  await assert.rejects(wallet.lockWithdrawForPayout(id));

  const user = await db.one('SELECT balance FROM users WHERE id = ?', [userId]);
  assert.equal(Number(user.balance), 100000);
  const request = await db.one('SELECT status FROM withdraw_requests WHERE id = ?', [id]);
  assert.equal(request.status, 'cancelled');
});

test('không hủy được lệnh của người khác, lệnh đã giữ để chuyển, hoặc lệnh quá hạn', async () => {
  const owner = await createUser(200000);
  const stranger = await createUser(0);
  const locked = await wallet.requestWithdraw(owner, 50000, 'bank', TEST_BANK);
  await assert.rejects(wallet.cancelWithdrawByUser(locked, stranger));
  await wallet.lockWithdrawForPayout(locked);
  await assert.rejects(wallet.cancelWithdrawByUser(locked, owner));
  const heldRequest = await db.one('SELECT * FROM withdraw_requests WHERE id = ?', [locked]);
  assert.deepEqual(wallet.withdrawalCancellation(heldRequest), { cancelUntil: null, cancelReason: 'locked' });

  const late = await wallet.requestWithdraw(owner, 50000, 'bank', TEST_BANK);
  await db.run("UPDATE withdraw_requests SET created_at = '2020-01-01 00:00:00' WHERE id = ?", [late]);
  await assert.rejects(wallet.cancelWithdrawByUser(late, owner));
  const expiredRequest = await db.one('SELECT * FROM withdraw_requests WHERE id = ?', [late]);
  assert.deepEqual(wallet.withdrawalCancellation(expiredRequest), { cancelUntil: null, cancelReason: 'expired' });

  const user = await db.one('SELECT balance FROM users WHERE id = ?', [owner]);
  assert.equal(Number(user.balance), 100000);
  await wallet.processWithdrawRequest(locked, 'paid', 'đã chuyển');
});

test('khách hủy và Admin giữ lệnh cùng lúc: chỉ một bên thắng', async () => {
  const userId = await createUser(100000);
  const id = await wallet.requestWithdraw(userId, 50000, 'bank', TEST_BANK);
  const [cancelled, held] = await Promise.allSettled([
    wallet.cancelWithdrawByUser(id, userId),
    wallet.lockWithdrawForPayout(id),
  ]);
  assert.notEqual(cancelled.status, held.status);
  const user = await db.one('SELECT balance FROM users WHERE id = ?', [userId]);
  assert.equal(Number(user.balance), cancelled.status === 'fulfilled' ? 100000 : 50000);
});

test('hai lệnh gửi cùng campaign chỉ một lệnh được quyền chạy', async () => {
  await createUser(0);
  const campaign = await marketing.createCampaign({
    subject: 'Campaign test',
    bodyHtml: '<p>Xin chào {{name}}</p>',
    bodyText: 'Xin chào',
    audience: 'opted_in',
  });

  const results = await Promise.allSettled([
    marketing.sendCampaign(campaign.id),
    marketing.sendCampaign(campaign.id),
  ]);
  assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
  assert.equal(results.filter((item) => item.status === 'rejected').length, 1);
});

test('rate limiter tăng bộ đếm nguyên tử và chặn vượt ngưỡng', async () => {
  const key = `test-rate:${crypto.randomUUID()}`;
  const middleware = rateLimit({
    keyFn: () => key,
    max: 1,
    windowSeconds: 60,
  });

  const invoke = () =>
    new Promise((resolve, reject) => {
      const req = { ip: '127.0.0.1', socket: {}, path: '/test' };
      const res = {
        statusCode: 200,
        headers: {},
        setHeader(name, value) {
          this.headers[name] = value;
        },
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(body) {
          resolve({ next: false, status: this.statusCode, body });
        },
      };
      Promise.resolve(
        middleware(req, res, () => resolve({ next: true, status: 200 }))
      ).catch(reject);
    });

  assert.equal((await invoke()).next, true);
  const blocked = await invoke();
  assert.equal(blocked.next, false);
  assert.equal(blocked.status, 429);
});

test('bảng xếp hạng dùng được truy vấn dữ liệu thật trên SQLite', async () => {
  const leaderboard = await growth.getWeeklyLeaderboard(10);
  assert.equal(leaderboard.displayOnly, false);
  assert.ok(Array.isArray(leaderboard.rows));
});

test('đưa đơn paid về hold rồi nhả lại không trả trùng hoa hồng F1', async () => {
  const referrerId = await createUser(0);
  const buyerId = await createUser(0);
  await db.run('UPDATE users SET referred_by = ? WHERE id = ?', [
    referrerId,
    buyerId,
  ]);
  const order = await wallet.recordPendingOrder({
    userId: buyerId,
    orderId: `REHOLD-${crypto.randomUUID()}`,
    productName: 'Sản phẩm rehold',
    orderAmount: 100000,
    totalCommission: 10000,
    cashbackAmount: 7000,
    status: 'pending',
  });
  await wallet.approveOrderToHold(order.id, 'test');
  await wallet.releaseOneOrder(order.id, { force: true });
  const firstBalance = await db.one('SELECT balance FROM users WHERE id = ?', [
    referrerId,
  ]);

  await wallet.adminSetOrderHold(order.id, { holdDays: 1, note: 'rehold test' });
  await wallet.releaseOneOrder(order.id, { force: true });

  const finalBalance = await db.one('SELECT balance FROM users WHERE id = ?', [
    referrerId,
  ]);
  const referralTransactions = await db.many(
    `SELECT id FROM wallet_transactions
     WHERE type = 'referral_f1' AND reference_type = 'order' AND reference_id = ?`,
    [order.id]
  );
  assert.equal(Number(finalBalance.balance), Number(firstBalance.balance));
  assert.equal(referralTransactions.length, 1);
});

test('user không thể đánh dấu đã đọc thông báo của người khác', async () => {
  const ownerId = await createUser(0);
  const otherId = await createUser(0);
  const notificationId = await notifications.createNotification({
    userId: ownerId,
    type: 'security_test',
    title: 'Thông báo riêng',
    body: 'Nội dung',
  });
  const other = await db.one('SELECT * FROM users WHERE id = ?', [otherId]);

  assert.equal(
    await notifications.markRead(other, notificationId),
    false
  );
  const row = await db.one('SELECT is_read FROM notifications WHERE id = ?', [
    notificationId,
  ]);
  assert.equal(Number(row.is_read), 0);
});

test('trạng thái đọc thông báo admin được lưu riêng theo từng admin', async () => {
  const admin1Id = await createUser(0);
  const admin2Id = await createUser(0);
  await db.run("UPDATE users SET role = 'admin' WHERE id IN (?, ?)", [
    admin1Id,
    admin2Id,
  ]);
  const admin1 = await db.one('SELECT * FROM users WHERE id = ?', [admin1Id]);
  const admin2 = await db.one('SELECT * FROM users WHERE id = ?', [admin2Id]);
  const notificationId = await notifications.createNotification({
    roleTarget: 'admin',
    type: 'security_test',
    title: 'Thông báo admin',
    body: 'Nội dung',
  });

  assert.equal(await notifications.markRead(admin1, notificationId), true);
  const rows1 = await notifications.listNotifications(admin1);
  const rows2 = await notifications.listNotifications(admin2);
  assert.equal(
    Number(rows1.find((row) => row.id === notificationId).viewer_is_read),
    1
  );
  assert.equal(
    Number(rows2.find((row) => row.id === notificationId).viewer_is_read),
    0
  );
});
