/**
 * cache.js - Lightweight in-memory cache layer
 * Dùng node-cache để giảm tải Database với các dữ liệu ít thay đổi
 */
import NodeCache from 'node-cache';

// TTL (seconds): Thời gian cache còn hiệu lực
export const TTL = {
  SHORT: 60,        // 1 phút - Dữ liệu thay đổi thường xuyên (deals, stats)
  MEDIUM: 300,      // 5 phút - Settings, config
  LONG: 900,        // 15 phút - Vouchers, leaderboard
};

const cache = new NodeCache({ stdTTL: TTL.SHORT, checkperiod: 120 });

/**
 * Lấy dữ liệu từ cache, nếu không có thì gọi fn() và lưu vào cache
 * @param {string} key - Cache key
 * @param {Function} fn - Async function trả về dữ liệu
 * @param {number} ttl - Thời gian cache (giây)
 */
export async function cached(key, fn, ttl = TTL.SHORT) {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const value = await fn();
  cache.set(key, value, ttl);
  return value;
}

/** Xoá cache theo key (dùng khi dữ liệu thay đổi) */
export function invalidate(key) {
  cache.del(key);
}

/** Xoá cache theo pattern prefix */
export function invalidatePrefix(prefix) {
  const keys = cache.keys().filter(k => k.startsWith(prefix));
  cache.del(keys);
}

/** Lấy stats cache (debug) */
export function cacheStats() {
  return cache.getStats();
}

export default cache;
