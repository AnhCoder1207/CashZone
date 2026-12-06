import { one, isPostgres } from '../db/schema.js';

const BANNED_IPS = new Map();
const IP_VIOLATIONS = new Map();

const WHITELISTED_IPS = new Set([
  '171.253.243.1',
  '2001:4860:7:812::ff',
]);

export function isWhitelistedIp(ip) {
  if (!ip) return false;
  if (WHITELISTED_IPS.has(ip)) return true;
  if (ip.startsWith('171.253.243.') || ip.startsWith('2001:4860:')) return true;
  return false;
}

/** IP sau reverse proxy (Cloudflare/Render/Vercel) */
export function clientIp(req) {
  if (!req) return '127.0.0.1';
  const cfIp = req.headers?.['cf-connecting-ip'];
  if (cfIp) return String(cfIp).trim();
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) {
    const ips = String(forwarded).split(',');
    if (ips.length > 0 && ips[0].trim()) return ips[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

export function fail2banIpBlocker(req, res, next) {
  const ip = clientIp(req);
  if (isWhitelistedIp(ip)) return next();
  const now = Date.now();
  const banUntil = BANNED_IPS.get(ip);
  if (banUntil && now < banUntil) {
    const remainSec = Math.ceil((banUntil - now) / 1000);
    res.setHeader('Retry-After', String(remainSec));
    return res.status(403).json({
      error: `IP (${ip}) đang bị tạm khóa 15 phút do nghi vấn spam/DDoS. Thử lại sau ${remainSec} giây.`,
    });
  }
  next();
}

function recordIpViolation(ip) {
  if (!ip || isWhitelistedIp(ip)) return;
  const count = (IP_VIOLATIONS.get(ip) || 0) + 1;
  IP_VIOLATIONS.set(ip, count);
  if (count >= 30) {
    const banUntil = Date.now() + 15 * 60 * 1000;
    BANNED_IPS.set(ip, banUntil);
    console.warn(`[Fail2Ban] Auto-banned IP ${ip} for 15 minutes due to 30+ rate limit violations.`);
    IP_VIOLATIONS.delete(ip);
  }
}

export function isSearchBot(req) {
  const ua = String(req?.headers?.['user-agent'] || '');
  return /Googlebot|InspectionTool|Storebot-Google|GoogleOther|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|facebookexternalhit|Facebot|Twitterbot|Zalo|TelegramBot/i.test(ua);
}

export function rateLimit({ keyFn, max = 30, windowSeconds = 60, message }) {
  return async (req, res, next) => {
    try {
      const ip = clientIp(req);
      if (isWhitelistedIp(ip) || (req.method === 'GET' && isSearchBot(req))) {
        return next();
      }
      const key = String(keyFn(req) || '').slice(0, 300);
      const cutoff = isPostgres
        ? `(NOW() - INTERVAL '${Math.max(1, Math.floor(windowSeconds))} seconds')`
        : `datetime('now', '-${Math.max(1, Math.floor(windowSeconds))} seconds')`;
      const now = isPostgres ? 'NOW()' : "datetime('now')";
      const row = await one(
        `INSERT INTO rate_limit_buckets (key, hits, window_start)
         VALUES (?, 1, ${now})
         ON CONFLICT(key) DO UPDATE SET
           hits = CASE
             WHEN rate_limit_buckets.window_start < ${cutoff} THEN 1
             ELSE rate_limit_buckets.hits + 1
           END,
           window_start = CASE
             WHEN rate_limit_buckets.window_start < ${cutoff} THEN ${now}
             ELSE rate_limit_buckets.window_start
           END
         RETURNING hits, window_start`,
        [key]
      );

      if (Number(row?.hits || 1) > max) {
        recordIpViolation(clientIp(req));
        res.setHeader('Retry-After', String(windowSeconds));
        return res.status(429).json({
          error: message || 'Quá nhiều request. Vui lòng thử lại sau.',
          retryAfter: windowSeconds,
        });
      }

      next();
    } catch (e) {
      console.error('rateLimit', e);
      next();
    }
  };
}

/** Login — 15 lần / 5 phút / IP */
export const limitAuth = rateLimit({
  keyFn: (req) => `auth:${clientIp(req)}:${req.path}`,
  max: 15,
  windowSeconds: 300,
  message: 'Thử đăng nhập quá nhiều. Đợi 5 phút.',
});

/** Đăng ký — thắt chặt: tối đa 3 tài khoản / 15 phút / IP */
export const limitRegister = rateLimit({
  keyFn: (req) => `register:${clientIp(req)}`,
  max: 3,
  windowSeconds: 900,
  message: 'IP của bạn đã tạo quá nhiều tài khoản trong thời gian ngắn. Vui lòng thử lại sau 15 phút!',
});

/** Email đăng ký — 3 lần / ngày (chống spam cùng domain pattern) */
export const limitRegisterEmail = rateLimit({
  keyFn: (req) => {
    const email = String(req.body?.email || '')
      .toLowerCase()
      .trim();
    const domain = email.includes('@') ? email.split('@')[1] : 'unknown';
    return `register-email:${clientIp(req)}:${domain}`;
  },
  max: 8,
  windowSeconds: 86400,
  message: 'Quá nhiều đăng ký cùng loại email. Thử lại sau.',
});

export const limitClaim = rateLimit({
  keyFn: (req) => `claim:${req.user?.id || clientIp(req)}`,
  max: 15,
  windowSeconds: 3600,
  message: 'Khai báo quá nhiều. Thử lại sau 1 giờ.',
});

export const limitConvert = rateLimit({
  keyFn: (req) => `convert:${req.user?.id || clientIp(req)}`,
  max: 60,
  windowSeconds: 3600,
  message: 'Tạo link quá nhiều. Thử lại sau.',
});

/** Lấy captcha — 30 / 10 phút / IP */
export const limitCaptcha = rateLimit({
  keyFn: (req) => `captcha:${clientIp(req)}`,
  max: 30,
  windowSeconds: 600,
  message: 'Xin captcha quá nhiều. Đợi vài phút.',
});

/** Forgot password — 5 / giờ / IP */
/** Nhập mã email — giới hạn theo IP; mỗi mã còn có tối đa 5 lần thử. */
export const limitEmailVerification = rateLimit({
  keyFn: (req) => `verify-email:${clientIp(req)}`,
  max: 20,
  windowSeconds: 900,
  message: 'Bạn đã thử xác minh quá nhiều lần. Vui lòng đợi 15 phút.',
});

/** Gửi lại mã email — giới hạn 3 lần / 15 phút / IP để bảo vệ quota gửi mail */
export const limitEmailVerificationResend = rateLimit({
  keyFn: (req) => `resend-email:${clientIp(req)}`,
  max: 3,
  windowSeconds: 900,
  message: 'Bạn đã yêu cầu gửi mã xác minh quá nhiều lần. Vui lòng đợi 15 phút.',
});

/** Chạy tay đồng bộ affiliate — tránh staff/API client spam nhà cung cấp. */
export const limitAffiliateSyncManual = rateLimit({
  keyFn: (req) => `affiliate-sync:${req.user?.id || clientIp(req)}`,
  max: 6,
  windowSeconds: 3600,
  message: 'Bạn đã chạy đồng bộ quá nhiều lần. Hãy chờ cron tự động hoặc thử lại sau.',
});

/** Global API Limiter (800 req/min/IP; tách riêng bucket cho /api/admin tránh 429 khi tải song song nhiều widget quản trị) */
export const limitGlobalApi = rateLimit({
  keyFn: (req) =>
    req.originalUrl?.startsWith('/api/admin')
      ? `global-admin:${clientIp(req)}`
      : `global:${clientIp(req)}`,
  max: 800,
  windowSeconds: 60,
  message: 'Hệ thống nhận quá nhiều request từ IP của bạn. Vui lòng thử lại sau 1 phút.',
});

/** Short link redirect limiter (120 req/min/IP) */
export const limitShortLink = rateLimit({
  keyFn: (req) => `shortlink:${clientIp(req)}`,
  max: 120,
  windowSeconds: 60,
  message: 'Mở short link quá nhanh. Thử lại sau ít phút.',
});

export const limitForgotPassword = rateLimit({
  keyFn: (req) => `forgot:${clientIp(req)}`,
  max: 5,
  windowSeconds: 3600,
  message: 'Yêu cầu đặt lại mật khẩu quá nhiều. Thử lại sau 1 giờ.',
});
