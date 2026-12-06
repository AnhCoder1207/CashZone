import { getSetting, setSetting } from '../db/schema.js';

/**
 * Native Sộp Pe Affiliate Client & Cookie Parser
 * Ported 1:1 from AnhCoder1207/APISHOPEE (ShopeeAffiliateClient.php, ShopeeCookieParser.php, ShopeeConnectionService.php)
 * Chạy trực tiếp trên CashZone.vn bằng Cookie Sộp Pe Affiliate mà KHÔNG cần gọi qua API trung gian (apicam/camlink).
 */

const SHOPEE_BASE_API = (process.env.SHOPEE_BASE_API || 'https://affiliate.shopee.vn/api/v3').replace(/\/+$/, '');
const SHOPEE_GQL_BATCH_CUSTOM_LINK = `${SHOPEE_BASE_API}/gql?q=batchCustomLink`;
const SHOPEE_REPORT_LIST_ENDPOINT = `${SHOPEE_BASE_API}/report/list`;

const CLIENT_HINT = '"Not(A:Brand";v="99", "Google Chrome";v="133", "Chromium";v="133"';
const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/133 Safari/537.36';

const REQUIRED_COOKIES = ['SPC_ST', 'SPC_U'];
const ALLOWED_SHOPEE_HOSTS = ['shopee.vn', 's.shopee.vn', 'shopee.com.vn', 'shope.ee', 'shp.ee', 'vn.shp.ee'];

let lastTelegramAlertTime = 0;
let gqlLinkChallengeUntil = 0; // Tạm ngắt gọi batchCustomLink 15 phút khi gặp mã 90309999 (nhưng vẫn giữ ACTIVE cho report/list)

/**
 * Cảnh báo qua Telegram khi Cookie Sộp Pe Affiliate hết hạn (debounce 30 phút)
 */
export async function alertCookieExpiredViaTelegram(reason = '') {
  const now = Date.now();
  if (now - lastTelegramAlertTime < 30 * 60 * 1000) {
    return;
  }
  lastTelegramAlertTime = now;

  try {
    const { sendTelegram } = await import('./telegram.js');
    const msg =
      `⚠️ <b>[CẢNH BÁO SỚM] COOKIE SỘP PE AFFILIATE SẮP / ĐÃ HẾT HẠN!</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `🔴 <b>Tình trạng:</b> <code>${String(reason || 'SHOPEE_SESSION_EXPIRED').replace(/[<>&]/g, '')}</code>\n` +
      `🛡️ <b>Dự phòng tự động:</b> Hệ thống vẫn giữ link <code>an_redir</code> để không mất click của khách.\n\n` +
      `⚡ <b>CẬP NHẬT NHANH 5 GIÂY NGAY TRÊN TELEGRAM:</b>\n` +
      `Chỉ cần gửi tin nhắn vào khung chat này theo cú pháp:\n` +
      `<code>/setcookie SPC_ST=...; SPC_U=...</code>\n` +
      `<i>(Hoặc mở Chrome Extension bấm 1 chạm Đồng bộ Cookie là xong ngay!)</i>`;
    await sendTelegram(msg, { parse_mode: 'HTML' });
  } catch (err) {
    console.error('[ShopeeDirectCookie] Lỗi gửi cảnh báo Telegram:', err.message);
  }
}

/**
 * Lấy chuỗi Cookie Sộp Pe Affiliate từ DB settings hoặc biến môi trường
 */
export function getShopeeDirectCookie() {
  const custom = getSetting('shopee_direct_cookie', '');
  if (custom && custom.trim()) return custom.trim();
  return process.env.SHOPEE_DIRECT_COOKIE || '';
}

/**
 * Kiểm tra xem Cookie Direct đã được cấu hình chưa
 */
export function isShopeeDirectCookieConfigured() {
  const cookie = getShopeeDirectCookie();
  return Boolean(cookie && cookie.length > 20);
}

/**
 * Kiểm tra tính năng Sộp Pe Direct Cookie có đang hoạt động không
 */
export function isShopeeDirectCookieEnabled() {
  const enabled = getSetting('shopee_direct_cookie_enabled', '1');
  const status = getSetting('shopee_cookie_status', 'ACTIVE');
  return enabled !== '0' && isShopeeDirectCookieConfigured() && status !== 'EXPIRED';
}

/**
 * Phân tích chuỗi cookie dạng key=value; thành Object
 */
export function parseCookieMap(cookieString) {
  const map = {};
  if (!cookieString || typeof cookieString !== 'string') return map;
  const parts = cookieString.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (key) map[key] = val;
    }
  }
  return map;
}

/**
 * Ghép Cookie Map thành chuỗi Cookie HTTP Header
 */
export function stringifyCookieMap(cookieMap) {
  return Object.entries(cookieMap)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

/**
 * Port 1:1 từ ShopeeCookieParser.php (AnhCoder1207/APISHOPEE)
 * Hỗ trợ cả 2 định dạng đầu vào:
 *  1. File/Chuỗi JSON xuất từ Extension (Cookie-Editor, EditThisCookie, J2Team Cookies: mảng `[...]` hoặc `{ cookies: [...] }`)
 *  2. Chuỗi Raw Cookie Header (`SPC_ST=...; SPC_U=...; ...`)
 * @returns {{ cookieHeader: string, cookieCount: number, hasRequired: boolean, missing: string[] }}
 */
export function parseShopeeCookieInput(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text) {
    throw new Error('Vui lòng dán nội dung Cookie JSON hoặc chuỗi Cookie Header của affiliate.shopee.vn.');
  }
  if (Buffer.byteLength(text, 'utf8') > 512000) {
    throw new Error('Dữ liệu cookie lớn hơn 500 KB. Hãy chỉ xuất cookie của affiliate.shopee.vn.');
  }

  // Trường hợp 1: Định dạng JSON (Mảng [...] hoặc Object { cookies: [...] })
  if (text.startsWith('[') || text.startsWith('{')) {
    let root;
    try {
      root = JSON.parse(text);
    } catch {
      throw new Error('Nội dung JSON cookie không hợp lệ. Hãy kiểm tra lại file JSON hoặc dán chuỗi Cookie phẳng.');
    }

    const cookies = Array.isArray(root) ? root : (Array.isArray(root?.cookies) ? root.cookies : null);
    if (!cookies || cookies.length === 0 || cookies.length > 300) {
      throw new Error('JSON này không chứa danh sách cookie Sộp Pe hợp lệ.');
    }

    const selected = {};
    const expiredRequired = [];
    const nowSec = Math.floor(Date.now() / 1000);

    for (const cookie of cookies) {
      if (!cookie || typeof cookie !== 'object') continue;

      const rawDomain = String(cookie.domain || '').toLowerCase().replace(/^\.+/, '');
      const hostOnly = cookie.hostOnly === true;
      const matchesDomain =
        rawDomain === '' ||
        ((rawDomain === 'shopee.vn' || rawDomain.endsWith('.shopee.vn')) &&
          (!hostOnly || rawDomain === 'affiliate.shopee.vn' || rawDomain === 'shopee.vn'));

      if (!matchesDomain) continue;

      const name = String(cookie.name || '').trim();
      const value = String(cookie.value ?? '');
      const expires = cookie.expirationDate ?? cookie.expires ?? null;

      if (expires !== null && expires !== '' && !Number.isNaN(Number(expires)) && Number(expires) > 0 && Number(expires) <= nowSec) {
        if (REQUIRED_COOKIES.includes(name)) {
          expiredRequired.push(name);
        }
        continue;
      }

      if (!name || !value || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
        continue;
      }
      if (/[;\x00-\x1F\x7F]/.test(value)) {
        continue;
      }

      selected[name] = value;
    }

    const missing = REQUIRED_COOKIES.filter((reqKey) => !selected[reqKey]);
    if (missing.length > 0) {
      if (expiredRequired.length > 0) {
        throw new Error('File cookie này đã hết phiên đăng nhập Sộp Pe (SPC_ST/SPC_U hết hạn). Hãy đăng nhập lại affiliate.shopee.vn và xuất cookie mới.');
      }
      throw new Error(`Cookie thiếu khóa phiên đăng nhập bắt buộc (${missing.join(', ')}). Hãy đăng nhập affiliate.shopee.vn trước khi xuất cookie.`);
    }

    const cookieHeader = stringifyCookieMap(selected);
    if (cookieHeader.length > 32000) {
      throw new Error('Chuỗi cookie vượt quá 32 KB. Hãy chỉ xuất cookie riêng cho affiliate.shopee.vn.');
    }

    return {
      cookieHeader,
      cookieCount: Object.keys(selected).length,
      hasRequired: true,
      missing: [],
    };
  }

  // Trường hợp 2: Chuỗi Cookie Header phẳng (ví dụ: SPC_ST=...; SPC_U=...;)
  const cleanedRaw = text.replace(/^cookie\s*:\s*/i, '').trim();
  const map = parseCookieMap(cleanedRaw);
  const selected = {};
  for (const [k, v] of Object.entries(map)) {
    if (!k || !v) continue;
    if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(k)) continue;
    if (/[;\x00-\x1F\x7F]/.test(v)) continue;
    selected[k] = v;
  }

  const missing = REQUIRED_COOKIES.filter((reqKey) => !selected[reqKey]);
  if (missing.length > 0 && !selected['SPC_EC'] && !selected['SPC_SI']) {
    throw new Error(`Chuỗi cookie chưa chứa phiên đăng nhập Sộp Pe Affiliate (thiếu ${missing.join(', ')}). Hãy copy đủ Cookie từ trang affiliate.shopee.vn.`);
  }

  const cookieHeader = stringifyCookieMap(selected);
  return {
    cookieHeader,
    cookieCount: Object.keys(selected).length,
    hasRequired: missing.length === 0,
    missing,
  };
}

/**
 * Tự động cập nhật cookie mới từ Set-Cookie headers của Sộp Pe (Rolling Token)
 */
export async function updateCookieFromResponse(response, currentCookie) {
  try {
    const setCookies =
      typeof response.headers?.getSetCookie === 'function'
        ? response.headers.getSetCookie()
        : response.headers?.get('set-cookie')
          ? [response.headers.get('set-cookie')]
          : [];

    if (!setCookies || setCookies.length === 0) return currentCookie;

    const currentMap = parseCookieMap(currentCookie);
    let changed = false;

    for (const sc of setCookies) {
      const parts = String(sc || '').split(';');
      if (!parts.length) continue;
      const [pair] = parts;
      const eqIdx = pair.indexOf('=');
      if (eqIdx !== -1) {
        const k = pair.slice(0, eqIdx).trim();
        const v = pair.slice(eqIdx + 1).trim();
        if (k && v && v !== 'deleted' && currentMap[k] !== v) {
          currentMap[k] = v;
          changed = true;
        }
      }
    }

    if (changed) {
      const newCookieStr = stringifyCookieMap(currentMap);
      await setSetting('shopee_direct_cookie', newCookieStr);
      await setSetting('shopee_cookie_last_refreshed_at', new Date().toISOString());
      return newCookieStr;
    }
  } catch (err) {
    console.error('[ShopeeDirectCookie] Lỗi cập nhật rolling cookie:', err.message);
  }
  return currentCookie;
}

/**
 * Kiểm tra lỗi hết hạn phiên đăng nhập chuẩn ShopeeAffiliateClient::isAuthError (APISHOPEE)
 */
export function isShopeeAuthError(status, json) {
  if (!json || typeof json !== 'object') {
    return status === 401 || status === 403;
  }

  const error = String(json.error ?? '');
  const errorCode = String(json.error_code ?? json?.data?.error_code ?? '');
  const code = String(
    json.code ?? json?.data?.code ?? json?.errors?.[0]?.extensions?.code ?? ''
  );

  // error 90309999 / HTTP 403 trên batchCustomLink kể cả khi is_login=true vẫn là lỗi xác minh/cookie bị chặn
  if (
    status === 401 ||
    status === 403 ||
    ['401', '403', '90309999'].includes(error) ||
    ['401', '403', '90309999'].includes(errorCode) ||
    ['401', '403', '90309999'].includes(code) ||
    json.is_login === false
  ) {
    return true;
  }

  return false;
}

/**
 * Tạo bộ Headers chuẩn ShopeeAffiliateClient::request (APISHOPEE)
 */
function buildShopeeHeaders(cookie) {
  const cookieMap = parseCookieMap(cookie);
  const csrfToken = cookieMap.csrftoken || cookieMap.CSRFTOKEN || '';
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/plain, */*',
    'Cookie': cookie,
    'Origin': 'https://affiliate.shopee.vn',
    'Referer': 'https://affiliate.shopee.vn/offer/custom_link',
    'User-Agent': getSetting('shopee_user_agent', DEFAULT_USER_AGENT) || DEFAULT_USER_AGENT,
    'sec-ch-ua': CLIENT_HINT,
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-origin',
    ...(csrfToken ? { 'x-csrftoken': csrfToken } : {}),
  };
}

/**
 * Kiểm tra danh sách link Sộp Pe hợp lệ (ShopeeAffiliateClient::validateLinks)
 */
export function validateShopeeLinks(links) {
  for (const link of links) {
    try {
      const u = new URL(link);
      const host = u.hostname.toLowerCase();
      const validHost =
        ALLOWED_SHOPEE_HOSTS.includes(host) ||
        host.endsWith('.shopee.vn') ||
        host.endsWith('.shopee.com.vn') ||
        host.endsWith('.shp.ee') ||
        host.endsWith('.shope.ee');
      if (u.protocol !== 'https:' || !validHost) {
        throw new Error(`Chỉ chấp nhận đường dẫn HTTPS thuộc Shopee (${link}).`);
      }
    } catch (e) {
      throw new Error(e.message || 'Đường dẫn Sộp Pe không hợp lệ.');
    }
  }
}

/**
 * Chuyển đổi ngày YYYY-MM-DD sang Unix Timestamp (múi giờ Asia/Ho_Chi_Minh GMT+7)
 * Port từ ShopeeAffiliateClient::dateToTimestamp
 */
export function dateToVnTimestamp(dateStr, endOfDay = false) {
  if (!dateStr) {
    const now = new Date();
    return Math.floor(now.getTime() / 1000);
  }
  if (typeof dateStr === 'number') {
    return dateStr > 1e11 ? Math.floor(dateStr / 1000) : Math.floor(dateStr);
  }
  const clean = String(dateStr).trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const iso = endOfDay
      ? `${clean}T23:59:59+07:00`
      : `${clean}T00:00:00+07:00`;
    const ts = Math.floor(new Date(iso).getTime() / 1000);
    if (!Number.isNaN(ts)) return ts;
  }
  const fallback = Math.floor(new Date(dateStr).getTime() / 1000);
  return Number.isNaN(fallback) ? Math.floor(Date.now() / 1000) : fallback;
}

/**
 * Xác thực và bóc tách dữ liệu trả về từ Sộp Pe (Port 1:1 từ ShopeeAffiliateClient::payload)
 */
async function validateShopeePayload(res, json, expectedPath, allowNull = false, updateState = true) {
  if (isShopeeAuthError(res.status, json)) {
    const isHardExpired = res.status === 401 || json?.is_login === false;
    const msg = isHardExpired
      ? 'Phiên đăng nhập Sộp Pe Affiliate đã hết hạn. Hãy đăng nhập lại affiliate.shopee.vn và cập nhật Cookie mới trong Admin.'
      : 'Sộp Pe Affiliate đang chặn tạo link (HTTP 403 / lỗi 90309999 - cần xác minh hoặc cập nhật lại Cookie có csrftoken trên affiliate.shopee.vn).';
    if (updateState) {
      if (isHardExpired) {
        await setSetting('shopee_cookie_status', 'EXPIRED');
        await setSetting('shopee_cookie_last_error', 'SHOPEE_SESSION_EXPIRED');
        await alertCookieExpiredViaTelegram(msg);
      } else {
        // Phiên đăng nhập vẫn sống (is_login=true, kéo đơn report/list vẫn 200 OK), chỉ riêng tạo link GraphQL bị 90309999 -> ngắt tạm 15p sang an_redir, KHÔNG báo giả Cookie die
        gqlLinkChallengeUntil = Date.now() + 15 * 60 * 1000;
        await setSetting('shopee_cookie_last_error', 'SHOPEE_LINK_CHALLENGE_90309999');
      }
    }
    const err = new Error(msg);
    err.code = isHardExpired ? 'SHOPEE_SESSION_EXPIRED' : 'SHOPEE_LINK_CHALLENGE_90309999';
    throw err;
  }

  if (!res.ok || !json || typeof json !== 'object') {
    const msg =
      json?.is_login === true
        ? 'Sộp Pe vẫn nhận ra tài khoản nhưng chưa chấp nhận yêu cầu này. Vui lòng thử lại sau ít phút.'
        : `Sộp Pe trả về phản hồi không hợp lệ (HTTP ${res.status}).`;
    const err = new Error(msg);
    err.code = 'SHOPEE_UPSTREAM_ERROR';
    throw err;
  }

  if (Array.isArray(json.errors) && json.errors.length > 0) {
    const msg = json.errors[0]?.message || 'Sộp Pe từ chối xử lý yêu cầu GraphQL này.';
    const err = new Error(msg);
    err.code = 'SHOPEE_REQUEST_REJECTED';
    throw err;
  }

  const rawErr = json.error ?? json.error_code;
  if (rawErr !== undefined && rawErr !== null && !['', '0', 0].includes(rawErr)) {
    const msg = json.msg || json.message || `Sộp Pe trả về mã lỗi: ${rawErr}`;
    const err = new Error(msg);
    err.code = 'SHOPEE_REQUEST_REJECTED';
    throw err;
  }

  if (json.code !== undefined && json.code !== null && String(json.code) !== '0') {
    const msg = json.msg || json.message || `Sộp Pe trả về code=${json.code}`;
    const err = new Error(msg);
    err.code = 'SHOPEE_REQUEST_REJECTED';
    throw err;
  }

  const parts = expectedPath.split('.');
  let current = json;
  for (const p of parts) {
    current = current?.[p];
  }

  if (allowNull && (current === null || current === undefined)) {
    if (updateState) {
      await setSetting('shopee_cookie_status', 'ACTIVE');
      await setSetting('shopee_cookie_last_success_at', new Date().toISOString());
      await setSetting('shopee_cookie_last_error', '');
    }
    return [];
  }

  if (!Array.isArray(current)) {
    const err = new Error('Sộp Pe trả về dữ liệu chưa đầy đủ.');
    err.code = 'SHOPEE_INVALID_RESPONSE';
    throw err;
  }

  if (updateState) {
    await setSetting('shopee_cookie_status', 'ACTIVE');
    await setSetting('shopee_cookie_last_success_at', new Date().toISOString());
    await setSetting('shopee_cookie_last_error', '');
  }

  return current;
}

/**
 * 1. Chuyển đổi danh sách link Sộp Pe trực tiếp qua Cookie (tối đa 5 link/lần)
 * Port 1:1 từ ShopeeAffiliateClient::convertLinks (AnhCoder1207/APISHOPEE)
 */
export async function convertShopeeLinksBatchDirect(
  originalLinks,
  { subId1 = '', subId2 = '', subId3 = '', subId4 = '', subId5 = '', customCookie = null } = {}
) {
  const cookie = customCookie || getShopeeDirectCookie();
  if (!cookie) {
    throw new Error('Chưa cấu hình Cookie Sộp Pe Affiliate (shopee_direct_cookie).');
  }
  if (!customCookie && Date.now() < gqlLinkChallengeUntil) {
    const fastErr = new Error('Tạm chuyển sang tạo link dự phòng an_redir (cooldown 90309999).');
    fastErr.code = 'SHOPEE_LINK_CHALLENGE_90309999';
    throw fastErr;
  }

  const links = (Array.isArray(originalLinks) ? originalLinks : [originalLinks])
    .map((l) => String(l || '').trim())
    .filter(Boolean)
    .slice(0, 5);

  if (links.length === 0) {
    throw new Error('Thiếu đường dẫn sản phẩm Sộp Pe cần chuyển đổi.');
  }

  validateShopeeLinks(links);

  const cleanSub = (val) => String(val || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const linkParams = links.map((link) => ({
    originalLink: link,
    advancedLinkParams: {
      subId1: cleanSub(subId1),
      subId2: cleanSub(subId2),
      subId3: cleanSub(subId3),
      subId4: cleanSub(subId4),
      subId5: cleanSub(subId5),
    },
  }));

  const bodyPayload = {
    operationName: 'batchGetCustomLink',
    query:
      'query batchGetCustomLink($linkParams: [CustomLinkParam!], $sourceCaller: SourceCaller) { batchCustomLink(linkParams: $linkParams, sourceCaller: $sourceCaller) { shortLink longLink failCode } }',
    variables: {
      linkParams,
      sourceCaller: 'CUSTOM_LINK_CALLER',
    },
  };

  const res = await fetch(SHOPEE_GQL_BATCH_CUSTOM_LINK, {
    method: 'POST',
    headers: buildShopeeHeaders(cookie),
    body: JSON.stringify(bodyPayload),
    signal: AbortSignal.timeout(15000),
  });

  if (!customCookie) {
    await updateCookieFromResponse(res, cookie);
  }

  const json = await res.json().catch(() => null);
  const items = await validateShopeePayload(res, json, 'data.batchCustomLink', false, !customCookie);

  return {
    items,
    raw: json,
  };
}

/**
 * Chuyển đổi 1 link Sộp Pe trực tiếp qua Cookie
 */
export async function convertShopeeLinkDirect(originalUrl, subId = '', extraSubIds = {}) {
  const { items, raw } = await convertShopeeLinksBatchDirect([originalUrl], {
    subId1: subId,
    ...extraSubIds,
  });

  const batch = items?.[0];
  if (!batch) {
    throw new Error('Sộp Pe không trả về dữ liệu link rút gọn.');
  }

  const shortLink = batch.shortLink || '';
  const longLink = batch.longLink || '';

  if (batch.failCode && batch.failCode !== 0 && !shortLink && !longLink) {
    throw new Error(`Sản phẩm này không hỗ trợ tạo link hoa hồng (Mã lỗi failCode: ${batch.failCode})`);
  }

  return {
    shortLink,
    longLink,
    failCode: batch.failCode || 0,
    subId: String(subId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32),
    raw,
  };
}

/**
 * 2. Lấy báo cáo chuyển đổi / đối soát đơn hàng trực tiếp từ Sộp Pe Affiliate REST API
 * Port 1:1 từ ShopeeAffiliateClient::conversionReports (GET https://affiliate.shopee.vn/api/v3/report/list)
 */
export async function fetchShopeeDirectConversionReports({
  startDate,
  endDate,
  page = 1,
  limit = 100,
  orderId = '',
  status = '',
  customCookie = null,
} = {}) {
  const cookie = customCookie || getShopeeDirectCookie();
  if (!cookie) {
    throw new Error('Chưa cấu hình Cookie Sộp Pe Affiliate (shopee_direct_cookie).');
  }

  const vnNowMs = Date.now() + 7 * 3600 * 1000;
  let startStr = startDate;
  let endStr = endDate;
  if (!startStr) {
    startStr = new Date(vnNowMs - 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  }
  if (!endStr) {
    endStr = new Date(vnNowMs).toISOString().slice(0, 10);
  }

  const startTs = dateToVnTimestamp(startStr, false);
  const endTs = dateToVnTimestamp(endStr, true);
  if (startTs > endTs) {
    throw new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
  }

  const queryParams = new URLSearchParams({
    page_num: String(Number(page) || 1),
    page_size: String(Math.min(Math.max(Number(limit) || 100, 10), 100)),
    purchase_time_s: String(startTs),
    purchase_time_e: String(endTs),
    version: '1',
  });

  if (orderId && String(orderId).trim()) {
    queryParams.set('order_sn', String(orderId).trim());
  }
  if (status !== undefined && status !== null && String(status).trim() !== '') {
    queryParams.set('order_status', String(status).trim());
  }

  const url = `${SHOPEE_REPORT_LIST_ENDPOINT}?${queryParams.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: buildShopeeHeaders(cookie),
    signal: AbortSignal.timeout(20000),
  });

  if (!customCookie) {
    await updateCookieFromResponse(res, cookie);
  }

  const json = await res.json().catch(() => null);
  const list = await validateShopeePayload(res, json, 'data.list', true, !customCookie);

  // Trích xuất thông tin tài khoản Affiliate nếu có trong danh sách báo cáo (ShopeeAffiliateClient::extractAffiliate)
  const first = Array.isArray(list) && list[0] ? list[0] : null;
  const affiliateInfo = {
    affiliate_id: first?.affiliate_id ? String(first.affiliate_id) : null,
    affiliate_name: first?.affiliate_name ? String(first.affiliate_name) : null,
  };

  if (!customCookie && affiliateInfo.affiliate_id) {
    await setSetting('shopee_direct_affiliate_id', affiliateInfo.affiliate_id);
    if (affiliateInfo.affiliate_name) {
      await setSetting('shopee_direct_affiliate_name', affiliateInfo.affiliate_name);
    }
  }

  // Chuẩn hóa cấu trúc trả về tương thích 100% với cả camlinkSync.js và shopeeDirectSync.js
  const conversions = list.map((entry) => {
    const orders = Array.isArray(entry.orders) ? entry.orders : [];
    const rawUtm = String(entry.utm_content || entry.direct_source || '');
    // Sộp Pe thường nối subId1-subId2-subId3-subId4-subId5 trong utm_content (vd: "u12_abc----")
    const primarySubId = rawUtm.split('-')[0] || entry.sub_id_1 || rawUtm;

    return {
      ...entry,
      checkout_id: String(entry.checkout_id || ''),
      sub_id_1: primarySubId,
      utm_content: primarySubId || rawUtm,
      affiliate_net_commission:
        entry.affiliate_net_commission ?? entry.estimated_total_commission ?? entry.commission ?? 0,
      estimated_total_commission:
        entry.estimated_total_commission ?? entry.affiliate_net_commission ?? entry.commission ?? 0,
      checkout_status: entry.checkout_status ?? entry.conversion_status ?? '',
      orders: orders.map((ord) => ({
        ...ord,
        order_id: ord.order_id || ord.order_sn || entry.checkout_id,
        order_sn: ord.order_sn || ord.order_id || entry.checkout_id,
        order_status: ord.order_status || ord.display_order_status || entry.checkout_status || '',
        purchase_time: ord.purchase_time || entry.purchase_time,
        items: (Array.isArray(ord.items) ? ord.items : []).map((it) => ({
          ...it,
          item_id: it.item_id ?? it.itemId,
          item_name: it.item_name ?? it.itemName,
          item_price: it.item_price ?? it.itemPrice ?? 0,
          actual_amount: it.actual_amount ?? it.actualAmount ?? it.item_price ?? 0,
          item_commission: it.item_commission ?? it.itemCommission ?? 0,
          img_code: it.img_code ?? it.image_code ?? null,
          image_url:
            it.image_url ||
            it.imageUrl ||
            (it.img_code ? `https://cf.shopee.vn/file/${it.img_code}` : null),
        })),
      })),
    };
  });

  return {
    success: true,
    conversions,
    totalCount: json?.data?.total_count ?? conversions.length,
    affiliateInfo,
    pageInfo: {
      page: Number(page) || 1,
      limit: Number(limit) || 100,
      total: json?.data?.total_count ?? conversions.length,
    },
    raw: json,
  };
}

/**
 * 3. Xác thực & Lưu kết nối Cookie mới (Port 1:1 từ ShopeeConnectionService::validate & create)
 * Hỗ trợ truyền vào JSON Cookie (Cookie-Editor) hoặc chuỗi Cookie Header phẳng
 */
export async function saveAndValidateShopeeCookie(rawCookieInput) {
  const parsed = parseShopeeCookieInput(rawCookieInput);
  const cookieHeader = parsed.cookieHeader;

  // Bước 1: Kiểm tra phiên đăng nhập qua API báo cáo hôm qua -> hôm nay (giống hệt ShopeeConnectionService::validate)
  const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);

  const reportCheck = await fetchShopeeDirectConversionReports({
    startDate: yesterday,
    endDate: today,
    limit: 20,
    page: 1,
    customCookie: cookieHeader,
  });

  // Bước 2: Thử tạo 1 shortlink thật để đảm bảo GraphQL batchGetCustomLink cũng thông suốt
  let testShortLink = null;
  try {
    const linkTest = await convertShopeeLinksBatchDirect(['https://shopee.vn'], {
      subId1: 'cashzone_check',
      customCookie: cookieHeader,
    });
    testShortLink = linkTest?.items?.[0]?.shortLink || linkTest?.items?.[0]?.longLink || null;
  } catch {
    // Nếu chỉ report/list thành công thì vẫn lưu kết nối
  }

  gqlLinkChallengeUntil = 0;
  await setSetting('shopee_direct_cookie', cookieHeader);
  await setSetting('shopee_direct_cookie_enabled', '1');
  await setSetting('shopee_cookie_status', 'ACTIVE');
  await setSetting('shopee_cookie_last_success_at', new Date().toISOString());
  await setSetting('shopee_cookie_last_refreshed_at', new Date().toISOString());
  await setSetting('shopee_cookie_last_error', '');

  if (reportCheck.affiliateInfo?.affiliate_id) {
    await setSetting('shopee_direct_affiliate_id', reportCheck.affiliateInfo.affiliate_id);
    if (!getSetting('shopee_affiliate_id', '')) {
      await setSetting('shopee_affiliate_id', reportCheck.affiliateInfo.affiliate_id);
    }
  }
  if (reportCheck.affiliateInfo?.affiliate_name) {
    await setSetting('shopee_direct_affiliate_name', reportCheck.affiliateInfo.affiliate_name);
  }

  return {
    ok: true,
    status: 'ACTIVE',
    cookieCount: parsed.cookieCount,
    cookieLength: cookieHeader.length,
    affiliateId:
      reportCheck.affiliateInfo?.affiliate_id ||
      getSetting('shopee_direct_affiliate_id', '') ||
      getSetting('shopee_affiliate_id', '') ||
      null,
    affiliateName:
      reportCheck.affiliateInfo?.affiliate_name ||
      getSetting('shopee_direct_affiliate_name', '') ||
      null,
    testShortLink,
    recentConversionsCount: reportCheck.totalCount || 0,
    message: '🟢 Đã xác thực & lưu Cookie Sộp Pe Affiliate thành công! Hệ thống tạo link và kéo đơn trực tiếp đã sẵn sàng.',
  };
}

/**
 * 4. Kiểm tra sức khỏe của Cookie hiện tại (Health Check)
 */
export async function checkShopeeCookieHealth() {
  if (!isShopeeDirectCookieConfigured()) {
    return {
      ok: false,
      status: 'NOT_CONFIGURED',
      message: 'Chưa cấu hình Cookie Sộp Pe Affiliate',
      cookieLength: 0,
    };
  }

  const cookie = getShopeeDirectCookie();
  const vnNowMs = Date.now() + 7 * 3600 * 1000;
  const yesterday = new Date(vnNowMs - 7 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const today = new Date(vnNowMs).toISOString().slice(0, 10);

  try {
    const reportCheck = await fetchShopeeDirectConversionReports({
      startDate: yesterday,
      endDate: today,
      limit: 20,
      page: 1,
    });

    await setSetting('shopee_cookie_status', 'ACTIVE');
    return {
      ok: true,
      status: 'ACTIVE',
      message: '🟢 Cookie Sộp Pe Affiliate đang hoạt động tốt (Kết nối trực tiếp Sộp Pe v3)',
      testShortLink: null,
      affiliateId:
        reportCheck.affiliateInfo?.affiliate_id ||
        getSetting('shopee_direct_affiliate_id', '') ||
        getSetting('shopee_affiliate_id', '') ||
        null,
      affiliateName:
        reportCheck.affiliateInfo?.affiliate_name ||
        getSetting('shopee_direct_affiliate_name', '') ||
        null,
      recentOrdersCount: reportCheck.totalCount ?? 0,
      lastSuccessAt: getSetting('shopee_cookie_last_success_at', new Date().toISOString()),
      lastRefreshedAt: getSetting('shopee_cookie_last_refreshed_at', null),
      cookieLength: cookie.length,
    };
  } catch (err) {
    return {
      ok: false,
      status: err.code === 'SHOPEE_SESSION_EXPIRED' ? 'EXPIRED' : 'ERROR',
      message: `🔴 Cookie bị lỗi hoặc hết hạn: ${err.message}`,
      error: err.message,
      lastSuccessAt: getSetting('shopee_cookie_last_success_at', null),
      lastRefreshedAt: getSetting('shopee_cookie_last_refreshed_at', null),
      cookieLength: cookie.length,
    };
  }
}
