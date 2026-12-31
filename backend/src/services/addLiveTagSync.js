import crypto from 'node:crypto';

import {
  isPostgres,
  many,
  one,
  run,
  sqlNow,
  sqlNowMinusDays,
  sqlNowMinusSeconds,
  sqlNowPlusSeconds,
  withTransaction,
} from '../db/schema.js';
import { resolveUserFromSubId } from './importOrders.js';
import { computeCashbackForUser } from './growth.js';
import { createNotification } from './notifications.js';
import {
  approveOrderToHold,
  recordPendingOrder,
  rejectOrder,
} from './wallet.js';

const PROVIDER = 'addlivetag';
const PLATFORM = 'shopee';
const API_URL = 'https://addlivetag.com/api/v1/conversions.php';
const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_TIMEOUT_MS = 20_000;
const LOCK_SECONDS = 60 * 60;

export class AddLiveTagSyncError extends Error {
  constructor(message, { code = 'ADDLIVETAG_SYNC_ERROR', statusCode = 502 } = {}) {
    super(message);
    this.name = 'AddLiveTagSyncError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function intEnv(name, fallback, min, max) {
  const parsed = Number.parseInt(process.env[name] || '', 10);
  const value = Number.isFinite(parsed) ? parsed : fallback;
  return Math.min(max, Math.max(min, value));
}

function apiKey() {
  return String(process.env.ADDLIVETAG_API_KEY || '').trim();
}

export function describeAddLiveTagSync() {
  const configured = Boolean(apiKey());
  return {
    provider: PROVIDER,
    platform: PLATFORM,
    configured,
    enabled:
      configured && process.env.ADDLIVETAG_SYNC_ENABLED !== '0',
    intervalMinutes: 10,
    minimumIntervalSeconds: intEnv(
      'ADDLIVETAG_SYNC_MIN_INTERVAL_SECONDS',
      540,
      300,
      3600
    ),
    pageSize: intEnv(
      'ADDLIVETAG_SYNC_PAGE_SIZE',
      DEFAULT_PAGE_SIZE,
      1,
      DEFAULT_PAGE_SIZE
    ),
    bootstrapLookbackDays: intEnv(
      'ADDLIVETAG_SYNC_LOOKBACK_DAYS',
      30,
      1,
      120
    ),
    maxLookbackDays: intEnv(
      'ADDLIVETAG_SYNC_MAX_LOOKBACK_DAYS',
      120,
      7,
      365
    ),
    accountFilterConfigured: Boolean(
      String(process.env.ADDLIVETAG_ACCOUNT_ID || '').trim()
    ),
  };
}

function cleanText(value, maxLength = 500) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function safeMoney(value, max = 1_000_000_000_000) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > max) return null;
  return Math.round(amount);
}

function safeTimestamp(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const milliseconds = numeric < 10_000_000_000 ? numeric * 1000 : numeric;
  const date = new Date(milliseconds);
  if (
    Number.isNaN(date.getTime()) ||
    date.getTime() < Date.UTC(2020, 0, 1) ||
    date.getTime() > Date.now() + 2 * 24 * 60 * 60 * 1000
  ) {
    return null;
  }
  return date.toISOString();
}

function normalizeForMatch(value) {
  return cleanText(value, 100)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeProviderStatus(value) {
  const status = normalizeForMatch(value);
  if (!status) return 'pending';
  if (status === 'all') return 'all';

  // 1. Đơn bị hủy / Không hợp lệ / Từ chối / Trả hàng / Hoàn tiền
  if (
    /not approved|rejected|reject|cancelled|canceled|cancel|invalid|void|denied|declined|tu choi|huy|khong hop le|tra hang|hoan tien/.test(
      status
    )
  ) {
    return 'cancelled';
  }

  // 2. Đơn chưa thanh toán. Phải xét trước nhóm "đã thanh toán" vì "unpaid" chứa chữ "paid"
  if (/\bunpaid\b|\bnot paid\b|chua thanh toan|cho thanh toan/.test(status)) {
    return 'unpaid';
  }

  // 3. Đơn đã thanh toán / Hoàn thành / Đã duyệt / Đã giao / Thành công
  if (
    /approved|approve|completed|complete|confirmed|accepted|valid|paid|da duyet|hoan thanh|da thanh toan|da giao|thanh cong/.test(
      status
    )
  ) {
    return 'completed';
  }

  // 4. Đơn đang chờ xử lý / Đang giao / Đang vận chuyển
  if (
    /pending|waiting|processing|open|cho xu ly|cho duyet|dang cho|dang giao|dang van chuyen/.test(
      status
    )
  ) {
    return 'pending';
  }

  // Fallback an toàn về 'pending' để KHÔNG BAO GIỜ bị bỏ sót đơn hay bị chặn do từ khóa mới
  return 'pending';
}

function safeHttpsUrl(value, maxLength = 1500) {
  const text = cleanText(value, maxLength);
  if (!text) return '';
  try {
    const url = new URL(text);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
}

function normalizeApiItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return { error: 'Item API không phải object' };
  }
  const orderId = cleanText(item.order_sn, 100);
  if (!orderId || !/^[A-Za-z0-9_-]+$/.test(orderId)) {
    return { error: 'Thiếu hoặc sai order_sn' };
  }
  const orderAmount = safeMoney(item.order_value);
  const commission = safeMoney(item.commission, 1_000_000_000);
  const price = safeMoney(item.price);
  const quantity = safeMoney(item.qty, 1_000_000);
  const mcnFee = safeMoney(item.mcn_fee, 1_000_000_000);
  if (
    orderAmount == null ||
    commission == null ||
    price == null ||
    quantity == null ||
    mcnFee == null
  ) {
    return { error: `Giá trị tiền/số lượng không hợp lệ ở đơn ${orderId}` };
  }
  const subId = cleanText(item.sub_id1 || item.utm, 100).replace(/\/$/, '');
  return {
    orderId,
    checkoutId: cleanText(item.checkout_id, 100),
    providerStatusRaw: cleanText(item.status, 80),
    providerStatus: normalizeProviderStatus(item.status),
    subId,
    purchaseTime: safeTimestamp(item.purchase_time),
    clickTime: safeTimestamp(item.click_time),
    productName: cleanText(item.item_name, 500),
    productImage: safeHttpsUrl(item.image),
    itemUrl: safeHttpsUrl(item.item_url),
    orderAmount,
    commission,
    mcnFee,
    price,
    quantity,
  };
}

export function aggregateAddLiveTagItems(items) {
  const grouped = new Map();
  const invalid = [];

  for (const rawItem of Array.isArray(items) ? items : []) {
    const item = normalizeApiItem(rawItem);
    if (item.error) {
      invalid.push(item.error);
      continue;
    }
    if (!grouped.has(item.orderId)) grouped.set(item.orderId, []);
    grouped.get(item.orderId).push(item);
  }

  const orders = [];
  for (const [orderId, orderItems] of grouped.entries()) {
    const trackingValues = [
      ...new Set(orderItems.map((item) => item.subId).filter(Boolean)),
    ];
    const checkoutValues = [
      ...new Set(orderItems.map((item) => item.checkoutId).filter(Boolean)),
    ];
    const hasUnknown = orderItems.some(
      (item) =>
        item.providerStatus === 'unknown' || item.providerStatus === 'all'
    );
    const activeItems = orderItems.filter(
      (item) => item.providerStatus !== 'cancelled'
    );
    let providerStatus = 'completed';
    if (hasUnknown) providerStatus = 'unknown';
    else if (activeItems.length === 0) providerStatus = 'cancelled';
    else if (
      activeItems.some((item) => item.providerStatus === 'unpaid')
    ) {
      providerStatus = 'unpaid';
    }
    else if (
      activeItems.some((item) => item.providerStatus === 'pending')
    ) {
      providerStatus = 'pending';
    }

    const amountItems =
      providerStatus === 'cancelled' ? orderItems : activeItems;
    const names = [
      ...new Set(
        amountItems.map((item) => item.productName).filter(Boolean)
      ),
    ];
    const productName =
      names.length <= 1
        ? names[0] || `Sộp Pe #${orderId}`
        : `${names[0]} (+${names.length - 1} SP)`;
    const validationErrors = [];
    if (trackingValues.length > 1) {
      validationErrors.push('Một order có nhiều Sub ID khác nhau');
    }
    if (checkoutValues.length > 1) {
      validationErrors.push('Một order có nhiều checkout_id khác nhau');
    }
    if (hasUnknown) {
      validationErrors.push(
        `Trạng thái nguồn chưa hỗ trợ: ${[
          ...new Set(orderItems.map((item) => item.providerStatusRaw)),
        ].join(', ')}`
      );
    }

    orders.push({
      orderId,
      checkoutId: checkoutValues[0] || '',
      providerStatus,
      subId: trackingValues[0] || '',
      purchaseTime:
        amountItems
          .map((item) => item.purchaseTime)
          .filter(Boolean)
          .sort()[0] || null,
      productName,
      productImage:
        amountItems.find((item) => item.productImage)?.productImage || '',
      orderAmount: amountItems.reduce(
        (sum, item) => sum + item.orderAmount,
        0
      ),
      commission: amountItems.reduce(
        (sum, item) => sum + item.commission,
        0
      ),
      mcnFee: amountItems.reduce((sum, item) => sum + item.mcnFee, 0),
      itemCount: orderItems.length,
      validationError: validationErrors.join(' · ') || null,
      rawData: JSON.stringify(
        orderItems.slice(0, 50).map((item) => ({
          status: item.providerStatusRaw,
          item_name: item.productName,
          price: item.price,
          qty: item.quantity,
          order_value: item.orderAmount,
          commission: item.commission,
          mcn_fee: item.mcnFee,
          item_url: item.itemUrl,
        }))
      ).slice(0, 25_000),
    });
  }

  return { orders, invalid };
}

function validateDate(value, label) {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new AddLiveTagSyncError(`${label} phải có dạng YYYY-MM-DD`, {
      code: 'INVALID_DATE_RANGE',
      statusCode: 400,
    });
  }
  const date = new Date(`${text}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== text
  ) {
    throw new AddLiveTagSyncError(`${label} không hợp lệ`, {
      code: 'INVALID_DATE_RANGE',
      statusCode: 400,
    });
  }
  return text;
}

function providerErrorMessage(data, status) {
  const raw = cleanText(data?.error || data?.message, 300);
  return raw || `AddLiveTag HTTP ${status}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchApiPage({
  key,
  from,
  to,
  page,
  pageSize,
  fetchImpl,
}) {
  const url = new URL(API_URL);
  url.searchParams.set('type', 'items');
  url.searchParams.set('source', PLATFORM);
  url.searchParams.set('from', from);
  url.searchParams.set('to', to);
  url.searchParams.set('page', String(page));
  url.searchParams.set('page_size', String(pageSize));
  url.searchParams.set('format', 'json');
  const accountId = cleanText(process.env.ADDLIVETAG_ACCOUNT_ID, 100);
  if (accountId) url.searchParams.set('account_id', accountId);

  const timeoutMs = intEnv(
    'ADDLIVETAG_SYNC_TIMEOUT_MS',
    DEFAULT_TIMEOUT_MS,
    5000,
    60_000
  );
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: {
          'X-API-Key': key,
          Accept: 'application/json',
          'User-Agent': 'cashzoneZ-Shopee-Sync/1.0',
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const data = await response.json().catch(() => ({}));
      if (
        !response.ok &&
        (response.status === 429 || response.status >= 500) &&
        attempt < 2
      ) {
        const retryAfter = Math.min(
          5000,
          Math.max(
            250,
            Number(response.headers?.get?.('retry-after') || 0) * 1000 ||
              500 * 2 ** attempt
          )
        );
        await delay(retryAfter);
        continue;
      }
      if (!response.ok || data?.ok !== true) {
        const statusCode =
          response.status === 401 || response.status === 403 ? 503 : 502;
        throw new AddLiveTagSyncError(
          providerErrorMessage(data, response.status),
          {
            code:
              response.status === 401 || response.status === 403
                ? 'ADDLIVETAG_AUTH_FAILED'
                : 'ADDLIVETAG_RESPONSE_ERROR',
            statusCode,
          }
        );
      }
      if (!Array.isArray(data.data) || !data.meta) {
        throw new AddLiveTagSyncError('Response AddLiveTag sai cấu trúc', {
          code: 'ADDLIVETAG_INVALID_RESPONSE',
        });
      }
      return data;
    } catch (error) {
      lastError = error;
      if (error instanceof AddLiveTagSyncError || attempt >= 2) break;
      await delay(500 * 2 ** attempt);
    }
  }
  if (lastError instanceof AddLiveTagSyncError) throw lastError;
  throw new AddLiveTagSyncError(
    `Không kết nối được AddLiveTag: ${cleanText(lastError?.message, 200)}`,
    { code: 'ADDLIVETAG_UNREACHABLE' }
  );
}

export async function fetchAddLiveTagItems({
  from,
  to,
  key = apiKey(),
  fetchImpl = fetch,
} = {}) {
  const dateFrom = validateDate(from, 'from');
  const dateTo = validateDate(to, 'to');
  if (dateFrom > dateTo) {
    throw new AddLiveTagSyncError('from không được lớn hơn to', {
      code: 'INVALID_DATE_RANGE',
      statusCode: 400,
    });
  }
  if (!key) {
    throw new AddLiveTagSyncError(
      'Chưa cấu hình ADDLIVETAG_API_KEY',
      { code: 'ADDLIVETAG_NOT_CONFIGURED', statusCode: 503 }
    );
  }

  const pageSize = intEnv(
    'ADDLIVETAG_SYNC_PAGE_SIZE',
    DEFAULT_PAGE_SIZE,
    1,
    DEFAULT_PAGE_SIZE
  );
  const maxItems = intEnv(
    'ADDLIVETAG_SYNC_MAX_ITEMS',
    10_000,
    100,
    100_000
  );
  const collected = [];
  let page = 1;
  let total = null;
  let pages = 0;

  while (page <= Math.ceil(maxItems / pageSize)) {
    const response = await fetchApiPage({
      key,
      from: dateFrom,
      to: dateTo,
      page,
      pageSize,
      fetchImpl,
    });
    const responseTotal = Number(response.meta?.total);
    if (Number.isFinite(responseTotal) && responseTotal >= 0) {
      total = responseTotal;
      if (total > maxItems) {
        throw new AddLiveTagSyncError(
          `API có ${total} item, vượt giới hạn an toàn ${maxItems}. Hãy giảm khoảng ngày.`,
          { code: 'ADDLIVETAG_TOO_MANY_ITEMS' }
        );
      }
    }
    collected.push(...response.data);
    pages += 1;

    const effectiveSize = Math.max(
      1,
      Number(response.meta?.page_size) || pageSize
    );
    if (
      response.data.length === 0 ||
      (total != null && collected.length >= total) ||
      response.data.length < effectiveSize
    ) {
      break;
    }
    page += 1;
  }

  return {
    items: collected,
    pages,
    total: total ?? collected.length,
  };
}

function datePartsInZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal').map((part) => [
      part.type,
      part.value,
    ])
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function timestampMillis(value) {
  if (value instanceof Date) return value.getTime();
  const raw = String(value || '').trim();
  const normalized =
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
      ? `${raw.replace(' ', 'T')}Z`
      : raw;
  return new Date(normalized).getTime();
}

export async function determineSyncWindow({ from, to } = {}) {
  const setup = describeAddLiveTagSync();
  const timeZone =
    cleanText(process.env.ADDLIVETAG_TIMEZONE, 80) || 'Asia/Ho_Chi_Minh';
  const now = new Date();
  const dateTo = to ? validateDate(to, 'to') : datePartsInZone(now, timeZone);
  const maximumFrom = datePartsInZone(
    new Date(now.getTime() - setup.maxLookbackDays * 86400_000),
    timeZone
  );

  if (from) {
    const requestedFrom = validateDate(from, 'from');
    if (requestedFrom < maximumFrom) {
      throw new AddLiveTagSyncError(
        `Khoảng đồng bộ tối đa ${setup.maxLookbackDays} ngày`,
        { code: 'DATE_RANGE_TOO_LARGE', statusCode: 400 }
      );
    }
    if (requestedFrom > dateTo) {
      throw new AddLiveTagSyncError('from không được lớn hơn to', {
        code: 'INVALID_DATE_RANGE',
        statusCode: 400,
      });
    }
    return { from: requestedFrom, to: dateTo };
  }

  const [state, oldestPending, oldestHeld] = await Promise.all([
    one('SELECT last_success_at FROM affiliate_sync_state WHERE provider = ?', [
      PROVIDER,
    ]),
    one(
      `SELECT MIN(purchase_time) AS oldest
       FROM affiliate_conversion_cache
       WHERE provider = ? AND platform = ?
         AND provider_status IN ('unpaid', 'pending', 'unknown', 'all')`,
      [PROVIDER, PLATFORM]
    ),
    one(
      `SELECT MIN(purchase_time) AS oldest
       FROM orders
       WHERE provider_name = ? AND platform = ?
         AND status = 'held'`,
      [PROVIDER, PLATFORM]
    ),
  ]);
  const overlapDays = intEnv(
    'ADDLIVETAG_SYNC_OVERLAP_DAYS',
    7,
    1,
    14
  );
  const candidates = [];
  const oldestMs = timestampMillis(oldestPending?.oldest);
  if (Number.isFinite(oldestMs)) {
    candidates.push(datePartsInZone(new Date(oldestMs), timeZone));
  }
  const oldestHeldMs = timestampMillis(oldestHeld?.oldest);
  if (Number.isFinite(oldestHeldMs)) {
    candidates.push(datePartsInZone(new Date(oldestHeldMs), timeZone));
  }
  const successMs = timestampMillis(state?.last_success_at);
  if (Number.isFinite(successMs)) {
    candidates.push(
      datePartsInZone(
        new Date(successMs - overlapDays * 86400_000),
        timeZone
      )
    );
  }
  if (candidates.length === 0) {
    candidates.push(
      datePartsInZone(
        new Date(
          now.getTime() - setup.bootstrapLookbackDays * 86400_000
        ),
        timeZone
      )
    );
  }
  const candidateFrom = candidates.sort()[0];
  return {
    from: candidateFrom < maximumFrom ? maximumFrom : candidateFrom,
    to: dateTo,
  };
}

async function acquireSyncLease(owner) {
  await run(
    `INSERT INTO affiliate_sync_state (provider, platform)
     VALUES (?, ?)
     ON CONFLICT(provider) DO NOTHING`,
    [PROVIDER, PLATFORM]
  );
  const acquired = await run(
    `UPDATE affiliate_sync_state
     SET lock_owner = ?,
         lock_until = ${sqlNowPlusSeconds(LOCK_SECONDS)},
         last_started_at = ${sqlNow()},
         last_status = 'running',
         updated_at = ${sqlNow()}
     WHERE provider = ?
       AND (lock_until IS NULL OR lock_until <= ${sqlNow()})`,
    [owner, PROVIDER]
  );
  return acquired.changes === 1;
}

async function startRun(triggerSource, window) {
  const info = await run(
    `INSERT INTO affiliate_sync_runs
     (provider, platform, trigger_source, status, date_from, date_to)
     VALUES (?, ?, ?, 'running', ?, ?)`,
    [PROVIDER, PLATFORM, cleanText(triggerSource, 30) || 'cron', window.from, window.to]
  );
  return info.lastInsertRowid;
}

async function cacheConversion(order, {
  runId = null,
  mappedUserId = null,
  localOrderId = null,
  error = null,
} = {}) {
  await run(
    `INSERT INTO affiliate_conversion_cache
     (provider, platform, external_order_id, checkout_id, provider_status,
      sub_id, purchase_time, order_amount, commission, item_count, raw_data,
      mapped_user_id, local_order_id, sync_run_id, last_error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(provider, platform, external_order_id) DO UPDATE SET
       checkout_id = excluded.checkout_id,
       provider_status = excluded.provider_status,
       sub_id = excluded.sub_id,
       purchase_time = excluded.purchase_time,
       order_amount = excluded.order_amount,
       commission = excluded.commission,
       item_count = excluded.item_count,
       raw_data = excluded.raw_data,
       mapped_user_id = excluded.mapped_user_id,
       local_order_id = excluded.local_order_id,
       sync_run_id = excluded.sync_run_id,
       last_error = excluded.last_error,
       last_seen_at = ${sqlNow()}`,
    [
      PROVIDER,
      PLATFORM,
      order.orderId,
      order.checkoutId || null,
      order.providerStatus,
      order.subId || null,
      order.purchaseTime || null,
      order.orderAmount,
      order.commission,
      order.itemCount,
      order.rawData,
      mappedUserId,
      localOrderId,
      runId,
      error ? cleanText(error, 800) : null,
    ]
  );
}

async function findLinkId(userId, subId, resolvedLinkId) {
  if (resolvedLinkId) return resolvedLinkId;
  if (!subId) return null;
  const link = await one(
    `SELECT id FROM cashback_links
     WHERE user_id = ? AND sub_id = ?
     ORDER BY id DESC LIMIT 1`,
    [userId, subId]
  );
  return link?.id || null;
}

async function adjustBalance(tx, userId, column, delta) {
  if (!delta) return;
  if (!['pending_balance', 'held_balance'].includes(column)) {
    throw new Error('Balance bucket không hợp lệ');
  }
  const absolute = Math.abs(delta);
  const updated =
    delta > 0
      ? await tx.run(
          `UPDATE users SET ${column} = ${column} + ? WHERE id = ?`,
          [absolute, userId]
        )
      : await tx.run(
          `UPDATE users SET ${column} = ${column} - ?
           WHERE id = ? AND ${column} >= ?`,
          [absolute, userId, absolute]
        );
  if (updated.changes !== 1) {
    throw new Error(`Số dư ${column} không khớp với đơn`);
  }
}

async function updateExistingOrderFinancials(
  orderId,
  aggregate,
  targetUserId,
  targetCashback
) {
  return withTransaction(async (tx) => {
    if (isPostgres) {
      await tx.one(
        'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
        [`provider-order:${orderId}`]
      );
    }
    const current = await tx.one('SELECT * FROM orders WHERE id = ?', [orderId]);
    if (!current) throw new Error('Đơn vừa bị xóa');
    if (Number(current.user_id) !== Number(targetUserId)) {
      return { order: current, conflict: 'Sub ID map sang user khác chủ đơn hiện tại' };
    }

    const oldCashback = Math.round(Number(current.cashback_amount) || 0);
    const nextCashback = Math.round(Number(targetCashback) || 0);
    const financialChanged =
      oldCashback !== nextCashback ||
      Math.round(Number(current.total_commission) || 0) !==
        aggregate.commission ||
      Math.round(Number(current.order_amount) || 0) !==
        aggregate.orderAmount;
    if (
      ['rejected', 'cancelled'].includes(current.status) &&
      aggregate.providerStatus !== 'cancelled'
    ) {
      await tx.run(
        `UPDATE orders SET
          provider_name = ?,
          provider_status = ?,
          provider_checkout_id = COALESCE(?, provider_checkout_id),
          provider_synced_at = ${sqlNow()},
          updated_at = ${sqlNow()}
         WHERE id = ?`,
        [
          PROVIDER,
          aggregate.providerStatus,
          aggregate.checkoutId || null,
          orderId,
        ]
      );
      return {
        order: current,
        conflict: `Đơn ${current.status} nhưng nguồn đã quay lại ${aggregate.providerStatus}`,
      };
    }
    if (
      ['paid', 'rejected', 'cancelled'].includes(current.status) &&
      financialChanged
    ) {
      await tx.run(
        `UPDATE orders SET
          provider_name = ?,
          provider_status = ?,
          provider_checkout_id = COALESCE(?, provider_checkout_id),
          provider_synced_at = ${sqlNow()},
          updated_at = ${sqlNow()}
         WHERE id = ?`,
        [
          PROVIDER,
          aggregate.providerStatus,
          aggregate.checkoutId || null,
          orderId,
        ]
      );
      return {
        order: current,
        conflict: `Đơn ${current.status} đã đổi giá trị ở nguồn`,
      };
    }

    let nextStatus = current.status;
    if (
      aggregate.providerStatus === 'unpaid' &&
      current.status === 'pending_review'
    ) {
      nextStatus = 'pending';
      await adjustBalance(
        tx,
        current.user_id,
        'pending_balance',
        nextCashback
      );
      const existingPendingTx = await tx.one(
        `SELECT id FROM wallet_transactions
         WHERE reference_type = 'order' AND reference_id = ?
           AND type = 'cashback' AND status = 'pending'
         LIMIT 1`,
        [orderId]
      );
      if (!existingPendingTx) {
        await tx.run(
          `INSERT INTO wallet_transactions
           (user_id, type, amount, status, reference_type, reference_id, description)
           VALUES (?, 'cashback', ?, 'pending', 'order', ?, ?)`,
          [
            current.user_id,
            nextCashback,
            orderId,
            `Đơn tạm tính: ${aggregate.productName || aggregate.orderId}`,
          ]
        );
      }
    } else {
      const delta = nextCashback - oldCashback;
      if (['pending', 'completed'].includes(current.status)) {
        await adjustBalance(
          tx,
          current.user_id,
          'pending_balance',
          delta
        );
      } else if (current.status === 'held') {
        await adjustBalance(tx, current.user_id, 'held_balance', delta);
      }
    }

    await tx.run(
      `UPDATE orders SET
        platform = 'shopee',
        conversion_id = COALESCE(?, conversion_id),
        product_name = COALESCE(?, product_name),
        product_image = COALESCE(?, product_image),
        order_amount = ?,
        total_commission = ?,
        cashback_amount = ?,
        status = ?,
        purchase_time = COALESCE(?, purchase_time),
        provider_name = ?,
        provider_status = ?,
        provider_checkout_id = COALESCE(?, provider_checkout_id),
        provider_synced_at = ${sqlNow()},
        updated_at = ${sqlNow()}
       WHERE id = ?`,
      [
        aggregate.checkoutId || null,
        aggregate.productName || null,
        aggregate.productImage || null,
        aggregate.orderAmount,
        aggregate.commission,
        nextCashback,
        nextStatus,
        aggregate.purchaseTime || null,
        PROVIDER,
        aggregate.providerStatus,
        aggregate.checkoutId || null,
        orderId,
      ]
    );
    await tx.run(
      `UPDATE wallet_transactions
       SET amount = ?
       WHERE reference_type = 'order' AND reference_id = ?
         AND status = 'pending'
         AND type IN ('cashback', 'cashback_hold')`,
      [nextCashback, orderId]
    );
    return {
      order: await tx.one('SELECT * FROM orders WHERE id = ?', [orderId]),
      conflict: null,
    };
  });
}

async function markProviderStatus(orderId, aggregate) {
  await run(
    `UPDATE orders SET
      provider_name = ?,
      provider_status = ?,
      provider_checkout_id = COALESCE(?, provider_checkout_id),
      provider_synced_at = ${sqlNow()},
      updated_at = ${sqlNow()}
     WHERE id = ?`,
    [
      PROVIDER,
      aggregate.providerStatus,
      aggregate.checkoutId || null,
      orderId,
    ]
  );
}

function existingShare(order) {
  const commission = Number(order?.total_commission) || 0;
  const cashback = Number(order?.cashback_amount) || 0;
  if (commission <= 0 || cashback < 0) return null;
  return Math.min(1, Math.max(0, cashback / commission));
}

async function targetCashbackFor(order, user) {
  const share = existingShare(order);
  if (share != null) {
    return {
      cashback: Math.round(order.commission * share),
      shareUsed: share,
      newUserBoost: false,
    };
  }
  return computeCashbackForUser(user, order.commission);
}

async function reconcileOne(aggregate, runId) {
  let existing = await one('SELECT * FROM orders WHERE order_id = ?', [
    aggregate.orderId,
  ]);
  const resolved = aggregate.subId
    ? await resolveUserFromSubId({
        subId: aggregate.subId,
        platform: PLATFORM,
      })
    : { user: null };

  if (aggregate.validationError) {
    if (existing) await markProviderStatus(existing.id, aggregate);
    await cacheConversion(aggregate, {
      runId,
      mappedUserId: existing?.user_id || resolved.user?.id || null,
      localOrderId: existing?.id || null,
      error: aggregate.validationError,
    });
    return { kind: 'conflict', error: aggregate.validationError };
  }

  if (
    existing &&
    resolved.user &&
    Number(existing.user_id) !== Number(resolved.user.id)
  ) {
    const error = 'Sub ID map sang user khác chủ đơn đã có';
    await markProviderStatus(existing.id, aggregate);
    await cacheConversion(aggregate, {
      runId,
      mappedUserId: resolved.user.id,
      localOrderId: existing.id,
      error,
    });
    return { kind: 'conflict', error };
  }

  const user = resolved.user ||
    (existing
      ? await one('SELECT * FROM users WHERE id = ?', [existing.user_id])
      : null);

  if (aggregate.providerStatus === 'cancelled') {
    if (!existing) {
      await cacheConversion(aggregate, {
        runId,
        mappedUserId: user?.id || null,
      });
      return { kind: 'cancelled_ignored' };
    }
    await markProviderStatus(existing.id, aggregate);
    if (
      ['pending', 'pending_review', 'completed', 'held'].includes(
        existing.status
      )
    ) {
      await rejectOrder(
        existing.id,
        `AddLiveTag/Shopee: ${aggregate.orderId} đã CANCELLED`
      );
      await cacheConversion(aggregate, {
        runId,
        mappedUserId: existing.user_id,
        localOrderId: existing.id,
      });
      return { kind: 'cancelled', orderId: existing.id };
    }
    if (existing.status === 'paid') {
      const error =
        'Nguồn đã CANCELLED nhưng đơn đã paid; cần admin xử lý thủ công';
      await cacheConversion(aggregate, {
        runId,
        mappedUserId: existing.user_id,
        localOrderId: existing.id,
        error,
      });
      return { kind: 'conflict', error };
    }
    await cacheConversion(aggregate, {
      runId,
      mappedUserId: existing.user_id,
      localOrderId: existing.id,
    });
    return { kind: 'unchanged' };
  }

  if (!user) {
    const error = `Không map được user từ Sub ID "${aggregate.subId || ''}"`;
    await cacheConversion(aggregate, { runId, error });
    return { kind: 'unmatched', error };
  }

  const growth = await targetCashbackFor(
    { ...aggregate, ...(existing || {}) },
    user
  );
  let created = false;
  if (!existing) {
    const linkId = await findLinkId(user.id, aggregate.subId, resolved.linkId);
    const inserted = await recordPendingOrder({
      userId: user.id,
      linkId,
      orderId: aggregate.orderId,
      conversionId: aggregate.checkoutId || null,
      productName: aggregate.productName,
      productImage: aggregate.productImage || null,
      orderAmount: aggregate.orderAmount,
      totalCommission: aggregate.commission,
      cashbackAmount: growth.cashback,
      purchaseTime: aggregate.purchaseTime || new Date().toISOString(),
      source: 'addlivetag_api',
      claimNote: `AddLiveTag API · status=${aggregate.providerStatus} · sub=${aggregate.subId || '—'} · items=${aggregate.itemCount}`,
      status: 'pending',
      platform: PLATFORM,
    });
    existing = await one('SELECT * FROM orders WHERE id = ?', [inserted.id]);
    created = true;
  }

  const previousProviderStatus = existing.provider_status;
  const updated = await updateExistingOrderFinancials(
    existing.id,
    aggregate,
    user.id,
    growth.cashback
  );
  if (updated.conflict) {
    await cacheConversion(aggregate, {
      runId,
      mappedUserId: user.id,
      localOrderId: existing.id,
      error: updated.conflict,
    });
    return { kind: 'conflict', error: updated.conflict };
  }
  existing = updated.order;

  let heldStarted = false;
  if (
    ['pending', 'completed'].includes(aggregate.providerStatus) &&
    ['pending', 'pending_review', 'completed'].includes(existing.status)
  ) {
    existing = await approveOrderToHold(
      existing.id,
      `AddLiveTag/Shopee ${aggregate.providerStatus.toUpperCase()} · sub=${aggregate.subId || '—'}`,
      { grantGrowthBonuses: aggregate.providerStatus === 'completed' }
    );
    heldStarted = true;
  } else if (
    aggregate.providerStatus === 'completed' &&
    existing.status === 'held' &&
    previousProviderStatus !== 'completed'
  ) {
    try {
      const { maybeGrantF1WelcomeBonuses } = await import('./growth.js');
      await maybeGrantF1WelcomeBonuses(existing.user_id, existing.id);
    } catch (error) {
      console.error('[growth] f1 bonus after COMPLETED', error.message);
    }
  } else if (
    aggregate.providerStatus === 'unpaid' &&
    existing.status === 'paid'
  ) {
    const error =
      'Nguồn quay lại UNPAID nhưng đơn đã paid; cần admin kiểm tra';
    await cacheConversion(aggregate, {
      runId,
      mappedUserId: user.id,
      localOrderId: existing.id,
      error,
    });
    return { kind: 'conflict', error };
  }

  await cacheConversion(aggregate, {
    runId,
    mappedUserId: user.id,
    localOrderId: existing.id,
  });

  if (created && aggregate.providerStatus === 'unpaid') {
    await createNotification({
      userId: user.id,
      type: 'order_auto_pending',
      title: 'Đơn Sộp Pe chưa thanh toán',
      body: `Đơn #${aggregate.orderId} đang ở trạng thái UNPAID. Hoàn tạm tính ${growth.cashback.toLocaleString('vi-VN')}đ; hold sẽ bắt đầu khi đơn chuyển PENDING.`,
      meta: {
        orderId: existing.id,
        provider: PROVIDER,
        subId: aggregate.subId,
      },
    });
  }

  return {
    kind: heldStarted ? 'held' : created ? 'created' : 'updated',
    created,
    orderId: existing.id,
  };
}

export async function reconcileAddLiveTagOrders(orders, { runId = null } = {}) {
  const results = [];
  for (const aggregate of Array.isArray(orders) ? orders : []) {
    try {
      results.push({
        externalOrderId: aggregate.orderId,
        ...(await reconcileOne(aggregate, runId)),
      });
    } catch (error) {
      const message = cleanText(error?.message, 800) || 'Lỗi đối soát';
      await cacheConversion(aggregate, {
        runId,
        error: message,
      }).catch(() => {});
      results.push({
        externalOrderId: aggregate.orderId,
        kind: 'conflict',
        error: message,
      });
    }
  }
  return results;
}

function summarizeResults(results) {
  const count = (kind) =>
    results.filter((result) => result.kind === kind).length;
  return {
    createdOrders: results.filter((result) => result.created === true).length,
    updatedOrders: results.filter(
      (result) =>
        result.created !== true &&
        ['updated', 'held', 'cancelled'].includes(result.kind)
    ).length,
    heldOrders: count('held'),
    cancelledOrders: count('cancelled'),
    // Giữ tên cột thống kê cũ để tương thích database/API đã triển khai.
    approvedOrders: count('held'),
    rejectedOrders: count('cancelled'),
    unmatchedOrders: count('unmatched'),
    conflicts: count('conflict'),
  };
}

function redactedError(error, key) {
  let message = cleanText(error?.message || error, 800) || 'Lỗi đồng bộ';
  if (key) message = message.replaceAll(key, '[redacted]');
  return message;
}

async function finishSuccess(owner, runId, window, stats) {
  await run(
    `UPDATE affiliate_sync_runs SET
      status = 'success',
      pages = ?,
      fetched_items = ?,
      fetched_orders = ?,
      created_orders = ?,
      updated_orders = ?,
      approved_orders = ?,
      rejected_orders = ?,
      unmatched_orders = ?,
      conflicts = ?,
      finished_at = ${sqlNow()}
     WHERE id = ?`,
    [
      stats.pages,
      stats.fetchedItems,
      stats.fetchedOrders,
      stats.createdOrders,
      stats.updatedOrders,
      stats.approvedOrders,
      stats.rejectedOrders,
      stats.unmatchedOrders,
      stats.conflicts,
      runId,
    ]
  );
  await run(
    `UPDATE affiliate_sync_state SET
      lock_owner = NULL,
      lock_until = NULL,
      last_success_at = ${sqlNow()},
      last_finished_at = ${sqlNow()},
      last_status = 'success',
      last_error = NULL,
      last_from = ?,
      last_to = ?,
      last_pages = ?,
      last_fetched_items = ?,
      last_fetched_orders = ?,
      last_created_orders = ?,
      last_updated_orders = ?,
      last_approved_orders = ?,
      last_rejected_orders = ?,
      last_unmatched_orders = ?,
      last_conflicts = ?,
      updated_at = ${sqlNow()}
     WHERE provider = ? AND lock_owner = ?`,
    [
      window.from,
      window.to,
      stats.pages,
      stats.fetchedItems,
      stats.fetchedOrders,
      stats.createdOrders,
      stats.updatedOrders,
      stats.approvedOrders,
      stats.rejectedOrders,
      stats.unmatchedOrders,
      stats.conflicts,
      PROVIDER,
      owner,
    ]
  );
}

async function finishError(owner, runId, window, message) {
  if (runId) {
    await run(
      `UPDATE affiliate_sync_runs SET
        status = 'error',
        error_message = ?,
        finished_at = ${sqlNow()}
       WHERE id = ?`,
      [message, runId]
    ).catch(() => {});
  }
  await run(
    `UPDATE affiliate_sync_state SET
      lock_owner = NULL,
      lock_until = NULL,
      last_finished_at = ${sqlNow()},
      last_status = 'error',
      last_error = ?,
      last_from = ?,
      last_to = ?,
      updated_at = ${sqlNow()}
     WHERE provider = ? AND lock_owner = ?`,
    [
      message,
      window?.from || null,
      window?.to || null,
      PROVIDER,
      owner,
    ]
  ).catch(() => {});
}

export async function syncShopeeConversions({
  triggerSource = 'cron',
  force = false,
  from,
  to,
  fetchImpl = fetch,
  key = apiKey(),
} = {}) {
  const setup = describeAddLiveTagSync();
  if (!key) {
    return {
      ok: false,
      skipped: true,
      reason: 'not_configured',
      message: 'Chưa cấu hình ADDLIVETAG_API_KEY',
    };
  }
  if (!force && !setup.enabled) {
    return {
      ok: true,
      skipped: true,
      reason: 'disabled',
    };
  }
  if (!force) {
    const recent = await one(
      `SELECT provider FROM affiliate_sync_state
       WHERE provider = ?
         AND last_started_at IS NOT NULL
         AND last_started_at >= ${sqlNowMinusSeconds(
           setup.minimumIntervalSeconds
         )}`,
      [PROVIDER]
    );
    if (recent) {
      return {
        ok: true,
        skipped: true,
        reason: 'recent_run',
      };
    }
  }

  const owner = crypto.randomUUID();
  const acquired = await acquireSyncLease(owner);
  if (!acquired) {
    return {
      ok: true,
      skipped: true,
      reason: 'already_running',
    };
  }

  let runId = null;
  let window = null;
  try {
    window = await determineSyncWindow({ from, to });
    runId = await startRun(triggerSource, window);
    const fetched = await fetchAddLiveTagItems({
      ...window,
      key,
      fetchImpl,
    });
    const aggregated = aggregateAddLiveTagItems(fetched.items);
    if (aggregated.invalid.length > 0) {
      throw new AddLiveTagSyncError(
        `API có ${aggregated.invalid.length} item không hợp lệ: ${aggregated.invalid[0]}`,
        { code: 'ADDLIVETAG_INVALID_ITEMS' }
      );
    }
    const results = await reconcileAddLiveTagOrders(aggregated.orders, {
      runId,
    });
    const counts = summarizeResults(results);
    const stats = {
      pages: fetched.pages,
      fetchedItems: fetched.items.length,
      fetchedOrders: aggregated.orders.length,
      ...counts,
    };
    await finishSuccess(owner, runId, window, stats);
    await run(
      `DELETE FROM affiliate_sync_runs
       WHERE provider = ? AND started_at < ${sqlNowMinusDays(90)}`,
      [PROVIDER]
    ).catch(() => {});
    return {
      ok: true,
      skipped: false,
      runId,
      window,
      ...stats,
      results,
    };
  } catch (error) {
    const message = redactedError(error, key);
    await finishError(owner, runId, window, message);
    throw error instanceof AddLiveTagSyncError
      ? error
      : new AddLiveTagSyncError(message);
  }
}

function mapRun(row) {
  return {
    id: row.id,
    triggerSource: row.trigger_source,
    status: row.status,
    from: row.date_from,
    to: row.date_to,
    pages: Number(row.pages || 0),
    fetchedItems: Number(row.fetched_items || 0),
    fetchedOrders: Number(row.fetched_orders || 0),
    createdOrders: Number(row.created_orders || 0),
    updatedOrders: Number(row.updated_orders || 0),
    heldOrders: Number(row.approved_orders || 0),
    cancelledOrders: Number(row.rejected_orders || 0),
    unmatchedOrders: Number(row.unmatched_orders || 0),
    conflicts: Number(row.conflicts || 0),
    error: row.error_message || null,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  };
}

export async function getShopeeSyncStatus() {
  const setup = describeAddLiveTagSync();
  const [state, runs, statusRows, issues] = await Promise.all([
    one('SELECT * FROM affiliate_sync_state WHERE provider = ?', [PROVIDER]),
    many(
      `SELECT * FROM affiliate_sync_runs
       WHERE provider = ?
       ORDER BY started_at DESC LIMIT 10`,
      [PROVIDER]
    ),
    many(
      `SELECT provider_status, COUNT(*) AS count
       FROM affiliate_conversion_cache
       WHERE provider = ? AND platform = ?
       GROUP BY provider_status`,
      [PROVIDER, PLATFORM]
    ),
    many(
      `SELECT external_order_id, sub_id, provider_status, last_error, last_seen_at
       FROM affiliate_conversion_cache
       WHERE provider = ? AND last_error IS NOT NULL
       ORDER BY last_seen_at DESC LIMIT 20`,
      [PROVIDER]
    ),
  ]);
  const lockUntilMs = timestampMillis(state?.lock_until);
  return {
    ...setup,
    running:
      Boolean(state?.lock_owner) &&
      Number.isFinite(lockUntilMs) &&
      lockUntilMs > Date.now(),
    lastRun: state
      ? {
          status: state.last_status || null,
          error: state.last_error || null,
          startedAt: state.last_started_at,
          successAt: state.last_success_at,
          finishedAt: state.last_finished_at,
          from: state.last_from,
          to: state.last_to,
          pages: Number(state.last_pages || 0),
          fetchedItems: Number(state.last_fetched_items || 0),
          fetchedOrders: Number(state.last_fetched_orders || 0),
          createdOrders: Number(state.last_created_orders || 0),
          updatedOrders: Number(state.last_updated_orders || 0),
          heldOrders: Number(state.last_approved_orders || 0),
          cancelledOrders: Number(state.last_rejected_orders || 0),
          unmatchedOrders: Number(state.last_unmatched_orders || 0),
          conflicts: Number(state.last_conflicts || 0),
        }
      : null,
    cachedByStatus: Object.fromEntries(
      statusRows.map((row) => [
        row.provider_status || 'unknown',
        Number(row.count || 0),
      ])
    ),
    recentIssues: issues.map((issue) => ({
      orderId: issue.external_order_id,
      subId: issue.sub_id,
      providerStatus: issue.provider_status,
      error: issue.last_error,
      lastSeenAt: issue.last_seen_at,
    })),
    recentRuns: runs.map(mapRun),
  };
}

export const __testing = {
  normalizeApiItem,
  timestampMillis,
  summarizeResults,
};
