import crypto from 'node:crypto';
import { one, run } from '../db/schema.js';

const PROVIDER = 'giangon_shopee';
const PROVIDER_URL =
  'https://api.giangon.vn/api/v1/data/tracked-vouchers';
const MONEY_SCALE = 100_000n;
const MAX_RESPONSE_BYTES = 1_000_000;
const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_CACHE_SECONDS = 90;
const DEFAULT_STALE_SECONDS = 21_600;
const GIANGON_CLIENT_VERSION = process.env.SHOPEE_VOUCHER_CLIENT_VERSION || '26.07.22';
const GIANGON_CLIENT_BUILD = process.env.SHOPEE_VOUCHER_CLIENT_BUILD || '10';
const GIANGON_DECRYPTION_PASSPHRASE = 'SPRa47KdLduD!Hhzic8d1VwLm%RtIaxB';
const GIANGON_SIGNING_SEED = 'Z2lhbmdvbi52bg==';
const configuredDeviceId = String(process.env.SHOPEE_VOUCHER_DEVICE_ID || '').trim();
const GIANGON_DEVICE_ID = /^[a-zA-Z0-9_-]{8,100}$/.test(configuredDeviceId)
  ? configuredDeviceId
  : crypto.randomUUID();

let memorySnapshot = null;
let refreshPromise = null;

function boundedInteger(value, fallback, min, max) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function config() {
  return {
    enabled: process.env.SHOPEE_VOUCHER_FEED_ENABLED !== '0',
    timeoutMs: boundedInteger(
      process.env.SHOPEE_VOUCHER_FEED_TIMEOUT_MS,
      DEFAULT_TIMEOUT_MS,
      1_000,
      30_000
    ),
    cacheSeconds: boundedInteger(
      process.env.SHOPEE_VOUCHER_FEED_CACHE_SECONDS,
      DEFAULT_CACHE_SECONDS,
      30,
      3_600
    ),
    staleSeconds: boundedInteger(
      process.env.SHOPEE_VOUCHER_FEED_STALE_SECONDS,
      DEFAULT_STALE_SECONDS,
      300,
      86_400
    ),
  };
}

function cleanText(value, maxLength = 1_500) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function parseDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function parseProviderMoney(value) {
  try {
    const raw = BigInt(String(value ?? '0').trim() || '0');
    if (raw <= 0n) return 0;
    const scaled = raw / MONEY_SCALE;
    const amount = Number(scaled);
    if (!Number.isSafeInteger(amount) || amount > 10_000_000_000) return 0;
    return amount;
  } catch {
    return 0;
  }
}

function asFlag(value) {
  return value === true || value === 1 || value === '1';
}

function voucherStatus({ nowMs, startAt, endAt, usedPercent, providerUsed }) {
  const startMs = startAt ? Date.parse(startAt) : Number.NaN;
  const endMs = endAt ? Date.parse(endAt) : Number.NaN;
  if (Number.isFinite(startMs) && startMs > nowMs) return 'upcoming';
  if (Number.isFinite(endMs) && endMs <= nowMs) return 'expired';
  if (providerUsed || usedPercent >= 100) return 'fully_used';
  if (usedPercent >= 90) return 'almost_gone';
  return 'available';
}

export function normalizeGiangonVoucher(raw, { now = new Date() } = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const promotionId = cleanText(raw.promotion_id, 80);
  const code = cleanText(raw.voucher_code, 100).toUpperCase();
  if (!/^[A-Z0-9_-]{3,100}$/.test(code) || !/^\d{3,80}$/.test(promotionId)) {
    return null;
  }

  const rewardPercentage = boundedInteger(raw.reward_percentage, 0, 0, 100);
  const rewardValue = parseProviderMoney(raw.reward_value);
  const minOrder = parseProviderMoney(raw.min_spend);
  const maxDiscount = parseProviderMoney(raw.reward_cap);
  const usedPercent = boundedInteger(raw.usage_progress, 0, 0, 100);
  const startAt = parseDate(raw.start_time);
  const endAt = parseDate(raw.end_time);
  const providerUsed =
    asFlag(raw.fully_used) || asFlag(raw.fully_redeemed);
  const status = voucherStatus({
    nowMs: now.getTime(),
    startAt,
    endAt,
    usedPercent,
    providerUsed,
  });
  const additionalInfo = Array.isArray(raw.additional_info)
    ? raw.additional_info
        .map((item) => cleanText(item, 300))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const discountLabel = rewardPercentage
    ? `GIẢM ${rewardPercentage}%`
    : rewardValue
      ? `GIẢM ${rewardValue.toLocaleString('vi-VN')}Đ`
      : 'MÃ ƯU ĐÃI';
  const titleParts = [
    rewardPercentage ? `Giảm ${rewardPercentage}%` : null,
    maxDiscount
      ? `tối đa ${maxDiscount.toLocaleString('vi-VN')}đ`
      : null,
  ].filter(Boolean);

  return {
    id: `${PROVIDER}:${promotionId}`,
    promotionId,
    platform: 'shopee',
    code,
    title: titleParts.join(' ') || `Voucher Sộp Pe ${code}`,
    description: cleanText(raw.description, 1_500),
    discountLabel,
    rewardType: rewardPercentage ? 'percentage' : 'fixed',
    rewardPercentage,
    rewardValue,
    minOrder,
    maxDiscount,
    usedPercent,
    remainingPercent: Math.max(0, 100 - usedPercent),
    status,
    available: status === 'available' || status === 'almost_gone',
    fullyUsed: status === 'fully_used',
    additionalInfo,
    startsAt: startAt,
    expiresAt: endAt,
    providerUpdatedAt: parseDate(raw.last_updated_at),
    source: 'giangon',
    deepLink: '',
    targetUrl: raw.useLink || raw.listApplyLink || raw.detailLink || 'https://shopee.vn/',
  };
}

export function normalizeGiangonPayload(payload, options = {}) {
  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    Number(payload.error_code) !== 0 ||
    !Array.isArray(payload.data)
  ) {
    throw new Error('Giangon trả về dữ liệu voucher không hợp lệ');
  }

  const deduped = new Map();
  for (const item of payload.data.slice(0, 500)) {
    const voucher = normalizeGiangonVoucher(item, options);
    if (!voucher) continue;
    const current = deduped.get(voucher.code);
    if (
      !current ||
      Date.parse(voucher.providerUpdatedAt || 0) >
        Date.parse(current.providerUpdatedAt || 0)
    ) {
      deduped.set(voucher.code, voucher);
    }
  }

  return [...deduped.values()].sort((a, b) => {
    const rank = {
      available: 0,
      almost_gone: 1,
      upcoming: 2,
      fully_used: 3,
      expired: 4,
    };
    return (
      (rank[a.status] ?? 9) - (rank[b.status] ?? 9) ||
      b.rewardPercentage - a.rewardPercentage ||
      a.usedPercent - b.usedPercent ||
      a.code.localeCompare(b.code)
    );
  });
}

export function createGiangonHeaders({
  method = 'GET',
  url = PROVIDER_URL,
  body = {},
  timestamp = Date.now(),
  deviceId = GIANGON_DEVICE_ID,
  userAgent = `GiangonWeb/${GIANGON_CLIENT_VERSION}/${GIANGON_CLIENT_BUILD} Server/1.0 Node/1.0`,
} = {}) {
  const parsedUrl = new URL(url);
  const serializedBody = JSON.stringify(body ?? {});
  const contentHash = crypto
    .createHash('sha256')
    .update(serializedBody, 'utf8')
    .digest('hex');
  const timestampText = String(timestamp);
  const canonical = [
    String(method).toUpperCase(),
    `${parsedUrl.pathname}${parsedUrl.search}`,
    timestampText,
    parsedUrl.hostname,
    deviceId,
    contentHash,
  ].join('\n');
  const signingKey = crypto
    .createHash('sha256')
    .update(userAgent + GIANGON_SIGNING_SEED, 'utf8')
    .digest('base64')
    .slice(0, 12);
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(canonical, 'utf8')
    .digest('hex');
  return {
    'x-timestamp': timestampText,
    'x-user-agent': userAgent,
    'x-device-id': deviceId,
    'x-content-sha256': contentHash,
    'x-signature': signature,
  };
}

function deriveOpenSslKeyAndIv(passphrase, salt) {
  const password = Buffer.from(passphrase, 'utf8');
  let derived = Buffer.alloc(0);
  let previous = Buffer.alloc(0);
  while (derived.length < 48) {
    previous = crypto
      .createHash('md5')
      .update(Buffer.concat([previous, password, salt]))
      .digest();
    derived = Buffer.concat([derived, previous]);
  }
  return { key: derived.subarray(0, 32), iv: derived.subarray(32, 48) };
}

export function decryptGiangonPayload(encryptedPayload) {
  const encoded = cleanText(encryptedPayload, MAX_RESPONSE_BYTES);
  if (!encoded) throw new Error('Giangon trả về payload mã hóa trống');
  const data = Buffer.from(encoded, 'base64');
  if (data.length < 17 || data.subarray(0, 8).toString('ascii') !== 'Salted__') {
    throw new Error('Giangon trả về payload mã hóa không hợp lệ');
  }
  try {
    const salt = data.subarray(8, 16);
    const { key, iv } = deriveOpenSslKeyAndIv(GIANGON_DECRYPTION_PASSPHRASE, salt);
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    const plaintext = Buffer.concat([
      decipher.update(data.subarray(16)),
      decipher.final(),
    ]).toString('utf8');
    return JSON.parse(plaintext);
  } catch {
    throw new Error('Không thể giải mã dữ liệu voucher Giangon');
  }
}

export async function fetchGiangonVouchers({
  fetchImpl = fetch,
  timeoutMs = config().timeoutMs,
  now = new Date(),
} = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(PROVIDER_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'cashzoneZ-VoucherSync/1.0',
        ...createGiangonHeaders({ method: 'GET', url: PROVIDER_URL, body: {} }),
      },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Giangon HTTP ${response.status}`);
    }
    const declaredLength = Number(response.headers?.get?.('content-length') || 0);
    if (declaredLength > MAX_RESPONSE_BYTES) {
      throw new Error('Giangon trả về dữ liệu quá lớn');
    }
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
      throw new Error('Giangon trả về dữ liệu quá lớn');
    }
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error('Giangon trả về JSON không hợp lệ');
    }
    if (payload?.encryptedPayload) {
      payload = decryptGiangonPayload(payload.encryptedPayload);
    }
    return normalizeGiangonPayload(payload, { now });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('Giangon voucher timeout');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function snapshotAgeSeconds(snapshot, nowMs = Date.now()) {
  const fetchedMs = Date.parse(snapshot?.fetchedAt || '');
  if (!Number.isFinite(fetchedMs)) return Number.POSITIVE_INFINITY;
  return Math.max(0, (nowMs - fetchedMs) / 1_000);
}

async function readPersistedSnapshot() {
  try {
    const row = await one(
      'SELECT payload, fetched_at, last_error FROM voucher_feed_cache WHERE provider = ?',
      [PROVIDER]
    );
    if (!row) return null;
    const vouchers = JSON.parse(row.payload || '[]');
    if (!Array.isArray(vouchers)) return null;
    return {
      vouchers: vouchers.slice(0, 500),
      fetchedAt: parseDate(row.fetched_at),
      lastError: cleanText(row.last_error, 500) || null,
    };
  } catch {
    return null;
  }
}

async function persistSnapshot(snapshot) {
  await run(
    `INSERT INTO voucher_feed_cache
     (provider, payload, fetched_at, last_error, updated_at)
     VALUES (?, ?, ?, NULL, ?)
     ON CONFLICT(provider) DO UPDATE SET
       payload = excluded.payload,
       fetched_at = excluded.fetched_at,
       last_error = NULL,
       updated_at = excluded.updated_at`,
    [
      PROVIDER,
      JSON.stringify(snapshot.vouchers),
      snapshot.fetchedAt,
      snapshot.fetchedAt,
    ]
  );
}

async function persistError(message) {
  try {
    const updatedAt = new Date().toISOString();
    await run(
      `INSERT INTO voucher_feed_cache
       (provider, payload, fetched_at, last_error, updated_at)
       VALUES (?, '[]', NULL, ?, ?)
       ON CONFLICT(provider) DO UPDATE SET
         last_error = excluded.last_error,
         updated_at = excluded.updated_at`,
      [PROVIDER, cleanText(message, 500), updatedAt]
    );
  } catch {
    // Cache diagnostics must never break the public voucher endpoint.
  }
}

function publicResult(snapshot, { stale = false, warning = null } = {}) {
  const cfg = config();
  return {
    vouchers: snapshot?.vouchers || [],
    provider: PROVIDER,
    fetchedAt: snapshot?.fetchedAt || null,
    stale,
    warning,
    cacheSeconds: cfg.cacheSeconds,
  };
}

export async function getShopeeVoucherFeed({
  force = false,
  fetchImpl = fetch,
  now = new Date(),
} = {}) {
  const cfg = config();
  if (!cfg.enabled) {
    return publicResult(null, {
      warning: 'Nguồn voucher tự động đang tắt',
    });
  }

  const nowMs = now.getTime();
  if (
    !force &&
    memorySnapshot &&
    snapshotAgeSeconds(memorySnapshot, nowMs) < cfg.cacheSeconds
  ) {
    return publicResult(memorySnapshot);
  }

  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const vouchers = await fetchGiangonVouchers({
        fetchImpl,
        timeoutMs: cfg.timeoutMs,
        now,
      });
      const snapshot = {
        vouchers,
        fetchedAt: now.toISOString(),
        lastError: null,
      };
      memorySnapshot = snapshot;
      try {
        await persistSnapshot(snapshot);
      } catch (error) {
        // Keep serving fresh data during rolling deployments even if the
        // snapshot table has not been migrated yet.
        console.error('[shopee-voucher-feed] Could not persist snapshot:', error?.message || error);
      }
      return publicResult(snapshot);
    } catch (error) {
      const message = cleanText(
        error?.message || 'Không thể cập nhật voucher Sộp Pe',
        500
      );
      await persistError(message);

      let fallback = memorySnapshot;
      if (
        !fallback ||
        snapshotAgeSeconds(fallback, nowMs) >= cfg.staleSeconds
      ) {
        fallback = await readPersistedSnapshot();
      }
      if (
        fallback &&
        snapshotAgeSeconds(fallback, nowMs) < cfg.staleSeconds
      ) {
        memorySnapshot = fallback;
        return publicResult(fallback, {
          stale: true,
          warning: 'Đang hiển thị dữ liệu gần nhất do nguồn voucher tạm gián đoạn',
        });
      }
      return publicResult(null, {
        stale: true,
        warning: 'Nguồn voucher Sộp Pe đang tạm gián đoạn',
      });
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function getShopeeVoucherFeedStatus() {
  const cfg = config();
  const persisted = await readPersistedSnapshot();
  const snapshot = memorySnapshot || persisted;
  return {
    provider: PROVIDER,
    enabled: cfg.enabled,
    configured: true,
    fetchedAt: snapshot?.fetchedAt || null,
    voucherCount: snapshot?.vouchers?.length || 0,
    ageSeconds: Number.isFinite(snapshotAgeSeconds(snapshot))
      ? Math.round(snapshotAgeSeconds(snapshot))
      : null,
    lastError: persisted?.lastError || null,
    cacheSeconds: cfg.cacheSeconds,
    staleSeconds: cfg.staleSeconds,
    timeoutMs: cfg.timeoutMs,
  };
}

export function describeShopeeVoucherFeed() {
  const cfg = config();
  return {
    provider: PROVIDER,
    enabled: cfg.enabled,
    configured: true,
    cacheSeconds: cfg.cacheSeconds,
  };
}

export function resetShopeeVoucherFeedForTests() {
  memorySnapshot = null;
  refreshPromise = null;
}
