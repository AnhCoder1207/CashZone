import crypto from 'crypto';
import { Router } from 'express';
import { getSetting, one } from '../db/schema.js';
import { verifyToken } from '../utils/auth.js';
import { isStaffRole } from '../services/rbac.js';
import { getPendingTask, resolveTask } from '../services/tiktokQueue.js';

const router = Router();

function safeEqual(a, b) {
  const s1 = String(a || '');
  const s2 = String(b || '');
  if (!s1 || !s2) return false;
  const b1 = Buffer.from(s1, 'utf8');
  const b2 = Buffer.from(s2, 'utf8');
  if (b1.length !== b2.length) return false;
  return crypto.timingSafeEqual(b1, b2);
}

// Middleware CORS cho Chrome Extension của Admin
router.use((req, res, next) => {
  const origin = req.headers.origin || '';
  if (
    origin.startsWith('chrome-extension://') ||
    origin === 'https://cashzone.vn' ||
    origin === 'https://www.cashzone.vn' ||
    origin === 'https://affiliate.shopee.vn' ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Bắt buộc xác thực Admin / Extension API Key / Localhost trực tiếp (chống mạo danh từ Internet)
router.use(async (req, res, next) => {
  try {
    // 1. Cho phép kết nối trực tiếp nội bộ trên máy chủ (không qua proxy Internet Cloudflare/Nginx)
    const remoteAddr = req.socket?.remoteAddress || '';
    const isDirectLoopback =
      ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddr) &&
      !req.headers['cf-connecting-ip'] &&
      !req.headers['x-forwarded-for'];
    if (isDirectLoopback) {
      return next();
    }

    // 2. Xác thực qua x-api-key (nếu cấu hình extension_api_key)
    const extKey = String(
      getSetting('extension_api_key', process.env.EXTENSION_API_KEY || '')
    ).trim();
    const headerKey = String(req.get('x-api-key') || '').trim();
    if (extKey && headerKey && safeEqual(headerKey, extKey)) {
      return next();
    }

    // 3. Xác thực qua JWT Admin (Bearer header hoặc cookie đăng nhập CashZone)
    let token = '';
    const authHeader = req.get('authorization') || '';
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.headers.cookie) {
      const m = req.headers.cookie.match(/(?:^|;\s*)(?:cz_token|token)=([^;]+)/);
      if (m) token = decodeURIComponent(m[1]);
    }
    if (token) {
      const decoded = verifyToken(token);
      if (decoded?.id) {
        const u = await one('SELECT id, role, status, auth_version FROM users WHERE id = ?', [decoded.id]);
        if (
          u &&
          u.status !== 'banned' &&
          isStaffRole(u.role) &&
          Number(decoded.ver || 0) === Number(u.auth_version || 0)
        ) {
          req.user = u;
          return next();
        }
      }
    }

    const ip = String(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || remoteAddr).split(',')[0].trim();
    console.warn(`[security] Blocked unauthorized /api/extension${req.path} from IP ${ip}`);
    return res.status(401).json({ error: 'Unauthorized extension request' });
  } catch {
    return res.status(401).json({ error: 'Unauthorized extension request' });
  }
});

// Endpoint cho Chrome Extension hỏi xem có việc không (Polling mỗi 2s)
router.get('/tasks', (req, res) => {
  const task = getPendingTask();
  if (task) {
    res.json({ task });
  } else {
    res.json({ task: null });
  }
});

// Endpoint cho Chrome Extension trả kết quả task
router.post('/tasks/:id/result', (req, res) => {
  const { id } = req.params;
  const { affiliateUrl, error } = req.body;
  
  const success = resolveTask(id, { affiliateUrl, error });
  if (success) {
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Task not found or expired' });
  }
});

// Endpoint cho Chrome Extension tự động đồng bộ Cookie Sộp Pe Affiliate
router.post('/shopee-cookie/sync', async (req, res) => {
  try {
    const { cookie } = req.body || {};
    if (!cookie || typeof cookie !== 'string' || cookie.length < 20) {
      return res.status(400).json({ error: 'Cookie không hợp lệ hoặc quá ngắn' });
    }

    const { setSetting } = await import('../db/schema.js');
    const { checkShopeeCookieHealth, parseShopeeCookieInput } = await import('../services/shopeeDirectCookie.js');

    let cookieHeader = cookie.trim();
    try {
      cookieHeader = parseShopeeCookieInput(cookieHeader).cookieHeader;
    } catch {
      /* keep raw if already flat */
    }

    await setSetting('shopee_direct_cookie', cookieHeader);
    await setSetting('shopee_direct_cookie_enabled', '1');
    await setSetting('shopee_cookie_status', 'ACTIVE');
    await setSetting('shopee_cookie_last_refreshed_at', new Date().toISOString());

    const health = await checkShopeeCookieHealth();
    res.json({
      success: true,
      message: 'Đã đồng bộ và cập nhật Cookie Sộp Pe Affiliate thành công!',
      health,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Endpoint cho Chrome Extension lấy đơn hàng từ Sộp Pe trong trình duyệt và đẩy về Server
router.post('/shopee-orders/sync', async (req, res) => {
  try {
    const { conversions } = req.body || {};
    if (!Array.isArray(conversions) || !conversions.length) {
      return res.json({ success: true, message: 'Không có đơn hàng mới nào', synced: 0 });
    }

    const { syncShopeeDirectConversions } = await import('../services/shopeeDirectSync.js');
    const result = await syncShopeeDirectConversions(conversions);

    res.json({
      success: true,
      message: `Đã đối soát thành công ${result.created || 0} đơn mới, ${result.updated || 0} đơn cập nhật!`,
      result,
    });
  } catch (error) {
    console.error('[extension-shopee-orders-sync]', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Endpoint cho Chrome Extension đồng bộ các Chiến dịch Khuyến mãi chính thức (shopeeOfferV2)
router.post('/shopee-campaigns/sync', async (req, res) => {
  try {
    const { campaigns } = req.body || {};
    const { saveSyncedShopeeCampaigns } = await import('../services/shopeePromotionsService.js');
    const out = await saveSyncedShopeeCampaigns(campaigns);
    res.json({ success: true, ...out });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
