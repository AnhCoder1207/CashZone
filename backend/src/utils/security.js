import crypto from 'node:crypto';

function normalizeHostname(hostname = '') {
  return String(hostname).trim().replace(/\.$/, '').toLowerCase();
}

function hostMatches(hostname, allowed) {
  const host = normalizeHostname(hostname);
  const rule = normalizeHostname(allowed);
  return host === rule || host.endsWith(`.${rule}`);
}

export function timingSafeEqualString(a, b) {
  const left = Buffer.from(String(a ?? ''), 'utf8');
  const right = Buffer.from(String(b ?? ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function parseCookieHeader(header = '') {
  const cookies = {};
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(value);
    } catch {
      cookies[key] = value;
    }
  }
  return cookies;
}

export function isSafeHttpUrl(value, { allowHttpLocalhost = false } = {}) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.username || url.password) return false;
    if (url.protocol === 'https:' || url.protocol === 'http:') return true;
  } catch {
    return false;
  }
}

const DEFAULT_AFFILIATE_HOSTS = [
  's.shopee.vn',
  'shopee.vn',
  'shopee.com.vn',
  'shope.ee',
  'shp.ee',
  'vn.shp.ee',
  'go.isclix.com',
  'act.accesstrade.vn',
  'accesstrade.vn',
  'tiktok.com',
  'vt.tiktok.com',
  'vm.tiktok.com',
  'tiktokshop.com',
  'tokopedia.com',
  'lazada.vn',
  's.lazada.vn',
  'c.lazada.vn',
  'lzd.co',
  'agoda.com',
  'agoda.onelink.me',
  'vexere.com',
  'vxr.vn',
  'klook.com',
  's.klook.com',
  'vietravel.com',
  'booking.com',
  'traveloka.com',
  'trv.lk',
  'highlands.com.vn',
  'highlands-coffee.com.vn',
  'highlands.vn',
  'thecoffeehouse.com',
  'promothecoffeeehouse.com.vn',
  'zalo.me',
  'tiki.vn',
  'ti.ki',
  'cellphones.com.vn',
  'shopeefood.vn',
  'grab.com',
];

export function isAllowedAffiliateRedirect(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    const configured = String(process.env.AFFILIATE_REDIRECT_HOSTS || '')
      .split(',')
      .map((host) => host.trim())
      .filter(Boolean);
    return [...DEFAULT_AFFILIATE_HOSTS, ...configured].some((host) =>
      hostMatches(url.hostname, host)
    );
  } catch {
    return false;
  }
}

export function sanitizeInternalPath(value, fallback = '/dashboard') {
  const path = typeof value === 'string' ? value.trim() : '';
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.startsWith('/\\') ||
    path.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(path)
  ) {
    return fallback;
  }
  return path;
}

