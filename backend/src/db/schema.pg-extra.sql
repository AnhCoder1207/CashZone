-- Bổ sung bảng/cột còn thiếu so với schema.sqlite (idempotent)
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS meta_title TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS meta_description TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS tags TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS author TEXT DEFAULT 'CashZone Team';
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS campaign_code TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_ip TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_device TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS lifetime_earned DOUBLE PRECISION DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS visitor_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_channel TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_source TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_campaign TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_path TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_touch_channel TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_touch_source TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_touch_campaign TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_touch_path TEXT;
ALTER TABLE withdraw_requests ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE withdraw_requests ADD COLUMN IF NOT EXISTS external_payout_ref TEXT;

CREATE TABLE IF NOT EXISTS account_deletion_requests (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      target_identifier TEXT NOT NULL,
      reason TEXT,
      status TEXT DEFAULT 'pending',
      admin_notes TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS blog_affiliate_clicks (
      id SERIAL PRIMARY KEY,
      post_id INTEGER,
      slug TEXT,
      target_url TEXT,
      product_name TEXT,
      merchant TEXT,
      ip_hash TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS blog_comments (
      id SERIAL PRIMARY KEY,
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
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS blog_views (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL,
      ip_hash TEXT,
      user_agent TEXT,
      referrer TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS campaign_clicks (
      id SERIAL PRIMARY KEY,
      campaign_code TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS claimed_devices (
      id SERIAL PRIMARY KEY,
      device_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      ip_address TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS deals (
  id SERIAL PRIMARY KEY,
  platform TEXT DEFAULT 'shopee',
  title TEXT NOT NULL,
  image_url TEXT,
  original_price DOUBLE PRECISION DEFAULT 0,
  deal_price DOUBLE PRECISION DEFAULT 0,
  target_url TEXT,
  provider_id TEXT,
  expires_at TIMESTAMPTZ,
  active INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deals_feed_cache (
  provider TEXT PRIMARY KEY,
  payload TEXT NOT NULL DEFAULT '[]',
  fetched_at TIMESTAMPTZ,
  last_error TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_price_benchmarks (
      platform TEXT NOT NULL,
      shop_id TEXT NOT NULL DEFAULT '0',
      item_id TEXT NOT NULL,
      product_name TEXT,
      all_time_low DOUBLE PRECISION NOT NULL,
      all_time_high DOUBLE PRECISION NOT NULL,
      latest_price DOUBLE PRECISION NOT NULL,
      sample_count INTEGER DEFAULT 1,
      first_seen_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (platform, shop_id, item_id)
    );

CREATE TABLE IF NOT EXISTS product_price_history (
      id SERIAL PRIMARY KEY,
      platform TEXT NOT NULL DEFAULT 'shopee',
      shop_id TEXT NOT NULL DEFAULT '0',
      item_id TEXT NOT NULL,
      product_url TEXT,
      product_name TEXT,
      product_image TEXT,
      current_price DOUBLE PRECISION NOT NULL,
      original_price DOUBLE PRECISION,
      min_sku_price DOUBLE PRECISION,
      max_sku_price DOUBLE PRECISION,
      discount_percent INTEGER DEFAULT 0,
      commission_rate DOUBLE PRECISION DEFAULT 0,
      source TEXT DEFAULT 'user_paste',
      recorded_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS saved_links (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      url TEXT NOT NULL,
      title TEXT,
      image_url TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS traffic_attribution_events (
      id SERIAL PRIMARY KEY,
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
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS saved_products (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      original_url TEXT NOT NULL,
      converted_url TEXT NOT NULL,
      image_url TEXT,
      estimated_cashback DOUBLE PRECISION DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE TABLE IF NOT EXISTS user_sessions (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      ip_address TEXT,
      device_info TEXT,
      user_agent TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

CREATE INDEX IF NOT EXISTS idx_blog_views_post_id ON blog_views(post_id);
CREATE INDEX IF NOT EXISTS idx_blog_views_created_at ON blog_views(created_at);
CREATE INDEX IF NOT EXISTS idx_blog_aff_clicks_created ON blog_affiliate_clicks(created_at);
CREATE INDEX IF NOT EXISTS idx_blog_aff_clicks_post ON blog_affiliate_clicks(post_id);
CREATE INDEX IF NOT EXISTS idx_campaign_clicks_code ON campaign_clicks(campaign_code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_device_action ON claimed_devices(device_id, action_type);
CREATE INDEX IF NOT EXISTS idx_claimed_devices_ip ON claimed_devices(ip_address, action_type);
CREATE INDEX IF NOT EXISTS idx_deals_active_created ON deals(active, created_at);
CREATE INDEX IF NOT EXISTS idx_price_hist_item ON product_price_history(platform, shop_id, item_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_attr_visitor ON traffic_attribution_events(visitor_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_attr_channel_date ON traffic_attribution_events(channel_group, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attr_post ON traffic_attribution_events(post_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_comments_post ON blog_comments(post_id, status, created_at DESC);
