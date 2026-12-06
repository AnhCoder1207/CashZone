import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import cron from 'node-cron';
import { fileURLToPath } from 'url';
import { initSentry, setupSentryExpress, captureException } from './sentry.js';
import { initDb, reloadSettings, one, many, run, isPostgres, getSetting } from './db/schema.js';
import authRoutes from './routes/auth.js';
import linkRoutes from './routes/links.js';
import walletRoutes from './routes/wallet.js';
import claimRoutes from './routes/claims.js';
import adminRoutes from './routes/admin.js';
import blogRoutes from './routes/blog.js';
import notifRoutes from './routes/notifications.js';
import publicRoutes from './routes/public.js';
import extensionRoutes from './routes/extension.js';
import zaloRoutes from './routes/zalo.js';
import telegramRoutes from './routes/telegram.js';
import facebookRoutes from './routes/facebook.js';
import voucherRoutes from './routes/vouchers.js';
import dealsRoutes from './routes/deals.js';
import highlandsRoutes from './routes/highlands.js';
import googleAuthRoutes from './routes/googleAuth.js';
import gamificationRoutes from './routes/gamification.js';
import aiAssistantRoutes from './routes/aiAssistant.js';
import seoRoutes, { createSpaSeoHandler } from './routes/seo.js';
import { isFacebookBotEnabled } from './services/facebook.js';
import { describeAffiliateSetup } from './services/affiliate.js';
import { buildOutboundUrl } from './services/affiliate.js';
import { describeTikTokSetup } from './services/tiktok.js';
import { releaseHeldOrders } from './services/wallet.js';
import { syncCamlinkConversions } from './services/camlinkSync.js';
import { syncShopeeDirectConversions } from './services/shopeeDirectSync.js';
import { isShopeeDirectCookieEnabled, isShopeeDirectCookieConfigured } from './services/shopeeDirectCookie.js';
import { syncShopeeConversions, describeAddLiveTagSync } from './services/addLiveTagSync.js';
import { syncAccessTradeConversions } from './services/accesstradeSync.js';
import { getShopeeVoucherFeed, describeShopeeVoucherFeed } from './services/shopeeVoucherFeed.js';
import { syncDeals } from './services/dealSync.js';
import { syncHighlandsVouchersFromGoogleSheet } from './services/highlandsSync.js';
import { isZaloEnabled } from './services/zalo.js';
import { isTelegramBotEnabled } from './services/telegram.js';
import { startTelegramPolling } from './services/telegramBot.js';
import {
  startZcaPersonal,
  isZcaEnabled,
  isZcaOnline,
} from './services/zcaPersonal.js';
import { assertSecurityConfig } from './utils/auth.js';
import {
  isAllowedAffiliateRedirect,
  timingSafeEqualString,
} from './utils/security.js';
import { getBrandMetadata } from './utils/brandConfig.js';

initSentry();
assertSecurityConfig();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const app = express();
const PORT = process.env.PORT || 4000;

import helmet from 'helmet';
import { fail2banIpBlocker, limitGlobalApi, limitShortLink } from './middleware/rateLimit.js';

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use('/brands', express.static(path.join(__dirname, '../public/brands')));
app.use('/blog_covers', express.static(path.join(__dirname, '../public/blog_covers')));

// Bật nén HTTP Gzip / Brotli giảm 70% dung lượng truyền qua mạng
app.use(compression());

// Fail2ban IP blocker & Reverse proxy
app.use(fail2banIpBlocker);
app.set('trust proxy', 1);
app.disable('x-powered-by');

await initDb();

function corsOrigins() {
  const values = [
    process.env.SITE_URL,
    getSetting('site_url', ''),
    'https://cashzone.vn',
    'https://www.cashzone.vn',
    'https://pxviet.com',
    'https://www.pxviet.com',
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4000',
    'http://127.0.0.1:4000',
  ];
  return new Set(values.map((v) => String(v || '').replace(/\/$/, '')).filter(Boolean));
}

const allowedCorsOrigins = corsOrigins();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = String(origin).replace(/\/$/, '');
      const allowedPreview =
        process.env.ALLOW_VERCEL_PREVIEWS === '1' &&
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized);
      callback(null, allowedCorsOrigins.has(normalized) || allowedPreview);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'X-Cron-Secret',
      'x-device-id',
      'X-Device-Id',
      'x-auth-token',
      'X-Auth-Token',
      'x-app-mode',
      'X-App-Mode',
    ],
    maxAge: 86400,
  })
);

app.use((_req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    );
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()'
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://www.googleadservices.com https://*.googleadservices.com https://*.doubleclick.net https://tagassistant.google.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://tagassistant.google.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https:",
      "media-src 'self' https:",
      "connect-src 'self' https://cloudflareinsights.com https://*.cloudflareinsights.com https://api.cashzone.vn https://api.pxviet.com https://*.ingest.sentry.io https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googleadservices.com https://*.googleadservices.com https://*.doubleclick.net https://www.google.com https://*.google.com https://www.google.com.vn https://*.google.com.vn",
      'frame-src https://www.youtube.com https://youtube.com https://www.googletagmanager.com https://*.doubleclick.net',
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join('; ')
  );
  next();
});

app.use(
  express.json({
    limit: '2mb',
    verify(req, _res, buffer) {
      if (
        req.originalUrl?.startsWith('/api/facebook/webhook') ||
        req.originalUrl?.startsWith('/api/public/riohub-postback') ||
        req.originalUrl?.startsWith('/api/public/accesstrade-postback')
      ) {
        req.rawBody = Buffer.from(buffer);
      }
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: 'shopee_an_redir_tiktok_accesstrade',
    site: 'CashZone Cashback',
    database: isPostgres ? 'supabase_postgres' : 'sqlite_local',
    features: [
      'an_redir',
      'tiktok_accesstrade_v2',
      'claim',
      'hold',
      'fraud',
      'telegram',
      'vietqr',
      'import_csv',
      'shopee_addlivetag_sync',
      'shopee_voucher_feed',
      'blog',
      'multi_platform',
      'rate_limit',
      'telegram_bot',
      'zalo_personal_zca',
      'facebook_messenger',
      'supabase',
    ],
    zaloBot: isZaloEnabled(),
    zaloPersonal: isZcaEnabled(),
    zaloPersonalOnline: isZcaOnline(),
    telegramBot: isTelegramBotEnabled(),
    facebookBot: isFacebookBotEnabled(),
    affiliateConfigured: Boolean(describeAffiliateSetup().hasAffiliateId),
    tiktokConfigured: Boolean(describeTikTokSetup().configured),
    shopeeDirectCookieConfigured: isShopeeDirectCookieConfigured(),
    shopeeDirectCookieEnabled: isShopeeDirectCookieEnabled(),
    shopeeSyncConfigured: describeAddLiveTagSync().configured,
    shopeeSyncEnabled: describeAddLiveTagSync().enabled,
    voucherFeedConfigured: describeShopeeVoucherFeed().configured,
    voucherFeedEnabled: describeShopeeVoucherFeed().enabled,
  });
});

/** Keep-alive nhẹ cho Render free (tránh sleep ~15 phút không traffic) */
app.get('/api/ping', (_req, res) => {
  res.status(200).json({
    ok: true,
    t: Date.now(),
    engine: isPostgres ? 'postgres' : 'sqlite',
  });
});

let maintenancePromise = null;

async function runMaintenanceJobs(triggerSource) {
  if (maintenancePromise) {
    return { skipped: true, reason: 'already_running' };
  }
  maintenancePromise = (async () => {
    let shopeeSync = null;
    let shopeeSyncError = null;

    // 1. Tự động đồng bộ và đối soát đơn hàng trực tiếp bằng Cookie Sộp Pe -> Dự phòng qua AddLiveTag khi Cookie die
    try {
      shopeeSync = await syncCamlinkConversions();
    } catch (e) {
      shopeeSyncError = e.message || 'Không đồng bộ được Sộp Pe từ Cookie';
      console.error('[shopee-cookie-sync]', shopeeSyncError);
      if (describeAddLiveTagSync().enabled) {
        try {
          shopeeSync = await syncShopeeConversions({ triggerSource: `${triggerSource}_fallback_addlivetag` });
          shopeeSyncError = null;
          console.log('[addlivetag-fallback-sync] Đã tự động đồng bộ đơn Sộp Pe qua AddLiveTag khi Cookie Sộp Pe hết hạn.');
        } catch (fallbackErr) {
          console.error('[addlivetag-fallback-sync]', fallbackErr.message);
          captureException(fallbackErr);
        }
      } else {
        captureException(e);
      }
    }

    let hold = null;
    let holdError = null;
    if (shopeeSync?.reason !== 'already_running') {
      try {
        hold = await releaseHeldOrders();
      } catch (e) {
        holdError = e.message || 'KhÃ´ng thá»ƒ nháº£ hold';
        console.error('[hold]', holdError);
        captureException(e);
      }
    }
    let voucherFeed = null;
    let voucherFeedError = null;
    try {
      voucherFeed = await getShopeeVoucherFeed({ force: true });
      if (voucherFeed.warning && !voucherFeed.vouchers.length) {
        voucherFeedError = voucherFeed.warning;
      }
    } catch (e) {
      voucherFeedError = e.message || 'KhÃ´ng thá»ƒ cáº­p nháº­t voucher Sộp Pe';
      console.error('[shopee-voucher-feed]', voucherFeedError);
      captureException(e);
    }
    
    let atSync = null;
    let atSyncError = null;
    try {
      atSync = await syncAccessTradeConversions({ sinceDays: 7 });
    } catch (e) {
      atSyncError = e.message || 'Không đồng bộ được AccessTrade';
      console.error('[at-sync]', atSyncError);
      captureException(e);
    }

    let tiktokSync = null;
    let tiktokSyncError = null;
    try {
      const { syncRioHubOrders } = await import('./services/riohub.js');
      tiktokSync = await syncRioHubOrders({ sinceDays: 30, limit: 200 });
    } catch (e) {
      tiktokSyncError = e.message || 'Không đồng bộ được TikTok RioHub';
      console.error('[riohub-sync]', tiktokSyncError);
      captureException(e);
    }

    try {
      const { backfillOrdersProductLinks } = await import('./services/blogProductMatcher.js');
      await backfillOrdersProductLinks();
    } catch {
      // ignore
    }

    try {
      const { sendScheduledReengagementPushes } = await import('./routes/notifications.js');
      await sendScheduledReengagementPushes();
    } catch {
      // ignore
    }

    return {
      skipped: false,
      shopeeSync,
      shopeeSyncError,
      hold,
      holdError,
      voucherFeed,
      voucherFeedError,
      atSync,
      atSyncError,
      tiktokSync,
      tiktokSyncError,
    };
  })();
  try {
    return await maintenancePromise;
  } finally {
    maintenancePromise = null;
  }
}

/**
 * Tick ngoÃ i (GitHub Actions / UptimeRobot / cron-job.org)
 * - LuÃ´n tráº£ 200 Ä‘á»ƒ giá»¯ instance warm
 * - Náº¿u header x-cron-secret Ä‘Ãºng â†’ Ä‘á»“ng bá»™ Sộp Pe rá»“i nháº£ hold
 */
app.all('/api/cron/tick', async (req, res) => {
  const secret = process.env.CRON_SECRET || '';
  const got = req.get('x-cron-secret') || '';
  let maintenance = null;
  if (secret && got && timingSafeEqualString(secret, got)) {
    maintenance = await runMaintenanceJobs('external_cron');
  }
  res.json({
    ok:
      !maintenance?.shopeeSyncError &&
      !maintenance?.holdError &&
      !maintenance?.voucherFeedError,
    t: Date.now(),
    shopeeSync: maintenance?.shopeeSync
      ? {
          skipped: Boolean(maintenance.shopeeSync.skipped),
          reason: maintenance.shopeeSync.reason || null,
          fetchedItems: maintenance.shopeeSync.fetchedItems || 0,
          fetchedOrders: maintenance.shopeeSync.fetchedOrders || 0,
          createdOrders: maintenance.shopeeSync.createdOrders || 0,
          updatedOrders: maintenance.shopeeSync.updatedOrders || 0,
          heldOrders: maintenance.shopeeSync.heldOrders || 0,
          cancelledOrders: maintenance.shopeeSync.cancelledOrders || 0,
          unmatchedOrders: maintenance.shopeeSync.unmatchedOrders || 0,
          conflicts: maintenance.shopeeSync.conflicts || 0,
        }
      : null,
    shopeeSyncError: maintenance?.shopeeSyncError || null,
    hold: maintenance?.hold
      ? {
          released: maintenance.hold.released,
          totalAmount: maintenance.hold.totalAmount,
        }
      : null,
    holdError: maintenance?.holdError || null,
    voucherFeed: maintenance?.voucherFeed
      ? {
          count: maintenance.voucherFeed.vouchers?.length || 0,
          fetchedAt: maintenance.voucherFeed.fetchedAt || null,
          stale: Boolean(maintenance.voucherFeed.stale),
          warning: maintenance.voucherFeed.warning || null,
        }
      : null,
    voucherFeedError: maintenance?.voucherFeedError || null,
  });
});

app.use('/api', limitGlobalApi);
app.use('/api/auth', authRoutes);
app.use('/api/links', linkRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/blog', blogRoutes);
app.use('/', seoRoutes);
app.use('/api/notifications', notifRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/extension', extensionRoutes);
app.use('/api/zalo', zaloRoutes);

app.use('/api/telegram', telegramRoutes);
app.use('/api/facebook', facebookRoutes);
app.use('/api/vouchers', voucherRoutes);
app.use('/api/deals', dealsRoutes);
app.use('/api/highlands', highlandsRoutes);
app.use('/api/auth/google', googleAuthRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/ai-assistant', aiAssistantRoutes);

// Serve uploaded avatars
const avatarDir = path.join(__dirname, '../data/avatars');
if (!fs.existsSync(avatarDir)) fs.mkdirSync(avatarDir, { recursive: true });
app.use('/api/avatars', express.static(avatarDir, { maxAge: '7d' }));

// Chuyển hướng 1st-party domain cho gói Sộp Pe VIP 3 tháng + Ghi nhận thuật toán Attribution
app.get(['/r/shopee-vip', '/api/r/shopee-vip'], async (req, res) => {
  try {
    const { recordCampaignEvent } = await import('./services/marketing.js');
    await recordCampaignEvent({ req, eventType: 'shopee_vip_click' });
  } catch {
    /* ignore tracking error */
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.redirect(302, 'https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE');
});

app.get(['/r/email-open.gif', '/api/r/email-open.gif'], async (req, res) => {
  try {
    const { recordCampaignEvent } = await import('./services/marketing.js');
    await recordCampaignEvent({ req, eventType: 'email_open' });
  } catch {
    /* ignore tracking error */
  }
  const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  res.setHeader('Content-Type', 'image/gif');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  return res.status(200).end(gif);
});

app.get('/r/outbound', async (req, res) => {
  try {
    const rawTarget = String(req.query.url || req.query.target || '');
    if (!rawTarget || !isAllowedAffiliateRedirect(rawTarget)) {
      return res.status(400).send('Link đích không hợp lệ');
    }

    res.setHeader('Cache-Control', 'no-store');
    if (req.query.interstitial !== '1') {
      return res.redirect(302, rawTarget);
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:;"
    );
    const safeTarget = rawTarget.replace(/"/g, '&quot;');

    const htmlString = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="refresh" content="1;url=${safeTarget}">
  <title>Đang mở Sộp Pe - CashZone.Vn</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: #090d16;
      color: #f8fafc;
      padding: 20px;
    }
    .card {
      background: radial-gradient(120% 120% at 50% 0%, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.8) 100%);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 28px;
      padding: 36px 28px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6), 0 0 40px rgba(16, 185, 129, 0.15);
      backdrop-filter: blur(20px);
      position: relative;
      overflow: hidden;
    }
    .card::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; height: 3px;
      background: linear-gradient(90deg, #10b981, #f59e0b, #ee4d2d);
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 9999px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 20px;
    }
    .logo-container {
      width: 72px;
      height: 72px;
      margin: 0 auto 20px;
      border-radius: 22px;
      background: rgba(238, 77, 45, 0.15);
      border: 1px solid rgba(238, 77, 45, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 10px 25px rgba(0,0,0,0.3);
    }
    h1 {
      font-size: 22px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 10px;
      letter-spacing: -0.02em;
    }
    p {
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 26px;
    }
    p b { color: #f1f5f9; }
    .btn-main {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: linear-gradient(135deg, #ee4d2d, #d03b1e);
      color: #ffffff;
      text-decoration: none;
      padding: 16px 24px;
      border-radius: 16px;
      font-weight: 700;
      font-size: 16px;
      width: 100%;
      box-shadow: 0 10px 25px rgba(238, 77, 45, 0.4);
      transition: all 0.2s;
    }
    .btn-main:hover {
      transform: translateY(-2px);
      box-shadow: 0 15px 30px rgba(238, 77, 45, 0.5);
    }
    .btn-main:active { transform: translateY(0); }
    .footer-links {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
    }
    .footer-links a {
      color: #64748b;
      text-decoration: none;
      font-size: 12px;
      font-weight: 600;
      transition: color 0.2s;
    }
    .footer-links a:hover { color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      Đang chuyển tiếp an toàn
    </div>

    <div class="logo-container">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#ee4d2d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
        <line x1="3" y1="6" x2="21" y2="6"/>
        <path d="M16 10a4 4 0 0 1-8 0"/>
      </svg>
    </div>

    <h1>Chuyển tiếp đến Sộp Pe</h1>
    <p>
      Hệ thống CashZone.Vn đang chuyển tới ứng dụng <b>Sộp Pe</b>. Vui lòng hoàn tất đơn hàng trên ứng dụng để nhận hoàn tiền!
    </p>

    <a id="targetBtn" href="${safeTarget}" class="btn-main">
      Mở ứng dụng Sộp Pe ngay
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
    </a>

    <div class="footer-links">
      <a href="/">Trang chủ CashZone.Vn</a>
      <span>•</span>
      <a href="/deals">Trang Săn Deal</a>
    </div>
  </div>

  <script>
    setTimeout(function() {
      window.location.href = "${safeTarget}";
    }, 200);
  </script>
</body>
</html>`;

    res.send(htmlString);
  } catch (e) {
    console.error(e);
    res.status(500).send('Lỗi redirect');
  }
});

const recentShortlinkClicks = new Map();
const BOT_UA_REGEX = /bot|crawler|spider|preview|facebookexternalhit|facebot|telegrambot|twitterbot|discordbot|whatsapp|zalopc|zalo|slurp|curl|wget|python-requests|headlesschrome/i;

app.get(['/r/:code', '/api/r/:code'], async (req, res) => {
  try {
    const code = String(req.params.code || '');
    if (!/^[a-z0-9_-]{3,30}$/i.test(code)) {
      return res.status(404).send('Link không tồn tại hoặc đã hết hạn');
    }
    const link = await one(
      'SELECT * FROM cashback_links WHERE short_code = ?',
      [code]
    );
    if (!link) return res.status(404).send('Link không tồn tại hoặc đã hết hạn');

    const ua = String(req.headers['user-agent'] || '');
    const isBot = BOT_UA_REGEX.test(ua);

    let target = link.affiliate_url;
    // Chỉ gọi buildOutboundUrl để nâng cấp an_redir khi bật shopee_convert_via_cookie === '1'
    if (
      !isBot &&
      getSetting('shopee_convert_via_cookie', '0') === '1' &&
      (link.platform || 'shopee') === 'shopee' &&
      (!target || target.includes('an_redir'))
    ) {
      try {
        target =
          (await buildOutboundUrl({
            productLink: link.original_url,
            originalUrl: link.original_url,
            shopId: link.shop_id,
            itemId: link.item_id,
            subId: link.sub_id,
          })) || link.affiliate_url;
        if (target && !target.includes('an_redir') && target !== link.affiliate_url) {
          await run('UPDATE cashback_links SET affiliate_url = ? WHERE id = ?', [target, link.id]);
        }
      } catch {
        target = link.affiliate_url;
      }
    }

    if (!isAllowedAffiliateRedirect(target)) {
      console.error('[redirect] blocked unsafe target', {
        linkId: link.id,
        platform: link.platform,
      });
      return res.status(400).send('Link đích không hợp lệ');
    }

    if (!isBot) {
      const clientIpStr = String(req.ip || req.socket.remoteAddress || '0.0.0.0');
      const dedupKey = `${link.id}:${clientIpStr}`;
      const nowMs = Date.now();
      const lastClickMs = recentShortlinkClicks.get(dedupKey) || 0;

      if (nowMs - lastClickMs > 5 * 60 * 1000) {
        recentShortlinkClicks.set(dedupKey, nowMs);
        if (recentShortlinkClicks.size > 5000) {
          const firstKey = recentShortlinkClicks.keys().next().value;
          if (firstKey) recentShortlinkClicks.delete(firstKey);
        }
        await run('UPDATE cashback_links SET clicks = clicks + 1 WHERE id = ?', [
          link.id,
        ]);
        await run(
          `INSERT INTO click_logs (link_id, user_id, short_code, platform, ip, user_agent)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            link.id,
            link.user_id,
            link.short_code,
            link.platform || 'shopee',
            clientIpStr,
            ua.slice(0, 300),
          ]
        );
      }
    }

    res.setHeader('Cache-Control', 'no-store');
    if (req.query.track === '1') {
      return res.status(204).end();
    }
    if (!isBot && req.query.interstitial !== '1') {
      return res.redirect(302, target);
    }
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:;"
    );
    
    // Trang Trung Gian (Interstitial) tuân thủ luật Affiliate của từng sàn đối tác
    const plat = (link.platform || 'shopee').toLowerCase();
    const brand = getBrandMetadata(plat);
    const safeTarget = target.replace(/"/g, '&quot;');
    const logoPath = brand.logoUrl || brand.logoCdn;
    const isHighlands = plat === 'highlands';
    const brandLogoHtml = logoPath
      ? `<img src="${logoPath}" alt="${brand.name}" style="width: 100%; height: 100%; object-fit: ${isHighlands ? 'cover' : 'contain'}; border-radius: 18px; ${isHighlands ? 'transform: scale(1.35);' : ''}" />`
      : `<span style="font-size: 38px;">${brand.iconEmoji}</span>`;
    
    const htmlString = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="refresh" content="1;url=${safeTarget}">
  <title>Đang mở ${brand.name} - CashZone.Vn</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: #090d16;
      color: #f8fafc;
      padding: 20px;
    }
    .card {
      background: radial-gradient(120% 120% at 50% 0%, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.8) 100%);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 28px;
      padding: 36px 28px;
      max-width: 440px;
      width: 100%;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6), 0 0 40px rgba(139, 92, 246, 0.1);
      backdrop-filter: blur(20px);
      position: relative;
      overflow: hidden;
    }
    .card::before {
      content: '';
      position: absolute;
      top: 0; left: 0; right: 0; height: 4px;
      background: ${brand.bgGradient};
    }
    .progress-bar-wrap {
      width: 100%;
      height: 4px;
      background: rgba(255,255,255,0.1);
      border-radius: 99px;
      margin-bottom: 20px;
      overflow: hidden;
    }
    .progress-bar-fill {
      height: 100%;
      width: 0%;
      background: ${brand.bgGradient};
      border-radius: 99px;
      transition: width 2.2s linear;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 9999px;
      background: rgba(16, 185, 129, 0.15);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #34d399;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      margin-bottom: 20px;
    }
    .logo-container {
      width: 80px;
      height: 80px;
      margin: 0 auto 20px;
      border-radius: 24px;
      background: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 12px 30px rgba(0,0,0,0.4);
      padding: 4px;
      overflow: hidden;
    }
    h1 {
      font-size: 22px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 10px;
      letter-spacing: -0.02em;
    }
    p {
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 20px;
    }
    p b { color: #f1f5f9; }
    .countdown-text {
      font-size: 13px;
      font-weight: 700;
      color: #38bdf8;
      margin-bottom: 18px;
    }
    .btn-main {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: ${brand.bgGradient};
      color: #ffffff;
      text-decoration: none;
      padding: 16px 24px;
      border-radius: 16px;
      font-weight: 700;
      font-size: 16px;
      width: 100%;
      box-shadow: 0 10px 25px rgba(0,0,0,0.3);
      transition: all 0.2s;
    }
    .btn-main:hover {
      transform: translateY(-2px);
      filter: brightness(1.1);
      box-shadow: 0 15px 30px rgba(0,0,0,0.5);
    }
    .btn-main:active { transform: translateY(0); }
    .footer-links {
      margin-top: 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }
    .footer-links a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 13px 18px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #e2e8f0;
      text-decoration: none;
      font-size: 13px;
      font-weight: 700;
      transition: all 0.2s;
      flex: 1;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
    }
    .footer-links a:hover {
      background: rgba(255, 255, 255, 0.15);
      border-color: rgba(255, 255, 255, 0.3);
      color: #ffffff;
      transform: translateY(-1px);
    }
    .footer-links a:active { transform: translateY(0); }
  </style>
</head>
<body>
  <div class="card">
    <div class="progress-bar-wrap">
      <div id="pFill" class="progress-bar-fill"></div>
    </div>

    <div class="badge">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      Đã ghi nhận mã đối soát
    </div>

    <div class="logo-container">
      ${brandLogoHtml}
    </div>

    <h1>${brand.redirectTitle}</h1>
    <p>
      Hệ thống CashZone.Vn đang kết nối với <b>${brand.name}</b>. Vui lòng hoàn tất đơn hàng trên ứng dụng để nhận tiền hoàn vào ví!
    </p>

    <div class="countdown-text">
      Tự động chuyển tiếp sau <b id="sec">1</b> giây...
    </div>

    <a id="targetBtn" href="${safeTarget}" class="btn-main">
      ⚡️ ${brand.btnText}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
    </a>

    <div class="footer-links">
      <a href="/">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
        Trang chủ
      </a>
      <a href="/guide?platform=${plat}" target="_blank">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        Hướng dẫn ${brand.name}
      </a>
    </div>
  </div>

  <script>
    setTimeout(function() {
      var p = document.getElementById('pFill');
      if (p) p.style.width = '100%';
    }, 30);

    setTimeout(function() {
      var el = document.getElementById('sec');
      if (el) el.innerText = '0';
      window.location.replace("${safeTarget}");
    }, 650);
  </script>
</body>
</html>`;

    res.send(htmlString);
  } catch (e) {
    console.error(e);
    res.status(500).send('Lỗi redirect');
  }
});

const dist = path.join(__dirname, '../../frontend/dist');
app.use(
  express.static(dist, {
    index: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.mobileconfig')) {
        res.setHeader('Content-Type', 'application/x-apple-aspen-config');
        res.setHeader('Cache-Control', 'no-store');
      } else if (filePath.endsWith('.apk')) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', 'attachment; filename="CashZone-v2.5.4.apk"');
        res.setHeader('Cache-Control', 'no-store');
      } else if (filePath.endsWith('.ipa')) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', 'attachment; filename="CashZone-iOS-v2.5.4.ipa"');
        res.setHeader('Cache-Control', 'no-store');
      }
    },
  })
);
app.get(/^(?!\/api).*/, createSpaSeoHandler(dist));

setupSentryExpress(app);

app.use((err, _req, res, _next) => {
  console.error(err);
  captureException(err);
  res.status(500).json({ error: 'Lá»—i mÃ¡y chá»§' });
});

const backgroundJobsEnabled =
  process.env.DISABLE_BACKGROUND_JOBS !== '1';

if (backgroundJobsEnabled) {
  cron.schedule('*/10 * * * *', () => {
    runMaintenanceJobs('cron')
      .then((result) => {
        if (result.shopeeSync && !result.shopeeSync.skipped) {
          console.log(
            `[shopee-sync] fetched=${result.shopeeSync.fetchedOrders || 0} created=${result.shopeeSync.createdOrders || 0} updated=${result.shopeeSync.updatedOrders || 0}`
          );
        }
        if (result.hold?.released > 0) {
          console.log(
            `[hold] released ${result.hold.released} orders, ${result.hold.totalAmount}Ä‘`
          );
        }
      })
      .catch((e) => console.error('[maintenance] cron error', e.message));
  });

  // Tự động kéo deals mỗi 4 tiếng
  cron.schedule('0 */4 * * *', () => {
    syncDeals().catch((e) => console.error('[deal-sync] cron error', e.message));
  });

  // Tự động kéo Voucher Highlands Coffee từ Google Sheet mỗi 6 tiếng
  cron.schedule('0 */6 * * *', () => {
    syncHighlandsVouchersFromGoogleSheet().catch((e) =>
      console.error('[highlands-sync] cron error', e.message)
    );
  });

  setTimeout(() => {
    runMaintenanceJobs('startup').catch(() => {});
    syncDeals().catch(() => {});
    syncHighlandsVouchersFromGoogleSheet().catch(() => {});
  }, 3000);

  // Nhắc điểm danh Telegram mỗi 8h sáng (Asia/Ho_Chi_Minh)
  cron.schedule('0 1 * * *', async () => {
    // 8h sáng UTC+7 = 1h UTC
    try {
      const { sendTelegramTo, isTelegramBotEnabled } = await import('./services/telegram.js');
      const { getSiteUrl } = await import('./utils/urls.js');
      if (!isTelegramBotEnabled()) return;

      const today = new Date().toISOString().slice(0, 10);
      const site = getSiteUrl();
      // Lấy danh sách user có Telegram nhưng chưa điểm danh hôm nay (tối đa 500 người)
      const pendingUsers = await many(`
        SELECT u.telegram_id 
        FROM users u
        WHERE u.telegram_id IS NOT NULL AND u.telegram_id != ''
          AND u.status != 'banned'
          AND NOT EXISTS (
            SELECT 1 FROM checkin_logs cl 
            WHERE cl.user_id = u.id AND cl.date = ?
          )
        LIMIT 500
      `, [today]);

      const msg = `⏰ <b>Nhắc nhở điểm danh!</b>\n\n📅 Hôm nay <b>${today}</b> bạn chưa điểm danh!\n💰 Vào web điểm danh ngay để nhận tiền thưởng & duy trì chuỗi Streak 🔥!\n\n👉 <a href="${site}">Bấm vào đây để Điểm danh ngay</a>`;

      let sent = 0;
      for (const u of pendingUsers) {
        try {
          await sendTelegramTo(u.telegram_id, msg, { parse_mode: 'HTML', disable_web_page_preview: true });
          sent++;
          // Tránh spam Telegram API - delay 100ms/message
          await new Promise(r => setTimeout(r, 100));
        } catch {}
      }
      if (sent > 0) console.log(`[checkin-cron] Đã gửi nhắc điểm danh cho ${sent} user`);
    } catch (e) {
      console.error('[checkin-cron] Lỗi:', e.message);
    }
  });

  // Tự động tìm chủ đề HOT & xuất bản 1 bài viết Blog chuẩn SEO mỗi 7h sáng
  cron.schedule('0 0 * * *', async () => {
    // 7h sáng VN (UTC+7) = 0h UTC
    try {
      const { publishDailyHotTopic } = await import('./services/autoBlogPublisher.js');
      await publishDailyHotTopic();
    } catch (e) {
      console.error('[auto-blog-cron] Lỗi tự động xuất bản blog:', e.message);
    }
  });

  // Tự động đồng bộ bài viết mới cào từ AutoBlog sang CashZone mỗi 2 phút
  cron.schedule('*/2 * * * *', async () => {
    try {
      const { syncPostsFromAutoBlog } = await import('./services/autoblogBridge.js');
      const res = await syncPostsFromAutoBlog({ limit: 15, forceUpdate: false });
      if (res?.inserted > 0) {
        console.log(`[autoblog-sync] Đã tự động đồng bộ ${res.inserted} bài viết mới từ AutoBlog.`);
      }
    } catch (e) {
      // Bỏ qua nếu AutoBlog đang khởi động lại
    }
  });

  // Tự động sao lưu Code + Database (SQL Diff + Snapshot) lên GitHub mỗi 24 tiếng (1 lần/ngày lúc 03:00 sáng VN)
  cron.schedule('0 20 * * *', async () => {
    try {
      const { runGitHubAutoBackup } = await import('./services/githubBackupService.js');
      const res = await runGitHubAutoBackup({ reason: 'auto_cron_24h', notifyTelegram: true });
      if (res?.ok) {
        console.log(`[github-backup-cron] ✅ Đã tự động sao lưu 24h/lần lên GitHub (#${res.stats?.commitHash})`);
      }
    } catch (e) {
      console.error('[github-backup-cron] Lỗi:', e.message);
    }
  });

  // Ưu tiên nhắc Admin duyệt lệnh rút tiền của User mỗi 30 phút (nếu còn đơn pending chưa chuyển khoản để tránh bị trôi tin nhắn)
  cron.schedule('*/30 * * * *', async () => {
    try {
      const { notifyPendingWithdrawalsReminder } = await import('./services/telegram.js');
      const res = await notifyPendingWithdrawalsReminder();
      if (res?.ok && res?.count > 0) {
        console.log(`[withdraw-reminder-cron] 🔔 Đã gửi nhắc nhở ${res.count} lệnh rút tiền chờ xử lý (${res.totalPendingAmount}đ)`);
      }
    } catch (e) {
      console.error('[withdraw-reminder-cron] Lỗi nhắc rút tiền:', e.message);
    }
  });

  // Auto Ledger Guard: Tự động đối soát cân bằng Ví (held/pending/balance) hàng đêm lúc 02:15 sáng & cảnh báo nếu có bất thường
  cron.schedule('15 2 * * *', async () => {
    try {
      const { runWalletLedgerAudit } = await import('./services/ledgerAuditor.js');
      const audit = await runWalletLedgerAudit({ autoHeal: true, notifyTelegram: true });
      console.log(`[auto-ledger-guard] Đã kiểm toán ${audit.usersChecked} ví (lệch: ${audit.anomalyCount}, tự sửa: ${audit.healedCount})`);
    } catch (e) {
      console.error('[auto-ledger-guard] Lỗi:', e.message);
    }
  });

  // Kiểm tra sức khỏe Cookie Sộp Pe định kỳ mỗi 2 tiếng để cảnh báo sớm lên Telegram ngay khi hết phiên
  cron.schedule('5 */2 * * *', async () => {
    try {
      const { isShopeeDirectCookieConfigured, checkShopeeCookieHealth, alertCookieExpiredViaTelegram } =
        await import('./services/shopeeDirectCookie.js');
      if (isShopeeDirectCookieConfigured()) {
        const health = await checkShopeeCookieHealth();
        if (health?.status === 'EXPIRED' || health?.valid === false) {
          await alertCookieExpiredViaTelegram(health?.message || 'Phiên đăng nhập Sộp Pe Affiliate đã hết hạn');
        }
      }
    } catch (e) {
      console.error('[shopee-cookie-health-cron] Lỗi:', e.message);
    }
  });

  // Self-Healing Watchdog: Kiểm tra sức khỏe toàn hệ thống mỗi 60 giây & tự động khởi động lại nếu dịch vụ treo
  cron.schedule('* * * * *', async () => {
    try {
      const { runSelfHealingWatchdogTick } = await import('./services/selfHealingWatchdog.js');
      await runSelfHealingWatchdogTick();
    } catch (e) {
      console.error('[self-healing-watchdog] Lỗi:', e.message);
    }
  });

  // Bắt toàn bộ lỗi Backend chưa xử lý để không làm sập tiến trình Node.js và gửi thẳng AI Fix Prompt về Telegram
  process.on('uncaughtException', (err) => {
    console.error('[uncaughtException]', err);
    if (err?.code === 'EADDRINUSE') {
      console.error(`[server] Port ${PORT} đang bận (EADDRINUSE), thoát để PM2 khởi động lại sạch...`);
      setTimeout(() => process.exit(1), 1000);
      return;
    }
    import('./services/selfHealingWatchdog.js')
      .then((m) =>
        m.captureAndAnalyzeError({
          source: 'backend',
          type: 'uncaughtException',
          message: err?.message || String(err),
          stack: err?.stack || '',
          url: 'cashzone-backend (Node.js)',
        })
      )
      .catch(() => {});
  });

  process.on('unhandledRejection', (reason) => {
    const msg = reason?.message || String(reason || '');
    if (/AccessTrade API HTTP Error 403/i.test(msg)) return;
    console.error('[unhandledRejection]', reason);
    import('./services/selfHealingWatchdog.js')
      .then((m) =>
        m.captureAndAnalyzeError({
          source: 'backend',
          type: 'unhandledRejection',
          message: msg,
          stack: reason?.stack || '',
          url: 'cashzone-backend (Promise)',
        })
      )
      .catch(() => {});
  });
}

export const server = app.listen(PORT, () => {
  const setup = describeAffiliateSetup();
  console.log(`\n🚀 CashZone API: http://localhost:${PORT}`);
  console.log(
    `ðŸ”— Affiliate ID: ${setup.affiliateId || 'CHÆ¯A SET'} | redirect: ${setup.mode}`
  );
  console.log(
    `ðŸŽµ TikTok AccessTrade: ${
      describeTikTokSetup().configured ? 'ÄÃƒ Cáº¤U HÃŒNH' : 'CHÆ¯A Cáº¤U HÃŒNH'
    }`
  );
  const shopeeSync = describeAddLiveTagSync();
  console.log(
    `ðŸ”„ Sộp Pe AddLiveTag sync: ${
      shopeeSync.enabled
        ? 'Báº¬T (10 phÃºt)'
        : shopeeSync.configured
          ? 'Táº®T'
          : 'CHÆ¯A Cáº¤U HÃŒNH'
    }`
  );
  console.log(
    `ðŸ’¬ Telegram: ${isTelegramBotEnabled() ? 'Báº¬T' : 'Táº®T'} | Zalo OA: ${
      isZaloEnabled() ? 'Báº¬T' : 'Táº®T'
    } | Zalo personal(zca): ${isZcaEnabled() ? 'Báº¬T' : 'Táº®T'}${
      isZcaOnline() ? ' ONLINE' : ''
    }`
  );
  console.log(`â° Cron báº£o trÃ¬: má»—i 10 phÃºt\n`);

  if (backgroundJobsEnabled) {
    setTimeout(() => {
      try {
        import('./services/telegramBot.js').then((m) =>
          m.applyTelegramModeFromSettings()
        ).catch((e) =>
          console.error('[tg] startup applyTelegramMode error:', e.message)
        );
      } catch (e) {
        console.error('[tg] start poll', e.message);
      }
    }, 1500);

    setTimeout(() => {
      startZcaPersonal().catch((e) =>
        console.error('[zca] start', e.message)
      );
    }, 2500);
    setTimeout(() => {
      import('./services/blogSeeder.js')
        .then((m) => m.seedBlogPostsIfEmpty())
        .catch((e) => console.error('[blogSeeder] Startup error:', e.message));
    }, 2000);
  }
});

