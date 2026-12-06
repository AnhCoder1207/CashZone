import { one, many, run, setSetting, sqlNow, sqlNowPlusDays, withTransaction } from '../db/schema.js';
import { fetchShopeeDirectConversionReports, isShopeeDirectCookieEnabled } from './shopeeDirectCookie.js';
import { computeCashbackForUser } from './growth.js';
import { clawbackOrder } from './wallet.js';

let isSyncRunning = false;

function normalizeShopeeAmount(
  rawVal,
  isOrderTotal = false,
  { forceMicroUnits = false, referenceOrderAmount = 0 } = {}
) {
  const n = Number(rawVal || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (forceMicroUnits) {
    return Math.round(n / 100_000);
  }
  if (n >= 10_000_000 && n % 100 === 0) {
    return Math.round(n / 100_000);
  }
  if (!isOrderTotal) {
    if (referenceOrderAmount > 0 && n > referenceOrderAmount) {
      return Math.round(n / 100_000);
    }
    if (n >= 100_000 && n % 100 === 0 && (referenceOrderAmount <= 0 || n > referenceOrderAmount * 0.5)) {
      return Math.round(n / 100_000);
    }
  }
  return Math.round(n);
}

/**
 * Tự động đồng bộ báo cáo chuyển đổi Sộp Pe Direct Cookie vào Database CashZone
 */
export async function syncShopeeDirectConversions(input = {}) {
  let customConversions = null;
  let startDate = null;
  let endDate = null;

  if (Array.isArray(input)) {
    customConversions = input;
  } else if (input && typeof input === 'object') {
    if (Array.isArray(input.conversions)) {
      customConversions = input.conversions;
    } else {
      startDate = input.startDate;
      endDate = input.endDate;
    }
  }

  if (!customConversions && !isShopeeDirectCookieEnabled()) {
    return {
      synced: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      reason: 'shopee_direct_cookie_disabled_or_not_configured',
    };
  }

  if (isSyncRunning) {
    return {
      synced: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      reason: 'already_running',
    };
  }

  isSyncRunning = true;
  try {
    let conversions = [];
    if (customConversions) {
      conversions = customConversions;
    } else {
      const result = await fetchShopeeDirectConversionReports({ startDate, endDate, limit: 100 });
      conversions = result.conversions || [];
    }

    let synced = 0;
    let created = 0;
    let updated = 0;
    let skipped = 0;

    const processedOrderSns = new Set();

    for (const conv of conversions) {
      try {
        const orders = conv.orders || [];
        if (!orders.length) continue;

        for (const ord of orders) {
          const orderSn = ord.order_sn || ord.order_id || conv.checkout_id;
          if (!orderSn) continue;

          // Chống trùng lặp trong cùng 1 đợt sync
          if (processedOrderSns.has(orderSn)) {
            skipped++;
            continue;
          }
          processedOrderSns.add(orderSn);

          // 1. Trích xuất sub_id để nhận diện User CashZone
          const rawSubId = String(conv.utm_content || conv.sub_id_1 || conv.sub_id || '').trim();
          const validSubId = rawSubId && !/^-+$/.test(rawSubId) ? rawSubId : '';
          let targetUser = null;
          let matchedLinkId = null;

          if (validSubId) {
            // Thử khớp theo link cashback trong DB
            const linkRow = await one(
              `SELECT id, user_id FROM cashback_links WHERE sub_id = ? OR LOWER(short_code) = ? ORDER BY id DESC LIMIT 1`,
              [validSubId, validSubId.toLowerCase()]
            );
            if (linkRow?.user_id) {
              matchedLinkId = linkRow.id;
              targetUser = await one(`SELECT * FROM users WHERE id = ?`, [linkRow.user_id]);
            }

            // Parse sub_id dạng U123 hoặc u123_CZ...
            if (!targetUser) {
              const m = validSubId.match(/^u(\d+)/i);
              if (m) {
                targetUser = await one(`SELECT * FROM users WHERE id = ?`, [m[1]]);
              }
            }

            // Thử khớp theo referral_code của user
            if (!targetUser) {
              targetUser = await one(
                `SELECT * FROM users WHERE UPPER(referral_code) = ? LIMIT 1`,
                [validSubId.toUpperCase()]
              );
            }
          }

          // Dự phòng khi sàn trả về sub_id = "----": thử khớp theo item_id hoặc tên sản phẩm trong cashback_links gần nhất
          if (!targetUser) {
            const firstIt = ord.items?.[0] || {};
            const itemIdStr = firstIt.item_id ? String(firstIt.item_id) : '';
            const itemNamePrefix = String(firstIt.item_name || '').trim().slice(0, 40);
            if (itemIdStr) {
              const byItem = await one(
                `SELECT id, user_id FROM cashback_links WHERE item_id = ? AND user_id IS NOT NULL ORDER BY id DESC LIMIT 1`,
                [itemIdStr]
              );
              if (byItem?.user_id) {
                matchedLinkId = byItem.id;
                targetUser = await one(`SELECT * FROM users WHERE id = ?`, [byItem.user_id]);
              }
            }
            if (!targetUser && itemNamePrefix.length >= 12) {
              const byName = await one(
                `SELECT id, user_id FROM cashback_links WHERE product_name LIKE ? AND user_id IS NOT NULL ORDER BY id DESC LIMIT 1`,
                [`${itemNamePrefix}%`]
              );
              if (byName?.user_id) {
                matchedLinkId = byName.id;
                targetUser = await one(`SELECT * FROM users WHERE id = ?`, [byName.user_id]);
              }
            }
          }

          // 2. Tính tiền hoa hồng và giá trị đơn hàng
          // Shopee Affiliate v3 REST API (/api/v3/report/list) luôn trả về micro-units (1 VNĐ = 100.000)
          const isDirectApiMicroUnits = !customConversions;
          const itemsList = Array.isArray(ord.items) ? ord.items : [];
          const item = itemsList[0] || {};
          const summedRawOrderAmount = itemsList.reduce(
            (sum, it) => sum + Number(it?.actual_amount || it?.item_price || 0),
            0
          );
          const rawOrderAmount = normalizeShopeeAmount(
            summedRawOrderAmount || item.actual_amount || item.item_price || 0,
            true,
            { forceMicroUnits: isDirectApiMicroUnits }
          );

          let rawCommission = normalizeShopeeAmount(
            conv.affiliate_net_commission || conv.estimated_total_commission || 0,
            false,
            { forceMicroUnits: isDirectApiMicroUnits, referenceOrderAmount: rawOrderAmount }
          );
          if (rawOrderAmount > 0 && rawCommission > rawOrderAmount) {
            rawCommission = Math.round(rawCommission / 100_000);
          }

          const productName = item.item_name || 'Đơn hàng Sộp Pe Direct';
          const productImage = item.image_url || null;
          const checkoutStatus = String(ord.order_status || conv.checkout_status || '').toLowerCase();

          // 3. Chuẩn hóa trạng thái đơn hàng (bao gồm cả cờ is_fraud từ Shopee Affiliate)
          const fraudItem = itemsList.find(
            (it) =>
              Number(it?.is_fraud) === 1 ||
              String(it?.fraud_reason || '').toLowerCase().includes('reject') ||
              String(it?.fraud_reason || '').toLowerCase().includes('fraud')
          );
          const fraudReason = fraudItem?.fraud_reason || ord.cancel_reason || '';

          const isReject =
            Boolean(fraudItem) ||
            checkoutStatus.includes('cancel') ||
            checkoutStatus.includes('hủy') ||
            checkoutStatus.includes('invalid') ||
            checkoutStatus.includes('reject') ||
            checkoutStatus.includes('return') ||
            checkoutStatus.includes('trả hàng');

          let needsClawbackId = null;

          await withTransaction(async (tx) => {
            const existingOrder = await tx.one(
              `SELECT * FROM orders WHERE (order_id = ? OR provider_checkout_id = ?) LIMIT 1`,
              [orderSn, conv.checkout_id || orderSn]
            );

            if (!existingOrder) {
              let cashbackAmount = 0;
              if (targetUser) {
                const comp = await computeCashbackForUser(targetUser, rawCommission);
                cashbackAmount = comp?.userShareAmount ?? Math.round(rawCommission * 0.7);
              } else {
                cashbackAmount = Math.round(rawCommission * 0.7);
              }

              const purchaseDateObj = ord.purchase_time
                ? (typeof ord.purchase_time === 'number' ? new Date(ord.purchase_time * 1000) : new Date(ord.purchase_time))
                : new Date();
              const purchaseTime = purchaseDateObj.toISOString();
              const holdUntil = new Date(purchaseDateObj.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
              const statusNote = fraudReason
                ? `Sộp Pe Direct · status=${checkoutStatus} (${fraudReason})`
                : `Sộp Pe Direct · status=${checkoutStatus}`;

              const insertRes = await tx.run(
                `INSERT INTO orders (
                  user_id, link_id, platform, order_id, conversion_id, product_name, product_image,
                  order_amount, total_commission, cashback_amount, status, source,
                  claim_note, admin_note, hold_until, purchase_time, complete_time,
                  provider_name, provider_status, provider_checkout_id, provider_synced_at,
                  created_at, updated_at
                ) VALUES (?, ?, 'shopee', ?, ?, ?, ?, ?, ?, ?, ?, 'shopee_direct', ?, ?, ?, ?, ?, 'shopee_direct', ?, ?, datetime('now'), datetime('now'), datetime('now'))`,
                [
                  targetUser ? targetUser.id : 1,
                  matchedLinkId,
                  orderSn,
                  conv.checkout_id || `CONV_${orderSn}`,
                  productName,
                  productImage,
                  rawOrderAmount,
                  rawCommission,
                  cashbackAmount,
                  isReject ? 'rejected' : 'held',
                  `Sộp Pe Direct · sub=${rawSubId || 'NONE'}`,
                  statusNote,
                  holdUntil,
                  purchaseTime,
                  new Date().toISOString(),
                  checkoutStatus,
                  conv.checkout_id || orderSn,
                ]
              );

              const newOrderId = insertRes.lastInsertRowid;
              created++;
              synced++;

              if (targetUser && !isReject && cashbackAmount > 0) {
                await tx.run(
                  `UPDATE users SET held_balance = held_balance + ? WHERE id = ?`,
                  [cashbackAmount, targetUser.id]
                );
                await tx.run(
                  `INSERT INTO wallet_transactions
                   (user_id, type, amount, status, reference_type, reference_id, description)
                   VALUES (?, 'cashback_hold', ?, 'pending', 'order', ?, ?)`,
                  [
                    targetUser.id,
                    cashbackAmount,
                    newOrderId,
                    `Tự động hoàn tiền giữ 7 ngày — đơn #${orderSn}`,
                  ]
                );
              }
            } else {
              if (isReject && existingOrder.status === 'paid') {
                needsClawbackId = existingOrder.id;
              } else {
                let nextStatus = existingOrder.status;
                if (isReject && !['rejected', 'cancelled'].includes(existingOrder.status)) {
                  nextStatus = 'rejected';
                  if (existingOrder.user_id && existingOrder.cashback_amount > 0) {
                    if (existingOrder.status === 'held') {
                      await tx.run(
                        `UPDATE users SET held_balance = MAX(0, held_balance - ?) WHERE id = ?`,
                        [existingOrder.cashback_amount, existingOrder.user_id]
                      );
                    } else if (existingOrder.status === 'pending' || existingOrder.status === 'completed') {
                      await tx.run(
                        `UPDATE users SET pending_balance = MAX(0, pending_balance - ?) WHERE id = ?`,
                        [existingOrder.cashback_amount, existingOrder.user_id]
                      );
                    }
                    await tx.run(
                      `UPDATE wallet_transactions SET status = 'rejected' WHERE reference_type = 'order' AND reference_id = ? AND status = 'pending'`,
                      [existingOrder.id]
                    );
                  }
                }

                // Nếu đơn lúc đầu là UNPAID (commission = 0) nay đã có commission thật từ sàn -> cập nhật hoa hồng & tiền hoàn
                let nextComm = Number(existingOrder.total_commission || 0);
                let nextCb = Number(existingOrder.cashback_amount || 0);
                let nextOrderAmt = Number(existingOrder.order_amount || 0) || rawOrderAmount;

                if (!isReject && nextComm === 0 && rawCommission > 0) {
                  nextComm = rawCommission;
                  const ordUser = existingOrder.user_id
                    ? await tx.one(`SELECT * FROM users WHERE id = ?`, [existingOrder.user_id])
                    : targetUser;
                  if (ordUser) {
                    const comp = await computeCashbackForUser(ordUser, rawCommission);
                    nextCb = comp?.userShareAmount ?? Math.round(rawCommission * 0.7);
                  } else {
                    nextCb = Math.round(rawCommission * 0.7);
                  }
                  if (existingOrder.user_id && nextCb > 0 && nextStatus === 'held') {
                    await tx.run(
                      `UPDATE users SET held_balance = held_balance + ? WHERE id = ?`,
                      [nextCb, existingOrder.user_id]
                    );
                    await tx.run(
                      `INSERT INTO wallet_transactions
                       (user_id, type, amount, status, reference_type, reference_id, description)
                       VALUES (?, 'cashback_hold', ?, 'pending', 'order', ?, ?)`,
                      [
                        existingOrder.user_id,
                        nextCb,
                        existingOrder.id,
                        `Tự động hoàn tiền giữ 7 ngày — đơn #${orderSn}`,
                      ]
                    );
                  }
                }

                const updatedAdminNote = fraudReason
                  ? `Sộp Pe Direct · status=${checkoutStatus} (${fraudReason})`
                  : existingOrder.admin_note || `Sộp Pe Direct · status=${checkoutStatus}`;

                await tx.run(
                  `UPDATE orders SET
                    status = ?,
                    order_amount = ?,
                    total_commission = ?,
                    cashback_amount = ?,
                    admin_note = ?,
                    provider_status = ?,
                    provider_synced_at = datetime('now'),
                    updated_at = datetime('now')
                  WHERE id = ?`,
                  [nextStatus, nextOrderAmt, nextComm, nextCb, updatedAdminNote, checkoutStatus, existingOrder.id]
                );
              }
              updated++;
              synced++;
            }
          });

          if (needsClawbackId) {
            await clawbackOrder(
              needsClawbackId,
              'Đơn hàng bị hủy/hoàn trả theo báo cáo đối soát Sộp Pe Direct'
            );
          }
        }
      } catch (err) {
        console.error('[shopee-direct-sync] Lỗi xử lý item:', err);
        skipped++;
      }
    }

    try {
      await setSetting('shopee_cookie_last_success_at', new Date().toISOString());
      await setSetting(
        'shopee_last_auto_sync_summary',
        JSON.stringify({
          at: new Date().toISOString(),
          synced,
          created,
          updated,
          skipped,
          totalReported: conversions.length,
        })
      );
    } catch {
      /* ignore */
    }

    return {
      synced,
      created,
      updated,
      skipped,
      totalReported: conversions.length,
    };
  } finally {
    isSyncRunning = false;
  }
}
