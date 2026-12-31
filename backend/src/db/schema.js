/**
 * Database — Supabase Postgres (DATABASE_URL) hoặc SQLite local (fallback)
 * API: one / many / run / withTransaction / getSetting / setSetting
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const isPostgres = Boolean(
  process.env.DATABASE_URL && process.env.DATABASE_URL.trim()
);

let sqlite = null;
let transactionTail = Promise.resolve();
/** Sync settings cache — load sau initDb */
let settingsMap = {};

async function loadSqlite() {
  if (sqlite) return sqlite;
  const { default: Database } = await import('better-sqlite3');
  const dataDir = path.join(__dirname, '../../data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  const dbFile =
    process.env.SQLITE_PATH || path.join(dataDir, 'cashback.db');
  const dbDir = path.dirname(dbFile);
  if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });
  sqlite = new Database(dbFile);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('synchronous = NORMAL');
  sqlite.pragma('busy_timeout = 30000');
  sqlite.pragma('cache_size = -64000');
  sqlite.pragma('foreign_keys = ON');
  return sqlite;
}

export async function one(sql, params = []) {
  if (isPostgres) {
    const pg = await import('./pg.js');
    return pg.one(sql, params);
  }
  const db = await loadSqlite();
  return db.prepare(sql).get(...params) || null;
}

export async function many(sql, params = []) {
  if (isPostgres) {
    const pg = await import('./pg.js');
    return pg.many(sql, params);
  }
  const db = await loadSqlite();
  return db.prepare(sql).all(...params);
}

export async function run(sql, params = []) {
  if (isPostgres) {
    const pg = await import('./pg.js');
    return pg.run(sql, params);
  }
  const db = await loadSqlite();
  const info = db.prepare(sql).run(...params);
  return {
    changes: info.changes,
    lastInsertRowid: Number(info.lastInsertRowid),
    rows: [],
  };
}

export async function withTransaction(fn) {
  const previousTransaction = transactionTail;
  let releaseTransaction;
  transactionTail = new Promise((resolve) => {
    releaseTransaction = resolve;
  });
  await previousTransaction;

  if (isPostgres) {
    try {
      const pg = await import('./pg.js');
      return await pg.withTransaction(async (tx) =>
        fn({
          one: (s, p) => tx.one(s, p),
          many: (s, p) => tx.many(s, p),
          run: (s, p) => tx.run(s, p),
        })
      );
    } finally {
      releaseTransaction();
    }
  }

  const db = await loadSqlite();
  let began = false;
  try {
    db.exec('BEGIN IMMEDIATE');
    began = true;
    const api = {
      one: async (s, p = []) => db.prepare(s).get(...(p || [])) || null,
      many: async (s, p = []) => db.prepare(s).all(...(p || [])),
      run: async (s, p = []) => {
        const info = db.prepare(s).run(...(p || []));
        return {
          changes: info.changes,
          lastInsertRowid: Number(info.lastInsertRowid),
        };
      },
    };
    const result = await fn(api);
    db.exec('COMMIT');
    return result;
  } catch (e) {
    if (began) db.exec('ROLLBACK');
    throw e;
  } finally {
    releaseTransaction();
  }
}

/** Sync — sau initDb */
export function getSetting(key, fallback = null) {
  if (Object.prototype.hasOwnProperty.call(settingsMap, key)) {
    return settingsMap[key];
  }
  return fallback;
}

export async function setSetting(key, value) {
  const v = String(value);
  if (isPostgres) {
    await run(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, v]
    );
  } else {
    await run(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, v]
    );
  }
  settingsMap[key] = v;
}

export async function getAllSettings() {
  const rows = await many('SELECT key, value FROM settings');
  settingsMap = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { ...settingsMap };
}

export async function reloadSettings() {
  await getAllSettings();
}

export function sqlNow() {
  return isPostgres ? 'NOW()' : "datetime('now')";
}

export function sqlNowPlusDays(days) {
  const d = parseInt(days, 10) || 7;
  return isPostgres
    ? `(NOW() + INTERVAL '${d} days')`
    : `datetime('now', '+${d} days')`;
}

export function sqlNowMinusDays(days) {
  const d = parseInt(days, 10) || 7;
  return isPostgres
    ? `(NOW() - INTERVAL '${d} days')`
    : `datetime('now', '-${d} days')`;
}

export function sqlNowMinusSeconds(sec) {
  const s = parseInt(sec, 10) || 60;
  return isPostgres
    ? `(NOW() - INTERVAL '${s} seconds')`
    : `datetime('now', '-${s} seconds')`;
}

export function sqlNowPlusSeconds(sec) {
  const s = Math.max(1, parseInt(sec, 10) || 60);
  return isPostgres
    ? `(NOW() + INTERVAL '${s} seconds')`
    : `datetime('now', '+${s} seconds')`;
}

export function sqlStartOfDay() {
  return isPostgres
    ? `date_trunc('day', NOW())`
    : `datetime('now', 'start of day')`;
}

export async function initDb() {
  if (isPostgres) {
    const sqlPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    const pg = await import('./pg.js');
    await pg.getPool().query(sql);
    await pg.getPool().query(
      fs.readFileSync(path.join(__dirname, 'schema.pg-extra.sql'), 'utf8')
    );
    await migratePgColumns();
  } else {
    await initSqliteTables();
  }
  await seedDefaults();
  await reloadSettings();
  console.log(
    `[db] engine=${isPostgres ? 'supabase/postgres' : 'sqlite-local'}`
  );
}

async function initSqliteTables() {
  const db = await loadSqlite();
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sqlite.sql'), 'utf8'));
  const userColumns = db.prepare('PRAGMA table_info(users)').all();
  if (!userColumns.some((column) => column.name === 'email_verified_at')) {
    db.exec('ALTER TABLE users ADD COLUMN email_verified_at TEXT');
    db.exec(
      `UPDATE users
       SET email_verified_at = COALESCE(created_at, datetime('now'))
       WHERE email_verified_at IS NULL`
    );
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS saved_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      title TEXT,
      image_url TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS campaign_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_code TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS blog_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      ip_hash TEXT,
      user_agent TEXT,
      referrer TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_blog_views_post_id ON blog_views(post_id);
    CREATE INDEX IF NOT EXISTS idx_blog_views_created_at ON blog_views(created_at);
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS blog_affiliate_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER,
      slug TEXT,
      target_url TEXT,
      product_name TEXT,
      merchant TEXT,
      ip_hash TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_blog_aff_clicks_created ON blog_affiliate_clicks(created_at);
    CREATE INDEX IF NOT EXISTS idx_blog_aff_clicks_post ON blog_affiliate_clicks(post_id);
  `);

  // migrate cột mới
  for (const sql of [
    'ALTER TABLE users ADD COLUMN marketing_opt_in INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN phone_verified INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN google_id TEXT',
    'ALTER TABLE users ADD COLUMN auth_version INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN telegram_bind_expires_at TEXT',
    'ALTER TABLE users ADD COLUMN zalo_bind_expires_at TEXT',
    'ALTER TABLE users ADD COLUMN facebook_bind_expires_at TEXT',
    'ALTER TABLE orders ADD COLUMN provider_name TEXT',
    'ALTER TABLE orders ADD COLUMN provider_status TEXT',
    'ALTER TABLE orders ADD COLUMN provider_checkout_id TEXT',
    'ALTER TABLE orders ADD COLUMN provider_synced_at TEXT',
    "ALTER TABLE blog_posts ADD COLUMN category TEXT DEFAULT 'Tin tức'",
    'ALTER TABLE blog_posts ADD COLUMN meta_title TEXT',
    'ALTER TABLE blog_posts ADD COLUMN meta_description TEXT',
    'ALTER TABLE blog_posts ADD COLUMN tags TEXT',
    "ALTER TABLE blog_posts ADD COLUMN author TEXT DEFAULT 'CashZone Team'",
    "ALTER TABLE user_missions ADD COLUMN approval_status TEXT DEFAULT 'approved'",
    'ALTER TABLE users ADD COLUMN facebook_psid TEXT',
    'ALTER TABLE users ADD COLUMN facebook_name TEXT',
    'ALTER TABLE users ADD COLUMN facebook_bind_code TEXT',
    'ALTER TABLE users ADD COLUMN avatar_url TEXT',
    'ALTER TABLE users ADD COLUMN campaign_code TEXT',
    'ALTER TABLE users ADD COLUMN date_of_birth TEXT',
    'ALTER TABLE users ADD COLUMN checkin_streak INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN last_checkin_date TEXT',
    'ALTER TABLE users ADD COLUMN register_ip TEXT',
    'ALTER TABLE users ADD COLUMN last_ip TEXT',
    'ALTER TABLE users ADD COLUMN last_login_ip TEXT',
    'ALTER TABLE users ADD COLUMN last_login_device TEXT',
    'ALTER TABLE users ADD COLUMN last_login_at TEXT',
    'ALTER TABLE users ADD COLUMN telegram_muted INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN lifetime_earned REAL DEFAULT 0',
    'ALTER TABLE withdraw_requests ADD COLUMN payout_mode TEXT DEFAULT \'manual\'',
    'ALTER TABLE withdraw_requests ADD COLUMN fee REAL DEFAULT 0',
    `CREATE TABLE IF NOT EXISTS user_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ip_address TEXT,
      device_info TEXT,
      user_agent TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS missions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      reward_amount REAL NOT NULL,
      target_type TEXT NOT NULL,
      target_count INTEGER NOT NULL DEFAULT 1,
      min_order_amount REAL DEFAULT 0,
      icon TEXT DEFAULT 'gift',
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS account_deletion_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      target_identifier TEXT NOT NULL,
      reason TEXT,
      status TEXT DEFAULT 'pending',
      admin_notes TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS user_missions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id INTEGER NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
      current_progress INTEGER DEFAULT 0,
      is_completed INTEGER DEFAULT 0,
      is_claimed INTEGER DEFAULT 0,
      claimed_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS checkin_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      reward_amount REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS giftcodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      amount REAL NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      used INTEGER NOT NULL DEFAULT 0,
      exp_date TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS giftcode_uses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      giftcode_id INTEGER NOT NULL REFERENCES giftcodes(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      used_at TEXT DEFAULT (datetime('now')),
      UNIQUE(giftcode_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      image_url TEXT NOT NULL,
      target_url TEXT,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS store_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      price REAL NOT NULL,
      image TEXT,
      active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS growth_rewards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      amount REAL DEFAULT 0,
      reference_user_id INTEGER,
      reference_order_id INTEGER,
      status TEXT DEFAULT 'pending',
      admin_note TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS rate_limit_buckets (
      key TEXT PRIMARY KEY,
      hits INTEGER NOT NULL DEFAULT 1,
      window_start TEXT NOT NULL DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS notification_reads (
      notification_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      read_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (notification_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS push_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      platform TEXT NOT NULL,
      device_name TEXT,
      active INTEGER DEFAULT 1,
      last_seen_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS saved_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      original_url TEXT NOT NULL,
      converted_url TEXT NOT NULL,
      image_url TEXT,
      estimated_cashback REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS email_verification_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    `CREATE TABLE IF NOT EXISTS claimed_devices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      ip_address TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    'CREATE INDEX IF NOT EXISTS idx_email_verification_user ON email_verification_codes(user_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_notification_reads_user ON notification_reads(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id, active)',
    'CREATE INDEX IF NOT EXISTS idx_orders_provider ON orders(provider_name, provider_status, provider_synced_at)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_sync_runs_started ON affiliate_sync_runs(provider, started_at)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_status ON affiliate_conversion_cache(provider, platform, provider_status, purchase_time)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_error ON affiliate_conversion_cache(provider, last_error, last_seen_at)',
    'CREATE INDEX IF NOT EXISTS idx_checkin_logs_user ON checkin_logs(user_id, date)',
    'CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
    'CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)',
    'CREATE INDEX IF NOT EXISTS idx_users_campaign_code ON users(campaign_code)',
    'CREATE INDEX IF NOT EXISTS idx_campaign_clicks_code ON campaign_clicks(campaign_code)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_device_action ON claimed_devices(device_id, action_type)',
    'CREATE INDEX IF NOT EXISTS idx_claimed_devices_ip ON claimed_devices(ip_address, action_type)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_user_mission ON user_missions(user_id, mission_id)',
    'CREATE INDEX IF NOT EXISTS idx_users_bank_acc ON users(bank_account, bank_name)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_code ON cashback_links(short_code)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_sub ON cashback_links(sub_id)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_user ON cashback_links(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_orders_order_sn ON orders(order_id)',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_id_unique ON orders(order_id) WHERE order_id IS NOT NULL AND order_id != \'\'',
    'CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)',
    'CREATE INDEX IF NOT EXISTS idx_deals_active_created ON deals(active, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_vouchers_active_created ON vouchers(active, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blog_posts(slug)',
    'ALTER TABLE checkin_logs ADD COLUMN ip_address TEXT',
    // --- UPGRADE 2026: PRICE BENCHMARKS, ATTRIBUTION, BLOG COMMENTS & IDEMPOTENCY ---
    `CREATE TABLE IF NOT EXISTS product_price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL DEFAULT 'shopee',
      shop_id TEXT NOT NULL DEFAULT '0',
      item_id TEXT NOT NULL,
      product_url TEXT,
      product_name TEXT,
      product_image TEXT,
      current_price REAL NOT NULL,
      original_price REAL,
      min_sku_price REAL,
      max_sku_price REAL,
      discount_percent INTEGER DEFAULT 0,
      commission_rate REAL DEFAULT 0,
      source TEXT DEFAULT 'user_paste',
      recorded_at TEXT DEFAULT (datetime('now'))
    )`,
    'CREATE INDEX IF NOT EXISTS idx_price_hist_item ON product_price_history(platform, shop_id, item_id, recorded_at DESC)',
    `CREATE TABLE IF NOT EXISTS product_price_benchmarks (
      platform TEXT NOT NULL,
      shop_id TEXT NOT NULL DEFAULT '0',
      item_id TEXT NOT NULL,
      product_name TEXT,
      all_time_low REAL NOT NULL,
      all_time_high REAL NOT NULL,
      latest_price REAL NOT NULL,
      sample_count INTEGER DEFAULT 1,
      first_seen_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (platform, shop_id, item_id)
    )`,
    `CREATE TABLE IF NOT EXISTS traffic_attribution_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_id TEXT NOT NULL,
      user_id INTEGER,
      channel_group TEXT NOT NULL DEFAULT 'direct',
      campaign_code TEXT,
      utm_source TEXT,
      utm_medium TEXT,
      utm_campaign TEXT,
      utm_content TEXT,
      utm_term TEXT,
      click_id TEXT,
      referrer TEXT,
      landing_path TEXT NOT NULL DEFAULT '/',
      post_id INTEGER,
      ip_hash TEXT,
      user_agent TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    'CREATE INDEX IF NOT EXISTS idx_attr_visitor ON traffic_attribution_events(visitor_id, created_at ASC)',
    'CREATE INDEX IF NOT EXISTS idx_attr_channel_date ON traffic_attribution_events(channel_group, created_at DESC)',
    'CREATE INDEX IF NOT EXISTS idx_attr_post ON traffic_attribution_events(post_id, created_at DESC)',
    'ALTER TABLE users ADD COLUMN visitor_id TEXT',
    'ALTER TABLE users ADD COLUMN first_touch_channel TEXT',
    'ALTER TABLE users ADD COLUMN first_touch_source TEXT',
    'ALTER TABLE users ADD COLUMN first_touch_campaign TEXT',
    'ALTER TABLE users ADD COLUMN first_touch_path TEXT',
    'ALTER TABLE users ADD COLUMN first_touch_at TEXT',
    'ALTER TABLE users ADD COLUMN last_touch_channel TEXT',
    'ALTER TABLE users ADD COLUMN last_touch_source TEXT',
    'ALTER TABLE users ADD COLUMN last_touch_campaign TEXT',
    'ALTER TABLE users ADD COLUMN last_touch_path TEXT',
    `CREATE TABLE IF NOT EXISTS blog_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER,
      parent_id INTEGER,
      author_name TEXT NOT NULL,
      author_email TEXT,
      author_avatar TEXT,
      content TEXT NOT NULL,
      is_verified_buyer INTEGER DEFAULT 0,
      likes_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'approved',
      ip_hash TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )`,
    'ALTER TABLE blog_comments ADD COLUMN author_avatar TEXT',
    'ALTER TABLE blog_comments ADD COLUMN likes_count INTEGER DEFAULT 0',
    'CREATE INDEX IF NOT EXISTS idx_blog_comments_post ON blog_comments(post_id, status, created_at DESC)',
    'ALTER TABLE withdraw_requests ADD COLUMN idempotency_key TEXT',
    'ALTER TABLE withdraw_requests ADD COLUMN external_payout_ref TEXT',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_withdraw_idempotency ON withdraw_requests(idempotency_key) WHERE idempotency_key IS NOT NULL',
    'ALTER TABLE orders ADD COLUMN proof_image TEXT',
    'ALTER TABLE orders ADD COLUMN campaign_key TEXT',
    'ALTER TABLE user_missions ADD COLUMN notified_ready INTEGER DEFAULT 0',
    "ALTER TABLE user_missions ADD COLUMN approval_status TEXT DEFAULT 'approved'",
    `CREATE TABLE IF NOT EXISTS beta_tester_enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      gmail TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      streak_days INTEGER DEFAULT 0,
      last_checkin_date TEXT,
      device_id TEXT,
      ip_logs_json TEXT DEFAULT '[]',
      checkin_logs_json TEXT DEFAULT '[]',
      reward_status TEXT NOT NULL DEFAULT 'none',
      admin_note TEXT,
      approved_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    'CREATE INDEX IF NOT EXISTS idx_beta_tester_status ON beta_tester_enrollments(status, reward_status)',
    'CREATE INDEX IF NOT EXISTS idx_beta_tester_device ON beta_tester_enrollments(device_id)',
    `CREATE TABLE IF NOT EXISTS beta_tester_invites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gmail TEXT NOT NULL UNIQUE,
      invite_token TEXT NOT NULL UNIQUE,
      source TEXT DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'pending_send',
      linked_user_id INTEGER,
      invited_at TEXT,
      email_opened_at TEXT,
      optin_clicked_at TEXT,
      playstore_clicked_at TEXT,
      app_installed_at TEXT,
      installed_app_version TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
    'CREATE INDEX IF NOT EXISTS idx_beta_invites_token ON beta_tester_invites(invite_token)',
    'CREATE INDEX IF NOT EXISTS idx_beta_invites_status ON beta_tester_invites(status)',
  ]) {
    try {
      db.exec(sql);
    } catch {
      /* already exists */
    }
  }

  // Sanitize demo_marketing orders and consolidate 35 fragmented blog categories into 5 Canonical Topic Silos
  try {
    db.exec(`
      UPDATE orders
      SET status = 'rejected',
          admin_note = COALESCE(admin_note, '') || ' [Purged demo_marketing order]'
      WHERE source = 'demo_marketing' AND status != 'rejected';
    `);
    db.exec(`
      UPDATE blog_posts SET category = 'Du Lịch & Đặt Vé'
      WHERE LOWER(category) LIKE '%du lịch%' OR LOWER(category) LIKE '%đặt vé%' OR LOWER(category) LIKE '%khách sạn%' OR LOWER(category) LIKE '%agoda%' OR LOWER(category) LIKE '%vexere%' OR LOWER(category) LIKE '%traveloka%';

      UPDATE blog_posts SET category = 'Review & So Sánh Sản Phẩm'
      WHERE LOWER(category) LIKE '%review%' OR LOWER(category) LIKE '%đánh giá%' OR LOWER(category) LIKE '%so sánh%' OR LOWER(category) LIKE '%top %' OR LOWER(category) LIKE '%công nghệ%' OR LOWER(category) LIKE '%gia dụng%' OR LOWER(category) LIKE '%mỹ phẩm%';

      UPDATE blog_posts SET category = 'Kiếm Tiền & Affiliate'
      WHERE LOWER(category) LIKE '%kiếm tiền%' OR LOWER(category) LIKE '%affiliate%' OR LOWER(category) LIKE '%koc%' OR LOWER(category) LIKE '%tiếp thị%';

      UPDATE blog_posts SET category = 'Cẩm Nang Tiết Kiệm'
      WHERE LOWER(category) LIKE '%cẩm nang%' OR LOWER(category) LIKE '%tài chính%' OR LOWER(category) LIKE '%tiết kiệm%' OR LOWER(category) LIKE '%rút tiền%' OR LOWER(category) LIKE '%hướng dẫn%' OR LOWER(category) LIKE '%cashback%' OR LOWER(category) LIKE '%hoàn tiền%';

      UPDATE blog_posts SET category = 'Mẹo Săn Sale & Voucher'
      WHERE category NOT IN ('Mẹo Săn Sale & Voucher', 'Review & So Sánh Sản Phẩm', 'Du Lịch & Đặt Vé', 'Cẩm Nang Tiết Kiệm', 'Kiếm Tiền & Affiliate');
    `);
  } catch (errSanitize) {
    console.warn('[db] sanitize/silo migration warning:', errSanitize.message);
  }
}

/** Cột mới Postgres — idempotent */
async function migratePgColumns() {
  if (!isPostgres) return;
  const alters = [
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_psid TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_name TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_bind_code TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_version INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ DEFAULT NOW()',
    'ALTER TABLE users ALTER COLUMN email_verified_at SET DEFAULT NOW()',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_bind_expires_at TIMESTAMPTZ',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS zalo_bind_expires_at TIMESTAMPTZ',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS facebook_bind_expires_at TIMESTAMPTZ',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_name TEXT',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_status TEXT',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_checkout_id TEXT',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS provider_synced_at TIMESTAMPTZ',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS checkin_streak INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS last_checkin_date DATE',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS register_ip TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS last_ip TEXT',
    'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_muted INTEGER DEFAULT 0',
    'ALTER TABLE withdraw_requests ADD COLUMN IF NOT EXISTS payout_mode TEXT DEFAULT \'manual\'',
    'ALTER TABLE withdraw_requests ADD COLUMN IF NOT EXISTS fee DOUBLE PRECISION DEFAULT 0',
    `CREATE TABLE IF NOT EXISTS missions (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      reward_amount DOUBLE PRECISION NOT NULL,
      target_type TEXT NOT NULL,
      target_count INTEGER NOT NULL DEFAULT 1,
      min_order_amount DOUBLE PRECISION DEFAULT 0,
      icon TEXT DEFAULT 'gift',
      status TEXT DEFAULT 'active',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS user_missions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mission_id INTEGER NOT NULL REFERENCES missions(id) ON DELETE CASCADE,
      current_progress INTEGER DEFAULT 0,
      is_completed INTEGER DEFAULT 0,
      is_claimed INTEGER DEFAULT 0,
      claimed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS checkin_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      reward_amount DOUBLE PRECISION DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS giftcodes (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      amount DOUBLE PRECISION NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      used INTEGER NOT NULL DEFAULT 0,
      exp_date TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS giftcode_uses (
      id SERIAL PRIMARY KEY,
      giftcode_id INTEGER NOT NULL REFERENCES giftcodes(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      used_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(giftcode_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS banners (
      id SERIAL PRIMARY KEY,
      image_url TEXT NOT NULL,
      target_url TEXT,
      active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS store_items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      price DOUBLE PRECISION NOT NULL,
      image TEXT,
      active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS growth_rewards (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      amount DOUBLE PRECISION DEFAULT 0,
      reference_user_id INTEGER,
      reference_order_id INTEGER,
      status TEXT DEFAULT 'pending',
      admin_note TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS rate_limit_buckets (
      key TEXT PRIMARY KEY,
      hits INTEGER NOT NULL DEFAULT 1,
      window_start TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS notification_reads (
      notification_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      read_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (notification_id, user_id)
    )`,
    `CREATE TABLE IF NOT EXISTS push_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token TEXT UNIQUE NOT NULL,
      platform TEXT NOT NULL,
      device_name TEXT,
      active INTEGER DEFAULT 1,
      last_seen_at TIMESTAMPTZ DEFAULT NOW(),
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS email_verification_codes (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    'CREATE INDEX IF NOT EXISTS idx_email_verification_user ON email_verification_codes(user_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_notification_reads_user ON notification_reads(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON push_tokens(user_id, active)',
    'CREATE INDEX IF NOT EXISTS idx_growth_user ON growth_rewards(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_growth_kind ON growth_rewards(kind)',
    'CREATE INDEX IF NOT EXISTS idx_orders_provider ON orders(provider_name, provider_status, provider_synced_at)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_sync_runs_started ON affiliate_sync_runs(provider, started_at)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_status ON affiliate_conversion_cache(provider, platform, provider_status, purchase_time)',
    'CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_error ON affiliate_conversion_cache(provider, last_error, last_seen_at)',
    'CREATE INDEX IF NOT EXISTS idx_checkin_logs_user ON checkin_logs(user_id, date)',
    'CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
    'CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)',
    'CREATE INDEX IF NOT EXISTS idx_users_campaign_code ON users(campaign_code)',
    'CREATE INDEX IF NOT EXISTS idx_campaign_clicks_code ON campaign_clicks(campaign_code)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_code ON cashback_links(short_code)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_sub ON cashback_links(sub_id)',
    'CREATE INDEX IF NOT EXISTS idx_cashback_links_user ON cashback_links(user_id)',
    'CREATE INDEX IF NOT EXISTS idx_orders_order_sn ON orders(order_id)',
    'CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)',
    'CREATE INDEX IF NOT EXISTS idx_deals_active_created ON deals(active, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_vouchers_active_created ON vouchers(active, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blog_posts(slug)',
    'ALTER TABLE checkin_logs ADD COLUMN IF NOT EXISTS ip_address TEXT',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_image TEXT',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS campaign_key TEXT',
    'ALTER TABLE user_missions ADD COLUMN IF NOT EXISTS notified_ready INTEGER DEFAULT 0',
    "ALTER TABLE user_missions ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'approved'",
    // Chống trùng mã đơn, trùng lệnh rút, trùng thưởng nhiệm vụ (giống SQLite)
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_id_unique ON orders(order_id) WHERE order_id IS NOT NULL AND order_id != ''",
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_withdraw_idempotency ON withdraw_requests(idempotency_key) WHERE idempotency_key IS NOT NULL',
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_user_mission ON user_missions(user_id, mission_id)',
    `CREATE TABLE IF NOT EXISTS beta_tester_enrollments (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      gmail TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      streak_days INTEGER DEFAULT 0,
      last_checkin_date TEXT,
      device_id TEXT,
      ip_logs_json TEXT DEFAULT '[]',
      checkin_logs_json TEXT DEFAULT '[]',
      reward_status TEXT NOT NULL DEFAULT 'none',
      admin_note TEXT,
      approved_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS beta_tester_invites (
      id SERIAL PRIMARY KEY,
      gmail TEXT NOT NULL UNIQUE,
      invite_token TEXT NOT NULL UNIQUE,
      source TEXT DEFAULT 'manual',
      status TEXT NOT NULL DEFAULT 'pending_send',
      linked_user_id INTEGER,
      invited_at TIMESTAMPTZ,
      email_opened_at TIMESTAMPTZ,
      optin_clicked_at TIMESTAMPTZ,
      playstore_clicked_at TIMESTAMPTZ,
      app_installed_at TIMESTAMPTZ,
      installed_app_version TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`,
  ];
  const pg = await import('./pg.js');
  for (const sql of alters) {
    try {
      await pg.getPool().query(sql);
    } catch (e) {
      console.warn('[db] migrate', e.message);
    }
  }
}

async function seedDefaults() {
  const defaults = {
    mode: 'no_api',
    cashback_share_ratio: process.env.CASHBACK_SHARE_RATIO || '0.80',
    default_commission_rate: process.env.DEFAULT_COMMISSION_RATE || '0.12',
    f1_rate: process.env.F1_COMMISSION_RATE || '0.20',
    f2_rate: process.env.F2_COMMISSION_RATE || '0.10',
    guide_video_url:
      process.env.GUIDE_VIDEO_URL ||
      'https://www.cashzone.vn/videos/0719.mp4',
    support_facebook: process.env.SUPPORT_FACEBOOK || '',
    support_messenger: process.env.SUPPORT_MESSENGER || '',
    google_client_id: process.env.GOOGLE_CLIENT_ID || '',
    min_withdraw: process.env.MIN_WITHDRAW || '20000',
    /** Số phút khách được tự hủy lệnh rút (0 = tắt) */
    withdraw_cancel_minutes: '15',
    /** 1 = số liệu trang chủ đếm từ dữ liệu thật; 0 = số tự tạo theo fomo_* */
    public_stats_real: '0',
    /** Growth programs */
    growth_new_user_enabled: '1',
    growth_new_user_orders: '3',
    growth_new_user_days: '14',
    growth_new_user_share: '0.85',
    growth_f1_enabled: '1',
    growth_f1_referrer_bonus: '15000',
    growth_f1_newuser_bonus: '10000',
    growth_leaderboard_enabled: '1',
    site_name: 'CashZone',
    redirect_mode: process.env.REDIRECT_MODE || 'shopee_an_redir',
    affiliate_wrapper: process.env.AFFILIATE_WRAPPER || '',
    shopee_affiliate_id: process.env.SHOPEE_AFFILIATE_ID || '',
    auto_approve_claims: '0',
    hold_days: process.env.HOLD_DAYS || '7',
    claim_guide:
      'Mua qua link hoàn tiền. Admin import báo cáo Sộp Pe/AccessTrade → đơn tự vào.',
    sub_id_format: 'user_code',
    max_claims_per_day: '10',
    require_click_before_claim: '0',
    hard_block_no_click: '0',
    min_account_age_hours: '0',
    claim_click_window_days: '14',
    telegram_bot_token: process.env.TELEGRAM_BOT_TOKEN || '',
    telegram_chat_id: process.env.TELEGRAM_CHAT_ID || '',
    telegram_bot_enabled: process.env.TELEGRAM_BOT_ENABLED || '1',
    telegram_mode: process.env.TELEGRAM_MODE || 'polling',
    telegram_webhook_secret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
    telegram_welcome:
      'Chào bạn! Bot CashZone — dán link Sộp Pe / TikTok Shop để lấy link hoàn tiền.',
    /** Tin chào khi có người mới vào nhóm Tele — {name} {site} */
    telegram_group_welcome: '',
    admin_bank_bin: process.env.ADMIN_BANK_BIN || '970422',
    admin_bank_account: process.env.ADMIN_BANK_ACCOUNT || '',
    admin_bank_name: process.env.ADMIN_BANK_NAME || 'MBBank',
    admin_bank_holder: process.env.ADMIN_BANK_HOLDER || '',
    support_zalo: 'https://zalo.me/g/your_zalo_group',
    support_zalo_group: 'https://zalo.me/g/your_zalo_group',
    support_telegram: 'https://t.me/YourCashback_bot',
    support_telegram_bot: 'YourCashback_bot',
    support_phone: '',
    support_email: 'hotro@cashzone.vn',
    gsc_verification: process.env.GSC_VERIFICATION || '',
    enable_shopee: '1',
    enable_tiktok: '1',
    enable_lazada: '0',
    zalo_bot_enabled: '0',
    facebook_bot_enabled: '0',
    email_verify_register_enabled: '0',
    sms_verify_register_enabled: '0',
    email_verify_withdraw_enabled: '1',
    sms_verify_withdraw_enabled: '0',
    site_url:
      process.env.SITE_URL || 'https://cashzone.vn',
    public_url:
      process.env.PUBLIC_URL || 'https://api.cashzone.vn',
    zalo_oa_access_token: '',
    zalo_bot_enabled: '0',
    zalo_webhook_verify: process.env.ZALO_WEBHOOK_SECRET || '',
    zalo_welcome: 'Chào bạn! Bot CashZone.',
    /** Tin chào khi có người mới vào nhóm Zalo — {name} {site} */
    zalo_group_welcome: '',
    /** zca-js personal — Admin bật/tắt; env ZCA_ENABLED=0 là kill switch */
    zalo_personal_enabled: process.env.ZCA_ENABLED === '1' ? '1' : '0',
    zalo_personal_allow_group: process.env.ZCA_ALLOW_GROUP === '1' ? '1' : '0',
    /** Demo: user tạo đơn test + nút xác nhận hoàn tất. Tắt = production */
    demo_mode_enabled: process.env.DEMO_MODE_ENABLED === '1' ? '1' : '0',
    facebook_bot_enabled: process.env.FACEBOOK_BOT_ENABLED === '1' ? '1' : '0',
    facebook_page_token: process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '',
    facebook_verify_token:
      process.env.FACEBOOK_VERIFY_TOKEN || '',
    facebook_app_secret: process.env.FACEBOOK_APP_SECRET || '',
    facebook_welcome:
      'Chào bạn! CashZone Messenger — dán link Sộp Pe để lấy link hoàn tiền.',
  };

  for (const [k, v] of Object.entries(defaults)) {
    const existing = await one('SELECT key FROM settings WHERE key = ?', [k]);
    if (!existing) await setSetting(k, v);
  }

  if (process.env.SHOPEE_AFFILIATE_ID) {
    await setSetting('shopee_affiliate_id', process.env.SHOPEE_AFFILIATE_ID);
  }
  if (process.env.TELEGRAM_BOT_TOKEN) {
    await setSetting('telegram_bot_token', process.env.TELEGRAM_BOT_TOKEN);
  }
  if (process.env.TELEGRAM_CHAT_ID) {
    await setSetting('telegram_chat_id', process.env.TELEGRAM_CHAT_ID);
  }
  if (process.env.REDIRECT_MODE) {
    await setSetting('redirect_mode', process.env.REDIRECT_MODE);
  }
  if (process.env.MIN_WITHDRAW) {
    await setSetting('min_withdraw', process.env.MIN_WITHDRAW);
  }

  const hasHuong = await one(
    `SELECT id FROM rate_cards WHERE keyword LIKE ? LIMIT 1`,
    ['%tinh dầu%']
  );
  if (!hasHuong) {
    await run(
      `DELETE FROM rate_cards WHERE platform IN ('shopee','tiktok','lazada')`
    );
    const cards = [
      ['shopee', 'tinh dầu|nước hoa|thơm phòng|thơm xe|sáp thơm', 'Hương & Tinh dầu', 0.15, 1],
      ['shopee', 'mỹ phẩm|skincare|son|kem|dưỡng da|serum', 'Mỹ phẩm', 0.18, 2],
      ['shopee', 'điện thoại|tai nghe|sạc|cáp sạc|ốp lưng', 'Điện tử', 0.1, 3],
      ['shopee', 'gia dụng|bếp|nồi|chảo', 'Gia dụng', 0.12, 4],
      ['shopee', 'thời trang|áo thun|quần jean|váy|giày', 'Thời trang', 0.15, 5],
      ['tiktok', 'default', 'TikTok mặc định', 0.1, 1],
      ['lazada', 'default', 'Lazada mặc định', 0.08, 1],
    ];
    for (const c of cards) {
      await run(
        `INSERT INTO rate_cards (platform, keyword, label, commission_rate, sort_order) VALUES (?, ?, ?, ?, ?)`,
        c
      );
    }
  }

  const blogCount = await one('SELECT COUNT(*) as c FROM blog_posts');
  if (Number(blogCount?.c || 0) === 0) {
    await run(
      `INSERT INTO blog_posts (slug, title, excerpt, content) VALUES (?, ?, ?, ?)`,
      [
        'cach-nhan-hoan-tien-shopee',
        'Cách nhận hoàn tiền Sộp Pe 3 bước',
        'Lấy link an_redir và nhận cashback.',
        '## Bước 1\nDán link Shopee.\n\n## Bước 2\nClick mua.\n\n## Bước 3\nImport báo cáo → hold → ví.',
      ]
    );
  }
}
