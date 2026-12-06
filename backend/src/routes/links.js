import { Router } from 'express';
import { many, run, getSetting } from '../db/schema.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { analyzeProduct } from '../services/product.js';
import {
  buildOutboundUrl,
  generateSubId,
  toCanonicalProductLink,
} from '../services/affiliate.js';
import { createCashbackLinkForUser } from '../services/linkConversion.js';
import { computeCashbackForUser } from '../services/growth.js';
import { recordAndAnalyzePriceBenchmark } from '../services/priceBenchmarkService.js';
import { limitConvert } from '../middleware/rateLimit.js';

const router = Router();

/** Phân tích link — không cần Sộp Pe Open API */
router.post('/preview', optionalAuth, async (req, res) => {
  try {
    const raw = req.body?.url || req.body?.originalUrl || req.body?.link;
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!url) return res.status(400).json({ error: 'Vui lòng dán link sản phẩm' });

    // Khi preview chỉ bật createAffiliate cho các sàn cần đối tác (TikTok / Lazada / Agoda...) để tiết kiệm quota Camlink Sộp Pe
    const result = await analyzeProduct(url, {
      createAffiliate: true,
      subId: req.user ? generateSubId(req.user) : 'guest_preview',
      userEmail: req.user?.email || 'guest@cashzone.vn',
    });

    if (req.user && result.commissionAmount != null) {
      try {
        const growth = await computeCashbackForUser(req.user, result.commissionAmount);
        result.estimatedCashback = growth.cashback;
        if (result.productPrice > 0) {
          result.cashbackRate = growth.cashback / result.productPrice;
        } else if (result.commissionRate != null) {
          result.cashbackRate = result.commissionRate * growth.shareUsed;
        }
      } catch {}
    }

    const originLink = toCanonicalProductLink(
      result.productLink,
      result.originalUrl,
      result.shopId,
      result.itemId
    );

    const priceBenchmark = await recordAndAnalyzePriceBenchmark({
      platform: result.platform || 'shopee',
      shopId: result.shopId,
      itemId: result.itemId,
      productUrl: originLink || url,
      productName: result.productName,
      productImage: result.productImage,
      currentPrice: Number(result.productPrice || 0),
      originalPrice: result.originalPrice,
      minSkuPrice: result.minPrice,
      maxSkuPrice: result.maxPrice,
      avgPrice: result.avgPrice,
      discountPercent: result.discountPercent,
      commissionRate: result.commissionRate,
      estimatedCashback: result.estimatedCashback,
      source: 'user_paste',
    });

    res.json({
      productName: result.productName,
      productImage: result.productImage,
      productPrice: result.productPrice,
      minPrice: result.minPrice ?? priceBenchmark?.minPrice ?? null,
      maxPrice: result.maxPrice ?? priceBenchmark?.maxPrice ?? null,
      originalPrice: result.originalPrice ?? null,
      discountPercent: result.discountPercent ?? null,
      shopName: result.shopName || null,
      commissionRate: result.commissionRate,
      commissionAmount: result.commissionAmount ?? null,
      cashbackRate: result.cashbackRate,
      estimatedCashback: result.estimatedCashback,
      categoryLabel: result.categoryLabel,
      dataSource: result.dataSource,
      rating: result.rating || null,
      sales: result.sales ?? null,
      isXtra: Boolean(result.isXtra),
      sellerRatePercent: result.sellerRatePercent ?? null,
      shopeeRatePercent: result.shopeeRatePercent ?? null,
      commissionCap: result.commissionCap ?? null,
      priceUnknown: Boolean(result.priceUnknown),
      shopId: result.shopId,
      itemId: result.itemId,
      platform: result.platform,
      originLink,
      sampleAffiliateUrl: result.affiliateUrl || null,
      needLogin: !req.user,
      noApi: result.platform === 'shopee',
      affiliateProvider: result.affiliateProvider || null,
      commissionWarning: result.commissionWarning || null,
      info: result.commissionWarning || undefined,
      priceBenchmark,
    });
  } catch (e) {
    const status = Number(e.statusCode) || 400;
    res
      .status(status >= 400 && status < 600 ? status : 400)
      .json({ error: e.message || 'Lỗi phân tích link', code: e.code || undefined });
  }
});

/** Tạo link an_redir + short link (login) */
router.post('/convert', requireAuth, limitConvert, async (req, res) => {
  try {
    const raw = req.body?.url || req.body?.originalUrl || req.body?.link;
    const url = typeof raw === 'string' ? raw.trim() : '';
    if (!url) return res.status(400).json({ error: 'Vui lòng dán link sản phẩm' });

    const result = await createCashbackLinkForUser(req.user, url);
    const platformName =
      result.platform === 'tiktok' ? 'TikTok Shop' : 'Sộp Pe';

    const priceBenchmark = await recordAndAnalyzePriceBenchmark({
      platform: result.platform || 'shopee',
      shopId: result.shopId,
      itemId: result.itemId,
      productUrl: result.originalUrl || url,
      productName: result.productName,
      productImage: result.productImage,
      currentPrice: Number(result.productPrice || 0),
      originalPrice: result.originalPrice,
      minSkuPrice: result.minPrice,
      maxSkuPrice: result.maxPrice,
      avgPrice: result.avgPrice,
      discountPercent: result.discountPercent,
      commissionRate: result.commissionRate,
      estimatedCashback: result.estimatedCashback,
      source: 'user_convert',
    });

    res.json({
      ...result,
      priceBenchmark,
      noApi: result.platform === 'shopee',
      tip: `Mở short link (nút Mua trên ${platformName}) để ghi click và tracking.`,
    });
  } catch (e) {
    console.error(e);
    const status = Number(e.statusCode) || 400;
    res
      .status(status >= 400 && status < 600 ? status : 400)
      .json({
        error: e.message || 'Không tạo được link hoàn tiền',
        code: e.code || undefined,
      });
  }
});

let isUpgradingLegacyLinks = false;

router.get('/mine', requireAuth, async (req, res) => {
  const links = await many(
    `SELECT * FROM cashback_links WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    [req.user.id]
  );
  const { shortLinkUrl } = await import('../utils/urls.js');

  const legacyLinks = links.filter(
    (l) => l.affiliate_url && l.affiliate_url.includes('an_redir')
  );

  // Offload N+1 HTTP calls to non-blocking background job (chỉ chạy khi bật shopee_convert_via_cookie === '1')
  if (getSetting('shopee_convert_via_cookie', '0') === '1' && legacyLinks.length > 0 && !isUpgradingLegacyLinks) {
    isUpgradingLegacyLinks = true;
    setImmediate(async () => {
      try {
        const { isShopeeDirectCookieEnabled, convertShopeeLinkDirect } = await import('../services/shopeeDirectCookie.js');
        for (const l of legacyLinks.slice(0, 3)) {
          try {
            if (isShopeeDirectCookieEnabled()) {
              const directRes = await convertShopeeLinkDirect(l.original_url, l.sub_id);
              if (directRes?.shortLink) {
                await run(`UPDATE cashback_links SET affiliate_url = ? WHERE id = ?`, [directRes.shortLink, l.id]);
              }
            }
          } catch {}
        }
      } catch {} finally {
        isUpgradingLegacyLinks = false;
      }
    });
  }

  const formatted = links.map((l) => ({
    id: l.id,
    platform: l.platform || 'shopee',
    shortCode: l.short_code,
    shortUrl: l.short_code ? shortLinkUrl(l.short_code) : null,
    originalUrl: l.original_url,
    affiliateUrl: l.affiliate_url,
    subId: l.sub_id,
    productName: l.product_name,
    productImage: l.product_image,
    productPrice: l.product_price,
    cashbackRate: l.cashback_rate,
    estimatedCashback: l.estimated_cashback,
    clicks: l.clicks,
    createdAt: l.created_at,
  }));

  res.json({ links: formatted });
});

/** GET /api/links/saved — Danh sách sản phẩm đã lưu (Wishlist) */
router.get('/saved', requireAuth, async (req, res) => {
  try {
    const items = await many(
      `SELECT * FROM saved_products WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    res.json({
      items: items.map((i) => ({
        id: i.id,
        title: i.title,
        originalUrl: i.original_url,
        convertedUrl: i.converted_url,
        imageUrl: i.image_url,
        estimatedCashback: i.estimated_cashback,
        createdAt: i.created_at,
      })),
    });
  } catch (e) {
    console.error('[saved-products-get]', e);
    res.status(500).json({ error: 'Không thể lấy danh sách sản phẩm đã lưu' });
  }
});

/** POST /api/links/saved — Lưu 1 sản phẩm hoàn tiền mới */
router.post('/saved', requireAuth, async (req, res) => {
  try {
    const { title, originalUrl, convertedUrl, imageUrl, estimatedCashback } = req.body || {};
    if (!title || !convertedUrl) {
      return res.status(400).json({ error: 'Thiếu thông tin sản phẩm cần lưu' });
    }
    const { run: runDb } = await import('../db/schema.js');
    // Kiểm tra đã lưu chưa
    const existing = await many(
      `SELECT id FROM saved_products WHERE user_id = ? AND converted_url = ?`,
      [req.user.id, convertedUrl]
    );
    if (existing && existing.length > 0) {
      return res.json({ success: true, message: 'Sản phẩm đã có trong danh sách đã lưu' });
    }
    // Giới hạn 50 item / user (xóa cũ nhất nếu > 50)
    const countRes = await many(`SELECT id FROM saved_products WHERE user_id = ? ORDER BY created_at ASC`, [req.user.id]);
    if (countRes.length >= 50) {
      const oldestId = countRes[0].id;
      await runDb(`DELETE FROM saved_products WHERE id = ?`, [oldestId]);
    }

    await runDb(
      `INSERT INTO saved_products (user_id, title, original_url, converted_url, image_url, estimated_cashback, created_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
      [req.user.id, title, originalUrl || convertedUrl, convertedUrl, imageUrl || null, Number(estimatedCashback) || 0]
    );
    res.json({ success: true, message: 'Đã lưu sản phẩm thành công' });
  } catch (e) {
    console.error('[saved-products-post]', e);
    res.status(500).json({ error: 'Không thể lưu sản phẩm' });
  }
});

/** DELETE /api/links/saved/:id — Xóa sản phẩm đã lưu */
router.delete('/saved/:id', requireAuth, async (req, res) => {
  try {
    const { run: runDb } = await import('../db/schema.js');
    await runDb(`DELETE FROM saved_products WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    res.json({ success: true, message: 'Đã xóa sản phẩm khỏi danh sách' });
  } catch (e) {
    console.error('[saved-products-delete]', e);
    res.status(500).json({ error: 'Xóa sản phẩm thất bại' });
  }
});

export default router;
