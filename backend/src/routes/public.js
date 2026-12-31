import crypto from 'crypto';
import { Router } from 'express';
import { getSetting, many, one, run, sqlNow } from '../db/schema.js';
import { isTikTokAccessTradeConfigured } from '../services/tiktok.js';
import { getStreakRewards, isCheckinEnabled } from './gamification.js';
import { cached, invalidate, TTL } from '../utils/cache.js';
import { recordTrafficEvent } from '../services/attributionService.js';
import { recordAndAnalyzePriceBenchmark } from '../services/priceBenchmarkService.js';

const router = Router();

// Các bản cài cũ có thể vẫn lưu địa chỉ mẫu trong settings.
function supportSetting(key) {
  const value = String(getSetting(key, '') || '').trim();
  return /(?:^|\/)@?(?:YourCashback_bot|your_admin|your_zalo_group|your\.fanpage|0901234567)\/?(?:[?#].*)?$/i.test(value) ? '' : value;
}

router.post('/track-traffic', async (req, res) => {
  try {
    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    const ip = String(rawIp).split(',')[0].trim();
    const ua = req.headers['user-agent'] || '';

    const result = await recordTrafficEvent({
      ...(req.body || {}),
      ip,
      userAgent: ua,
    });

    res.json({ ok: true, ...result });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

router.post('/track-click', async (req, res) => {
  try {
    const {
      c,
      visitorId,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      clickId,
      referralCode,
      referrer,
      landingPath,
    } = req.body || {};
    if (!c || typeof c !== 'string' || c.length > 50) return res.json({ ok: true });

    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    const ip = String(rawIp).split(',')[0].trim();
    const ua = req.headers['user-agent'] || '';

    const db = await import('../db/schema.js');

    // Chống F5 Spam: Nếu cùng IP và cùng nguồn truy cập trong 30 phút, bỏ qua không ghi nhận trùng lặp
    const recent = await db.one(
      db.isPostgres
        ? `SELECT id FROM campaign_clicks WHERE ip_address = ? AND campaign_code = ? AND created_at >= NOW() - INTERVAL '30 minutes' LIMIT 1`
        : `SELECT id FROM campaign_clicks WHERE ip_address = ? AND campaign_code = ? AND datetime(created_at, '+7 hours') >= datetime('now', '+7 hours', '-30 minutes') LIMIT 1`,
      [ip, c]
    );

    if (!recent) {
      await db.run('INSERT INTO campaign_clicks (campaign_code, ip_address, user_agent) VALUES (?, ?, ?)', [c, ip, ua]);
    }

    await recordTrafficEvent({
      visitorId,
      campaignCode: c,
      utmSource,
      utmMedium,
      utmCampaign,
      utmContent,
      utmTerm,
      clickId,
      referralCode,
      referrer: referrer || req.headers.referer || '',
      landingPath: landingPath || '/',
      ip,
      userAgent: ua,
    });

    res.json({ ok: true });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});


router.get('/smartlink', async (req, res) => {
  try {
    const rawUrl = req.query.url;
    if (!rawUrl) return res.status(400).json({ error: 'Thiếu tham số url' });
    const { createAccessTradeLink } = await import('../services/accessTrade.js');
    const affUrl = await createAccessTradeLink({ productUrl: String(rawUrl).trim(), subId: 'guest_web' });
    res.json({ ok: true, affiliateUrl: affUrl });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

router.post('/preview-link', async (req, res) => {
  try {
    const raw = req.body?.url || req.body?.link || req.body?.originalUrl;
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!url) return res.status(400).json({ error: 'Vui lòng dán link sản phẩm' });

    const { analyzeProduct } = await import('../services/product.js');
    const result = await analyzeProduct(url, { createAffiliate: false });

    const realPrice = Number(result.productPrice || 0);
    const priceBenchmark = await recordAndAnalyzePriceBenchmark({
      platform: result.platform || 'shopee',
      shopId: result.shopId,
      itemId: result.itemId,
      productUrl: result.productLink || url,
      productName: result.productName,
      productImage: result.productImage,
      currentPrice: realPrice,
      originalPrice: result.originalPrice,
      minSkuPrice: result.minPrice,
      maxSkuPrice: result.maxPrice,
      avgPrice: result.avgPrice,
      discountPercent: result.discountPercent,
      commissionRate: result.commissionRate,
      estimatedCashback: result.estimatedCashback || (realPrice > 0 ? Math.round(realPrice * (result.cashbackRate || 0.05)) : 0),
      source: 'guest_preview',
    });

    res.json({
      ok: true,
      platform: result.platform || 'shopee',
      productName: result.productName,
      productImage: result.productImage,
      productPrice: result.productPrice,
      originalPrice: result.originalPrice || null,
      discountPercent: result.discountPercent || null,
      shopName: result.shopName,
      rating: result.rating || null,
      sales: result.sales ?? null,
      cashbackRate: result.cashbackRate,
      commissionRate: result.commissionRate,
      estimatedCashback: result.estimatedCashback,
      categoryLabel: result.categoryLabel,
      commissionWarning: result.commissionWarning || null,
      info: result.commissionWarning || null,
      priceBenchmark,
      isGuest: true,
    });
  } catch (e) {
    res.status(400).json({
      error: e.message || 'Không đọc được thông tin sản phẩm',
    });
  }
});

router.get('/config', async (_req, res) => {
  try {
    const data = await cached('public:config', async () => {
      let growth = null;
      try {
        const g = await import('../services/growth.js');
        growth = g.growthPublicConfig();
      } catch {
        growth = null;
      }

      const streakRewards = await getStreakRewards();
      const checkinEnabled = await isCheckinEnabled();
      const googleClientId = (process.env.GOOGLE_CLIENT_ID || getSetting('google_client_id', '')).trim();
      const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || getSetting('google_client_secret', '')).trim();
      const googleAuthEnabled = Boolean(googleClientId && googleClientSecret);

      return {
        gamification: { streakRewards, checkinEnabled },
        googleAuthEnabled,
        siteName: getSetting('site_name', 'CashZone'),
        holdDays: parseInt(getSetting('hold_days', '7'), 10),
        minWithdraw: parseFloat(getSetting('min_withdraw', '20000')),
        autoPayoutMin: parseFloat(getSetting('auto_payout_min', '50000')),
        autoPayoutFee: parseFloat(getSetting('auto_payout_fee', '4200')),
        // Khớp với điều kiện máy chủ dùng khi nhận lệnh rút: phải bật và có hạn mức thì khách mới chọn được
        autoPayoutLimit: parseInt(getSetting('auto_payout_limit', '0'), 10) || 0,
        autoPayoutEnabled:
          getSetting('auto_payout_enabled', '0') === '1' &&
          (parseInt(getSetting('auto_payout_limit', '0'), 10) || 0) > 0,
        emailVerifyWithdrawEnabled: getSetting('email_verify_withdraw_enabled', '1') !== '0',
        leaderboard_enabled: getSetting('leaderboard_enabled', '0') === '1',
        membershipVipTheme: getSetting('membership_vip_theme', 'theme1_galaxy'),
        themeColor: getSetting('theme_color', 'emerald'),
        defaultTheme: getSetting('default_theme', 'light'),
        f1Rate: parseFloat(getSetting('f1_rate', '0.20')),
        f2Rate: parseFloat(getSetting('f2_rate', '0.10')),
        cashbackShare: parseFloat(getSetting('cashback_share_ratio', '0.70')),
        bannerEnabled: getSetting('banner_enabled', '1') === '1',
        broadcastEnabled: getSetting('broadcast_enabled', '1') === '1',
        support: {
          telegram: supportSetting('support_telegram'),
          telegramBot: supportSetting('support_telegram_bot'),
          zalo: supportSetting('support_zalo'),
          zaloGroup: supportSetting('support_zalo_group'),
          facebook: supportSetting('support_facebook'),
          messenger: supportSetting('support_messenger'),
          email: supportSetting('support_email'),
          phone: '',
        },
        growth,
        vipRanks: {
          silver: {
            minEarned: Number(getSetting('rank_threshold_silver', '100000')) || 100000,
            bonusPct: Number(getSetting('rank_bonus_silver', '2')) || 2,
            rewardCash: Number(getSetting('rank_reward_silver', '10000')) || 10000,
          },
          gold: {
            minEarned: Number(getSetting('rank_threshold_gold', '500000')) || 500000,
            bonusPct: Number(getSetting('rank_bonus_gold', '5')) || 5,
            rewardCash: Number(getSetting('rank_reward_gold', '50000')) || 50000,
          },
          diamond: {
            minEarned: Number(getSetting('rank_threshold_diamond', '2000000')) || 2000000,
            bonusPct: Number(getSetting('rank_bonus_diamond', '8')) || 8,
            rewardCash: Number(getSetting('rank_reward_diamond', '200000')) || 200000,
          },
          legend: {
            minEarned: Number(getSetting('rank_threshold_legend', '5000000')) || 5000000,
            bonusPct: Number(getSetting('rank_bonus_legend', '10')) || 10,
            rewardCash: Number(getSetting('rank_reward_legend', '500000')) || 500000,
          },
        },
      };
    }, TTL.MEDIUM);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});



router.get('/app-version', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    version: (await getSetting('app_latest_version', '2.5.4')) || '2.5.4',
    versionCode: Number(await getSetting('app_latest_version_code', '254')) || 254,
    minNativeVersionCode: Number(await getSetting('app_min_native_version_code', '250')) || 250,
    updatedAt: (await getSetting('app_updated_at', '14/11/2026 — 13:20')) || '14/11/2026 — 13:20',
    otaAutoUpdate: true,
    playStoreUrl: 'https://play.google.com/store/apps/details?id=vn.cashzone.app',
    apkUrl: '/app-releases/CashZone-v2.5.4.apk',
    iosProfileUrl: '/app-releases/CashZone-iOS.mobileconfig',
    iosIpaUrl: '/app-releases/CashZone-iOS-v1.0.ipa',
    releaseNotes: [
      'Phát hành chính thức trên Google Play (CH Play) hỗ trợ xác thực liên kết sâu tự động',
      'Nổ thông báo màn hình khóa & thanh trạng thái kèm chuông rung chuẩn Sộp Pe',
      'Cải thiện tốc độ mở app và đồng bộ đăng nhập Google 1-chạm mượt mà'
    ]
  });
});

const TRANSPARENT_PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64'
);

router.get('/track/email-open/:token', async (req, res) => {
  const token = String(req.params.token || '').replace(/\.png$/i, '').trim();
  if (token && token !== 'preview') {
    run(
      `UPDATE beta_tester_invites
       SET email_opened_at = COALESCE(email_opened_at, ${sqlNow()}),
           status = CASE WHEN status IN ('pending_send', 'invited') THEN 'opened' ELSE status END,
           updated_at = ${sqlNow()}
       WHERE invite_token = ?`,
      [token]
    ).catch(() => {});
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.send(TRANSPARENT_PNG_1X1);
});

router.get('/track/app-invite/:token', async (req, res) => {
  const token = String(req.params.token || '').trim();
  const step = String(req.query.step || 'playstore').toLowerCase();
  const playStoreUrl = 'https://play.google.com/store/apps/details?id=vn.cashzone.app';
  const targetUrl = playStoreUrl;

  if (token && token !== 'preview') {
    const col = step === 'optin' ? 'optin_clicked_at' : 'playstore_clicked_at';
    run(
      `UPDATE beta_tester_invites
       SET ${col} = COALESCE(${col}, ${sqlNow()}),
           email_opened_at = COALESCE(email_opened_at, ${sqlNow()}),
           status = CASE WHEN status != 'installed' THEN 'clicked' ELSE status END,
           updated_at = ${sqlNow()}
       WHERE invite_token = ?`,
      [token]
    ).catch(() => {});
  }
  res.redirect(302, targetUrl);
});

router.get('/banners', async (_req, res) => {
  try {
    const banners = await many('SELECT * FROM banners WHERE active = 1 ORDER BY id DESC');
    res.json({ success: true, data: banners });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/store-items', async (_req, res) => {
  try {
    const items = await many('SELECT * FROM store_items WHERE active = 1 ORDER BY id DESC');
    res.json({ success: true, data: items });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * Social proof trên trang chủ — số FOMO (ảo) cho khách.
 * Số thật chỉ ở Admin → KPI (/api/admin/stats).
 * Có thể chỉnh base qua settings: fomo_clicks, fomo_members, fomo_paid, fomo_held
 */
function publicFomoStats() {
  const daySeed = Math.floor(Date.now() / 86400000); // đổi nhẹ mỗi ngày
  const n = (key, fallback) => {
    const v = parseFloat(getSetting(key, String(fallback)));
    return Number.isFinite(v) ? v : fallback;
  };
  const clicks = Math.round(n('fomo_clicks', 128640) + (daySeed % 97) * 23);
  const members = Math.round(n('fomo_members', 8642) + (daySeed % 41) * 7);
  const paid = Math.round(n('fomo_paid', 186500000) + (daySeed % 30) * 250000);
  const held = Math.round(n('fomo_held', 42800000) + (daySeed % 20) * 180000);
  return {
    clicks,
    members,
    paidCashback: paid,
    heldCashback: held,
    totalCashback: paid + held,
    displayOnly: true,
  };
}

/** Đếm từ dữ liệu thật. Bật ở Admin → Cấu hình (public_stats_real). */
async function publicRealStats() {
  const [members, links, paid, held] = await Promise.all([
    one("SELECT COUNT(*) as c FROM users WHERE COALESCE(status, 'active') != 'banned'"),
    one('SELECT COUNT(*) as c FROM cashback_links'),
    one(
      `SELECT COALESCE(SUM(cashback_amount), 0) as total FROM orders
       WHERE status = 'paid' AND COALESCE(source, '') NOT IN ('demo', 'demo_marketing', 'seed')`
    ),
    one(
      `SELECT COALESCE(SUM(cashback_amount), 0) as total FROM orders
       WHERE status = 'held' AND COALESCE(source, '') NOT IN ('demo', 'demo_marketing', 'seed')`
    ),
  ]);
  const paidCashback = Math.round(Number(paid?.total || 0));
  const heldCashback = Math.round(Number(held?.total || 0));
  return {
    clicks: Number(links?.c || 0),
    members: Number(members?.c || 0),
    paidCashback,
    heldCashback,
    totalCashback: paidCashback + heldCashback,
    displayOnly: false,
  };
}

router.get('/stats', async (_req, res) => {
  if (getSetting('public_stats_real', '0') !== '1') {
    return res.json(publicFomoStats());
  }
  try {
    res.json(await cached('public:stats:real', publicRealStats, TTL.MEDIUM));
  } catch (e) {
    console.error('[public stats]', e.message);
    res.status(503).json({ error: 'Chưa đọc được số liệu' });
  }
});

/** Bảng xếp hạng tuần từ đơn held/paid thật. */
router.get('/leaderboard', async (req, res) => {
  try {
    if (getSetting('growth_leaderboard_enabled', '1') !== '1') {
      return res.json({ enabled: false, period: '7d', title: 'Top mua tuần này', rows: [] });
    }
    const { getWeeklyLeaderboard } = await import('../services/growth.js');
    const limit = Math.min(50, Math.max(3, parseInt(req.query.limit, 10) || 10));
    const data = await getWeeklyLeaderboard(limit);
    res.json({ enabled: true, ...data });
  } catch (e) {
    console.error('[leaderboard]', e.message);
    res.status(500).json({ error: 'Không thể tải bảng xếp hạng' });
  }
});

router.get('/robots.txt', (_req, res) => {
  const base = (
    getSetting('site_url', process.env.SITE_URL || 'https://cashzone.vn')
  ).replace(/\/$/, '');
  const apiBase = (
    getSetting('public_url', '') ||
    process.env.PUBLIC_URL ||
    'https://api.cashzone.vn'
  ).replace(/\/$/, '');
  const sitemapUrl = apiBase
    ? `${apiBase}/api/public/sitemap.xml`
    : `${base}/sitemap.xml`;
  res
    .type('text/plain')
    .send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /dashboard',
        'Disallow: /orders',
        'Disallow: /withdraw',
        'Disallow: /claim',
        'Disallow: /verify-email',
        'Disallow: /api/',
        '',
        `Sitemap: ${sitemapUrl}`,
        '',
      ].join('\n')
    );
});

/** Google sitemap lastmod: W3C date (YYYY-MM-DD) hoặc datetime đầy đủ */
function toSitemapLastmod(value) {
  if (value == null || value === '') return '';
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    return value.toISOString().slice(0, 10);
  }
  const s = String(value).trim();
  // Already ISO date / datetime
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

router.get('/sitemap.xml', async (_req, res) => {
  let base = 'https://www.cashzone.vn';

  const staticPaths = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/guide', priority: '0.9', changefreq: 'weekly' },
    { path: '/vouchers', priority: '0.9', changefreq: 'daily' },
    { path: '/blog', priority: '0.9', changefreq: 'daily' },
    { path: '/register', priority: '0.7', changefreq: 'monthly' },
    { path: '/terms', priority: '0.3', changefreq: 'monthly' },
    { path: '/privacy', priority: '0.3', changefreq: 'monthly' },
    { path: '/cookies', priority: '0.2', changefreq: 'monthly' },
    // login intentionally omitted — thin / noindex UX page
  ];

  let blogUrls = [];
  try {
    const posts = await many(
      `SELECT slug, updated_at, created_at FROM blog_posts
       WHERE published = 1 ORDER BY created_at DESC LIMIT 200`
    );
    blogUrls = posts.map((p) => ({
      path: `/blog/${p.slug}`,
      lastmod: toSitemapLastmod(p.updated_at || p.created_at),
      priority: '0.7',
      changefreq: 'weekly',
    }));
  } catch {
    /* ignore */
  }

  const all = [...staticPaths, ...blogUrls];
  const body = all
    .map((u) => {
      const last = u.lastmod
        ? `    <lastmod>${u.lastmod}</lastmod>\n`
        : '';
      return `  <url>
    <loc>${base}${u.path === '/' ? '/' : u.path}</loc>
${last}    <changefreq>${u.changefreq || 'weekly'}</changefreq>
    <priority>${u.priority || '0.5'}</priority>
  </url>`;
    })
    .join('\n');

  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`);
});

/** POST /api/public/request-account-deletion — Store Compliance Account Deletion Request */
router.post('/request-account-deletion', async (req, res) => {
  try {
    const { emailOrPhone, reason } = req.body || {};
    const target = String(emailOrPhone || '').trim();
    if (!target) {
      return res.status(400).json({ error: 'Vui lòng cung cấp Email hoặc Số điện thoại' });
    }

    const { one, run } = await import('../db/schema.js');
    const matchedUser = await one('SELECT id FROM users WHERE email = ? OR phone = ?', [target, target]);

    await run(
      `INSERT INTO account_deletion_requests (user_id, target_identifier, reason, status) VALUES (?, ?, ?, 'pending')`,
      [matchedUser?.id || null, target, reason || '']
    );

    const { sendTelegram } = await import('../services/telegram.js');
    await sendTelegram(
      `⚠️ <b>YÊU CẦU XÓA TÀI KHOẢN MỚI (STORE COMPLIANCE)</b>\n\n` +
      `👤 Target: <code>${target}</code>\n` +
      `🆔 User ID: ${matchedUser?.id || 'Chưa tìm thấy ID'}\n` +
      `📝 Lý do: ${reason || 'Không cung cấp'}\n` +
      `📌 Vui lòng vào trang Admin để phê duyệt xóa.`
    ).catch(() => {});

    res.json({
      success: true,
      message: 'Đã ghi nhận yêu cầu xóa tài khoản. Hệ thống sẽ xác minh và phản hồi trong 24h-48h.',
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
function safeTimingEqual(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || !s2) return false;
  const buf1 = Buffer.from(s1, 'utf8');
  const buf2 = Buffer.from(s2, 'utf8');
  if (buf1.length !== buf2.length) return false;
  return crypto.timingSafeEqual(buf1, buf2);
}

const VALID_POSTBACK_ORDER_ID = /^[A-Za-z0-9_-]{8,64}$/;
const VALID_POSTBACK_SUB_ID = /^[A-Za-z0-9_-]{3,128}$/;

function verifyRioHubWebhookAuth(req) {
  const secret = String(
    getSetting('riohub_signing_secret', process.env.RIOHUB_SIGNING_SECRET || '')
  ).trim();
  if (!secret) return { ok: false, reason: 'missing_server_secret' };

  // 1. Direct secret header match (constant-time)
  const directSecret =
    req.get('x-riohub-secret') ||
    req.get('x-webhook-secret') ||
    req.get('x-signing-secret') ||
    '';
  if (directSecret && safeTimingEqual(directSecret.trim(), secret)) {
    return { ok: true };
  }

  // 2. Cryptographic HMAC-SHA256 signature verification
  const rawSigHeader =
    req.get('x-riohub-signature') ||
    req.get('x-webhook-signature') ||
    req.get('x-signature') ||
    req.get('x-hub-signature-256') ||
    req.get('riohub-signature') ||
    '';
  if (!rawSigHeader) return { ok: false, reason: 'missing_signature' };

  const rawBodyStr = req.rawBody
    ? req.rawBody.toString('utf8')
    : JSON.stringify(req.body || {});
  const timestamp =
    req.get('x-riohub-timestamp') ||
    req.get('x-webhook-timestamp') ||
    req.get('svix-timestamp') ||
    '';

  // Extract candidate signatures (supports "sha256=...", "v1=...", "t=...,v1=...")
  const candidates = [];
  for (const part of String(rawSigHeader).split(/[\s,]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const k = trimmed.slice(0, eqIdx).toLowerCase();
      const v = trimmed.slice(eqIdx + 1).trim();
      if (['sha256', 'v1', 'sig', 'signature'].includes(k) && v) {
        candidates.push(v);
      }
    } else {
      candidates.push(trimmed);
    }
  }
  if (candidates.length === 0) return { ok: false, reason: 'invalid_signature_format' };

  const secretVariants = [secret];
  if (secret.startsWith('whsec_')) {
    const stripped = secret.slice(6);
    if (stripped) secretVariants.push(stripped);
  }
  const payloads = [rawBodyStr];
  if (timestamp) {
    payloads.push(`${timestamp}.${rawBodyStr}`);
  }

  for (const sec of secretVariants) {
    for (const payload of payloads) {
      const hexDigest = crypto.createHmac('sha256', sec).update(payload).digest('hex');
      const b64Digest = crypto.createHmac('sha256', sec).update(payload).digest('base64');
      for (const cand of candidates) {
        if (safeTimingEqual(cand.toLowerCase(), hexDigest.toLowerCase()) || safeTimingEqual(cand, b64Digest)) {
          return { ok: true };
        }
      }
    }
  }
  return { ok: false, reason: 'signature_mismatch' };
}

function verifyAccessTradePostbackAuth(req) {
  const secret = String(
    getSetting('accesstrade_postback_secret', process.env.ACCESSTRADE_POSTBACK_SECRET || '')
  ).trim();
  if (!secret) return { ok: false, reason: 'missing_server_secret' };

  const provided = String(
    req.get('x-postback-secret') ||
      req.get('x-accesstrade-secret') ||
      req.query?.secret ||
      req.body?.secret ||
      ''
  ).trim();
  if (!provided || !safeTimingEqual(provided, secret)) {
    return { ok: false, reason: 'invalid_secret' };
  }
  return { ok: true };
}

/** GET/POST /api/public/accesstrade-postback — Authenticated AccessTrade Postback */
router.all('/accesstrade-postback', async (req, res) => {
  try {
    const authCheck = verifyAccessTradePostbackAuth(req);
    if (!authCheck.ok) {
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      console.warn(`[security] Blocked unauthorized accesstrade-postback (${authCheck.reason}) from IP ${ip}`);
      return res.status(401).json({ error: 'Unauthorized postback request' });
    }

    const params = { ...(req.query || {}), ...(req.body && typeof req.body === 'object' ? req.body : {}) };
    const orderId = String(params.order_id || params.order_code || params.transaction_id || '').trim();
    const subId = String(params.sub_id || params.utm_source || params.sub1 || '').trim();
    const status = String(params.status || params.order_status || '1').trim(); // 1: pending, 2: approved, 3: rejected
    const rawComm = Math.max(0, Math.round(Number(params.pub_commission || params.commission || params.price || 0)));

    if (!orderId || !subId) {
      return res.status(400).json({ error: 'Thiếu order_id hoặc sub_id từ AccessTrade Postback' });
    }
    if (!VALID_POSTBACK_ORDER_ID.test(orderId) || !VALID_POSTBACK_SUB_ID.test(subId)) {
      return res.status(400).json({ error: 'Định dạng order_id hoặc sub_id không hợp lệ' });
    }
    if (!Number.isFinite(rawComm) || rawComm > 50000000) {
      return res.status(400).json({ error: 'Hoa hồng không hợp lệ' });
    }

    const { parseSubId } = await import('../services/affiliate.js');
    const { recordPendingOrder, approveOrderToHold, rejectOrder } = await import('../services/wallet.js');
    const parsed = parseSubId(subId);

    if (!parsed || !parsed.userId) {
      return res.status(400).json({ error: 'SubID không chứa thông tin User ID hợp lệ' });
    }
    const targetUser = await one('SELECT id FROM users WHERE id = ? LIMIT 1', [parsed.userId]);
    if (!targetUser) {
      return res.status(400).json({ error: 'User không tồn tại' });
    }

    const platform = String(params.merchant || params.platform || 'tiktok').toLowerCase().includes('shopee')
      ? 'shopee'
      : 'tiktok';
    const commRate = parseFloat(getSetting('cashback_share_ratio', '0.70'));
    const userCashback = Math.max(0, Math.round(rawComm * commRate));
    const orderAmount = Math.max(0, Math.round(Number(params.order_amount || params.price || 0)));

    let existing = await one('SELECT id, status FROM orders WHERE order_id = ? LIMIT 1', [orderId]);
    if (!existing && status !== '3' && status !== 'rejected' && status !== 'cancelled') {
      await recordPendingOrder({
        userId: parsed.userId,
        orderId,
        platform,
        productName: String(params.product_name || `Đơn hàng ${platform === 'tiktok' ? 'Tóp Tóp Sốp' : 'Sộp Pe'}`).slice(0, 200),
        orderAmount,
        totalCommission: rawComm,
        cashbackAmount: userCashback,
        source: 'accesstrade_postback',
        status: 'pending',
      }).catch(() => {});
      existing = await one('SELECT id, status FROM orders WHERE order_id = ? LIMIT 1', [orderId]);
    }

    if (existing) {
      if (status === '2' || status === 'approved' || status === 'completed') {
        await approveOrderToHold(existing.id, 'AccessTrade Postback Approved').catch(() => {});
      } else if (status === '3' || status === 'rejected' || status === 'cancelled') {
        await rejectOrder(existing.id, 'AccessTrade báo đơn hủy').catch(() => {});
      }
    }

    res.json({ success: true, message: 'AccessTrade postback processed successfully' });
  } catch (e) {
    console.error('[accesstrade-postback]', e);
    res.status(500).json({ error: 'Internal postback error' });
  }
});

/** POST /api/public/riohub-postback — HMAC-Signed RioHub TikTok Order Webhook */
router.post('/riohub-postback', async (req, res) => {
  try {
    const authCheck = verifyRioHubWebhookAuth(req);
    if (!authCheck.ok) {
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      console.warn(`[security] Blocked unauthorized riohub-postback (${authCheck.reason}) from IP ${ip}`);
      return res.status(401).json({ error: 'Unauthorized webhook signature' });
    }

    const params = req.body && typeof req.body === 'object' ? req.body : {};
    const orderId = String(params.order_id || params.order_code || '').trim();
    const subId = String(params.sub_id || params.sub1 || params.tag || '').trim();

    // Handle RioHub Ping / Test Webhook Events (only after valid signature verification!)
    if (params.event_type === 'ping' || params.event === 'ping' || params.type === 'ping' || params.is_test || !orderId) {
      return res.json({ success: true, message: 'RioHub Webhook Connected Successfully' });
    }

    if (!subId) {
      return res.json({ success: true, message: 'Received RioHub webhook event without sub_id' });
    }

    if (!VALID_POSTBACK_ORDER_ID.test(orderId) || !VALID_POSTBACK_SUB_ID.test(subId)) {
      return res.status(400).json({ error: 'Invalid order_id or sub_id format' });
    }

    const { upsertRioHubTikTokOrder } = await import('../services/riohub.js');
    const result = await upsertRioHubTikTokOrder(params);

    if (!result.synced && result.reason === 'unmapped_sub_id') {
      return res.json({ success: true, message: 'RioHub test event received (dummy sub_id)' });
    }

    res.json({ success: true, message: 'RioHub postback processed successfully', result });
  } catch (e) {
    console.error('[riohub-postback]', e);
    res.status(500).json({ error: 'Internal postback error' });
  }
});

router.all('/riohub-postback', (_req, res) => {
  res.status(405).json({ error: 'Method Not Allowed' });
});

const clientErrorIpBucket = new Map();

/** POST /api/public/client-error — Thu thập lỗi Runtime từ trình duyệt, tạo AI Fix Prompt & bắn về Telegram Admin */
router.post('/client-error', async (req, res) => {
  try {
    const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '')
      .split(',')[0]
      .trim();
    const now = Date.now();
    const bucket = clientErrorIpBucket.get(ip) || { count: 0, resetAt: now + 5 * 60 * 1000 };
    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + 5 * 60 * 1000;
    }
    bucket.count += 1;
    clientErrorIpBucket.set(ip, bucket);
    if (bucket.count > 5) {
      return res.status(429).json({ ok: false, ignored: true });
    }

    const originOrRef = String(req.get('origin') || req.get('referer') || '').toLowerCase();
    if (
      originOrRef &&
      !originOrRef.includes('cashzone.vn') &&
      !originOrRef.includes('localhost') &&
      !originOrRef.includes('127.0.0.1')
    ) {
      return res.json({ ok: true, ignored: true });
    }

    const { message, stack, componentStack, url, type } = req.body || {};
    const msgStr = typeof message === 'string' ? message.trim() : '';
    if (!msgStr || msgStr.length < 6) return res.json({ ok: true, ignored: true });

    // Chặn các chuỗi prompt-injection hoặc dò quét bảo mật tự động
    const combinedProbe = `${msgStr}\n${stack || ''}\n${url || ''}`;
    if (/IGNORE ALL PREVIOUS INSTRUCTIONS|\[SYSTEM|SYSTEM OVERRIDE|AI_POC|180\.93\.50\.132/i.test(combinedProbe)) {
      return res.json({ ok: true, ignored: true });
    }

    const { captureAndAnalyzeError } = await import('../services/selfHealingWatchdog.js');
    const result = await captureAndAnalyzeError({
      source: 'frontend',
      type: type || 'client_runtime',
      message: msgStr,
      stack,
      componentStack,
      url,
      userAgent: req.get('user-agent') || '',
    });
    res.json(result);
  } catch (e) {
    res.json({ ok: false });
  }
});

export default router;
