import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.SQLITE_PATH = path.join(
  os.tmpdir(),
  `cashzone-addlivetag-migration-${crypto.randomUUID()}.db`
);

const legacy = new Database(process.env.SQLITE_PATH);
legacy.exec(`
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    referral_code TEXT UNIQUE NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    link_id INTEGER,
    platform TEXT DEFAULT 'shopee',
    order_id TEXT,
    conversion_id TEXT,
    product_name TEXT,
    product_image TEXT,
    order_amount REAL DEFAULT 0,
    total_commission REAL DEFAULT 0,
    cashback_amount REAL DEFAULT 0,
    status TEXT DEFAULT 'pending',
    source TEXT DEFAULT 'claim',
    claim_note TEXT,
    admin_note TEXT,
    screenshot_url TEXT,
    fraud_score INTEGER DEFAULT 0,
    fraud_flags TEXT,
    hold_until TEXT,
    purchase_time TEXT,
    complete_time TEXT,
    notes TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );
`);
legacy.close();

const db = await import('./schema.js');

test('migrate SQLite cũ thêm đủ cột và bảng AddLiveTag', async () => {
  await db.initDb();
  const columns = await db.many('PRAGMA table_info(orders)');
  const names = new Set(columns.map((column) => column.name));
  assert.equal(names.has('provider_name'), true);
  assert.equal(names.has('provider_status'), true);
  assert.equal(names.has('provider_checkout_id'), true);
  assert.equal(names.has('provider_synced_at'), true);

  for (const table of [
    'affiliate_sync_state',
    'affiliate_sync_runs',
    'affiliate_conversion_cache',
    'voucher_feed_cache',
  ]) {
    const found = await db.one(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`,
      [table]
    );
    assert.equal(found?.name, table);
  }
});
