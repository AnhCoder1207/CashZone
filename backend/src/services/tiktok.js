import { pushTask, getQueueSize } from './tiktokQueue.js';
import { getSetting } from '../db/schema.js';

export class TikTokAffiliateError extends Error {
  constructor(message, { statusCode = 400, code = 'TIKTOK_AFFILIATE_ERROR' } = {}) {
    super(message);
    this.name = 'TikTokAffiliateError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function isTikTokAccessTradeConfigured() {
  return true;
}

export function describeTikTokSetup() {
  return {
    provider: 'accesstrade_deeplink',
    apiVersion: 'v3',
    configured: true,
    endpoint: 'accesstrade_v1',
  };
}

/**
 * Tự động phân tích & tạo link hoàn tiền TikTok Shop (Ưu tiên RioHub Developer API)
 */
export async function createTikTokAffiliateLink({ productUrl, subId }) {
  const url = String(productUrl || '').trim();
  if (!url) {
    throw new TikTokAffiliateError('Vui lòng cung cấp link sản phẩm TikTok.');
  }

  const providerPrimary = getSetting('tiktok_provider_primary', 'auto');
  let riohubWarning = null;

  // 1. Ưu tiên RioHub Developer API theo cấu hình (riohub / auto)
  if (providerPrimary === 'riohub' || providerPrimary === 'auto') {
    try {
      const { getRioHubConfig, createRioHubAffiliateLink } = await import('./riohub.js');
      const riohub = getRioHubConfig();
      if (riohub.enabled) {
        const rioRes = await createRioHubAffiliateLink({ productUrl: url, subId });
        return {
          ...rioRes,
          provider: 'riohub',
        };
      }
    } catch (errRioHub) {
      riohubWarning = errRioHub.message || null;
      console.warn('[RioHub API Fallback]', errRioHub.code || 'ERR', errRioHub.message);
    }
  }

  // 2. Thử qua Chrome Extension queue nếu có sẵn (chỉ khi có worker đang lắng nghe)
  if (getQueueSize() > 0 && getQueueSize() <= 20) {
    try {
      const extUrl = await Promise.race([
        pushTask(url),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500)),
      ]);
      if (extUrl) {
        return {
          affiliateUrl: extUrl,
          accessTradeShortUrl: extUrl,
          productId: null,
          productName: null,
          productImage: null,
          productPrice: null,
          commissionAmount: null,
          shopName: null,
          currency: 'VND',
          provider: 'tiktok_extension',
          rawMessage: 'Success via Extension',
        };
      }
    } catch {}
  }

  // 3. Fallback thông minh: Giải nén link TikTok, trích xuất og_info & tạo link sạch
  try {
    const UA =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
    let finalUrl = url;
    if (/^(?:https?:\/\/)?(?:vt|vm|m)\.tiktok\.com\//i.test(url) || /tiktok\.com\/t\//i.test(url)) {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (res?.url) finalUrl = res.url;
    }

    let productId = null;
    let productName = null;
    let productImage = null;

    try {
      const u = new URL(finalUrl);
      const m =
        u.pathname.match(/\/view\/product\/(\d{15,22})/i) ||
        u.pathname.match(/\/product\/(\d{15,22})/i) ||
        finalUrl.match(/[?&]product_id=(\d{15,22})/i);
      if (m) productId = m[1];

      const ogInfoRaw = u.searchParams.get('og_info');
      if (ogInfoRaw) {
        let ogInfo = null;
        try {
          ogInfo = JSON.parse(ogInfoRaw);
        } catch {
          try {
            ogInfo = JSON.parse(decodeURIComponent(ogInfoRaw));
          } catch {}
        }
        if (ogInfo?.title) productName = ogInfo.title;
        if (ogInfo?.image) productImage = ogInfo.image.replace(/\\u002F/g, '/');
      }
    } catch {}

    const cleanTargetUrl = productId
      ? `https://www.tiktok.com/view/product/${productId}`
      : finalUrl;

    return {
      affiliateUrl: cleanTargetUrl,
      accessTradeShortUrl: cleanTargetUrl,
      productId: productId || 'tiktok_shop',
      productName,
      productImage,
      productPrice: null,
      commissionAmount: 0,
      commissionRate: 0,
      shopName: 'TikTok Shop',
      currency: 'VND',
      provider: 'tiktok_direct_fallback',
      commissionWarning:
        riohubWarning ||
        'Sản phẩm này hiện chưa mở hoa hồng Affiliate công khai trên TikTok Shop.',
      rawMessage: 'Fallback via TikTok Canonical Resolver',
    };
  } catch (error) {
    throw new TikTokAffiliateError(
      error.message || 'Không thể tạo link hoàn tiền TikTok.',
      { statusCode: 500, code: 'TIKTOK_CONVERT_ERROR' }
    );
  }
}

export const __testing = {};
