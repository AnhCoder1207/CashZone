/**
 * URL helpers — short link /r/:code sống trên cùng server, không phải frontend Vite.
 */
import { getSetting } from '../db/schema.js';

function stripSlash(u) {
  return String(u || '').trim().replace(/\/$/, '');
}

function isLocalhost(u) {
  return /localhost|127\.0\.0\.1/i.test(String(u || ''));
}

/**
 * Base URL public (chứa /r/:shortCode).
 * Ưu tiên Admin public_url → env PUBLIC_URL → fallback domain chính.
 */
export function getApiPublicUrl() {
  const candidates = [
    getSetting('public_url', ''),
    getSetting('api_public_url', ''),
    process.env.PUBLIC_URL,
    // custom domain chính thức
    'https://cashzone.vn',
    'https://cashzone.vn',
  ];
  for (const c of candidates) {
    const u = stripSlash(c);
    if (u && !isLocalhost(u)) return u;
  }
  return 'https://cashzone.vn';
}

/**
 * Frontend — trang web, video, OAuth callback UI.
 */
export function getSiteUrl() {
  const candidates = [
    getSetting('site_url', ''),
    process.env.SITE_URL,
    'https://cashzone.vn',
    'https://cashzone.vn',
  ];
  for (const c of candidates) {
    const u = stripSlash(c);
    if (u && !isLocalhost(u)) return u;
  }
  return 'https://cashzone.vn';
}

/** Short link hoàn tiền: http://cashzone.vn/r/abc123 */
export function shortLinkUrl(shortCode) {
  return `${getApiPublicUrl()}/r/${shortCode}`;
}
