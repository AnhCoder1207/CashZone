import { Router } from 'express';
import { one, many, run, sqlNow } from '../db/schema.js';
import { requirePermission } from '../middleware/auth.js';
import { clientIp, rateLimit } from '../middleware/rateLimit.js';
import {
  getShopeeVoucherFeed,
  getShopeeVoucherFeedStatus,
} from '../services/shopeeVoucherFeed.js';
import {
  getAccessTradeShopeeVouchers,
  getShopeePromotionalCampaigns,
} from '../services/shopeePromotionsService.js';
import { syncHighlandsVouchersFromGoogleSheet } from '../services/highlandsSync.js';
import { isSafeHttpUrl } from '../utils/security.js';

const router = Router();
const PLATFORM_VALUES = new Set(['shopee', 'tiktok']);
const STATUS_RANK = {
  available: 0,
  almost_gone: 1,
  upcoming: 2,
  fully_used: 3,
  expired: 4,
};
const manualSyncLimit = rateLimit({
  keyFn: (req) => `voucher-sync:${req.user?.id || clientIp(req)}`,
  max: 12,
  windowSeconds: 60 * 60,
  message: 'Bạn đã đồng bộ voucher quá nhiều lần. Vui lòng thử lại sau.',
});

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function cleanText(value, maxLength) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function normalizeCode(value) {
  const code = cleanText(value, 100).toUpperCase();
  if (!/^[A-Z0-9_-]{3,100}$/.test(code)) {
    throw validationError('Mã voucher chỉ được gồm chữ, số, dấu gạch ngang hoặc gạch dưới');
  }
  return code;
}

function normalizePlatform(value) {
  const platform = cleanText(value || 'shopee', 20).toLowerCase();
  if (!PLATFORM_VALUES.has(platform)) {
    throw validationError('Nền tảng voucher không hợp lệ');
  }
  return platform;
}

function normalizeMoney(value, fieldName) {
  if (value == null || value === '') return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000_000) {
    throw validationError(`${fieldName} không hợp lệ`);
  }
  return Math.round(amount);
}

function normalizeInteger(value, fieldName, min, max, fallback = 0) {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw validationError(`${fieldName} phải từ ${min} đến ${max}`);
  }
  return parsed;
}

function normalizeDate(value) {
  if (value == null || value === '') return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw validationError('Ngày hết hạn không hợp lệ');
  }
  return date.toISOString();
}

function manualStatus(v) {
  const usedPercent = Math.min(100, Math.max(0, Number(v.used_percent) || 0));
  const expiresAt = v.expires_at ? new Date(v.expires_at).getTime() : null;
  if (expiresAt && Number.isFinite(expiresAt) && expiresAt <= Date.now()) return 'expired';
  if (usedPercent >= 100) return 'fully_used';
  if (usedPercent >= 90) return 'almost_gone';
  return 'available';
}

function mapVoucher(v) {
  const status = manualStatus(v);
  const usedPercent = Math.min(100, Math.max(0, Number(v.used_percent) || 0));
  const active = v.active === true || Number(v.active) === 1;
  return {
    id: v.id,
    promotionId: null,
    platform: v.platform,
    code: v.code,
    title: v.title,
    description: v.description,
    discountLabel: v.discount_label,
    rewardType: null,
    rewardPercentage: 0,
    rewardValue: 0,
    minOrder: Number(v.min_order) || 0,
    maxDiscount: Number(v.max_discount) || 0,
    deepLink: isSafeHttpUrl(v.deep_link) ? v.deep_link : '',
    expiresAt: v.expires_at,
    usedPercent,
    remainingPercent: Math.max(0, 100 - usedPercent),
    status,
    available: active && (status === 'available' || status === 'almost_gone'),
    fullyUsed: status === 'fully_used',
    additionalInfo: [],
    providerUpdatedAt: v.created_at,
    sortOrder: Number(v.sort_order) || 0,
    active,
    source: 'manual',
    createdAt: v.created_at,
  };
}

function sortVouchers(a, b) {
  return (
    (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) ||
    (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
    (Number(b.rewardPercentage) || 0) - (Number(a.rewardPercentage) || 0) ||
    (Number(a.usedPercent) || 0) - (Number(b.usedPercent) || 0) ||
    String(a.code).localeCompare(String(b.code))
  );
}

function validateVoucherBody(body, { partial = false } = {}) {
  const input = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const output = {};

  if (!partial || input.platform != null) output.platform = normalizePlatform(input.platform);
  if (!partial || input.code != null) output.code = normalizeCode(input.code);
  if (!partial || input.title != null) {
    output.title = cleanText(input.title, 200);
    if (!output.title) throw validationError('Cần nhập tiêu đề voucher');
  }
  if (!partial || input.description != null) output.description = cleanText(input.description, 2_000);
  if (!partial || input.discountLabel != null) output.discountLabel = cleanText(input.discountLabel, 200);
  if (!partial || input.minOrder != null) output.minOrder = normalizeMoney(input.minOrder, 'Giá trị đơn tối thiểu');
  if (!partial || input.maxDiscount != null) output.maxDiscount = normalizeMoney(input.maxDiscount, 'Giảm tối đa');
  if (!partial || input.deepLink != null) {
    output.deepLink = cleanText(input.deepLink, 2_000);
    if (output.deepLink && !isSafeHttpUrl(output.deepLink)) {
      throw validationError('Liên kết voucher không hợp lệ');
    }
  }
  if (!partial || Object.prototype.hasOwnProperty.call(input, 'expiresAt')) {
    output.expiresAt = normalizeDate(input.expiresAt);
  }
  if (!partial || input.usedPercent != null) output.usedPercent = normalizeInteger(input.usedPercent, 'usedPercent', 0, 100);
  if (!partial || input.sortOrder != null) output.sortOrder = normalizeInteger(input.sortOrder, 'sortOrder', -10_000, 10_000);
  if (!partial || input.active != null) output.active = input.active === 0 || input.active === false ? 0 : 1;
  return output;
}

/** Public list: cached automatic feed (Giangon + AccessTrade Live Shopee) + locally managed vouchers. */
router.get('/', async (_req, res) => {
  let manualRows = [];
  try {
    manualRows = await many(
      `SELECT * FROM vouchers WHERE active = 1 AND platform = 'shopee'
       AND (expires_at IS NULL OR expires_at > ${sqlNow()})
       ORDER BY sort_order ASC, id DESC LIMIT 200`
    );
  } catch (error) {
    console.error('[vouchers] Could not load manual vouchers:', error?.message || error);
  }

  const [feed, atVouchers] = await Promise.all([
    getShopeeVoucherFeed(),
    getAccessTradeShopeeVouchers().catch(() => []),
  ]);
  const automaticVouchers = (Array.isArray(feed.vouchers) ? feed.vouchers : []).map((v) => ({
    ...v,
    voucherScope: 'global',
  }));
  const manualVouchers = manualRows.map((r) => ({
    ...mapVoucher(r),
    voucherScope: 'global',
  }));
  const merged = new Map();
  for (const voucher of automaticVouchers) merged.set(voucher.code, voucher);
  for (const voucher of atVouchers) {
    if (!merged.has(voucher.code)) merged.set(voucher.code, voucher);
  }
  for (const voucher of manualVouchers) merged.set(voucher.code, voucher);
  const vouchers = [...merged.values()].sort(sortVouchers).slice(0, 300);

  res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
  res.json({
    vouchers,
    meta: {
      provider: feed.provider,
      fetchedAt: feed.fetchedAt,
      stale: Boolean(feed.stale),
      warning: vouchers.length > 0 ? null : feed.warning || null,
      automaticCount: automaticVouchers.length + atVouchers.length,
      globalCount: automaticVouchers.length + manualVouchers.length,
      brandCount: atVouchers.length,
      manualCount: manualVouchers.length,
      availableCount: vouchers.filter((voucher) => voucher.available).length,
      cacheSeconds: feed.cacheSeconds,
      servedAt: new Date().toISOString(),
    },
  });
});

/** GET /api/vouchers/campaigns — Chiến dịch Khuyến mãi Sộp Pe, Khung Giờ Vàng & Top Deal 1K */
router.get('/campaigns', async (_req, res) => {
  try {
    const data = await getShopeePromotionalCampaigns();
    res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=60');
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ error: error?.message || 'Không thể tải chương trình khuyến mãi' });
  }
});

router.get('/admin/feed-status', requirePermission('settings.write'), async (_req, res) => {
  res.json({ status: await getShopeeVoucherFeedStatus() });
});

router.post('/admin/sync', requirePermission('settings.write'), manualSyncLimit, async (_req, res) => {
  const feed = await getShopeeVoucherFeed({ force: true });
  const status = await getShopeeVoucherFeedStatus();
  res.status(feed.warning && !feed.vouchers.length ? 503 : 200).json({
    success: !feed.warning || feed.vouchers.length > 0,
    feed,
    status,
  });
});

router.get('/admin/all', requirePermission('settings.write'), async (_req, res) => {
  const [rows, feedStatus] = await Promise.all([
    many('SELECT * FROM vouchers ORDER BY sort_order ASC, id DESC LIMIT 200'),
    getShopeeVoucherFeedStatus(),
  ]);
  res.json({ vouchers: rows.map(mapVoucher), feedStatus });
});

router.post('/admin', requirePermission('settings.write'), async (req, res) => {
  try {
    const v = validateVoucherBody(req.body);
    const info = await run(
      `INSERT INTO vouchers
       (platform, code, title, description, discount_label, min_order, max_discount,
        deep_link, expires_at, used_percent, sort_order, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [v.platform, v.code, v.title, v.description, v.discountLabel, v.minOrder, v.maxDiscount, v.deepLink, v.expiresAt, v.usedPercent, v.sortOrder, v.active]
    );
    const created = await one('SELECT * FROM vouchers WHERE id = ?', [info.lastInsertRowid]);
    res.status(201).json({ voucher: mapVoucher(created) });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ error: error.message });
    console.error('[vouchers] create:', error?.message || error);
    res.status(500).json({ error: 'Không thể tạo voucher' });
  }
});

router.put('/admin/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'ID voucher không hợp lệ' });
    const current = await one('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    if (!current) return res.status(404).json({ error: 'Không tìm thấy voucher' });
    const v = validateVoucherBody(req.body, { partial: true });
    const hasExpiry = Object.prototype.hasOwnProperty.call(v, 'expiresAt');
    await run(
      `UPDATE vouchers SET
        platform = COALESCE(?, platform),
        code = COALESCE(?, code),
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        discount_label = COALESCE(?, discount_label),
        min_order = COALESCE(?, min_order),
        max_discount = COALESCE(?, max_discount),
        deep_link = COALESCE(?, deep_link),
        expires_at = CASE WHEN ? = 1 THEN ? ELSE expires_at END,
        used_percent = COALESCE(?, used_percent),
        sort_order = COALESCE(?, sort_order),
        active = COALESCE(?, active)
       WHERE id = ?`,
      [v.platform ?? null, v.code ?? null, v.title ?? null, v.description ?? null, v.discountLabel ?? null, v.minOrder ?? null, v.maxDiscount ?? null, v.deepLink ?? null, hasExpiry ? 1 : 0, hasExpiry ? v.expiresAt : null, v.usedPercent ?? null, v.sortOrder ?? null, v.active ?? null, req.params.id]
    );
    const updated = await one('SELECT * FROM vouchers WHERE id = ?', [req.params.id]);
    res.json({ voucher: mapVoucher(updated) });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ error: error.message });
    console.error('[vouchers] update:', error?.message || error);
    res.status(500).json({ error: 'Không thể cập nhật voucher' });
  }
});

router.delete('/admin/:id', requirePermission('settings.write'), async (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'ID voucher không hợp lệ' });
  const info = await run('DELETE FROM vouchers WHERE id = ?', [req.params.id]);
  if (!info.changes) return res.status(404).json({ error: 'Không tìm thấy voucher' });
  res.json({ success: true });
});

router.post('/sync-highlands', async (req, res) => {
  try {
    const result = await syncHighlandsVouchersFromGoogleSheet();
    res.json(result);
  } catch (error) {
    console.error('[vouchers] sync-highlands error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

export default router;
