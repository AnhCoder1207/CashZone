CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  referral_code TEXT UNIQUE NOT NULL,
  referred_by INTEGER REFERENCES users(id),
  balance REAL DEFAULT 0,
  pending_balance REAL DEFAULT 0,
  held_balance REAL DEFAULT 0,
  bank_name TEXT,
  bank_account TEXT,
  bank_holder TEXT,
  momo_phone TEXT,
  role TEXT DEFAULT 'user',
  status TEXT DEFAULT 'active',
  admin_notes TEXT,
  zalo_id TEXT,
  zalo_bind_code TEXT,
  zalo_name TEXT,
  facebook_psid TEXT,
  facebook_bind_code TEXT,
  facebook_name TEXT,
  telegram_id TEXT,
  telegram_bind_code TEXT,
  telegram_name TEXT,
  auth_version INTEGER DEFAULT 0,
  email_verified_at TEXT DEFAULT (datetime('now')),
  telegram_bind_expires_at TEXT,
  zalo_bind_expires_at TEXT,
  facebook_bind_expires_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS cashback_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  platform TEXT DEFAULT 'shopee',
  original_url TEXT NOT NULL,
  affiliate_url TEXT NOT NULL,
  short_code TEXT UNIQUE NOT NULL,
  product_name TEXT,
  product_image TEXT,
  product_price REAL,
  commission_rate REAL,
  cashback_rate REAL,
  estimated_cashback REAL,
  sub_id TEXT,
  shop_id TEXT,
  item_id TEXT,
  clicks INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS click_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  link_id INTEGER REFERENCES cashback_links(id),
  user_id INTEGER REFERENCES users(id),
  short_code TEXT,
  platform TEXT DEFAULT 'shopee',
  ip TEXT,
  user_agent TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  link_id INTEGER REFERENCES cashback_links(id),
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
  provider_name TEXT,
  provider_status TEXT,
  provider_checkout_id TEXT,
  provider_synced_at TEXT,
  notes TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS wallet_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  amount REAL NOT NULL,
  balance_after REAL,
  status TEXT DEFAULT 'completed',
  reference_type TEXT,
  reference_id INTEGER,
  description TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS withdraw_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL,
  method TEXT NOT NULL,
  bank_name TEXT,
  bank_account TEXT,
  bank_holder TEXT,
  momo_phone TEXT,
  vietqr_url TEXT,
  status TEXT DEFAULT 'pending',
  admin_note TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  processed_at TEXT
);
CREATE TABLE IF NOT EXISTS rate_cards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT DEFAULT 'shopee',
  keyword TEXT NOT NULL,
  label TEXT NOT NULL,
  commission_rate REAL NOT NULL,
  sort_order INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  role_target TEXT,
  type TEXT,
  title TEXT,
  body TEXT,
  meta TEXT,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  read_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (notification_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_notification_reads_user
  ON notification_reads(user_id);
CREATE TABLE IF NOT EXISTS push_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL,
  platform TEXT NOT NULL,
  device_name TEXT,
  active INTEGER DEFAULT 1,
  last_seen_at TEXT DEFAULT (datetime('now')),
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_push_tokens_user
  ON push_tokens(user_id, active);
CREATE TABLE IF NOT EXISTS blog_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  cover_url TEXT,
  published INTEGER DEFAULT 1,
  views INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL,
  hits INTEGER DEFAULT 1,
  window_start TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 1,
  window_start TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token_hash);

CREATE TABLE IF NOT EXISTS email_verification_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_email_verification_user
  ON email_verification_codes(user_id, created_at);

CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  purpose TEXT DEFAULT 'register',
  attempts INTEGER DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS email_campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject TEXT NOT NULL,
  body_html TEXT NOT NULL,
  body_text TEXT,
  status TEXT DEFAULT 'draft',
  audience TEXT DEFAULT 'opted_in',
  sent_count INTEGER DEFAULT 0,
  fail_count INTEGER DEFAULT 0,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT DEFAULT (datetime('now')),
  sent_at TEXT
);
CREATE TABLE IF NOT EXISTS affiliate_sync_state (
  provider TEXT PRIMARY KEY,
  platform TEXT NOT NULL DEFAULT 'shopee',
  lock_owner TEXT,
  lock_until TEXT,
  last_started_at TEXT,
  last_success_at TEXT,
  last_finished_at TEXT,
  last_status TEXT,
  last_error TEXT,
  last_from TEXT,
  last_to TEXT,
  last_pages INTEGER DEFAULT 0,
  last_fetched_items INTEGER DEFAULT 0,
  last_fetched_orders INTEGER DEFAULT 0,
  last_created_orders INTEGER DEFAULT 0,
  last_updated_orders INTEGER DEFAULT 0,
  last_approved_orders INTEGER DEFAULT 0,
  last_rejected_orders INTEGER DEFAULT 0,
  last_unmatched_orders INTEGER DEFAULT 0,
  last_conflicts INTEGER DEFAULT 0,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS affiliate_sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'shopee',
  trigger_source TEXT NOT NULL DEFAULT 'cron',
  status TEXT NOT NULL DEFAULT 'running',
  date_from TEXT,
  date_to TEXT,
  pages INTEGER DEFAULT 0,
  fetched_items INTEGER DEFAULT 0,
  fetched_orders INTEGER DEFAULT 0,
  created_orders INTEGER DEFAULT 0,
  updated_orders INTEGER DEFAULT 0,
  approved_orders INTEGER DEFAULT 0,
  rejected_orders INTEGER DEFAULT 0,
  unmatched_orders INTEGER DEFAULT 0,
  conflicts INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TEXT DEFAULT (datetime('now')),
  finished_at TEXT
);
CREATE TABLE IF NOT EXISTS affiliate_conversion_cache (
  provider TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'shopee',
  external_order_id TEXT NOT NULL,
  checkout_id TEXT,
  provider_status TEXT,
  sub_id TEXT,
  purchase_time TEXT,
  order_amount REAL DEFAULT 0,
  commission REAL DEFAULT 0,
  item_count INTEGER DEFAULT 0,
  raw_data TEXT,
  mapped_user_id INTEGER,
  local_order_id INTEGER,
  sync_run_id INTEGER,
  last_error TEXT,
  first_seen_at TEXT DEFAULT (datetime('now')),
  last_seen_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (provider, platform, external_order_id)
);
CREATE TABLE IF NOT EXISTS voucher_feed_cache (
  provider TEXT PRIMARY KEY,
  payload TEXT NOT NULL DEFAULT '[]',
  fetched_at TEXT,
  last_error TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT DEFAULT 'shopee',
  code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  discount_label TEXT,
  min_order REAL DEFAULT 0,
  max_discount REAL DEFAULT 0,
  deep_link TEXT,
  expires_at TEXT,
  used_percent INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_affiliate_sync_runs_started
  ON affiliate_sync_runs(provider, started_at);
CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_status
  ON affiliate_conversion_cache(provider, platform, provider_status, purchase_time);
CREATE INDEX IF NOT EXISTS idx_affiliate_conversion_error
  ON affiliate_conversion_cache(provider, last_error, last_seen_at);

CREATE TABLE IF NOT EXISTS deals_feed_cache (
  provider TEXT PRIMARY KEY,
  payload TEXT NOT NULL DEFAULT '[]',
  fetched_at TEXT,
  last_error TEXT,
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT DEFAULT 'shopee',
  title TEXT NOT NULL,
  image_url TEXT,
  original_price REAL DEFAULT 0,
  deal_price REAL DEFAULT 0,
  target_url TEXT,
  provider_id TEXT,
  expires_at TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS giftcodes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,
  amount REAL NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  used INTEGER NOT NULL DEFAULT 0,
  exp_date TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS giftcode_uses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  giftcode_id INTEGER NOT NULL REFERENCES giftcodes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  used_at TEXT DEFAULT (datetime('now')),
  UNIQUE(giftcode_id, user_id)
);
CREATE TABLE IF NOT EXISTS banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  image_url TEXT NOT NULL,
  target_url TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS store_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  price REAL NOT NULL,
  image TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
