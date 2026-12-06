import { getSetting, setSetting, many } from '../db/schema.js';

const AT_OFFERS_ENDPOINT = 'https://api.accesstrade.vn/v1/offers_informations';
const AT_CACHE_TTL_MS = 15 * 60 * 1000;
const GOLDEN_SLOTS_HOURS = [0, 9, 12, 15, 20, 21];

let atVouchersMemCache = {
  fetchedAtMs: 0,
  vouchers: [],
};

function parseVnMoneyNumber(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[.,\s]/g, '');
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseDiscountText(text = '') {
  const s = String(text || '');
  let pct = 0;
  let fixedVal = 0;
  let maxDiscount = 0;
  let minOrder = 0;

  const pctMatch = s.match(/giảm\s*(\d{1,2})\s*%/i);
  if (pctMatch) pct = Number.parseInt(pctMatch[1], 10) || 0;

  const maxMatch =
    s.match(/tối đa\s*([\d.,]+)\s*(k|nghìn|ngàn|đ|vnđ|vnd)?/i);
  if (maxMatch) {
    let val = parseVnMoneyNumber(maxMatch[1]);
    if ((maxMatch[2] || '').toLowerCase() === 'k' && val < 10000) val *= 1000;
    maxDiscount = val;
  }

  const fixedMatch = s.match(/giảm\s*([\d.,]+)\s*(k|đ|vnđ|vnd)/i);
  if (fixedMatch && !pct) {
    let val = parseVnMoneyNumber(fixedMatch[1]);
    if ((fixedMatch[2] || '').toLowerCase() === 'k' && val < 10000) val *= 1000;
    fixedVal = val;
  }

  const minMatch = s.match(/(?:tối thiểu|đơn từ|cho đơn từ)\s*([\d.,]+)\s*(k|đ|vnđ|vnd)?/i);
  if (minMatch) {
    let val = parseVnMoneyNumber(minMatch[1]);
    if ((minMatch[2] || '').toLowerCase() === 'k' && val < 10000) val *= 1000;
    minOrder = val;
  }

  return { pct, fixedVal, maxDiscount: maxDiscount || fixedVal, minOrder };
}

const RETIRED_SHOPEE_SLUG_MAP = {
  '/m/shopee-mall': '/mall',
  '/m/freeship-xtra': '/m/mien-phi-van-chuyen',
  '/m/freeship-xtra-plus': '/m/mien-phi-van-chuyen',
  '/m/shopee-video': '/flash_sale',
  '/m/choice-vietnam': '/m/gi-cung-re-freeship',
  '/m/voucher-xtra': '/m/ma-giam-gia',
};

function cleanTargetShopeeUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    u.searchParams.delete('ref');
    u.searchParams.delete('utm_source');
    u.searchParams.delete('utm_medium');
    u.searchParams.delete('utm_campaign');
    u.searchParams.delete('utm_content');
    u.searchParams.delete('utm_term');
    u.searchParams.delete('mmp_pid');
    u.searchParams.delete('uls_trackid');
    const cleanPath = u.pathname.replace(/\/+$/, '').toLowerCase();
    if (RETIRED_SHOPEE_SLUG_MAP[cleanPath]) {
      u.pathname = RETIRED_SHOPEE_SLUG_MAP[cleanPath];
    }
    return u.toString();
  } catch {
    return 'https://shopee.vn/';
  }
}

/**
 * Kéo danh sách Voucher Sộp Pe đang chạy trực tiếp từ AccessTrade API (offers_informations)
 * Tự động lọc trùng, giới hạn tối đa 2 mã / 1 thương hiệu để đa dạng hóa ngành hàng & ưu tiên mức giảm cao nhất
 */
export async function getAccessTradeShopeeVouchers({ force = false } = {}) {
  const nowMs = Date.now();
  if (!force && atVouchersMemCache.vouchers.length > 0 && nowMs - atVouchersMemCache.fetchedAtMs < AT_CACHE_TTL_MS) {
    return atVouchersMemCache.vouchers;
  }

  const atKey = String(
    getSetting('accesstrade_access_key', process.env.ACCESSTRADE_ACCESS_KEY || '')
  ).trim();
  if (!atKey) return atVouchersMemCache.vouchers;

  try {
    const res = await fetch(`${AT_OFFERS_ENDPOINT}?merchant=shopee&status=1&limit=100`, {
      headers: { Authorization: `Token ${atKey}` },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) throw new Error(`AT offers HTTP ${res.status}`);
    const payload = await res.json();
    const rawItems = Array.isArray(payload?.data) ? payload.data : [];

    const candidates = [];
    for (const item of rawItems) {
      const coupon = Array.isArray(item?.coupons) && item.coupons[0] ? item.coupons[0] : null;
      const code = String(coupon?.coupon_code || '').trim().toUpperCase();
      if (!code || !/^[A-Z0-9_-]{3,60}$/.test(code)) continue;

      const rawName = String(item.name || '').trim();
      const brandMatch = rawName.match(/^\[([^\]]+)\]/);
      const brandName = brandMatch ? brandMatch[1].trim() : 'Shop Chính Hãng';
      const descText = String(coupon?.coupon_desc || rawName.replace(/^\[[^\]]+\]\s*-?\s*/, '') || item.content || '').trim();
      const { pct, fixedVal, maxDiscount, minOrder } = parseDiscountText(`${rawName} ${descText}`);

      const endDateIso = item.end_time ? new Date(`${item.end_time}T23:59:59+07:00`).toISOString() : null;
      if (endDateIso && Date.parse(endDateIso) <= nowMs) continue;

      const discountLabel = pct > 0
        ? `GIẢM ${pct}%`
        : fixedVal > 0
          ? `GIẢM ${Math.round(fixedVal / 1000)}K`
          : 'VOUCHER SHOP';

      const cleanTitle = pct > 0
        ? `[${brandName}] Giảm ${pct}%${maxDiscount ? ` tối đa ${maxDiscount.toLocaleString('vi-VN')}đ` : ''}`
        : fixedVal > 0
          ? `[${brandName}] Giảm ${fixedVal.toLocaleString('vi-VN')}đ`
          : `[${brandName}] ${descText.slice(0, 80)}`;

      const valueScore = (maxDiscount || fixedVal || 0) + pct * 3500;

      const sanitizeMarketNames = (str = '') =>
        String(str)
          .replace(/Shopee/gi, 'Sộp Pe')
          .replace(/TikTok\s*Shop/gi, 'Tóp Tóp Sốp')
          .replace(/Lazada/gi, 'Là Zá Đà');

      candidates.push({
        id: `at_shopee:${item.id || code}`,
        promotionId: String(item.id || code),
        platform: 'shopee',
        voucherScope: 'brand',
        brandName: sanitizeMarketNames(brandName),
        code,
        title: sanitizeMarketNames(cleanTitle),
        description: sanitizeMarketNames(descText.replace(/VNĐ/g, 'đ')),
        discountLabel,
        rewardType: pct > 0 ? 'percentage' : 'fixed',
        rewardPercentage: pct,
        rewardValue: fixedVal,
        minOrder,
        maxDiscount,
        usedPercent: 35,
        remainingPercent: 65,
        status: 'available',
        available: true,
        fullyUsed: false,
        additionalInfo: [`Thương hiệu: ${brandName} · Áp dụng + Hoàn tiền CashZone`],
        startsAt: item.start_time ? new Date(`${item.start_time}T00:00:00+07:00`).toISOString() : null,
        expiresAt: endDateIso,
        providerUpdatedAt: new Date().toISOString(),
        source: 'accesstrade_live',
        deepLink: '',
        targetUrl: cleanTargetShopeeUrl(item.link || 'https://shopee.vn/'),
        _score: valueScore,
      });
    }

    // Sắp xếp mã giảm sâu nhất lên đầu & giới hạn tối đa 2 mã / thương hiệu để danh sách phong phú
    candidates.sort((a, b) => b._score - a._score);
    const perBrandCount = new Map();
    const seenCodes = new Set();
    const diversified = [];

    for (const v of candidates) {
      if (seenCodes.has(v.code)) continue;
      const bCount = perBrandCount.get(v.brandName) || 0;
      if (bCount >= 2) continue;
      seenCodes.add(v.code);
      perBrandCount.set(v.brandName, bCount + 1);
      const { _score, ...cleanVoucher } = v;
      diversified.push(cleanVoucher);
      if (diversified.length >= 60) break;
    }

    atVouchersMemCache = {
      fetchedAtMs: nowMs,
      vouchers: diversified,
    };
    return diversified;
  } catch (err) {
    console.warn('[shopeePromotions] AccessTrade live vouchers warning:', err.message);
    return atVouchersMemCache.vouchers;
  }
}

/**
 * Tính toán Khung Giờ Vàng săn mã (0h · 9h · 12h · 15h · 20h · 21h giờ Việt Nam)
 */
export function computeGoldenHourStatus(now = new Date()) {
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnDate = new Date(now.getTime() + vnOffsetMs);
  const h = vnDate.getUTCHours();
  const m = vnDate.getUTCMinutes();
  const s = vnDate.getUTCSeconds();
  const currentSecOfDay = h * 3600 + m * 60 + s;

  let activeSlot = null;
  for (const slotHour of GOLDEN_SLOTS_HOURS) {
    if (h === slotHour && m < 25) {
      activeSlot = `${String(slotHour).padStart(2, '0')}:00`;
      break;
    }
  }

  let nextSlotHour = GOLDEN_SLOTS_HOURS.find((sh) => sh * 3600 > currentSecOfDay);
  let secondsUntilNext = 0;
  if (nextSlotHour !== undefined) {
    secondsUntilNext = nextSlotHour * 3600 - currentSecOfDay;
  } else {
    nextSlotHour = 0;
    secondsUntilNext = 24 * 3600 - currentSecOfDay;
  }

  const nextSlotLabel = `${String(nextSlotHour).padStart(2, '0')}:00`;
  const month = vnDate.getUTCMonth() + 1;
  const day = vnDate.getUTCDate();
  const daysToDoubleDay = day <= month ? month - day : null;

  return {
    slots: ['00:00', '09:00', '12:00', '15:00', '20:00', '21:00'],
    isLiveDropNow: Boolean(activeSlot),
    activeSlot,
    nextSlotLabel,
    secondsUntilNext,
    doubleDayTag: `${month}.${month}`,
    daysToDoubleDay,
  };
}

/**
 * Danh sách Chiến dịch & Chương trình Khuyến mãi Chính thức của Sộp Pe
 * Kết hợp dữ liệu đồng bộ từ Chrome Extension (shopeeOfferV2) + Các Hub Sự kiện lớn theo lịch tháng
 */
export async function getShopeePromotionalCampaigns() {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const month = vnNow.getUTCMonth() + 1;
  const doubleDayStr = `${month}.${month}`;
  const isDec = month === 12;

  const defaultHubs = [
    {
      id: `hub_mega_${doubleDayStr}`,
      title: isDec
        ? `🎂 Siêu Sale Sinh Nhật 12.12 — Voucher Xtra 50%`
        : `🔥 Siêu Sale Sộp Pe ${doubleDayStr} — Săn Voucher Kép`,
      subtitle: 'Tung mã toàn sàn tới 1 Triệu · Ghép hoàn tiền CashZone tới 15%',
      badge: `HOT ${doubleDayStr}`,
      commissionLabel: 'Hoàn tới 15%',
      themeKey: 'flame',
      icon: '🎉',
      targetUrl: `https://shopee.vn/m/${month}-${month}`,
    },
    {
      id: 'hub_voucher_station',
      title: '🎟️ Trạm Mã Giảm Giá Toàn Sàn Sộp Pe',
      subtitle: 'Lưu trước mã khung giờ 0h · 9h · 12h · 15h · 20h · 21h',
      badge: 'LƯU MÃ NGAY',
      commissionLabel: 'Cộng dồn hoàn tiền',
      themeKey: 'emerald',
      icon: '🏷️',
      targetUrl: 'https://shopee.vn/m/ma-giam-gia',
    },
    {
      id: 'hub_freeship_xtra',
      title: '🚚 Trạm Miễn Phí Vận Chuyển — Freeship Xtra',
      subtitle: 'Mã Freeship 0Đ mọi đơn + Trợ giá phí ship hỏa tốc toàn quốc',
      badge: 'FREESHIP 0Đ',
      commissionLabel: 'Áp mọi đơn hàng',
      themeKey: 'ocean',
      icon: '🚚',
      targetUrl: 'https://shopee.vn/m/mien-phi-van-chuyen',
    },
    {
      id: 'hub_shopee_mall',
      title: '👑 Sộp Pe Mall Chính Hãng — Bảo Hành 100%',
      subtitle: 'Săn deal thương hiệu lớn Apple, Unilever, L’Oréal hoa hồng Xtra cao nhất',
      badge: 'MALL XTRA',
      commissionLabel: 'Hoa hồng cao nhất',
      themeKey: 'crimson',
      icon: '👑',
      targetUrl: 'https://shopee.vn/mall',
    },
    {
      id: 'hub_flash_sale',
      title: '⚡ Khung Giờ Săn Flash Sale — Giảm Tới 90%',
      subtitle: 'Cập nhật deal chớp nhoáng theo khung giờ vàng · Áp hoàn tiền kép CashZone',
      badge: 'FLASH SALE',
      commissionLabel: 'Hoàn tiền Xtra',
      themeKey: 'violet',
      icon: '⚡',
      targetUrl: 'https://shopee.vn/flash_sale',
    },
    {
      id: 'hub_cheap_freeship',
      title: '🔥 Sale Gì Cũng Rẻ — Đồng Giá Từ 1K & Freeship',
      subtitle: 'Săn combo giá xưởng từ 1K/9K + Miễn phí vận chuyển toàn quốc',
      badge: 'GIÁ RẺ VÔ ĐỊCH',
      commissionLabel: 'Hoàn tiền mọi món',
      themeKey: 'amber',
      icon: '🛍️',
      targetUrl: 'https://shopee.vn/m/gi-cung-re-freeship',
    },
  ];

  // Đọc thêm các chiến dịch đồng bộ trực tiếp từ Shopee Affiliate Portal (nếu Extension vừa đẩy lên)
  let syncedCampaigns = [];
  try {
    const rawJson = getSetting('shopee_synced_campaigns_json', '');
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        const themeCycle = ['flame', 'emerald', 'ocean', 'crimson', 'violet', 'amber'];
        syncedCampaigns = parsed
          .filter((c) => c && c.title && c.targetUrl)
          .slice(0, 8)
          .map((c, idx) => ({
            ...c,
            themeKey: c.themeKey || themeCycle[idx % themeCycle.length],
            targetUrl: cleanTargetShopeeUrl(c.targetUrl),
          }));
      }
    }
  } catch {
    /* ignore */
  }

  // Lấy thêm 6 Deal 1K / Giảm sâu thật từ bảng deals
  let hotDeals = [];
  try {
    const rows = await many(
      `SELECT id, title, image_url, deal_price, original_price, target_url
       FROM deals
       WHERE active = 1 AND platform = 'shopee'
       ORDER BY deal_price ASC, id DESC
       LIMIT 6`
    );
    hotDeals = (rows || []).map((r) => {
      const dealPrice = Number(r.deal_price || 0);
      const originalPrice = Number(r.original_price || 0);
      const pct =
        originalPrice > dealPrice && originalPrice > 0
          ? Math.round(((originalPrice - dealPrice) / originalPrice) * 100)
          : 0;
      return {
        id: r.id,
        title: String(r.title || '').replace(/Shopee/gi, 'Sộp Pe'),
        imageUrl: r.image_url,
        dealPrice,
        originalPrice,
        percent: pct,
        targetUrl: r.target_url,
      };
    });
  } catch {
    /* ignore */
  }

  return {
    goldenHour: computeGoldenHourStatus(),
    campaigns: [...syncedCampaigns, ...defaultHubs].slice(0, 10),
    hotDeals,
  };
}

/**
 * Lưu danh sách chiến dịch shopeeOfferV2 được đẩy lên từ Chrome Extension
 */
export async function saveSyncedShopeeCampaigns(nodes = []) {
  if (!Array.isArray(nodes) || nodes.length === 0) return { saved: 0 };
  const nowSec = Math.floor(Date.now() / 1000);
  const normalized = [];

  for (const n of nodes) {
    const name = String(n.offerName || n.title || '').trim();
    const link = String(n.originalLink || n.offerLink || n.targetUrl || '').trim();
    if (!name || !link || !link.includes('shopee.vn')) continue;
    if (n.periodEndTime && Number(n.periodEndTime) > 0 && Number(n.periodEndTime) < nowSec) {
      continue;
    }
    const rawRate = Number(n.commissionRate || 0);
    const pct = rawRate > 0 ? (rawRate <= 1 ? +(rawRate * 100).toFixed(1) : +rawRate.toFixed(1)) : 0;

    normalized.push({
      id: `sp_offer_${Buffer.from(link).toString('base64url').slice(0, 14)}`,
      title: name.replace(/Shopee/gi, 'Sộp Pe'),
      subtitle: 'Chiến dịch chính thức đang mở hoa hồng trên Sộp Pe',
      badge: 'SỰ KIỆN HOT',
      commissionLabel: pct > 0 ? `Hoàn tới ${Math.max(1, +(pct * 0.7).toFixed(1))}%` : 'Hoàn tiền tự động',
      imageUrl: n.imageUrl || null,
      gradient: 'from-orange-600 via-rose-500 to-pink-600',
      icon: '🔥',
      targetUrl: link,
    });
    if (normalized.length >= 8) break;
  }

  await setSetting('shopee_synced_campaigns_json', JSON.stringify(normalized));
  await setSetting('shopee_synced_campaigns_at', new Date().toISOString());
  return { saved: normalized.length };
}
