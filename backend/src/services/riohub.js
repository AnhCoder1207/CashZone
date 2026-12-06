import { getSetting, setSetting, one, run } from '../db/schema.js';
import { parseSubId } from './affiliate.js';
import {
  recordPendingOrder,
  approveOrderToHold,
  rejectOrder,
  clawbackOrder,
} from './wallet.js';

// Cache kết quả tạo link RioHub trong 5 phút để không gọi lặp khi preview -> convert
const riohubLinkCache = new Map();
const RIOHUB_CACHE_TTL_MS = 5 * 60 * 1000;

function normalizeTikTokUrlForRioHub(rawUrl) {
  const s = String(rawUrl || '').trim();
  const match =
    s.match(/\/view\/product\/(\d{15,22})/) ||
    s.match(/\/product\/(\d{15,22})/) ||
    s.match(/[?&]product_id=(\d{15,22})/);
  if (match && match[1]) {
    return `https://www.tiktok.com/view/product/${match[1]}`;
  }
  return s;
}

export function getRioHubConfig() {
  const apiKey = getSetting('riohub_api_key', process.env.RIOHUB_API_KEY || '').trim();
  const creatorUsername = getSetting('riohub_creator_username', process.env.RIOHUB_CREATOR_USERNAME || '').trim();
  const enabled = getSetting('riohub_enabled', '1') === '1' && Boolean(apiKey && creatorUsername);

  return {
    apiKey,
    creatorUsername,
    enabled,
    configured: Boolean(apiKey && creatorUsername),
  };
}

export function isRioHubConfigured() {
  return getRioHubConfig().enabled;
}

/**
 * Gọi RioHub API tạo link + lấy thông tin sản phẩm TikTok Shop (1 request)
 * POST https://riohub.vn/api/v1/partner/tiktok/affiliate/product-links
 */
export async function createRioHubAffiliateLink({ productUrl, subId }) {
  const { apiKey, creatorUsername, configured } = getRioHubConfig();

  if (!configured) {
    throw new Error('Chưa cấu hình RioHub API Key hoặc Creator Username trong Admin Settings.');
  }

  const cleanInputUrl = normalizeTikTokUrlForRioHub(productUrl);
  const safeSubId = String(subId || 'CASHZONE_TIKTOK')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  const cacheKey = `${cleanInputUrl}|${safeSubId}`;

  const cached = riohubLinkCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < RIOHUB_CACHE_TTL_MS) {
    return { ...cached.data };
  }

  const url = 'https://riohub.vn/api/v1/partner/tiktok/affiliate/product-links';

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'X-Riohub-Api-Key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      creator_username: creatorUsername,
      product_url: cleanInputUrl,
      sub_id: safeSubId,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const code = data.error?.code || data.code || '';
    let errMsg = data.error?.message || data.message || `Lỗi từ đối tác RioHub (HTTP ${res.status})`;

    const isNotPromotable =
      code === 'product_not_promotable' ||
      errMsg.includes('not_promotable') ||
      errMsg.includes('eligible');

    if (isNotPromotable) {
      errMsg =
        'Sản phẩm này hiện chưa mở hoa hồng Affiliate công khai trên TikTok Shop (hoặc thuộc chiến dịch riêng của Shop).';
    }
    const err = new Error(errMsg);
    err.code = isNotPromotable ? 'PRODUCT_NOT_PROMOTABLE' : code || `HTTP_${res.status}`;
    throw err;
  }

  const prod = data.product || {};
  const comm = prod.commission || {};
  const origPrice = prod.original_price || {};
  const salesPrice = prod.sales_price || {};

  const priceStr = salesPrice.minimum_amount || origPrice.minimum_amount || null;
  const productPrice = priceStr && Number(priceStr) > 0 ? Math.round(Number(priceStr)) : null;

  const origPriceStr = origPrice.maximum_amount || origPrice.minimum_amount || null;
  const originalPrice =
    origPriceStr && Number(origPriceStr) > (productPrice || 0)
      ? Math.round(Number(origPriceStr))
      : null;

  const discountPercent =
    originalPrice && productPrice && originalPrice > productPrice
      ? Math.round(((originalPrice - productPrice) / originalPrice) * 100)
      : null;

  let commAmount = null;
  if (comm.amount) {
    const parts = String(comm.amount)
      .split('-')
      .map((s) => parseFloat(s.trim()))
      .filter((n) => !isNaN(n));
    if (parts.length > 0) commAmount = Math.round(parts[0]);
  }

  let commissionRate = comm.rate ? Number(comm.rate) / 10000 : null;
  if (!commissionRate && commAmount && productPrice > 0) {
    commissionRate = Number((commAmount / productPrice).toFixed(4));
  }

  const result = {
    affiliateUrl: data.affiliate_link,
    accessTradeShortUrl: data.affiliate_link,
    productId: String(data.product_id || prod.id || ''),
    productName: prod.title || 'Sản phẩm TikTok Shop',
    productImage: prod.main_image_url || prod.image_url || null,
    productPrice,
    originalPrice,
    discountPercent,
    commissionAmount: commAmount,
    commissionRate,
    shopName: prod.shop?.name || prod.shop_name || 'TikTok Shop Partner',
    sales: prod.sold_count != null ? Number(prod.sold_count) : null,
    rating: prod.rating != null ? Number(prod.rating) : null,
    currency: 'VND',
    rawMessage: 'Success via RioHub Developer API',
  };

  riohubLinkCache.set(cacheKey, { ts: Date.now(), data: result });
  if (safeSubId !== 'guest_preview') {
    riohubLinkCache.set(`${cleanInputUrl}|guest_preview`, { ts: Date.now(), data: result });
  }

  return result;
}

async function resolveUserIdFromSubId(subId) {
  if (!subId) return null;
  const parsed = parseSubId(subId);
  if (parsed && parsed.userId) {
    const u = await one('SELECT id FROM users WHERE id = ? LIMIT 1', [parsed.userId]);
    if (u) return Number(u.id);
  }
  const linkRow = await one(
    'SELECT user_id FROM cashback_links WHERE sub_id = ? ORDER BY id DESC LIMIT 1',
    [String(subId).trim()]
  );
  if (linkRow?.user_id) return Number(linkRow.user_id);
  return null;
}

/**
 * Xử lý & đồng bộ 1 đơn hàng TikTok Shop từ RioHub (dùng chung cho Cron Sync & Postback Webhook)
 */
export async function upsertRioHubTikTokOrder(item) {
  const orderId = String(item?.order_id || item?.order_code || '').trim();
  const subId = String(item?.sub_id || item?.sub1 || item?.tag || '').trim();
  if (!orderId || !subId) {
    return { synced: false, reason: 'missing_order_or_sub_id' };
  }
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(orderId) || !/^[A-Za-z0-9_-]{3,128}$/.test(subId)) {
    return { synced: false, reason: 'invalid_order_or_sub_id_format', orderId };
  }

  const userId = await resolveUserIdFromSubId(subId);
  if (!userId) {
    return { synced: false, reason: 'unmapped_sub_id', orderId, subId };
  }

  const commShareRate = parseFloat(
    getSetting('tiktok_cashback_share_ratio', getSetting('cashback_share_ratio', '0.70'))
  );
  const rawComm = Math.max(
    0,
    Math.round(Number(item.actual_commission || item.est_commission || item.commission || 0))
  );
  if (!Number.isFinite(rawComm) || rawComm > 50000000) {
    return { synced: false, reason: 'invalid_commission', orderId };
  }
  const userCashback = Math.max(0, Math.round(rawComm * commShareRate));
  const qty = Math.max(1, Number(item.quantity || 1));
  const unitOrGmvPrice = Number(item.commission_gmv || item.price || item.order_amount || 0);
  const orderAmount = Math.max(
    0,
    Math.round(
      item.commission_gmv
        ? Number(item.commission_gmv)
        : Number(item.price || item.order_amount || 0) * qty
    )
  );
  const baseProductName = String(
    item.product_name || item.title || 'Đơn hàng TikTok Shop'
  ).trim();
  const productName =
    qty > 1 && !baseProductName.includes(`(x${qty})`)
      ? `${baseProductName} (x${qty})`
      : baseProductName;
  const purchaseTime = item.time_created_iso || item.time_created || null;
  const rawProductId = String(item.product_id || '').trim();
  const directTikTokUrl = rawProductId ? `https://www.tiktok.com/view/product/${rawProductId}` : null;

  // Tìm cashback_links tương ứng của User để lấy ảnh thumbnail & link_id chuẩn
  let matchedLink = null;
  try {
    const { refreshCashbackLinksCache, findMatchingCashbackLinkForOrder } = await import('./blogProductMatcher.js');
    const links = await refreshCashbackLinksCache();
    matchedLink = findMatchingCashbackLinkForOrder(
      { user_id: userId, platform: 'tiktok', product_name: baseProductName },
      links
    );
  } catch {
    // ignore
  }

  const statusNum = Number(item.status || 1);
  const settlementStatus = String(item.settlement_status || '').toUpperCase();
  const isRefundedOrCancelled =
    statusNum === 3 ||
    settlementStatus === 'REFUNDED' ||
    settlementStatus === 'CANCELLED' ||
    Number(item.fully_refunded) === 1;
  const isSettled =
    !isRefundedOrCancelled &&
    (statusNum === 2 || settlementStatus === 'SETTLED' || settlementStatus === 'COMPLETED');

  const providerStatusLabel = isRefundedOrCancelled
    ? 'cancelled'
    : isSettled
    ? 'completed'
    : 'pending';

  let existing = await one(
    'SELECT id, status, cashback_amount FROM orders WHERE order_id = ? LIMIT 1',
    [orderId]
  );
  let created = false;
  let updated = false;

  if (!existing) {
    if (isRefundedOrCancelled) {
      await run(
        `INSERT INTO orders (
          user_id, order_id, platform, product_name, product_image, link_id, conversion_id, order_amount,
          total_commission, cashback_amount, status, source,
          provider_name, provider_status, provider_synced_at,
          purchase_time, admin_note
        ) VALUES (?, ?, 'tiktok', ?, ?, ?, ?, ?, ?, ?, 'rejected', 'riohub_api', 'riohub', 'cancelled', CURRENT_TIMESTAMP, ?, ?)`,
        [
          userId,
          orderId,
          productName,
          matchedLink?.product_image || null,
          matchedLink?.id || null,
          directTikTokUrl,
          orderAmount || Math.round(unitOrGmvPrice),
          rawComm,
          userCashback,
          purchaseTime,
          `Đơn TikTok Shop đã hủy/hoàn hàng trên sàn (RioHub · ${subId})`,
        ]
      );
      return {
        synced: true,
        created: true,
        updated: false,
        action: 'rejected',
        orderId,
        userId,
      };
    }

    await recordPendingOrder({
      userId,
      orderId,
      platform: 'tiktok',
      productName,
      orderAmount: orderAmount || Math.round(unitOrGmvPrice),
      totalCommission: rawComm,
      cashbackAmount: userCashback,
      purchaseTime,
      source: 'riohub_api',
      status: 'pending',
    });

    existing = await one(
      'SELECT id, status, cashback_amount FROM orders WHERE order_id = ? LIMIT 1',
      [orderId]
    );
    created = true;
  }

  if (!existing) {
    return { synced: false, reason: 'insert_failed', orderId };
  }

  await run(
    `UPDATE orders
     SET platform = 'tiktok',
         product_name = COALESCE(NULLIF(?, ''), product_name),
         product_image = COALESCE(product_image, ?),
         link_id = COALESCE(link_id, ?),
         conversion_id = COALESCE(conversion_id, ?),
         order_amount = CASE WHEN ? > 0 THEN ? ELSE order_amount END,
         total_commission = CASE WHEN ? > 0 THEN ? ELSE total_commission END,
         provider_name = 'riohub',
         provider_status = ?,
         provider_synced_at = CURRENT_TIMESTAMP,
         purchase_time = COALESCE(?, purchase_time)
     WHERE id = ?`,
    [
      productName,
      matchedLink?.product_image || null,
      matchedLink?.id || null,
      directTikTokUrl,
      orderAmount,
      orderAmount,
      rawComm,
      rawComm,
      providerStatusLabel,
      purchaseTime,
      existing.id,
    ]
  );

  if (isRefundedOrCancelled) {
    if (existing.status === 'paid') {
      await clawbackOrder(
        existing.id,
        'RioHub TikTok: Đơn hàng bị hủy hoặc hoàn trả sau khi duyệt'
      ).catch(() => {});
      updated = true;
    } else if (existing.status !== 'rejected' && existing.status !== 'cancelled') {
      await rejectOrder(
        existing.id,
        'RioHub TikTok: Đơn hàng đã hủy hoặc hoàn trả trên sàn'
      ).catch(() => {});
      updated = true;
    }
    return {
      synced: true,
      created,
      updated,
      action: 'rejected',
      orderId,
      userId,
    };
  }

  if (isSettled && ['pending', 'pending_review', 'completed'].includes(existing.status)) {
    await approveOrderToHold(
      existing.id,
      'RioHub TikTok: Sàn đã xác nhận quyết toán (SETTLED)'
    ).catch(() => {});
    updated = true;
    return {
      synced: true,
      created,
      updated,
      action: 'approved',
      orderId,
      userId,
    };
  }

  return {
    synced: true,
    created,
    updated,
    action: 'recorded',
    orderId,
    userId,
  };
}

/**
 * Tự động kéo đơn hàng đối soát từ RioHub API
 * GET https://riohub.vn/api/v1/partner/tiktok/affiliate/orders
 */
export async function syncRioHubOrders({ sinceDays = 30, limit = 200 } = {}) {
  const { apiKey, creatorUsername, configured } = getRioHubConfig();

  if (!configured) {
    return {
      success: false,
      synced: 0,
      created: 0,
      updated: 0,
      message: 'Chưa cấu hình RioHub API Key hoặc Creator Username.',
    };
  }

  const timeStart = Math.floor((Date.now() - sinceDays * 86400 * 1000) / 1000);
  const url = `https://riohub.vn/api/v1/partner/tiktok/affiliate/orders?creator_username=${encodeURIComponent(creatorUsername)}&time_start=${timeStart}&page_size=${limit}`;

  const stats = {
    fetched: 0,
    synced: 0,
    created: 0,
    updated: 0,
    approved: 0,
    rejected: 0,
    recorded: 0,
    unmatched: 0,
    errors: [],
  };

  try {
    const res = await fetch(url, {
      headers: {
        'X-Riohub-Api-Key': apiKey,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error?.message || data.message || `RioHub API Status ${res.status}`);
    }

    const orders = data.orders || data.data?.orders || [];
    stats.fetched = orders.length;

    for (const item of orders) {
      try {
        const r = await upsertRioHubTikTokOrder(item);
        if (r.synced) {
          stats.synced++;
          if (r.created) stats.created++;
          if (r.updated) stats.updated++;
          if (r.action === 'approved') stats.approved++;
          else if (r.action === 'rejected') stats.rejected++;
          else stats.recorded++;
        } else if (r.reason === 'unmapped_sub_id') {
          stats.unmatched++;
        }
      } catch (errItem) {
        stats.errors.push(`Order #${item.order_id}: ${errItem.message}`);
      }
    }

    await setSetting('riohub_last_sync_at', new Date().toISOString());
    await setSetting('riohub_last_sync_stats', JSON.stringify(stats));

    return {
      success: true,
      synced: stats.synced,
      created: stats.created,
      updated: stats.updated,
      stats,
    };
  } catch (err) {
    console.error('[syncRioHubOrders]', err);
    return { success: false, synced: 0, created: 0, updated: 0, error: err.message, stats };
  }
}
