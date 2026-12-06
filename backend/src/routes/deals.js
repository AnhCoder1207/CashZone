import { Router } from 'express';
import { many } from '../db/schema.js';
import { optionalAuth } from '../middleware/auth.js';
import { buildOutboundUrl, generateSubId } from '../services/affiliate.js';

const router = Router();

let cachedLiveDeals = [];
let lastFetchedAt = 0;
let isFetching = false;

async function fetchLiveShopeeDeals() {
  if (isFetching) return cachedLiveDeals;
  const now = Date.now();
  // Cache live feed for 5 minutes
  if (cachedLiveDeals.length > 0 && now - lastFetchedAt < 5 * 60 * 1000) {
    return cachedLiveDeals;
  }

  isFetching = true;
  try {
    const res = await fetch('https://addlivetag.com/api/data_dealxk.php', {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rawData = await res.json();
    if (Array.isArray(rawData) && rawData.length > 0) {
      cachedLiveDeals = rawData.map((d) => ({
        id: `alt_${d.id || d.itemid}`,
        platform: 'shopee',
        title: d.title || 'Sản phẩm Flash Sale',
        imageUrl: d.img,
        originalPrice: Number(d.original_price || d.price || 0),
        dealPrice: Number(d.price || 0),
        rawTargetUrl:
          d.link ||
          (d.itemid && d.shopid
            ? `https://shopee.vn/product/${d.shopid}/${d.itemid}`
            : 'https://shopee.vn'),
        percent: Number(d.percent || 0),
        amount: Number(d.amount || 0),
        sold: Number(d.sold || 0),
        saleSlot: d.sale_slot || '',
        timeRaw: d.time_raw || '',
        shopName: String(d.shop_name || d.shopname || d.shopid || 'Shop Sộp Pe'),
        shopId: String(d.shopid || ''),
        isLiveFeed: true,
      }));
      lastFetchedAt = Date.now();
    }
  } catch (e) {
    console.error('[AddLiveTag Deals Feed Error]', e.message);
  } finally {
    isFetching = false;
  }
  return cachedLiveDeals;
}

// Prefetch live deals immediately on module load & every 5 minutes in background
fetchLiveShopeeDeals();
setInterval(fetchLiveShopeeDeals, 5 * 60 * 1000);

router.get('/', optionalAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
  try {
    const { platform = 'shopee', limit = '400' } = req.query;
    const subId = req.user ? generateSubId(req.user) : 'DEALS_PAGE';

    const dbDeals = await many(
      `SELECT * FROM deals 
       WHERE active = 1 AND platform = ?
       ORDER BY id DESC LIMIT 100`,
      [platform]
    );

    let mappedDbDeals = dbDeals.map((d) => ({
      id: d.id,
      platform: d.platform,
      title: d.title,
      imageUrl: d.image_url,
      originalPrice: d.original_price,
      dealPrice: d.deal_price,
      targetUrl: d.target_url || 'https://shopee.vn',
      expiresAt: d.expires_at,
      createdAt: d.created_at,
    }));

    if (platform === 'shopee') {
      const liveDeals = await fetchLiveShopeeDeals();
      if (liveDeals.length > 0) {
        const mappedLive = liveDeals.map((d) => ({
          ...d,
          targetUrl: d.rawTargetUrl || 'https://shopee.vn',
        }));

        const combined = [...mappedDbDeals, ...mappedLive];
        const numLimit = limit === 'all' ? combined.length : Math.min(Number(limit) || 400, combined.length);
        const slicedData = combined.slice(0, numLimit);

        return res.json({
          success: true,
          total: combined.length,
          count: slicedData.length,
          data: slicedData,
          source: 'addlivetag_live',
        });
      }
    }

    res.json({
      success: true,
      total: mappedDbDeals.length,
      count: mappedDbDeals.length,
      data: mappedDbDeals,
    });
  } catch (err) {
    console.error('Error fetching deals:', err);
    res.status(500).json({ error: 'Lỗi lấy danh sách deal' });
  }
});

export default router;
