import { getSetting, setSetting, one, many, run } from '../db/schema.js';
import { parseSubId } from './affiliate.js';
import { recordPendingOrder, approveOrderToHold, rejectOrder, clawbackOrder } from './wallet.js';

let isSyncRunning = false;

export function getAccessTradeConfig() {
  const dbKey = String(getSetting('accesstrade_access_key', '') || '').trim();
  const envKey = String(process.env.AT_API_KEY || process.env.ACCESSTRADE_ACCESS_KEY || process.env.ACCESSTRADE_API_KEY || '').trim();
  const accessKey = (dbKey.length >= 24 && !dbKey.includes('@')) ? dbKey : (envKey || dbKey);
  const secretKey = getSetting('accesstrade_secret_key', process.env.ACCESSTRADE_SECRET_KEY || '');
  const autoSync = getSetting('accesstrade_auto_sync_enabled', '1') === '1';
  
  return {
    accessKey: accessKey.trim(),
    secretKey: secretKey.trim(),
    autoSync,
    configured: Boolean(accessKey.trim()),
  };
}

/**
 * Call AccessTrade Reporting API v1 / v2 to fetch conversions
 * GET https://api.accesstrade.vn/v1/transactions
 */
export async function syncAccessTradeConversions({ sinceDays = 30, limit = 500 } = {}) {
  if (isSyncRunning) {
    return { success: false, message: 'Đang có tiến trình đồng bộ AccessTrade chạy song song.' };
  }

  const { accessKey, configured } = getAccessTradeConfig();
  if (!configured) {
    return { success: false, message: 'Chưa cấu hình AccessTrade AccessKey trong Admin Settings.' };
  }

  isSyncRunning = true;
  const stats = {
    fetched: 0,
    recorded: 0,
    approved: 0,
    rejected: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const sinceDate = new Date(Date.now() - sinceDays * 86400 * 1000).toISOString().split('T')[0];
    const url = `https://api.accesstrade.vn/v1/transactions?since=${sinceDate}&limit=${limit}`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Token ${accessKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`AccessTrade API HTTP Error ${res.status}: ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const orders = data.data || data.orders || (Array.isArray(data) ? data : []);
    stats.fetched = orders.length;

    const commShareRate = parseFloat(getSetting('cashback_share_ratio', '0.70'));

    for (const item of orders) {
      try {
        const orderId = String(item.transaction_id || item.id || item.order_id || '').trim();
        const subId = String(item.utm_source || item.utm_content || item.utm_medium || item.utm_campaign || '').trim();
        const status = Number(item.status ?? item.is_confirmed ?? 1); // 1: Pending, 2: Approved, 0: Rejected
        const rawComm = Math.round(Number(item.commission || item.pub_commission || 0));
        const orderAmount = Math.round(Number(item.transaction_value || item.product_price || 0));

        if (!orderId) {
          stats.skipped++;
          continue;
        }

        const parsed = subId ? parseSubId(subId) : null;
        let userId = parsed?.userId;

        if (!userId && subId) {
          const linkMatch = await one(
            `SELECT user_id FROM cashback_links WHERE sub_id = ? OR LOWER(short_code) = ? LIMIT 1`,
            [subId, subId.toLowerCase()]
          );
          if (linkMatch?.user_id) userId = linkMatch.user_id;
        }

        if (!userId) {
          stats.skipped++;
          continue;
        }

        const userCashback = Math.round(rawComm * commShareRate);
        let platform = String(item.merchant || '').toLowerCase();
        if (platform.includes('tiktok')) platform = 'tiktok';
        else if (platform.includes('shopee')) platform = 'shopee';
        else if (platform.includes('agoda')) platform = 'agoda';
        else if (platform.includes('vexere')) platform = 'vexere';
        else if (platform.includes('traveloka')) platform = 'traveloka';
        else if (platform.includes('highlands')) platform = 'highlands';
        else if (platform.includes('klook')) platform = 'klook';
        else if (platform.includes('booking')) platform = 'booking';
        else if (platform.includes('lazada')) platform = 'lazada';
        else if (!platform) platform = 'accesstrade';

        let existing = await one(
          'SELECT id, status FROM orders WHERE order_id = ? LIMIT 1',
          [orderId]
        );

        if (!existing && status !== 0 && status !== 3 && item.is_confirmed !== 2) {
          const created = await recordPendingOrder({
            userId,
            orderId,
            platform,
            productName: item.product_name || item.merchant || `Đơn hàng ${platform.toUpperCase()}`,
            orderAmount,
            totalCommission: rawComm,
            cashbackAmount: userCashback,
            source: 'accesstrade_api',
            status: 'pending',
          });
          existing = { id: created.id, status: 'pending' };
          stats.recorded++;
        }

        if (status === 2 || item.is_confirmed === 1) {
          if (existing && !['held', 'paid'].includes(existing.status)) {
            await approveOrderToHold(existing.id, 'AccessTrade API Confirmed');
            await run(
              `UPDATE orders SET provider_name = 'accesstrade', provider_status = 'approved', provider_synced_at = datetime('now') WHERE id = ?`,
              [existing.id]
            );
          }
          stats.approved++;
        } else if (status === 0 || status === 3 || item.is_confirmed === 2) {
          if (existing) {
            if (existing.status === 'paid') {
              await clawbackOrder(existing.id, 'AccessTrade API báo đơn bị hủy/hoàn trả');
            } else if (!['rejected', 'cancelled'].includes(existing.status)) {
              await rejectOrder(existing.id, 'AccessTrade API báo đơn bị hủy');
            }
          }
          stats.rejected++;
        } else if (existing) {
          await run(
            `UPDATE orders SET provider_name = 'accesstrade', provider_status = 'pending', provider_synced_at = datetime('now') WHERE id = ?`,
            [existing.id]
          );
        }
      } catch (errItem) {
        stats.errors.push(`Đơn #${item.id}: ${errItem.message}`);
      }
    }

    await setSetting('accesstrade_last_sync_at', new Date().toISOString());
    await setSetting('accesstrade_last_sync_stats', JSON.stringify(stats));

    return { success: true, stats };
  } catch (err) {
    console.error('[accesstradeSync]', err);
    return { success: false, error: err.message, stats };
  } finally {
    isSyncRunning = false;
  }
}
