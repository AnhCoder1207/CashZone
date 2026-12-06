import { getSetting } from '../db/schema.js';

export const DEFAULT_CAMPAIGN_MAP = {
  agoda: '6817930100651517825',
  vexere: '5222734619328835827',
  traveloka: '6654251588167732819',
  klook: '4704521809526929067',
  highlands: '6709203674879803188',
  cellphones: '6259155740535091857',
  lazada: '5087153089503673507',
  tiki: '4348614231480407268',
  thecoffeehouse: '6699917486599106569',
  kokomi: '7013785652904745954',
};

/**
 * In-memory Circuit Breaker state cho từng Campaign AccessTrade
 * Map<campaignId, { failures: number, lastFailAt: number, isOpen: boolean, lastCheckedAt: number }>
 */
const circuitBreakerState = new Map();
const CIRCUIT_COOLDOWN_MS = 10 * 60 * 1000; // 10 phút tự thử lại
const PROBE_CACHE_TTL_MS = 15 * 60 * 1000; // Cache trạng thái khoẻ 15 phút

export function getCampaignIdForBrand(brandKey) {
  const dbCid = getSetting(`at_cid_${brandKey}`, '');
  if (dbCid && dbCid.trim()) return dbCid.trim();
  return DEFAULT_CAMPAIGN_MAP[brandKey] || null;
}

export function detectCampaignId(url) {
  const u = String(url || '').toLowerCase();
  if (u.includes('agoda.com')) return getCampaignIdForBrand('agoda');
  if (u.includes('vexere.com')) return getCampaignIdForBrand('vexere');
  if (u.includes('traveloka.com')) return getCampaignIdForBrand('traveloka');
  if (u.includes('klook.com')) return getCampaignIdForBrand('klook');
  if (u.includes('thecoffeehouse') || u.includes('promothecoffeeehouse')) return getCampaignIdForBrand('thecoffeehouse');
  if (u.includes('kokomi') || u.includes('796902638343367480')) return getCampaignIdForBrand('kokomi');
  if (u.includes('highlands') || u.includes('highlands-coffee') || u.includes('327411629127312067')) return getCampaignIdForBrand('highlands');
  if (u.includes('cellphones.com')) return getCampaignIdForBrand('cellphones');
  if (u.includes('lazada.vn') || u.includes('s.lazada')) return getCampaignIdForBrand('lazada');
  if (u.includes('tiki.vn')) return getCampaignIdForBrand('tiki');
  return null;
}

export function accessTradeApiKey() {
  const dbKey = String(getSetting('accesstrade_access_key', '') || '').trim();
  const envKey = String(process.env.AT_API_KEY || process.env.ACCESSTRADE_API_KEY || process.env.ACCESSTRADE_ACCESS_KEY || '').trim();
  if (dbKey.length >= 24 && !dbKey.includes('@')) return dbKey;
  return envKey || dbKey;
}

export function getAccessTradePublisherId() {
  const pid = (getSetting('accesstrade_publisher_id', '5873068354112377014') || '').trim();
  if (!pid || !/^\d+$/.test(pid)) {
    return '5873068354112377014';
  }
  return pid;
}

/**
 * Kiểm tra sức khỏe link AccessTrade (Timeout 2.5s)
 */
export async function probeLinkHealth(deepLinkUrl) {
  try {
    const res = await fetch(deepLinkUrl, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(2500),
    });
    if (res.status >= 500 || res.status === 404) {
      return false;
    }
    const loc = String(res.headers.get('location') || '').toLowerCase();
    if (loc.includes('error') || loc.includes('paused') || loc.includes('not_found')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Tạo URL Fallback an toàn khi chiến dịch AccessTrade bảo trì hoặc lỗi 500
 * Tuyệt đối không để khách hàng hoặc Googlebot gặp trang lỗi 500
 */
export function buildGracefulFallbackUrl(cleanUrl) {
  const u = String(cleanUrl || '').trim();
  if (/^https?:\/\//i.test(u) && !u.includes('isclix.com') && !u.includes('accesstrade')) {
    return u;
  }
  return 'https://cashzone.vn/vouchers?fallback=partner_maintenance';
}

export function getAccessTradeCircuitStatus() {
  const out = {};
  for (const [cid, st] of circuitBreakerState.entries()) {
    out[cid] = st;
  }
  return out;
}

export async function createAccessTradeLink({ productUrl, subId, userEmail = '' }) {
  const publisherId = getAccessTradePublisherId();
  const campaignId = detectCampaignId(productUrl);
  const cleanUrl = String(productUrl || '').trim();

  // Nếu không khớp bất kỳ chiến dịch AccessTrade nào -> Trả về fallback an toàn thay vì gắn bừa campaign Agoda gây lỗi 500
  if (!campaignId) {
    return buildGracefulFallbackUrl(cleanUrl);
  }

  const deepLink = `https://go.isclix.com/deep_link/${publisherId}/${campaignId}?url=${encodeURIComponent(cleanUrl)}&utm_source=cashzone&utm_medium=website&utm_campaign=cashback&utm_content=${encodeURIComponent(subId || '')}`;

  const state = circuitBreakerState.get(campaignId) || {
    failures: 0,
    lastFailAt: 0,
    isOpen: false,
    lastCheckedAt: 0,
  };

  const now = Date.now();

  // Nếu Circuit đang OPEN và chưa hết thời gian cooldown -> Fallback ngay lập tức (0ms)
  if (state.isOpen && now - state.lastFailAt < CIRCUIT_COOLDOWN_MS) {
    return buildGracefulFallbackUrl(cleanUrl);
  }

  // Nếu đã kiểm tra gần đây và khoẻ mạnh -> Trả về ngay không cần đợi probe
  if (!state.isOpen && now - state.lastCheckedAt < PROBE_CACHE_TTL_MS && state.lastCheckedAt > 0) {
    return deepLink;
  }

  // Kiểm tra nhanh sức khỏe link (tối đa 2.5s)
  const healthy = await probeLinkHealth(deepLink);
  if (!healthy) {
    state.failures += 1;
    state.lastFailAt = now;
    if (state.failures >= 2) {
      state.isOpen = true;
    }
    circuitBreakerState.set(campaignId, state);
    return buildGracefulFallbackUrl(cleanUrl);
  }

  state.failures = 0;
  state.isOpen = false;
  state.lastCheckedAt = now;
  circuitBreakerState.set(campaignId, state);

  return deepLink;
}
