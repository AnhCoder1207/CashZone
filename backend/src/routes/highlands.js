import { Router } from 'express';
import { many, one, run, isPostgres, getSetting } from '../db/schema.js';
import { createAccessTradeLink } from '../services/accessTrade.js';
import { syncHighlandsVouchersFromGoogleSheet } from '../services/highlandsSync.js';
import { nanoid } from 'nanoid';

const router = Router();
// Bản đồng bộ cũ chỉ lưu tối đa 400 ký tự điều kiện.
let retryLegacyAfter = 0;
const legacyTerms = (row) => row.description?.split('ĐIỀU KIỆN ÁP DỤNG:\n')[1]?.length === 400;
const HIGHLANDS_ZALO_URL = 'https://zalo.me/s/327411629127312067/games/affiliate';

/**
 * GET /api/highlands/vouchers
 * Trả về danh sách tất cả voucher Highlands Coffee từ DB (đồng bộ từ Google Sheet)
 */
router.get('/vouchers', async (req, res) => {
  try {
    let rows = await many(
      `SELECT id, code, title, description, discount_label, min_order, max_discount, deep_link, created_at
       FROM vouchers
       WHERE platform = 'highlands' AND active = 1
       ORDER BY id ASC`
    );

    if (!rows?.length || (Date.now() >= retryLegacyAfter && rows.some(legacyTerms))) {
      retryLegacyAfter = Date.now() + 15 * 60_000;
      try {
        await syncHighlandsVouchersFromGoogleSheet();
        rows = await many(
          `SELECT id, code, title, description, discount_label, min_order, max_discount, deep_link, created_at
           FROM vouchers
           WHERE platform = 'highlands' AND active = 1
           ORDER BY id ASC`
        );
      } catch (e) {
        console.warn('[highlands-router] Auto sync warning:', e.message);
      }
    }

    const vouchers = (rows || []).map((r) => ({
      id: r.id,
      code: r.code,
      title: r.title.replace(/^\[Highlands Coffee\]\s*/i, ''),
      description: r.description,
      discountLabel: r.discount_label || 'Ưu đãi quà tặng đồ uống',
      deepLink: r.deep_link || HIGHLANDS_ZALO_URL,
      createdAt: r.created_at,
    }));

    res.json({ success: true, count: vouchers.length, vouchers });
  } catch (error) {
    console.error('[highlands] GET /vouchers error:', error.message);
    res.status(500).json({ error: 'Không thể tải danh sách voucher Highlands Coffee' });
  }
});

/**
 * POST /api/highlands/get-code
 * Nhúng 100% qua AccessTrade DeepLink Engine & trả về link chuyển tiếp /r/:code có logo Highlands Coffee
 */
router.post('/get-code', async (req, res) => {
  try {
    const { voucherId, code } = req.body;
    let posCode = code ? String(code).trim() : '';

    if (voucherId && !posCode) {
      const v = await one('SELECT code FROM vouchers WHERE id = ? AND platform = \'highlands\'', [voucherId]);
      if (v) posCode = v.code;
    }

    const cleanPosCode = posCode || '';
    const targetUrl = cleanPosCode
      ? `${HIGHLANDS_ZALO_URL}?pos_code=${encodeURIComponent(cleanPosCode)}`
      : HIGHLANDS_ZALO_URL;

    const subId = `HL_${cleanPosCode.replace(/[^A-Z0-9]/gi, '').slice(0, 15)}_${Date.now()}`;
    let affiliateUrl = targetUrl;

    try {
      affiliateUrl = await createAccessTradeLink({
        productUrl: targetUrl,
        subId,
      });
    } catch (e) {
      console.warn('[highlands-get-code] AccessTrade DeepLink Warning:', e.message);
      const publisherId = getSetting('accesstrade_publisher_id', '5873068354112377014');
      affiliateUrl = `https://go.isclix.com/deep_link/${publisherId}/6709203674879803188?url=${encodeURIComponent(targetUrl)}&utm_source=cashzone&utm_medium=website&utm_campaign=cashback&utm_content=${encodeURIComponent(subId)}`;
    }

    // Tạo short code chuyển tiếp qua màn hình trung gian /r/:code chuẩn CashZone
    const shortCode = 'hl' + nanoid(7).toLowerCase();
    const siteUrl = getSetting('site_url', 'http://localhost:5173').replace(/\/$/, '');

    await run(
      `INSERT INTO cashback_links 
       (user_id, platform, original_url, affiliate_url, short_code, product_name, sub_id, created_at)
       VALUES (1, 'highlands', ?, ?, ?, 'Highlands Coffee Voucher', ?, ${isPostgres ? 'NOW()' : "datetime('now')"})`,
      [targetUrl, affiliateUrl, shortCode, subId]
    );

    const shortUrl = `${siteUrl}/r/${shortCode}`;

    res.json({
      success: true,
      posCode: cleanPosCode,
      subId,
      shortUrl,
      affiliateUrl,
    });
  } catch (error) {
    console.error('[highlands] POST /get-code error:', error.message);
    res.status(500).json({ error: 'Không thể khởi tạo link voucher Highlands Coffee' });
  }
});

export default router;
