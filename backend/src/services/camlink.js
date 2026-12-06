import {
  isShopeeDirectCookieEnabled,
  convertShopeeLinkDirect,
  fetchShopeeDirectConversionReports,
  alertCookieExpiredViaTelegram,
} from './shopeeDirectCookie.js';

/**
 * Adapter nội bộ cho Sộp Pe Direct Cookie (Đã loại bỏ hoàn toàn API Camlink / apicam.hoantienz.com).
 * Mọi luồng tạo link & kéo đơn đều chạy trực tiếp qua Cookie Sộp Pe Affiliate;
 * khi Cookie hết hạn (die), hệ thống tự động cảnh báo qua Telegram Bot và chuyển sang phương pháp dự phòng (an_redir / AddLiveTag).
 */

export async function alertCamlinkCookieExpiredViaTelegram(reason = '') {
  return alertCookieExpiredViaTelegram(reason);
}

export function isCamlinkEnabled() {
  return isShopeeDirectCookieEnabled();
}

export function getCamlinkStatus() {
  const active = isShopeeDirectCookieEnabled();
  return {
    directCookieActive: active,
    enabled: active,
    circuitOpen: false,
    circuitBrokenUntil: null,
    lastReason: null,
  };
}

/**
 * Sanitize sub_id (chỉ gồm a-z, 0-9)
 */
export function sanitizeSubId(subId) {
  if (!subId) return '';
  return String(subId).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32);
}

/**
 * Chuyển đổi link Sộp Pe trực tiếp qua Cookie nội bộ
 */
export async function convertShopeeLinkWithCamlink(originalUrl, subId = '') {
  const cleanSubId = sanitizeSubId(subId);

  if (!isShopeeDirectCookieEnabled()) {
    throw new Error('Cookie Sộp Pe Affiliate chưa cấu hình hoặc đã hết hạn — hệ thống đang dùng phương pháp dự phòng.');
  }

  const directRes = await convertShopeeLinkDirect(originalUrl, cleanSubId);
  return {
    shortLink: directRes.shortLink || '',
    longLink: directRes.longLink || '',
    failCode: directRes.failCode || 0,
    meta: { engine: 'shopee_direct_cookie_native' },
  };
}

/**
 * Lấy danh sách báo cáo đơn hàng trực tiếp từ Sộp Pe Affiliate v3
 */
export async function fetchCamlinkConversionReports({
  startDate,
  endDate,
  page = 1,
  limit = 100,
  orderId = '',
  status = '',
} = {}) {
  if (!isShopeeDirectCookieEnabled()) {
    throw new Error('Cookie Sộp Pe Affiliate chưa cấu hình hoặc đã hết hạn — chuyển sang đồng bộ dự phòng.');
  }

  return fetchShopeeDirectConversionReports({
    startDate,
    endDate,
    page,
    limit,
    orderId,
    status,
  });
}
