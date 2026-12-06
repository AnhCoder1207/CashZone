import 'dotenv/config';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const key = String(process.env.ADDLIVETAG_API_KEY || '').trim();
if (!key) {
  console.error('Thiếu ADDLIVETAG_API_KEY trong backend/.env');
  process.exit(1);
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.DISABLE_BACKGROUND_JOBS = '1';
process.env.ADDLIVETAG_SYNC_ENABLED = '1';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `hoantien-addlivetag-live-${crypto.randomUUID()}.db`
);

const db = await import('../src/db/schema.js');
const sync = await import('../src/services/addLiveTagSync.js');
const { parseSubId } = await import('../src/services/affiliate.js');

function dateText(daysAgo = 0) {
  const date = new Date(Date.now() - daysAgo * 86400_000);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [
      part.type,
      part.value,
    ])
  );
  return `${values.year}-${values.month}-${values.day}`;
}

const from = process.argv[2] || dateText(7);
const to = process.argv[3] || dateText(0);

await db.initDb();
await db.setSetting('growth_new_user_enabled', '0');
await db.setSetting('cashback_share_ratio', '0.70');

// Tạo user giả trong DB tạm theo Sub ID thật để kiểm tra được cả bước map user.
const preview = await sync.fetchAddLiveTagItems({ from, to, key });
const aggregates = sync.aggregateAddLiveTagItems(preview.items).orders;
const createdUserIds = new Set();
const createdRefs = new Set();
for (const aggregate of aggregates) {
  const parsed = parseSubId(aggregate.subId);
  if (parsed.userId && !createdUserIds.has(parsed.userId)) {
    const referralCode =
      parsed.referralCode || `LIVE${String(parsed.userId).padStart(4, '0')}`;
    await db.run(
      `INSERT INTO users
       (id, email, password_hash, name, referral_code, email_verified_at)
       VALUES (?, ?, 'hash', ?, ?, ?)`,
      [
        parsed.userId,
        `live-${parsed.userId}@example.test`,
        `Live API User ${parsed.userId}`,
        referralCode,
        new Date().toISOString(),
      ]
    );
    createdUserIds.add(parsed.userId);
    createdRefs.add(referralCode);
  } else if (
    parsed.referralCode &&
    !createdRefs.has(parsed.referralCode)
  ) {
    await db.run(
      `INSERT INTO users
       (email, password_hash, name, referral_code, email_verified_at)
       VALUES (?, 'hash', 'Live API User', ?, ?)`,
      [
        `live-${crypto.randomUUID()}@example.test`,
        parsed.referralCode,
        new Date().toISOString(),
      ]
    );
    createdRefs.add(parsed.referralCode);
  }
}

const result = await sync.syncShopeeConversions({
  triggerSource: 'live_test',
  force: true,
  from,
  to,
  key,
});
const counts = await db.one(
  `SELECT
     COUNT(*) AS total,
     SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
     SUM(CASE WHEN status = 'held' THEN 1 ELSE 0 END) AS held,
     COALESCE(SUM(total_commission), 0) AS commission
   FROM orders`
);

console.log(
  JSON.stringify(
    {
      ok: result.ok,
      window: result.window,
      pages: result.pages,
      fetchedItems: result.fetchedItems,
      fetchedOrders: result.fetchedOrders,
      createdOrders: result.createdOrders,
      updatedOrders: result.updatedOrders,
      heldOrders: result.heldOrders,
      cancelledOrders: result.cancelledOrders,
      unmatchedOrders: result.unmatchedOrders,
      conflicts: result.conflicts,
      database: {
        orders: Number(counts?.total || 0),
        pending: Number(counts?.pending || 0),
        held: Number(counts?.held || 0),
        commission: Number(counts?.commission || 0),
      },
      note: 'Đã dùng SQLite tạm; không chạm database local/production.',
    },
    null,
    2
  )
);
