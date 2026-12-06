/**
 * Phân tích link + lấy thông tin sản phẩm thật (không Shopee Open API Affiliate)
 * Nguồn (theo thứ tự):
 *  1. data.addlivetag.com product-data (tên, giá, ảnh, hoa hồng)
 *  2. Shopee public/pdp endpoints
 *  3. HTML meta og:* từ trang sản phẩm
 *  4. Parse slug URL (chỉ tên — không bịa giá)
 */
import { getSetting, many, one } from '../db/schema.js';
import {
  createTikTokAffiliateLink,
  isTikTokAccessTradeConfigured,
  TikTokAffiliateError,
} from './tiktok.js';

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

export function extractUrlFromInput(rawInput) {
  const s = String(rawInput || '').trim();
  if (!s) return '';
  const httpMatch = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (httpMatch && httpMatch[0]) {
    return httpMatch[0].replace(/[),.;!?]+$/, '');
  }
  const domainMatch = s.match(
    /([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d+)?\/[^\s"'<>]*)/i
  );
  if (domainMatch && domainMatch[1]) {
    return 'https://' + domainMatch[1].replace(/[),.;!?]+$/, '');
  }
  return s;
}

export function detectPlatform(url) {
  try {
    const raw = extractUrlFromInput(url);
    if (!raw) return null;
    let fullUrl = raw.toLowerCase();
    if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
      fullUrl = 'https://' + fullUrl;
    }
    
    let parsed;
    try {
      parsed = new URL(fullUrl);
    } catch {
      return null;
    }
    const h = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (isShopeeHost(h)) return 'shopee';
    if (isTikTokHost(h)) return 'tiktok';
    if (h === 'lazada.vn' || h.endsWith('.lazada.vn') || h === 'lzd.co' || h.endsWith('.lzd.co')) return 'lazada';
    if (h === 'tiki.vn' || h.endsWith('.tiki.vn') || h === 'ti.ki') return 'tiki';
    if (h === 'agoda.com' || h.endsWith('.agoda.com') || h === 'agoda.onelink.me') return 'agoda';
    if (h === 'traveloka.com' || h.endsWith('.traveloka.com') || h === 'trv.lk') return 'traveloka';
    if (h === 'vexere.com' || h.endsWith('.vexere.com') || h === 'vxr.vn') return 'vexere';
    if (h === 'klook.com' || h.endsWith('.klook.com')) return 'klook';
    if (h.includes('highlands') || fullUrl.includes('highlands')) return 'highlands';
    if (h === 'cellphones.com.vn' || h.endsWith('.cellphones.com.vn')) return 'cellphones';
    if (h.includes('thecoffeehouse') || fullUrl.includes('thecoffeehouse')) return 'thecoffeehouse';
    if (h.includes('kokomi') || fullUrl.includes('kokomi')) return 'kokomi';
    if (h.includes('vietravel')) return 'vietravel';
    if (h.includes('booking.com')) return 'booking';
  } catch {
    /* ignore */
  }
  return null;
}

export function isTikTokHost(hostname = '') {
  const h = hostname.replace(/^www\./, '').toLowerCase();
  return (
    h === 'tiktok.com' ||
    h.endsWith('.tiktok.com') ||
    h === 'tiktokshop.com' ||
    h.endsWith('.tiktokshop.com') ||
    h === 'tokopedia.com' ||
    h.endsWith('.tokopedia.com')
  );
}

export function isShopeeHost(hostname = '') {
  const h = hostname.replace(/^www\./, '').toLowerCase();
  return (
    h === 'shopee.vn' ||
    h.endsWith('.shopee.vn') ||
    h === 'shopee.com.vn' ||
    h.endsWith('.shopee.com.vn') ||
    h === 'shope.ee' ||
    h.endsWith('.shope.ee') ||
    h === 'shp.ee' ||
    h.endsWith('.shp.ee')
  );
}

export function parseShopeeUrl(raw) {
  try {
    let input = extractUrlFromInput(raw);
    if (!input) return null;
    if (!/^https?:\/\//i.test(input)) input = 'https://' + input;
    const u = new URL(input);
    if (!isShopeeHost(u.hostname)) return null;

    // -i.SHOP.ITEM (có thể sau slug đã encode)
    let m = u.pathname.match(/-i\.(\d+)\.(\d+)/i);
    if (m) {
      return {
        platform: 'shopee',
        shopId: m[1],
        itemId: m[2],
        originalUrl: input,
        productLink: `https://shopee.vn/product/${m[1]}/${m[2]}`,
      };
    }
    m = u.pathname.match(/\/product\/(\d+)\/(\d+)/);
    if (m) {
      return {
        platform: 'shopee',
        shopId: m[1],
        itemId: m[2],
        originalUrl: input,
        productLink: `https://shopee.vn/product/${m[1]}/${m[2]}`,
      };
    }
    m = u.pathname.match(/\/opaanlp\/(\d+)\/(\d+)/);
    if (m) {
      return {
        platform: 'shopee',
        shopId: m[1],
        itemId: m[2],
        originalUrl: input,
        productLink: `https://shopee.vn/product/${m[1]}/${m[2]}`,
      };
    }
    // Giải bọc universal-link?redir=... / origin_link=...
    const nestedUrl =
      u.searchParams.get('redir') ||
      u.searchParams.get('origin_link') ||
      u.searchParams.get('url');
    if (nestedUrl && /^https?:\/\//i.test(nestedUrl) && nestedUrl !== input) {
      const inner = parseShopeeUrl(nestedUrl);
      if (inner && inner.itemId) return inner;
    }

    const itemId =
      u.searchParams.get('item_id') ||
      u.searchParams.get('itemId') ||
      u.searchParams.get('vItemId');
    const shopId =
      u.searchParams.get('shop_id') ||
      u.searchParams.get('shopId') ||
      u.searchParams.get('vShopId');
    if (itemId) {
      return {
        platform: 'shopee',
        shopId: shopId || null,
        itemId: String(itemId),
        originalUrl: input,
        productLink: shopId
          ? `https://shopee.vn/product/${shopId}/${itemId}`
          : input,
      };
    }
    return {
      platform: 'shopee',
      shopId: null,
      itemId: null,
      originalUrl: input,
      productLink: input,
      isShort: true,
    };
  } catch {
    return null;
  }
}

export function parseTikTokUrl(raw) {
  try {
    let input = extractUrlFromInput(raw);
    if (!input) return null;
    if (!/^https?:\/\//i.test(input)) input = 'https://' + input;
    const u = new URL(input);
    if (!isTikTokHost(u.hostname)) return null;
    const productMatch =
      u.pathname.match(/\/product\/(\d+)/i) ||
      u.pathname.match(/\/view\/product\/(\d+)/i);

    let ogTitle = null;
    let ogImage = null;
    const ogInfoRaw = u.searchParams.get('og_info');
    if (ogInfoRaw) {
      let ogObj = null;
      try {
        ogObj = JSON.parse(ogInfoRaw);
      } catch {
        try {
          ogObj = JSON.parse(decodeURIComponent(ogInfoRaw));
        } catch {
          /* ignore malformed og_info */
        }
      }
      if (ogObj?.title) ogTitle = String(ogObj.title).replace(/\+/g, ' ').trim();
      if (ogObj?.image) ogImage = String(ogObj.image).replace(/\\u002F/g, '/').trim();
    }

    let extractedItemId =
      productMatch?.[1] ||
      u.searchParams.get('product_id') ||
      u.searchParams.get('productId') ||
      null;

    if (!extractedItemId) {
      const shareParams = u.searchParams.get('ec_search_share_params');
      if (shareParams) {
        try {
          const sp = JSON.parse(shareParams);
          if (sp?.product_id) extractedItemId = String(sp.product_id);
        } catch {}
      }
    }

    const isShortHost = /^(?:vt|vm|m)\.tiktok\.com$/i.test(u.hostname);
    const isShortPath = /^\/t\/[a-zA-Z0-9_-]+/i.test(u.pathname);

    return {
      platform: 'tiktok',
      shopId: null,
      itemId: extractedItemId,
      originalUrl: input,
      productLink: extractedItemId
        ? `https://www.tiktok.com/view/product/${extractedItemId}`
        : input,
      isShort: isShortHost || isShortPath || (!extractedItemId && !u.pathname.includes('/video/')),
      ogTitle,
      ogImage,
    };
  } catch {
    return null;
  }
}

export function parseLazadaUrl(raw) {
  try {
    let input = extractUrlFromInput(raw);
    if (!input) return null;
    if (!/^https?:\/\//i.test(input)) input = 'https://' + input;
    const u = new URL(input);
    const hostname = u.hostname.toLowerCase();
    if (hostname !== 'lazada.vn' && !hostname.endsWith('.lazada.vn')) return null;
    const m =
      u.pathname.match(/-i(\d+)/i) ||
      u.pathname.match(/\/products\/.*?(\d+)\.html/i);
    return {
      platform: 'lazada',
      shopId: null,
      itemId: m ? m[1] : null,
      originalUrl: input,
      productLink: input,
    };
  } catch {
    return null;
  }
}

function isPrivateOrUnsafeHost(hostname = '') {
  const h = String(hostname || '').toLowerCase();
  return (
    !h ||
    !h.includes('.') ||
    h === 'localhost' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/.test(h)
  );
}

function unwrapNestedAffiliateUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    // 1. Base64 url_enc (AccessTrade / go.isclix.com / slink.* / trackecom.asia...)
    const urlEnc = u.searchParams.get('url_enc');
    if (urlEnc) {
      try {
        const decoded = Buffer.from(decodeURIComponent(urlEnc), 'base64').toString('utf8').trim();
        if (/^https?:\/\//i.test(decoded)) return decoded;
      } catch {
        try {
          const decoded2 = Buffer.from(urlEnc, 'base64').toString('utf8').trim();
          if (/^https?:\/\//i.test(decoded2)) return decoded2;
        } catch {}
      }
    }
    // 2. Query redirect params
    for (const key of ['origin_link', 'redir', 'url', 'target', 'redirect', 'dest']) {
      const val = u.searchParams.get(key);
      if (val && /^https?:\/\//i.test(val) && val !== urlStr) {
        return val;
      }
    }
  } catch {}
  return null;
}

export async function expandShortUrl(url, timeoutMs = 10000, depth = 0) {
  if (depth > 3) return url;
  try {
    const parsedStart = new URL(url);
    if (isPrivateOrUnsafeHost(parsedStart.hostname)) return url;
  } catch {
    return url;
  }

  // Nếu bản thân URL đã bọc url_enc / origin_link / redir -> giải bọc luôn không cần tốn request
  const preUnwrapped = unwrapNestedAffiliateUrl(url);
  if (preUnwrapped && preUnwrapped !== url) {
    return detectPlatform(preUnwrapped) ? preUnwrapped : expandShortUrl(preUnwrapped, timeoutMs, depth + 1);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
      },
    });
    const expanded = res.url || url;

    // Kiểm tra tham số lồng trong URL đích sau redirect
    const postUnwrapped = unwrapNestedAffiliateUrl(expanded);
    if (postUnwrapped && postUnwrapped !== expanded) {
      await res.body?.cancel().catch(() => {});
      return detectPlatform(postUnwrapped)
        ? postUnwrapped
        : expandShortUrl(postUnwrapped, timeoutMs, depth + 1);
    }

    // Nếu đã nhận ra sàn đích (Shopee, TikTok, Lazada, Agoda...) thì dừng ngay không cần đọc HTML
    if (detectPlatform(expanded)) {
      await res.body?.cancel().catch(() => {});
      return expanded;
    }

    // Nếu chưa nhận ra sàn đích -> đọc nhanh 16KB HTML để xuyên qua Meta Refresh hoặc JS window.location redirect
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) {
      const text = (await res.text().catch(() => '')).slice(0, 16384);
      const metaMatch = text.match(/<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url=([^"'\s>]+)/i);
      const jsMatch =
        text.match(/(?:window\.)?location(?:\.href)?\s*=\s*["'](https?:\/\/[^"']+)["']/i) ||
        text.match(/(?:window\.)?location\.replace\(\s*["'](https?:\/\/[^"']+)["']\s*\)/i);
      const nextTarget = (metaMatch?.[1] || jsMatch?.[1] || '').replace(/&amp;/g, '&').trim();
      if (nextTarget && /^https?:\/\//i.test(nextTarget) && nextTarget !== expanded) {
        return expandShortUrl(nextTarget, timeoutMs, depth + 1);
      }
    } else {
      await res.body?.cancel().catch(() => {});
    }

    return expanded;
  } catch {
    return url;
  } finally {
    clearTimeout(timer);
  }
}

/** Decode slug → tên đọc được (UTF-8) */
export function guessNameFromUrl(url) {
  try {
    const raw = String(url || '').trim();
    if (!raw) return null;
    const u = new URL(raw.startsWith('http') ? raw : 'https://' + raw);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    // Bỏ qua các domain link rút gọn – không lấy code rút gọn làm tên SP
    if (
      host === 's.shopee.vn' ||
      host === 'shope.ee' ||
      host.endsWith('.shope.ee') ||
      host === 'shp.ee' ||
      host.endsWith('.shp.ee') ||
      host === 'vt.tiktok.com' ||
      host === 'vm.tiktok.com' ||
      host === 's.lazada.vn' ||
      host === 'c.lazada.vn' ||
      host === 'lzd.co' ||
      host === 'ti.ki' ||
      host === 'trv.lk' ||
      host === 's.klook.com' ||
      host === 'agoda.onelink.me' ||
      host === 'vxr.vn'
    ) {
      return null;
    }

    const path = decodeURIComponent(u.pathname);
    const slug = path
      .split('/')
      .filter(Boolean)
      .pop()
      ?.replace(/-i\.\d+\.\d+.*/i, '')
      ?.replace(/-i\d+.*/i, '')
      ?.replace(/\.html$/i, '')
      ?.replace(/[-_+]/g, ' ')
      ?.trim();

    if (!slug) return null;
    const lower = slug.toLowerCase();
    if (
      lower === 'product' ||
      lower === 'universal link' ||
      lower === 'universal-link' ||
      lower === 'error page' ||
      lower === 'error-page' ||
      lower === 'item' ||
      lower === 'pdp' ||
      lower === 'null' ||
      /^\d+$/.test(slug)
    ) {
      return null;
    }

    // Nếu không chứa khoảng trắng và chỉ là mã chữ số <= 20 ký tự (mã slug rút gọn) -> Bỏ qua
    if (!slug.includes(' ') && slug.length <= 20) {
      return null;
    }

    if (slug.length >= 3) {
      return slug.slice(0, 160);
    }
  } catch {
    /* ignore */
  }
  return null;
}

import { isShopeeDirectCookieEnabled, convertShopeeLinkDirect } from './shopeeDirectCookie.js';

/** Bỏ dấu để match rate card ổn định hơn */
function stripVi(s = '') {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export async function estimateCommissionRate(
  productName = '',
  platform = 'shopee'
) {
  const PLATFORM_RATES = {
    agoda: { rate: 0.06, label: 'Khách sạn & Nghỉ dưỡng Agoda' },
    vexere: { rate: 0.05, label: 'Vé xe khách VeXeRe' },
    traveloka: { rate: 0.045, label: 'Vé máy bay & Đặt phòng Traveloka' },
    highlands: { rate: 0.07, label: 'Voucher Đồ uống & Ăn uống Highlands' },
    klook: { rate: 0.04, label: 'Vé tham quan & Trải nghiệm Klook' },
    booking: { rate: 0.05, label: 'Đặt phòng Booking.com' },
    vietravel: { rate: 0.04, label: 'Tour du lịch Vietravel' },
    lazada: { rate: 0.045, label: 'Thương mại điện tử Lazada' },
    cellphones: { rate: 0.0324, label: 'Thiết bị công nghệ CellphoneS' },
  };

  // 1. Luôn ưu tiên tra cứu bảng rate_cards riêng theo đúng platform trong DB trước (VD: CellphoneS Apple 0.65% vs Phụ kiện 6.48% vs Android 3.24%)
  const name = stripVi(productName);
  const platformCards = await many(
    `SELECT * FROM rate_cards WHERE platform = ? ORDER BY sort_order ASC`,
    [platform]
  );

  for (const card of platformCards) {
    const kw = String(card.keyword || '').trim().toLowerCase();
    if (!kw || kw === 'default') continue;
    const parts = kw.split(/[|,]/).map((s) => stripVi(s.trim()));
    if (parts.some((p) => p && p.length >= 2 && name.includes(p))) {
      return { rate: card.commission_rate, label: card.label };
    }
  }
  const platformDefCard = platformCards.find(
    (c) => !String(c.keyword || '').trim() || String(c.keyword || '').trim().toLowerCase() === 'default'
  );
  if (platformDefCard) {
    return { rate: platformDefCard.commission_rate, label: platformDefCard.label };
  }

  // 2. Dự phòng theo mức chung của từng sàn đối tác (nếu chưa có rate_cards riêng)
  if (PLATFORM_RATES[platform]) {
    return PLATFORM_RATES[platform];
  }

  // 3. Tra cứu bảng rate_cards chung ('all')
  const defaultRate = parseFloat(getSetting('default_commission_rate', '0.12'));
  const allCards = await many(
    `SELECT * FROM rate_cards WHERE platform = 'all' ORDER BY sort_order ASC`
  );
  for (const card of allCards) {
    const kw = String(card.keyword || '').trim().toLowerCase();
    if (!kw || kw === 'default') continue;
    const parts = kw.split(/[|,]/).map((s) => stripVi(s.trim()));
    if (parts.some((p) => p && p.length >= 3 && name.includes(p))) {
      return { rate: card.commission_rate, label: card.label };
    }
  }
  const defCard = allCards.find((c) => c.keyword === 'default');
  if (defCard) return { rate: defCard.commission_rate, label: defCard.label };
  return { rate: defaultRate, label: 'Mặc định' };
}

/** Chuẩn hóa giá đã ở đơn vị VNĐ (AddLiveTag, OpenGraph, JSON-LD) */
function normalizeVndPrice(raw) {
  if (raw == null || raw === '') return null;
  const cleaned = typeof raw === 'string' ? raw.replace(/[^\d.]/g, '') : raw;
  const price = Number(cleaned);
  if (!Number.isFinite(price) || price <= 0) return null;
  return Math.round(price);
}

/** Chuẩn hóa giá từ Shopee internal API v2/v4 (nhân 100.000) */
function normalizeShopeeRawApiPrice(raw) {
  if (raw == null || raw === '') return null;
  let price = Number(raw);
  if (!Number.isFinite(price) || price <= 0) return null;
  // Shopee internal API lưu 22.900đ thành 2290000000 (>= 1e8 và chia hết cho 10000)
  if (price >= 100_000_000 && price % 10000 === 0) {
    price = Math.round(price / 100000);
  }
  return Math.round(price);
}

function normalizeImage(img) {
  if (!img) return null;
  const s = String(img).trim();
  if (!s) return null;
  if (s.startsWith('http')) {
    return s
      .replace(/^https?:\/\/cf\.shopee\.vn\/file\//i, 'https://down-vn.img.susercontent.com/file/')
      .split('_tn')[0];
  }
  return `https://down-vn.img.susercontent.com/file/${s.replace(/^file\//, '')}`;
}

async function fetchJson(url, headers = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'application/json, text/plain, */*',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.8',
        ...headers,
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Bộ nhớ đệm 15 phút cho dữ liệu sản phẩm AddLiveTag
const addLiveTagCache = new Map();
const ADDLIVETAG_CACHE_TTL_MS = 15 * 60 * 1000;

function getAddLiveTagApiKey() {
  const custom = getSetting('addlivetag_api_key', '');
  if (custom && custom.trim()) return custom.trim();
  return String(process.env.ADDLIVETAG_API_KEY || '').trim();
}

/** 1) AddLiveTag Product Data API — nguồn chính xác lấy Tên, Ảnh, Giá, Shop, Hoa hồng Xtra + Shopee */
export async function fetchFromAddLiveTag({ itemId, shopId, url }) {
  try {
    const apiKey = getAddLiveTagApiKey();
    if (!apiKey) return null;

    const cacheKey = itemId ? `item:${itemId}` : url ? `url:${url}` : null;
    if (cacheKey && addLiveTagCache.has(cacheKey)) {
      const cached = addLiveTagCache.get(cacheKey);
      if (Date.now() - cached.ts < ADDLIVETAG_CACHE_TTL_MS) {
        return cached.data;
      }
      addLiveTagCache.delete(cacheKey);
    }

    const params = new URLSearchParams();
    if (itemId) {
      params.set('item_id', String(itemId));
      if (shopId) params.set('shop_id', String(shopId));
    } else if (url) {
      params.set('url', String(url));
    } else {
      return null;
    }
    params.set('key', apiKey);

    const endpoint = `https://data.addlivetag.com/product-data/product-data.php?${params.toString()}`;
    let json = await fetchJson(
      endpoint,
      { 'X-API-Key': apiKey },
      14000
    );
    if (!json || json.status !== 'success') {
      json = await fetchJson(
        endpoint,
        { 'X-API-Key': apiKey },
        10000
      );
    }

    if (!json || json.status !== 'success' || !json.productInfo) return null;
    const p = json.productInfo;
    if (!p.productName && !p.price && !p.imageUrl) return null;

    const price = normalizeVndPrice(p.price ?? p.priceStats?.currentPrice ?? p.latestPriceHistory?.price);
    const minPrice = normalizeVndPrice(p.priceStats?.minPrice);
    const maxPrice = normalizeVndPrice(p.priceStats?.maxPrice);
    const avgPrice = normalizeVndPrice(p.priceStats?.avgPrice);
    const originalPrice = normalizeVndPrice(p.latestPriceHistory?.originalPrice);
    const discountPercent = p.latestPriceHistory?.discountPercent != null ? Number(p.latestPriceHistory.discountPercent) : null;
    const commission = p.commission != null ? Number(p.commission) : null;
    const totalRatePercent = p.totalRatePercent != null ? Number(p.totalRatePercent) : null;

    const result = {
      itemId: p.itemId ? String(p.itemId) : (itemId ? String(itemId) : null),
      shopId: p.shopId ? String(p.shopId) : (shopId ? String(shopId) : null),
      productLink: p.productLink || p.originLink || null,
      productName: p.productName || null,
      productPrice: price,
      minPrice,
      maxPrice,
      avgPrice,
      originalPrice,
      discountPercent,
      productImage: normalizeImage(p.imageUrl),
      shopName: p.shopName || null,
      categoryLabel: p.catName || null,
      commissionAmount: Number.isFinite(commission) && commission > 0 ? Math.round(commission) : null,
      commissionRate: Number.isFinite(totalRatePercent) && totalRatePercent > 0 ? totalRatePercent / 100 : null,
      sellerRatePercent: p.sellerRatePercent != null ? Number(p.sellerRatePercent) : null,
      shopeeRatePercent: p.shopeeRatePercent != null ? Number(p.shopeeRatePercent) : null,
      isXtra: Boolean(p.isXtra || p.hasSellerCommission),
      commissionCap: normalizeVndPrice(p.capAfterRate ?? p.cap),
      rating: p.rating != null ? String(p.rating) : null,
      sales: p.sales != null ? Number(p.sales) : null,
      source: 'addlivetag',
    };

    if (cacheKey) {
      addLiveTagCache.set(cacheKey, { ts: Date.now(), data: result });
    }
    if (result.itemId) {
      addLiveTagCache.set(`item:${result.itemId}`, { ts: Date.now(), data: result });
    }

    return result;
  } catch {
    return null;
  }
}

/** 2) Shopee unofficial endpoints */
export async function fetchFromShopeeApi(shopId, itemId) {
  if (!shopId || !itemId) return null;

  const headersBase = {
    Referer: `https://shopee.vn/product/${shopId}/${itemId}`,
    'X-Shopee-Language': 'vi',
    'X-API-SOURCE': 'pc',
    'X-Requested-With': 'XMLHttpRequest',
    Aff: '1',
  };

  const endpoints = [
    `https://shopee.vn/api/v4/pdp/get_pc?shop_id=${shopId}&item_id=${itemId}`,
    `https://shopee.vn/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`,
    `https://shopee.vn/api/v2/item/get?itemid=${itemId}&shopid=${shopId}`,
  ];

  for (const ep of endpoints) {
    const json = await fetchJson(ep, headersBase, 8000);
    if (!json) continue;

    const item =
      json?.data?.item ||
      json?.data?.product_info?.item ||
      json?.item ||
      json?.data;

    if (!item || typeof item !== 'object') continue;

    const name = item.name || item.title || item.item_name || null;
    let price =
      item.price_min ??
      item.price ??
      item.price_before_discount ??
      item.min_price ??
      null;
    // nested
    if (price == null && item.price_info) {
      price = item.price_info.price_min ?? item.price_info.price;
    }
    price = normalizeShopeeRawApiPrice(price);

    let image =
      item.image ||
      item.images?.[0] ||
      item.image_url ||
      item.cover ||
      null;
    image = normalizeImage(image);

    if (name || price || image) {
      return {
        productName: name,
        productPrice: price,
        productImage: image,
        shopName: item.shop_name || null,
        source: 'shopee_api',
      };
    }
  }
  return null;
}

/** 3) Scrape meta tags từ HTML trang SP qua Social Crawler Prerender */
export async function fetchFromHtmlMeta(productLink) {
  const maxHtmlBytes = 3 * 1024 * 1024;
  try {
    const isShopee = isShopeeHost(new URL(productLink).hostname);
    const userAgent = isShopee
      ? 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
      : UA;

    const res = await fetch(productLink, {
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    });
    if (!res.ok) return null;
    const declaredLength = Number(res.headers.get('content-length') || 0);
    if (declaredLength > maxHtmlBytes) return null;
    const reader = res.body?.getReader();
    if (!reader) return null;
    const decoder = new TextDecoder();
    let total = 0;
    let html = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxHtmlBytes) {
        await reader.cancel();
        return null;
      }
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();

    const meta = (prop) => {
      const re1 = new RegExp(
        `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,
        'i'
      );
      const re2 = new RegExp(
        `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`,
        'i'
      );
      const m = html.match(re1) || html.match(re2);
      return m ? decodeHtml(m[1]) : null;
    };

    let title =
      meta('og:title') ||
      meta('twitter:title') ||
      null;

    if (!title) {
      const tm = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      if (tm) {
        title = decodeHtml(tm[1]);
      }
    }

    if (title) {
      title = title
        .replace(/\s*[|\-–]\s*Shopee\s*(Việt\s*Nam)?/i, '')
        .replace(/^Mua\s+/i, '')
        .trim();
      if (/Shopee Việt Nam|Mua và Bán Trên Ứng Dụng/i.test(title)) {
        title = null;
      }
    }

    let image = meta('og:image') || meta('twitter:image');
    let priceRaw =
      meta('product:price:amount') || meta('og:price:amount') || null;
    let price = priceRaw ? normalizeVndPrice(priceRaw) : null;

    // JSON-LD Product & BreadcrumbList
    const ldMatches = html.matchAll(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    );
    for (const m of ldMatches) {
      try {
        const data = JSON.parse(m[1]);
        const nodes = Array.isArray(data) ? data : [data];
        for (const node of nodes) {
          const graph = node['@graph'] || [node];
          for (const g of graph) {
            // Lấy tên từ BreadcrumbList (vị trí cuối cùng)
            if (g['@type'] === 'BreadcrumbList' && Array.isArray(g.itemListElement)) {
              const lastItem = g.itemListElement[g.itemListElement.length - 1];
              if (lastItem?.item?.name) {
                const bcName = decodeHtml(lastItem.item.name).trim();
                if (bcName && !/Shopee/i.test(bcName)) {
                  title = bcName;
                }
              }
            }

            const types = Array.isArray(g['@type'])
              ? g['@type']
              : [g['@type']];
            if (!types.includes('Product')) continue;
            if (!title && g.name) title = decodeHtml(g.name);
            if (!price && g.offers) {
              const offers = Array.isArray(g.offers) ? g.offers[0] : g.offers;
              if (offers?.price) price = normalizeVndPrice(offers.price);
            }
            if (g.image && (!image || /cellphones\.com\.vn\/x\/media\/\//i.test(image))) {
              const img = Array.isArray(g.image) ? g.image[0] : g.image;
              if (typeof img === 'string') image = img;
              else if (img?.url) image = img.url;
            }
          }
        }
      } catch {
        /* ignore bad json-ld */
      }
    }

    // Chuẩn hóa URL ảnh bị lỗi thiếu catalog/product/ của CellphoneS CDN
    if (image && /cellphones\.com\.vn\/x\/media\/\//i.test(image)) {
      image = image.replace(/\/x\/media\/\//i, '/358x/media/catalog/product/');
    }

    if (image && image.includes('susercontent.com') && !image.startsWith('http')) {
      image = 'https:' + (image.startsWith('//') ? '' : '//') + image;
    }

    if (title || price || image) {
      return {
        productName: title ? title.replace(/\s*\|.*$/i, '').trim() : null,
        productPrice: price,
        productImage: image,
        source: 'html_meta',
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

function decodeHtml(s) {
  return String(s)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCharCode(parseInt(n, 16))
    );
}

/**
 * Gộp nhiều nguồn → info sản phẩm tốt nhất
 * Ưu tiên: 1) AddLiveTag Product Data API -> 2) Shopee API -> 3) HTML Meta
 */
export async function fetchProductInfo({ shopId, itemId, productLink, originalUrl }) {
  const results = [];

  // 1) AddLiveTag Product Data API (hỗ trợ cả itemId lẫn shortUrl)
  const addLiveInfo = await fetchFromAddLiveTag({
    itemId,
    shopId,
    url: productLink || originalUrl,
  });
  if (addLiveInfo) {
    results.push(addLiveInfo);
    if (!shopId && addLiveInfo.shopId) shopId = addLiveInfo.shopId;
    if (!itemId && addLiveInfo.itemId) itemId = addLiveInfo.itemId;
  }

  // 2) Shopee API fallback nếu thiếu tên/giá/ảnh
  const needMore =
    !results.length ||
    results.every((r) => !r.productName || !r.productPrice || !r.productImage);

  if (needMore && shopId && itemId) {
    const shopeeApi = await fetchFromShopeeApi(shopId, itemId);
    if (shopeeApi) results.push(shopeeApi);
  }

  // 3) HTML fallback nếu vẫn thiếu tên/giá/ảnh
  const needHtml =
    !results.length ||
    results.every((r) => !r.productName || !r.productPrice || !r.productImage);

  if (needHtml && (productLink || originalUrl)) {
    const htmlInfo = await fetchFromHtmlMeta(productLink || originalUrl);
    if (htmlInfo) results.push(htmlInfo);
  }

  if (!results.length) return null;

  // Merge: ưu tiên field không null
  const merged = {
    itemId: itemId || null,
    shopId: shopId || null,
    productLink: null,
    productName: null,
    productPrice: null,
    minPrice: null,
    maxPrice: null,
    avgPrice: null,
    originalPrice: null,
    discountPercent: null,
    productImage: null,
    shopName: null,
    categoryLabel: null,
    commissionAmount: null,
    commissionRate: null,
    sellerRatePercent: null,
    shopeeRatePercent: null,
    isXtra: false,
    commissionCap: null,
    rating: null,
    sales: null,
    source: results.map((r) => r.source).join('+'),
  };

  const byPriority = [
    ...results.filter((r) => r.source === 'addlivetag'),
    ...results.filter((r) => r.source === 'shopee_api'),
    ...results.filter((r) => r.source === 'html_meta'),
  ];

  for (const r of byPriority) {
    if (!merged.itemId && r.itemId) merged.itemId = r.itemId;
    if (!merged.shopId && r.shopId) merged.shopId = r.shopId;
    if (!merged.productLink && r.productLink) merged.productLink = r.productLink;
    if (!merged.productName && r.productName) merged.productName = r.productName;
    if (merged.productPrice == null && r.productPrice != null)
      merged.productPrice = r.productPrice;
    if (merged.minPrice == null && r.minPrice != null)
      merged.minPrice = r.minPrice;
    if (merged.maxPrice == null && r.maxPrice != null)
      merged.maxPrice = r.maxPrice;
    if (merged.avgPrice == null && r.avgPrice != null)
      merged.avgPrice = r.avgPrice;
    if (merged.originalPrice == null && r.originalPrice != null)
      merged.originalPrice = r.originalPrice;
    if (merged.discountPercent == null && r.discountPercent != null)
      merged.discountPercent = r.discountPercent;
    if (!merged.productImage && r.productImage)
      merged.productImage = r.productImage;
    if (!merged.shopName && r.shopName) merged.shopName = r.shopName;
    if (!merged.categoryLabel && r.categoryLabel) merged.categoryLabel = r.categoryLabel;
    if (merged.commissionAmount == null && r.commissionAmount != null)
      merged.commissionAmount = r.commissionAmount;
    if (merged.commissionRate == null && r.commissionRate != null)
      merged.commissionRate = r.commissionRate;
    if (merged.sellerRatePercent == null && r.sellerRatePercent != null)
      merged.sellerRatePercent = r.sellerRatePercent;
    if (merged.shopeeRatePercent == null && r.shopeeRatePercent != null)
      merged.shopeeRatePercent = r.shopeeRatePercent;
    if (r.isXtra) merged.isXtra = true;
    if (merged.commissionCap == null && r.commissionCap != null)
      merged.commissionCap = r.commissionCap;
    if (!merged.rating && r.rating) merged.rating = r.rating;
    if (merged.sales == null && r.sales != null) merged.sales = r.sales;
  }

  return merged;
}

export async function analyzeProduct(rawUrl, options = {}) {
  let url = extractUrlFromInput(rawUrl);
  if (!url || url.length > 4096 || /[\u0000-\u001f\u007f]/.test(url)) {
    throw new Error('Link sản phẩm không hợp lệ hoặc quá dài');
  }
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  let platform = detectPlatform(url);
  if (!platform) {
    // Tự động giải nén MỌI link rút gọn bên thứ 3 (bit.ly, tinyurl, bom.so, s.net.vn, shorturl.at, cutt.ly, rb.gy, go.isclix.com, shorten.asia, rgl.ink, by.com.vn, rutgon.com.vn, v.v.)
    try {
      const u = new URL(url);
      const h = u.hostname.toLowerCase();
      const isPrivateHost =
        h === 'localhost' ||
        h.endsWith('.local') ||
        h.endsWith('.internal') ||
        /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/.test(h);
      if ((u.protocol === 'https:' || u.protocol === 'http:') && !isPrivateHost && h.includes('.')) {
        const expanded = await expandShortUrl(url, 6000);
        if (expanded && expanded !== url) {
          url = expanded;
          platform = detectPlatform(url);
        }
      }
    } catch {
      /* ignore expand errors */
    }
  }

  if (!platform) {
    throw new Error(
      'Link không thuộc các sàn hỗ trợ (Shopee, TikTok Shop, Lazada, Tiki, Agoda, Traveloka, VeXeRe, Klook, CellphoneS...). Nếu là link rút gọn, hãy đảm bảo link trỏ tới đúng trang sản phẩm.'
    );
  }
  
  if (getSetting(`enable_${platform}`, '1') !== '1') {
    throw new Error(`Nền tảng ${platform} đang bị tạm khóa`);
  }

  if (platform === 'shopee') return analyzeShopeeProduct(url, options);
  if (platform === 'tiktok') return analyzeTikTokProduct(url, options);
  
  return analyzePartnerProduct(url, platform, options);
}

export async function analyzeTikTokProduct(rawUrl, options = {}) {
  let url = extractUrlFromInput(rawUrl);
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  let parsed = parseTikTokUrl(url);
  if (!parsed) {
    throw new Error(
      'Link không hợp lệ. Hãy dán link sản phẩm TikTok Shop (shop.tiktok.com / vt.tiktok.com / tiktok.com/t/...).'
    );
  }

  if (parsed.isShort) {
    const expanded = await expandShortUrl(url);
    const reparsed = parseTikTokUrl(expanded);
    if (reparsed) {
      parsed = {
        ...reparsed,
        ogTitle: reparsed.ogTitle || parsed.ogTitle,
        ogImage: reparsed.ogImage || parsed.ogImage,
      };
      url = expanded;
    }
  }

  if (!isTikTokAccessTradeConfigured()) {
    throw new TikTokAffiliateError(
      'TikTok Shop chưa sẵn sàng vì máy chủ chưa cấu hình đối tác Affiliate.',
      { statusCode: 503, code: 'TIKTOK_NOT_CONFIGURED' }
    );
  }

  const fallbackName =
    parsed.ogTitle ||
    guessNameFromUrl(url) ||
    (parsed.itemId
      ? `Sản phẩm TikTok Shop #${parsed.itemId}`
      : 'Sản phẩm TikTok Shop');

  const canonicalTikTokUrl = parsed.itemId
    ? `https://www.tiktok.com/view/product/${parsed.itemId}`
    : url;

  const affiliate = await createTikTokAffiliateLink({
    productUrl: canonicalTikTokUrl,
    userEmail: options.userEmail,
    subId: options.subId || 'guest_preview',
  });

  let productName =
    (affiliate.productName && !affiliate.productName.startsWith('Sản phẩm TikTok Shop')
      ? affiliate.productName
      : null) ||
    parsed.ogTitle ||
    affiliate.productName ||
    fallbackName;
  let productImage = affiliate.productImage || parsed.ogImage || null;
  let productPrice = affiliate.productPrice ?? null;
  const originalPrice = affiliate.originalPrice ?? null;
  const discountPercent = affiliate.discountPercent ?? null;
  const commissionAmount = affiliate.commissionAmount ?? null;

  if (!productImage || productName.startsWith('Sản phẩm TikTok Shop')) {
    const htmlMeta = await fetchFromHtmlMeta(url);
    if (htmlMeta) {
      if (!productImage && htmlMeta.productImage) productImage = htmlMeta.productImage;
      if (productName.startsWith('Sản phẩm TikTok Shop') && htmlMeta.productName) {
        productName = htmlMeta.productName;
      }
      if (productPrice == null && htmlMeta.productPrice != null) {
        productPrice = htmlMeta.productPrice;
      }
    }
  }

  const ttRatioRaw = getSetting('tiktok_cashback_share_ratio');
  const genRatioRaw = getSetting('cashback_share_ratio');
  const shareRatio =
    ttRatioRaw && !isNaN(parseFloat(ttRatioRaw))
      ? parseFloat(ttRatioRaw)
      : genRatioRaw && !isNaN(parseFloat(genRatioRaw))
      ? parseFloat(genRatioRaw)
      : 0.7;

  let commissionRate;
  let categoryLabel;
  let estimatedCashback = null;
  if (commissionAmount != null && commissionAmount > 0 && productPrice > 0) {
    commissionRate = affiliate.commissionRate || commissionAmount / productPrice;
    categoryLabel = affiliate.rawMessage?.includes('RioHub')
      ? 'TikTok Shop Official (RioHub API)'
      : 'Dữ liệu Đối tác Affiliate';
    estimatedCashback = Math.round(commissionAmount * shareRatio);
  } else if (affiliate.commissionWarning) {
    commissionRate = 0;
    categoryLabel = 'Sản phẩm chưa mở hoa hồng Affiliate';
    estimatedCashback = 0;
  } else {
    const estimate = await estimateCommissionRate(productName, 'tiktok');
    commissionRate = affiliate.commissionRate ?? estimate.rate;
    categoryLabel = estimate.label;
    if (productPrice != null && commissionRate > 0) {
      estimatedCashback = Math.round(productPrice * commissionRate * shareRatio);
    }
  }

  return {
    platform: 'tiktok',
    shopId: null,
    itemId: affiliate.productId || parsed.itemId,
    originalUrl: rawUrl,
    productLink: canonicalTikTokUrl,
    productName,
    productImage,
    productPrice,
    originalPrice,
    discountPercent,
    shopName: affiliate.shopName || 'TikTok Shop',
    commissionRate,
    commissionAmount,
    cashbackRate: commissionRate * shareRatio,
    estimatedCashback,
    categoryLabel,
    dataSource: affiliate.provider === 'riohub' ? 'riohub_api' : 'tiktok_canonical',
    rating: affiliate.rating ?? null,
    sales: affiliate.sales ?? null,
    priceUnknown: productPrice == null,
    affiliateProvider: affiliate.provider || 'riohub',
    affiliateUrl: options.createAffiliate ? affiliate.affiliateUrl : null,
    accessTradeShortUrl: options.createAffiliate ? affiliate.accessTradeShortUrl : null,
    commissionWarning: affiliate.commissionWarning || null,
  };
}

async function analyzeGeneric(url, platform, label) {
  const parsed =
    platform === 'tiktok' ? parseTikTokUrl(url) : parseLazadaUrl(url);
  if (!parsed) throw new Error(`Link ${label} không hợp lệ`);

  const productName =
    guessNameFromUrl(url) || `Sản phẩm ${label} ${parsed.itemId || ''}`.trim();
  const { rate, label: cat } = await estimateCommissionRate(
    productName,
    platform
  );
  const shareRatio = parseFloat(getSetting('cashback_share_ratio', '0.70'));

  return {
    platform,
    shopId: parsed.shopId,
    itemId: parsed.itemId,
    originalUrl: url,
    productLink: parsed.productLink || url,
    productName,
    productImage: null,
    productPrice: null,
    commissionRate: rate,
    cashbackRate: rate * shareRatio,
    estimatedCashback: null,
    categoryLabel: cat,
    dataSource: 'url_only',
    priceUnknown: true,
  };
}

export async function analyzeShopeeProduct(rawUrl, options = {}) {
  let url = String(rawUrl).trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  let parsed = parseShopeeUrl(url);
  if (!parsed) {
    throw new Error(
      'Link không hợp lệ. Hãy dán link Shopee (shopee.vn / s.shopee.vn / shope.ee)'
    );
  }

  let affiliateUrl = null;
  let camlinkLongLink = null;

  // Bước 1: Nếu là link rút gọn (s.shopee.vn, shope.ee, vn.shp.ee) chưa có shopId/itemId, ưu tiên giải nén HTTP nhanh (~300ms) trước
  if (!parsed.itemId || !parsed.shopId) {
    try {
      const host = new URL(url).hostname;
      if (
        host.includes('shope.ee') ||
        host.includes('s.shopee') ||
        host.includes('shp.ee')
      ) {
        const expanded = await expandShortUrl(url, 6000);
        const reparsed = parseShopeeUrl(expanded);
        if (reparsed?.itemId) {
          parsed = reparsed;
          url = expanded;
        }
      }
    } catch {}
  }

  // Bước 2: Lấy thông tin sản phẩm từ AddLiveTag + Shopee API + HTML Meta
  let info = await fetchProductInfo({
    shopId: parsed.shopId,
    itemId: parsed.itemId,
    productLink: parsed.productLink,
    originalUrl: url,
  });

  if (info?.shopId && info?.itemId) {
    parsed.shopId = String(info.shopId);
    parsed.itemId = String(info.itemId);
    parsed.productLink = `https://shopee.vn/product/${parsed.shopId}/${parsed.itemId}`;
  }

  // Bước 3: Nếu vẫn chưa có itemId và đang bật tạo link qua Cookie, thử qua Cookie Shopee Trực Tiếp
  if ((!parsed.itemId || !parsed.shopId) && getSetting('shopee_convert_via_cookie', '0') === '1' && isShopeeDirectCookieEnabled()) {
    try {
      const directRes = await convertShopeeLinkDirect(url, options.subId || 'PREVIEW');
      if (directRes?.shortLink) affiliateUrl = directRes.shortLink;
      if (directRes?.longLink) {
        camlinkLongLink = directRes.longLink;
        const parsedFromDirect = parseShopeeUrl(directRes.longLink);
        if (parsedFromDirect?.itemId) {
          parsed = parsedFromDirect;
        }
      }
    } catch (e) {}

    if (parsed.itemId && (!info || !info.productName || !info.productPrice)) {
      const retryInfo = await fetchProductInfo({
        shopId: parsed.shopId,
        itemId: parsed.itemId,
        productLink: parsed.productLink,
        originalUrl: url,
      });
      if (retryInfo) info = retryInfo;
    }
  }

  const productLink =
    parsed.productLink ||
    (parsed.shopId && parsed.itemId
      ? `https://shopee.vn/product/${parsed.shopId}/${parsed.itemId}`
      : url);

  // Tên tạm từ URL (UTF-8 decode chuẩn xác)
  let productName =
    info?.productName ||
    (camlinkLongLink ? guessNameFromUrl(camlinkLongLink) : null) ||
    guessNameFromUrl(url) ||
    guessNameFromUrl(productLink);

  let productPrice = info?.productPrice ?? null;
  let minPrice = info?.minPrice ?? null;
  let maxPrice = info?.maxPrice ?? null;
  let avgPrice = info?.avgPrice ?? null;
  let originalPrice = info?.originalPrice ?? null;
  let discountPercent = info?.discountPercent ?? null;
  let productImage = info?.productImage || null;
  let shopName = info?.shopName || null;
  let commissionAmount = info?.commissionAmount ?? null;
  let dataSource = info?.source || 'url_parse';
  let rating = info?.rating || null;
  let sales = info?.sales ?? null;
  let isXtra = Boolean(info?.isXtra);
  let sellerRatePercent = info?.sellerRatePercent ?? null;
  let shopeeRatePercent = info?.shopeeRatePercent ?? null;
  let commissionCap = info?.commissionCap ?? null;

  if (!productName) {
    productName = parsed.itemId
      ? `Sản phẩm Shopee #${parsed.itemId}`
      : 'Sản phẩm Shopee';
  }

  // Không bịa giá — null nếu không lấy được
  const shareRatio = parseFloat(getSetting('cashback_share_ratio', '0.70'));

  let commissionRate;
  let categoryLabel;
  let estimatedCashback = null;

  if (commissionAmount != null && productPrice > 0) {
    commissionRate = info?.commissionRate || (commissionAmount / productPrice);
    categoryLabel = info?.categoryLabel || (isXtra ? 'Hoa hồng Xtra + Shopee' : 'Theo dữ liệu affiliate');
    estimatedCashback = Math.round(commissionAmount * shareRatio);
  } else {
    const est = await estimateCommissionRate(productName, 'shopee');
    commissionRate = info?.commissionRate || est.rate;
    categoryLabel = info?.categoryLabel || est.label;
    if (productPrice != null) {
      estimatedCashback = Math.round(productPrice * commissionRate * shareRatio);
    }
  }

  const cashbackRate = commissionRate * shareRatio;

  if (options.createAffiliate && !affiliateUrl) {
    if (getSetting('shopee_convert_via_cookie', '0') === '1' && isShopeeDirectCookieEnabled()) {
      try {
        const directRes = await convertShopeeLinkDirect(productLink, options.subId);
        affiliateUrl = directRes.shortLink || directRes.longLink;
      } catch (e) {
        console.error('[Shopee Direct Cookie] Lỗi tạo link:', e.message);
      }
    }

    if (!affiliateUrl) {
      const useAT = getSetting('shopee_use_accesstrade') === '1' || process.env.SHOPEE_USE_ACCESSTRADE === '1';
      if (useAT) {
        try {
          const { createAccessTradeLink } = await import('./accessTrade.js');
          affiliateUrl = await createAccessTradeLink({
            productUrl: productLink,
            subId: options.subId,
            userEmail: options.userEmail
          });
        } catch (e) {
          console.error('[Shopee AT] Lỗi tạo link:', e);
        }
      }
    }
  }

  return {
    platform: 'shopee',
    shopId: parsed.shopId,
    itemId: parsed.itemId,
    originalUrl: url,
    productLink,
    productName,
    productImage,
    productPrice,
    minPrice,
    maxPrice,
    avgPrice,
    originalPrice,
    discountPercent,
    shopName,
    commissionRate,
    commissionAmount,
    cashbackRate,
    estimatedCashback,
    categoryLabel,
    dataSource,
    rating,
    sales,
    isXtra,
    sellerRatePercent,
    shopeeRatePercent,
    commissionCap,
    priceUnknown: productPrice == null,
    affiliateUrl,
  };
}

export async function analyzePartnerProduct(rawUrl, platform, options = {}) {
  let url = String(rawUrl).trim();
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

  let itemId = null;
  // Expand short link cho toàn bộ các domain rút gọn đa nền tảng
  const partnerHost = new URL(url).hostname.toLowerCase();
  if (
    partnerHost.includes('s.lazada') ||
    partnerHost.includes('c.lazada') ||
    partnerHost === 'lzd.co' ||
    partnerHost.endsWith('.lzd.co') ||
    partnerHost === 'ti.ki' ||
    partnerHost === 'trv.lk' ||
    partnerHost === 's.klook.com' ||
    partnerHost.includes('onelink.me') ||
    partnerHost === 'vxr.vn' ||
    partnerHost.includes('shp.ee')
  ) {
    try {
      url = await expandShortUrl(url);
    } catch (e) {}
  }
  
  if (platform === 'lazada') {
     let parsed = parseLazadaUrl(url);
     if (parsed && parsed.itemId) itemId = parsed.itemId;
  }

  const productLink = url;
  
  // Try HTML Meta (OpenGraph / JSON-LD) for partner platforms
  const htmlInfo = await fetchFromHtmlMeta(productLink);

  const platformName = platform.charAt(0).toUpperCase() + platform.slice(1);
  let productName =
    htmlInfo?.productName ||
    guessNameFromUrl(url) ||
    guessNameFromUrl(productLink);
  if (!productName) {
    productName = itemId
      ? `Sản phẩm / Dịch vụ ${platformName} #${itemId}`
      : `Sản phẩm / Dịch vụ từ ${platformName}`;
  }

  const productImage = htmlInfo?.productImage || null;
  const productPrice = htmlInfo?.productPrice ?? null;

  const rawTax = parseFloat(getSetting('affiliate_tax_rate', '0.10'));
  const taxRate = Number.isFinite(rawTax) ? (rawTax > 1 ? rawTax / 100 : rawTax) : 0.10;
  const rawShare = parseFloat(getSetting('cashback_share_ratio', '0.70'));
  const shareRatio = Number.isFinite(rawShare) && rawShare > 0 ? (rawShare > 1 ? rawShare / 100 : rawShare) : 0.70;
  const est = await estimateCommissionRate(`${productName} ${url}`, platform);
  const commissionRate = est.rate;
  const categoryLabel = est.label;
  // CellphoneS tính hoa hồng trên giá CHƯA VAT (giá bán lẻ / 1.1) -> trừ VAT -> trừ 10% thuế TNCN -> chia % user (giữ lại phần lợi nhuận cho CashZone)
  const vatDivisor = platform === 'cellphones' ? 1.1 : 1;
  const commissionBasePrice = productPrice ? Math.round(productPrice / vatDivisor) : null;
  const commissionAmount = commissionBasePrice ? Math.round(commissionBasePrice * commissionRate) : null;
  const netAfterTax = commissionAmount != null ? Math.round(commissionAmount * (1 - taxRate)) : null;
  const estimatedCashback = netAfterTax != null ? Math.round(netAfterTax * shareRatio) : null;
  const cashbackRate =
    productPrice > 0 && estimatedCashback != null
      ? estimatedCashback / productPrice
      : (commissionRate / vatDivisor) * (1 - taxRate) * shareRatio;

  let affiliateUrl = null;
  if (options.createAffiliate) {
    try {
      const { createAccessTradeLink } = await import('./accessTrade.js');
      affiliateUrl = await createAccessTradeLink({
        productUrl: productLink,
        subId: options.subId,
        userEmail: options.userEmail
      });
    } catch (e) {
      console.error(`[${platformName} AT] Lỗi tạo link:`, e);
      throw new Error(`${platformName} chưa cấu hình AccessTrade hoặc có lỗi kết nối AT: ` + e.message);
    }
  }

  return {
    platform,
    shopId: null,
    itemId,
    originalUrl: url,
    productLink,
    productName,
    productImage,
    productPrice,
    shopName: null,
    commissionRate,
    commissionAmount,
    cashbackRate,
    estimatedCashback,
    categoryLabel,
    dataSource: htmlInfo ? 'html_meta' : 'url_parse',
    rating: null,
    sales: null,
    priceUnknown: productPrice == null,
    affiliateUrl,
  };
}
