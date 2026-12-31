import {
  one,
  run,
  withTransaction,
  getSetting,
  sqlNow,
  sqlNowMinusSeconds,
  sqlNowPlusDays,
} from '../db/schema.js';
import { createNotification } from './notifications.js';
import { notifyHoldReleased } from './telegram.js';
import { sendOrderNotificationEmail } from './email.js';

function safeRateSetting(key, fallback) {
  const value = Number.parseFloat(getSetting(key, String(fallback)));
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

export async function approveOrderToHold(
  orderId,
  adminNoteOrOpts,
  options = {}
) {
  let adminNote = typeof adminNoteOrOpts === 'string' ? adminNoteOrOpts : (adminNoteOrOpts?.adminNote || '');
  const opts = typeof adminNoteOrOpts === 'object' && adminNoteOrOpts !== null ? { ...adminNoteOrOpts, ...options } : options;
  const { grantGrowthBonuses = true } = opts;

  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Không tìm thấy đơn');
  if (['paid', 'held', 'rejected', 'cancelled'].includes(order.status)) {
    throw new Error(`Không duyệt được đơn ở trạng thái ${order.status}`);
  }

  const configuredHoldDays = Number.parseInt(opts.holdDays || getSetting('hold_days', '7'), 10);
  const holdDays =
    Number.isInteger(configuredHoldDays) &&
    configuredHoldDays >= 1 &&
    configuredHoldDays <= 3650
      ? configuredHoldDays
      : 7;
  const cashback = Number(order.cashback_amount) || 0;
  if (cashback < 0) throw new Error('Số tiền hoàn không hợp lệ');

  await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE orders SET
        status = 'held',
        hold_until = ${sqlNowPlusDays(holdDays)},
        admin_note = ?,
        complete_time = ${sqlNow()},
        updated_at = ${sqlNow()}
       WHERE id = ? AND status = ?`,
      [adminNote || `Hold ${holdDays} ngày`, orderId, order.status]
    );
    if (claimed.changes !== 1) {
      throw new Error('Đơn vừa được xử lý bởi một yêu cầu khác');
    }

    if (order.status === 'pending' || order.status === 'completed') {
      const moved = await tx.run(
        `UPDATE users SET
          pending_balance = pending_balance - ?,
          held_balance = held_balance + ?
         WHERE id = ? AND pending_balance >= ?`,
        [cashback, cashback, order.user_id, cashback]
      );
      if (moved.changes !== 1) {
        throw new Error('Số dư chờ của user không khớp với đơn');
      }
    } else {
      const held = await tx.run(
        `UPDATE users SET held_balance = held_balance + ? WHERE id = ?`,
        [cashback, order.user_id]
      );
      if (held.changes !== 1) throw new Error('User không tồn tại');
    }

    await tx.run(
      `INSERT INTO wallet_transactions
       (user_id, type, amount, status, reference_type, reference_id, description)
       VALUES (?, 'cashback_hold', ?, 'pending', 'order', ?, ?)`,
      [
        order.user_id,
        cashback,
        orderId,
        `Hold ${holdDays} ngày — đơn #${order.order_id || orderId}`,
      ]
    );
  });

  await createNotification({
    userId: order.user_id,
    type: 'order_held',
    title: 'Đơn đã bắt đầu hold',
    body: `Tiền hoàn ${Number(cashback).toLocaleString('vi-VN')}đ của đơn #${order.order_id || orderId} đang được giữ ${holdDays} ngày và sẽ vào ví khi đơn được sàn xác nhận hoàn tất.`,
    meta: { orderId },
  });
  
  // Gửi email
  try {
    const user = await one('SELECT * FROM users WHERE id = ?', [order.user_id]);
    if (user?.email) {
      await sendOrderNotificationEmail({
        to: user.email,
        name: user.name,
        order: { ...order, order_id: order.order_id || orderId },
        type: 'held'
      });
    }
  } catch (e) {
    console.error('[email notification error]', e);
  }

  // F1 welcome: đơn hold đầu của user mới (có referred_by)
  if (grantGrowthBonuses) {
    try {
      const { maybeGrantF1WelcomeBonuses } = await import('./growth.js');
      await maybeGrantF1WelcomeBonuses(order.user_id, orderId);
    } catch (e) {
      console.error('[growth] f1 bonus', e.message);
    }
  }

  return one('SELECT * FROM orders WHERE id = ?', [orderId]);
}

export async function releaseHeldOrders() {
  const due = await manyDue();
  let total = 0;
  let released = 0;
  for (const order of due) {
    try {
      await releaseOneOrder(order.id);
      total += Number(order.cashback_amount) || 0;
      released += 1;
    } catch (e) {
      console.error('release order', order.id, e.message);
    }
  }
  if (released > 0) {
    notifyHoldReleased(released, total).catch(() => {});
  }
  return { released, totalAmount: total };
}

async function manyDue() {
  const { many } = await import('../db/schema.js');
  const configuredFreshness = Number.parseInt(
    process.env.AFFILIATE_SYNC_FRESHNESS_SECONDS || '3600',
    10
  );
  const freshnessSeconds =
    Number.isInteger(configuredFreshness) &&
    configuredFreshness >= 600 &&
    configuredFreshness <= 86400
      ? configuredFreshness
      : 3600;
  return many(
    `SELECT * FROM orders
     WHERE status = 'held'
       AND hold_until IS NOT NULL
       AND hold_until <= ${sqlNow()}
       AND (
         provider_name IS NULL
         OR (
           provider_name IN ('camlink', 'shopee_direct', 'accesstrade', 'riohub')
           AND (
             provider_status IS NULL
             OR LOWER(provider_status) IN ('completed', 'approved', 'hoàn thành', 'đã hoàn tất', '2', 'confirmed')
             OR LOWER(provider_status) LIKE '%completed%'
             OR LOWER(provider_status) LIKE '%hoàn thành%'
           )
         )
         OR (
           provider_name = 'addlivetag'
           AND provider_status IN ('completed', 'approved')
           AND provider_synced_at IS NOT NULL
           AND provider_synced_at >= ${sqlNowMinusSeconds(freshnessSeconds)}
           AND EXISTS (
             SELECT 1 FROM affiliate_sync_state
             WHERE provider = 'addlivetag'
               AND last_status = 'success'
               AND last_success_at IS NOT NULL
               AND last_success_at >= ${sqlNowMinusSeconds(freshnessSeconds)}
               AND (lock_until IS NULL OR lock_until <= ${sqlNow()})
           )
         )
       )`
  );
}

export async function releaseOneOrder(orderId, { force = false } = {}) {
  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order || order.status !== 'held') {
    throw new Error('Đơn không ở trạng thái held');
  }
  if (!force && order.hold_until) {
    const stillHeld = await one(
      `SELECT id FROM orders WHERE id = ? AND hold_until > ${sqlNow()}`,
      [orderId]
    );
    if (stillHeld) throw new Error('Chưa hết thời gian hold');
  }

  const user = await one('SELECT * FROM users WHERE id = ?', [order.user_id]);
  if (!user) throw new Error('User không tồn tại');

  const f1Rate = safeRateSetting('f1_rate', 0.05);
  const f2Rate = safeRateSetting('f2_rate', 0.02);
  const cashback = Number(order.cashback_amount) || 0;
  if (!Number.isSafeInteger(cashback) || cashback < 0) {
    throw new Error('Số tiền hoàn không hợp lệ');
  }

  let finalBuyerBalance = 0;
  let f1Notify = null;
  let f2Notify = null;

  await withTransaction(async (tx) => {
    const dueCondition = force
      ? ''
      : ` AND hold_until IS NOT NULL AND hold_until <= ${sqlNow()}`;
    const claimed = await tx.run(
      `UPDATE orders SET status = 'paid', updated_at = ${sqlNow()}
       WHERE id = ? AND status = 'held'${dueCondition}`,
      [order.id]
    );
    if (claimed.changes !== 1) {
      throw new Error('Đơn chưa đến hạn hoặc vừa được xử lý bởi yêu cầu khác');
    }

    const moved = await tx.run(
      `UPDATE users SET
        held_balance = MAX(0, held_balance - ?),
        balance = balance + ?
       WHERE id = ?`,
      [cashback, cashback, user.id]
    );
    if (moved.changes !== 1) {
      throw new Error('Không thể cập nhật số dư của user');
    }

    const balRow = await tx.one('SELECT balance FROM users WHERE id = ?', [
      user.id,
    ]);
    const newBalance = balRow.balance;
    finalBuyerBalance = Number(newBalance || 0);

    await tx.run(
      `INSERT INTO wallet_transactions
       (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
       VALUES (?, 'cashback', ?, ?, 'completed', 'order', ?, ?)`,
      [
        user.id,
        cashback,
        newBalance,
        order.id,
        `Hoàn tiền khả dụng đơn #${order.order_id || order.id}`,
      ]
    );

    if (user.referred_by) {
      const f1Amount = Math.round(cashback * f1Rate);
      const existingF1 = await tx.one(
        `SELECT id FROM wallet_transactions
         WHERE type = 'referral_f1' AND reference_type = 'order' AND reference_id = ?
         LIMIT 1`,
        [order.id]
      );
      if (f1Amount > 0 && !existingF1) {
        await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [
          f1Amount,
          user.referred_by,
        ]);
        const f1Bal = await tx.one('SELECT balance FROM users WHERE id = ?', [
          user.referred_by,
        ]);
        await tx.run(
          `INSERT INTO wallet_transactions
           (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
           VALUES (?, 'referral_f1', ?, ?, 'completed', 'order', ?, ?)`,
          [user.referred_by, f1Amount, f1Bal.balance, order.id, `Hoa hồng F1 từ ${user.name}`]
        );
        f1Notify = {
          userId: user.referred_by,
          amount: f1Amount,
          balanceAfter: Number(f1Bal?.balance || 0),
        };

        const f1User = await tx.one('SELECT * FROM users WHERE id = ?', [
          user.referred_by,
        ]);
        if (f1User?.referred_by) {
          const f2Amount = Math.round(cashback * f2Rate);
          if (f2Amount > 0) {
            await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [
              f2Amount,
              f1User.referred_by,
            ]);
            const f2Bal = await tx.one('SELECT balance FROM users WHERE id = ?', [
              f1User.referred_by,
            ]);
            await tx.run(
              `INSERT INTO wallet_transactions
               (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
               VALUES (?, 'referral_f2', ?, ?, 'completed', 'order', ?, ?)`,
              [
                f1User.referred_by,
                f2Amount,
                f2Bal.balance,
                order.id,
                `Hoa hồng F2 từ tuyến dưới của ${user.name}`,
              ]
            );
            f2Notify = {
              userId: f1User.referred_by,
              amount: f2Amount,
              balanceAfter: Number(f2Bal?.balance || 0),
            };
          }
        }
      }
    }
  });

  await createNotification({
    userId: user.id,
    type: 'order_paid',
    title: `Hoàn tiền đơn hàng: +${Number(cashback).toLocaleString('vi-VN')}đ`,
    body: `Đơn hàng #${order.order_id || order.id} đã hoàn tất đối soát, cộng +${Number(cashback).toLocaleString('vi-VN')}đ vào ví. Số dư khả dụng: ${finalBuyerBalance.toLocaleString('vi-VN')}đ.`,
    meta: { url: '/wallet', orderId: order.id, amount: cashback, balanceAfter: finalBuyerBalance },
  });

  if (f1Notify) {
    createNotification({
      userId: f1Notify.userId,
      type: 'referral_commission',
      title: `Hoa hồng giới thiệu F1: +${f1Notify.amount.toLocaleString('vi-VN')}đ`,
      body: `Cộng +${f1Notify.amount.toLocaleString('vi-VN')}đ hoa hồng F1 từ đơn hoàn tất của ${user.name}. Số dư khả dụng: ${f1Notify.balanceAfter.toLocaleString('vi-VN')}đ.`,
      meta: { url: '/referrals', orderId: order.id, amount: f1Notify.amount, balanceAfter: f1Notify.balanceAfter },
    }).catch(() => {});
  }

  if (f2Notify) {
    createNotification({
      userId: f2Notify.userId,
      type: 'referral_commission',
      title: `Hoa hồng giới thiệu F2: +${f2Notify.amount.toLocaleString('vi-VN')}đ`,
      body: `Cộng +${f2Notify.amount.toLocaleString('vi-VN')}đ hoa hồng F2 từ tuyến dưới. Số dư khả dụng: ${f2Notify.balanceAfter.toLocaleString('vi-VN')}đ.`,
      meta: { url: '/referrals', orderId: order.id, amount: f2Notify.amount, balanceAfter: f2Notify.balanceAfter },
    }).catch(() => {});
  }

  // Gửi Telegram push cho user
  try {
    const { notifyUserTelegram } = await import('./telegramBot.js');
    notifyUserTelegram(
      user.id,
      `🎉 <b>Tiền hoàn đã vào ví!</b>\n\n` +
      `Đơn #${order.order_id || order.id} đã hoàn tất.\n` +
      `💰 +<b>${Number(cashback).toLocaleString('vi-VN')}đ</b> đã vào ví khả dụng!\n\n` +
      `Gõ /sodu để xem số dư.`,
      true
    ).catch(() => {});
  } catch (e) {
    // non-blocking
  }

  // Gửi email
  try {
    const { sendOrderNotificationEmail } = await import('./email.js');
    await sendOrderNotificationEmail({
      to: user.email,
      name: user.name,
      order: { ...order, order_id: order.order_id || orderId },
      type: 'paid'
    });
  } catch (e) {
    console.error('[email notification error]', e);
  }

  return one('SELECT * FROM orders WHERE id = ?', [orderId]);
}

export async function creditOrderCashback(orderId) {
  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order || order.status === 'paid') return null;
  if (order.status === 'held') {
    return releaseOneOrder(orderId, { force: true });
  }
  await approveOrderToHold(orderId, 'Demo credit');
  return releaseOneOrder(orderId, { force: true });
}

export async function recordPendingOrder({
  userId,
  linkId,
  orderId,
  conversionId,
  productName,
  productImage,
  orderAmount,
  totalCommission,
  cashbackAmount,
  purchaseTime,
  source = 'demo',
  claimNote = null,
  status = 'pending',
  platform = 'shopee',
  fraudScore = 0,
  fraudFlags = null,
  proofImage = null,
  campaignKey = null,
}) {
  const normalizedCashback = Number(cashbackAmount);
  const normalizedAmount = Number(orderAmount || 0);
  const normalizedCommission = Number(totalCommission || 0);
  if (
    !Number.isSafeInteger(normalizedCashback) ||
    normalizedCashback < 0 ||
    normalizedCashback > 1_000_000_000 ||
    !Number.isFinite(normalizedAmount) ||
    normalizedAmount < 0 ||
    normalizedAmount > 1_000_000_000_000 ||
    !Number.isFinite(normalizedCommission) ||
    normalizedCommission < 0 ||
    normalizedCommission > 1_000_000_000
  ) {
    throw new Error('Giá trị đơn hoặc hoa hồng không hợp lệ');
  }
  const orderKey = orderId ? String(orderId).trim() : null;
  const txResult = await withTransaction(async (tx) => {
    if (orderKey) {
      const { isPostgres } = await import('../db/schema.js');
      if (isPostgres) {
        await tx.one(
          'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
          [`order:${orderKey}`]
        );
      }
      const existing = await tx.one(
        'SELECT id FROM orders WHERE order_id = ?',
        [orderKey]
      );
      if (existing) throw new Error('Mã đơn hàng này đã được khai báo');
    }

    const info = await tx.run(
      `INSERT INTO orders
       (user_id, link_id, platform, order_id, conversion_id, product_name, product_image,
        order_amount, total_commission, cashback_amount, status, source, claim_note,
        fraud_score, fraud_flags, purchase_time, proof_image, campaign_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        linkId || null,
        platform,
        orderKey,
        conversionId || null,
        productName,
        productImage,
        normalizedAmount,
        normalizedCommission,
        normalizedCashback,
        status,
        source,
        claimNote,
        fraudScore,
        fraudFlags ? JSON.stringify(fraudFlags) : null,
        purchaseTime || new Date().toISOString(),
        proofImage || null,
        campaignKey || null,
      ]
    );

    if (status === 'pending' || status === 'completed') {
      const updated = await tx.run(
        'UPDATE users SET pending_balance = pending_balance + ? WHERE id = ?',
        [normalizedCashback, userId]
      );
      if (updated.changes !== 1) throw new Error('User không tồn tại');
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, status, reference_type, reference_id, description)
         VALUES (?, 'cashback', ?, 'pending', 'order', ?, ?)`,
        [
          userId,
          normalizedCashback,
          info.lastInsertRowid,
          `Đơn tạm tính: ${productName || orderKey}`,
        ]
      );
    }
    
    return { id: info.lastInsertRowid };
  });

  // Gửi thông báo trên thiết bị & Email cho người dùng khi đơn mới ghi nhận hoặc đang đối soát
  if (status === 'pending' || status === 'pending_review') {
    const isReconciling = status === 'pending_review';
    await createNotification({
      userId,
      type: isReconciling ? 'order_reconciling' : 'order_pending',
      title: isReconciling
        ? '⏳ Đơn hàng đang được đối soát'
        : '📦 Đã ghi nhận đơn hàng mới',
      body: isReconciling
        ? `Đơn #${orderKey || txResult.id} (${productName || 'Chiến dịch'}) đang được bộ phận đối soát kiểm tra cùng đối tác. Bạn sẽ nhận được thông báo ngay khi tiền về ví!`
        : `Đơn #${orderKey || txResult.id} tạm tính +${normalizedCashback.toLocaleString('vi-VN')}đ đang chờ đối soát.`,
      meta: { orderId: txResult.id, orderCode: orderKey },
    }).catch(() => {});

    try {
      const user = await one('SELECT * FROM users WHERE id = ?', [userId]);
      if (user?.email) {
        await sendOrderNotificationEmail({
          to: user.email,
          name: user.name,
          order: {
            order_id: orderKey || txResult.id,
            product_name: productName,
            cashback_amount: normalizedCashback,
            platform,
          },
          type: isReconciling ? 'reconciling' : 'pending',
        });
      }
    } catch (e) {
      console.error('[email notification error]', e);
    }
  }

  return txResult;
}

/**
 * Admin chỉnh hold:
 * - held: đổi hold_until (gia hạn / rút ngắn)
 * - paid: thu hồi số dư → đưa lại hold (cần đủ balance)
 * - pending/pending_review: gọi approveOrderToHold
 *
 * @param {{ holdDays?: number, holdUntil?: string|Date, note?: string }} opts
 */
export async function adminSetOrderHold(orderId, opts = {}) {
  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Không tìm thấy đơn');

  const cashback = Number(order.cashback_amount) || 0;
  if (cashback <= 0) throw new Error('Đơn không có số hoàn');

  let holdUntil;
  if (opts.holdUntil) {
    holdUntil = new Date(opts.holdUntil);
    if (
      Number.isNaN(holdUntil.getTime()) ||
      holdUntil.getTime() <= Date.now() ||
      holdUntil.getTime() > Date.now() + 3650 * 24 * 60 * 60 * 1000
    ) {
      throw new Error('holdUntil không hợp lệ');
    }
  } else {
    const days = Number.parseInt(
      opts.holdDays ?? getSetting('hold_days', '7'),
      10
    );
    if (!Number.isInteger(days) || days < 1 || days > 3650) {
      throw new Error('holdDays phải từ 1 đến 3650');
    }
    holdUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  const note =
    opts.note ||
    `Admin chỉnh hold đến ${holdUntil.toISOString()}`;

  if (order.status === 'held') {
    const changed = await run(
      `UPDATE orders SET hold_until = ?, admin_note = ?, updated_at = ${sqlNow()}
       WHERE id = ? AND status = 'held'`,
      [holdUntil.toISOString(), note, orderId]
    );
    if (changed.changes !== 1) {
      throw new Error('Đơn vừa được xử lý bởi một thao tác khác');
    }
    await createNotification({
      userId: order.user_id,
      type: 'order_hold_updated',
      title: 'Cập nhật thời gian hold',
      body: `Đơn #${order.order_id || orderId}: hold đến ${holdUntil.toLocaleString('vi-VN')}. ${opts.note || ''}`.trim(),
      meta: { orderId },
    });
    return one('SELECT * FROM orders WHERE id = ?', [orderId]);
  }

  if (
    order.status === 'pending' ||
    order.status === 'pending_review' ||
    order.status === 'completed'
  ) {
    const o = await approveOrderToHold(orderId, note);
    // override hold_until if custom
    await run(
      `UPDATE orders SET hold_until = ?, updated_at = ${sqlNow()} WHERE id = ?`,
      [holdUntil.toISOString(), orderId]
    );
    return one('SELECT * FROM orders WHERE id = ?', [orderId]);
  }

  if (order.status === 'paid') {
    const user = await one('SELECT * FROM users WHERE id = ?', [order.user_id]);
    if (!user) throw new Error('User không tồn tại');
    if (Number(user.balance) < cashback) {
      throw new Error(
        `Số dư user không đủ để thu hồi hold (${Number(user.balance).toLocaleString('vi-VN')}đ < ${cashback.toLocaleString('vi-VN')}đ). User có thể đã rút tiền.`
      );
    }

    await withTransaction(async (tx) => {
      const claimed = await tx.run(
        `UPDATE orders SET
          status = 'held',
          hold_until = ?,
          admin_note = ?,
          updated_at = ${sqlNow()}
         WHERE id = ? AND status = 'paid'`,
        [holdUntil.toISOString(), note, orderId]
      );
      if (claimed.changes !== 1) {
        throw new Error('Đơn vừa được xử lý bởi một thao tác khác');
      }
      const deducted = await tx.run(
        `UPDATE users SET
          balance = balance - ?,
          held_balance = held_balance + ?
         WHERE id = ? AND balance >= ?`,
        [cashback, cashback, order.user_id, cashback]
      );
      if (deducted.changes !== 1) {
        throw new Error('Số dư user không đủ để thu hồi hold');
      }
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [
        order.user_id,
      ]);
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'adjust', ?, ?, 'completed', 'order', ?, ?)`,
        [
          order.user_id,
          -cashback,
          bal.balance,
          orderId,
          `Thu hồi hold đơn #${order.order_id || orderId} (admin)`,
        ]
      );
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, status, reference_type, reference_id, description)
         VALUES (?, 'cashback_hold', ?, 'pending', 'order', ?, ?)`,
        [
          order.user_id,
          cashback,
          orderId,
          `Hold lại đến ${holdUntil.toISOString()} — đơn #${order.order_id || orderId}`,
        ]
      );
    });

    await createNotification({
      userId: order.user_id,
      type: 'order_rehold',
      title: 'Đơn được đưa lại hold',
      body: `Đơn #${order.order_id || orderId}: ${cashback.toLocaleString('vi-VN')}đ tạm giữ đến ${holdUntil.toLocaleString('vi-VN')}. ${opts.note || ''}`.trim(),
      meta: { orderId },
    });

    return one('SELECT * FROM orders WHERE id = ?', [orderId]);
  }

  throw new Error(`Không chỉnh hold được đơn status=${order.status}`);
}

export async function rejectOrder(orderId, adminNote) {
  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Không tìm thấy đơn');
  if (['paid', 'rejected', 'cancelled'].includes(order.status)) {
    throw new Error(`Không thể từ chối đơn ở trạng thái ${order.status}`);
  }

  await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE orders SET status = 'rejected', admin_note = ?, updated_at = ${sqlNow()}
       WHERE id = ? AND status = ?`,
      [adminNote || null, orderId, order.status]
    );
    if (claimed.changes !== 1) {
      throw new Error('Đơn vừa được xử lý bởi một yêu cầu khác');
    }
    if (order.status === 'pending' || order.status === 'completed') {
      const moved = await tx.run(
        `UPDATE users SET pending_balance = pending_balance - ?
         WHERE id = ? AND pending_balance >= ?`,
        [order.cashback_amount, order.user_id, order.cashback_amount]
      );
      if (moved.changes !== 1) {
        throw new Error('Số dư chờ của user không khớp với đơn');
      }
    }
    if (order.status === 'held') {
      const moved = await tx.run(
        `UPDATE users SET held_balance = held_balance - ?
         WHERE id = ? AND held_balance >= ?`,
        [order.cashback_amount, order.user_id, order.cashback_amount]
      );
      if (moved.changes !== 1) {
        throw new Error('Số dư hold của user không khớp với đơn');
      }
    }
    await tx.run(
      `UPDATE wallet_transactions
       SET status = 'rejected'
       WHERE reference_type = 'order' AND reference_id = ?
         AND status = 'pending'`,
      [orderId]
    );
  });

  await createNotification({
    userId: order.user_id,
    type: 'order_rejected',
    title: '⚠️ Đơn hàng chưa đạt đối soát',
    body: adminNote || 'Đơn không khớp đối soát Affiliate',
    meta: { orderId },
  });

  try {
    const user = await one('SELECT * FROM users WHERE id = ?', [order.user_id]);
    if (user?.email) {
      await sendOrderNotificationEmail({
        to: user.email,
        name: user.name,
        order: {
          ...order,
          order_id: order.order_id || orderId,
          admin_note: adminNote || 'Đơn không khớp đối soát Affiliate',
        },
        type: 'rejected',
      });
    }
  } catch (e) {
    console.error('[email notification error on reject]', e);
  }
}

const activeWithdrawLocks = new Set();

export async function requestWithdraw(
  userId,
  amount,
  method,
  paymentInfo,
  payoutMode = 'manual',
  idempotencyKey = null
) {
  const lockKey = String(userId);
  if (activeWithdrawLocks.has(lockKey)) {
    throw new Error('Yêu cầu rút tiền trước đó đang được xử lý. Vui lòng đợi vài giây.');
  }
  activeWithdrawLocks.add(lockKey);

  try {
    const minWithdraw = parseFloat(getSetting('min_withdraw', '20000'));
    const autoPayoutMin = parseFloat(getSetting('auto_payout_min', '50000'));
    const autoPayoutFee = parseFloat(getSetting('auto_payout_fee', '4200'));
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error('Số tiền không hợp lệ');
    }
    if (!['bank', 'momo', 'store'].includes(method)) {
      throw new Error('Phương thức rút tiền không hợp lệ');
    }

    let fee = 0;
    if (method === 'bank' && payoutMode === 'auto') {
      if (amount < autoPayoutMin) {
        throw new Error(`Rút tiền nhanh tự động yêu cầu tối thiểu là ${autoPayoutMin.toLocaleString('vi-VN')}đ`);
      }
      fee = autoPayoutFee;
    } else {
      if (amount < minWithdraw && method !== 'store') {
        throw new Error(
          `Số tiền rút tối thiểu là ${minWithdraw.toLocaleString('vi-VN')}đ`
        );
      }
    }

    const safeIdemKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim().slice(0, 120)
        : null;

    const result = await withTransaction(async (tx) => {
      if (safeIdemKey) {
        const existingReq = await tx.one(
          'SELECT id, status FROM withdraw_requests WHERE user_id = ? AND idempotency_key = ? LIMIT 1',
          [userId, safeIdemKey]
        );
        if (existingReq) {
          const u = await tx.one('SELECT name FROM users WHERE id = ?', [userId]);
          return {
            id: existingReq.id,
            userName: u?.name || 'User',
            deduplicated: true,
          };
        }
      }

      const inFlight = await tx.one(
        `SELECT COUNT(*) as cnt FROM withdraw_requests
         WHERE user_id = ? AND status IN ('pending', 'processing_payout')`,
        [userId]
      );
      if (Number(inFlight?.cnt || 0) >= 3) {
        throw new Error(
          'Bạn đang có tối đa 3 lệnh rút tiền chờ duyệt. Vui lòng chờ hệ thống xử lý xong trước khi tạo lệnh mới.'
        );
      }

      const user = await tx.one('SELECT * FROM users WHERE id = ?', [userId]);
      if (!user) throw new Error('User không tồn tại');
      if (user.status === 'banned') throw new Error('Tài khoản bị khóa');
      const deducted = await tx.run(
        `UPDATE users SET balance = balance - ?
         WHERE id = ? AND status != 'banned' AND balance >= ?`,
        [amount, userId, amount]
      );
      if (deducted.changes !== 1) throw new Error('Số dư không đủ');
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [userId]);

      const initialStatus =
        method === 'bank' && payoutMode === 'auto' ? 'processing_payout' : 'pending';

      const w = await tx.run(
        `INSERT INTO withdraw_requests
         (user_id, amount, method, bank_name, bank_account, bank_holder, momo_phone, status, payout_mode, fee, idempotency_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          amount,
          method,
          paymentInfo.bankName || null,
          paymentInfo.bankAccount || null,
          paymentInfo.bankHolder || null,
          paymentInfo.momoPhone || null,
          initialStatus,
          payoutMode,
          fee,
          safeIdemKey,
        ]
      );

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'withdraw', ?, ?, 'pending', 'withdraw', ?, ?)`,
        [
          userId,
          -amount,
          bal.balance,
          w.lastInsertRowid,
          `Yêu cầu rút tiền ${method.toUpperCase()}`,
        ]
      );

      return {
        id: w.lastInsertRowid,
        userName: user.name,
        balanceAfter: Number(bal?.balance || 0),
        deduplicated: false,
      };
    });

    if (!result.deduplicated) {
      const destStr =
        method === 'bank'
          ? `${paymentInfo.bankName || 'Ngân hàng'} (${paymentInfo.bankAccount || ''})`
          : method === 'momo'
            ? `MoMo (${paymentInfo.momoPhone || ''})`
            : 'Cửa hàng';

      await createNotification({
        userId,
        type: 'withdraw_created',
        title: `Đã tạo lệnh rút tiền: -${amount.toLocaleString('vi-VN')}đ`,
        body: `Yêu cầu rút ${amount.toLocaleString('vi-VN')}đ về ${destStr} đang được xử lý. Số dư khả dụng còn lại: ${Number(result.balanceAfter).toLocaleString('vi-VN')}đ.`,
        meta: {
          url: '/withdraw',
          withdrawId: result.id,
          amount: -amount,
          balanceAfter: result.balanceAfter,
          timestamp: Date.now(),
        },
      }).catch(() => {});

      await createNotification({
        roleTarget: 'admin',
        type: 'withdraw',
        title: 'Yêu cầu rút tiền',
        body: `${result.userName} rút ${amount.toLocaleString('vi-VN')}đ qua ${method}`,
        meta: { withdrawId: result.id, status: 'cancelled', url: '/admin?tab=withdraw' },
      });
    }

    return result.id;
  } finally {
    activeWithdrawLocks.delete(lockKey);
  }
}

export async function clawbackOrder(orderId, adminReason = 'Thu hồi hoàn tiền do đơn bị huỷ/trả hàng') {
  const order = await one('SELECT * FROM orders WHERE id = ?', [orderId]);
  if (!order) throw new Error('Không tìm thấy đơn');
  if (['cancelled', 'rejected', 'clawed_back'].includes(order.status)) {
    throw new Error(`Đơn đã ở trạng thái ${order.status}, không thể thu hồi`);
  }

  const cashback = Number(order.cashback_amount) || 0;
  const user = await one('SELECT * FROM users WHERE id = ?', [order.user_id]);
  if (!user) throw new Error('User không tồn tại');

  return withTransaction(async (tx) => {
    // 1. If order was paid: deduct balance from buyer & deduct F1/F2 referral bonuses
    if (order.status === 'paid') {
      await tx.run(
        'UPDATE users SET balance = balance - ? WHERE id = ?',
        [cashback, user.id]
      );
      const newBal = await tx.one('SELECT balance FROM users WHERE id = ?', [user.id]);
      
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'adjust', ?, ?, 'completed', 'order', ?, ?)`,
        [
          user.id,
          -cashback,
          newBal ? newBal.balance : 0,
          order.id,
          `Thu hồi hoàn tiền đơn #${order.order_id || order.id}: ${adminReason}`
        ]
      );

      // Revert F1 and F2 referral bonuses associated with this order
      const refTxs = await tx.many(
        `SELECT * FROM wallet_transactions 
         WHERE reference_type = 'order' AND reference_id = ? AND type IN ('referral_f1', 'referral_f2')`,
        [String(order.id)]
      );
      for (const rtx of refTxs) {
        const refAmount = Math.abs(Number(rtx.amount) || 0);
        if (refAmount > 0) {
          await tx.run('UPDATE users SET balance = balance - ? WHERE id = ?', [refAmount, rtx.user_id]);
          const refBal = await tx.one('SELECT balance FROM users WHERE id = ?', [rtx.user_id]);
          await tx.run(
            `INSERT INTO wallet_transactions
             (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
             VALUES (?, 'adjust', ?, ?, 'completed', 'order', ?, ?)`,
            [
              rtx.user_id,
              -refAmount,
              refBal ? refBal.balance : 0,
              order.id,
              `Thu hồi hoa hồng giới thiệu đơn #${order.order_id || order.id} (do đơn bị thu hồi)`
            ]
          );
        }
      }
    } else if (order.status === 'held') {
      // Deduct from held_balance
      await tx.run(
        'UPDATE users SET held_balance = CASE WHEN held_balance >= ? THEN held_balance - ? ELSE 0 END WHERE id = ?',
        [cashback, cashback, user.id]
      );
      await tx.run(
        `UPDATE wallet_transactions SET status = 'cancelled' WHERE reference_type = 'order' AND reference_id = ? AND status = 'pending'`,
        [String(order.id)]
      );
    } else if (order.status === 'pending' || order.status === 'completed') {
      // Deduct from pending_balance
      await tx.run(
        'UPDATE users SET pending_balance = CASE WHEN pending_balance >= ? THEN pending_balance - ? ELSE 0 END WHERE id = ?',
        [cashback, cashback, user.id]
      );
      await tx.run(
        `UPDATE wallet_transactions SET status = 'cancelled' WHERE reference_type = 'order' AND reference_id = ? AND status = 'pending'`,
        [String(order.id)]
      );
    }

    // Update order status
    await tx.run(
      `UPDATE orders SET status = 'cancelled', admin_note = ?, updated_at = ${sqlNow()} WHERE id = ?`,
      [`[THU HỒI] ${adminReason}`, order.id]
    );

    // Send notification
    await createNotification({
      userId: user.id,
      type: 'order_clawback',
      title: 'Thu hồi hoàn tiền',
      body: `Đơn #${order.order_id || order.id} (-${cashback.toLocaleString('vi-VN')}đ) đã bị thu hồi do: ${adminReason}`,
      meta: { orderId: order.id }
    });

    return tx.one('SELECT * FROM orders WHERE id = ?', [order.id]);
  });
}

/** Số phút khách được tự hủy lệnh rút sau khi tạo. 0 = tắt. */
export function withdrawCancelMinutes() {
  const minutes = Number(getSetting('withdraw_cancel_minutes', '15'));
  return Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes, 1440) : 0;
}

/**
 * Thời điểm cuối cùng khách còn tự hủy được, hoặc null nếu không hủy được.
 * Lệnh đã được Admin giữ để chuyển tiền (external_payout_ref) thì không hủy được nữa.
 */
export function withdrawalCancellation(request) {
  if (request?.status !== 'pending' || !['bank', 'momo'].includes(request.method)) {
    return { cancelUntil: null };
  }
  if (request.external_payout_ref) return { cancelUntil: null, cancelReason: 'locked' };
  const minutes = withdrawCancelMinutes();
  const raw = request.created_at;
  const created =
    raw instanceof Date
      ? raw.getTime()
      : Date.parse(/[TZ+]/.test(String(raw)) ? String(raw) : `${String(raw).replace(' ', 'T')}Z`);
  if (!minutes) return { cancelUntil: null, cancelReason: 'disabled' };
  if (!Number.isFinite(created)) return { cancelUntil: null };
  const until = created + minutes * 60_000;
  return until > Date.now()
    ? { cancelUntil: new Date(until).toISOString() }
    : { cancelUntil: null, cancelReason: 'expired' };
}

export function withdrawCancelUntil(request) {
  return withdrawalCancellation(request).cancelUntil;
}

/**
 * Admin giữ lệnh trước khi chuyển tiền. Sau bước này khách không tự hủy được,
 * nên không thể xảy ra việc vừa hoàn vào ví vừa chuyển khoản.
 */
export async function lockWithdrawForPayout(withdrawId) {
  const locked = await run(
    `UPDATE withdraw_requests SET external_payout_ref = COALESCE(external_payout_ref, ?)
     WHERE id = ? AND status IN ('pending', 'approved')`,
    [`WD${withdrawId}`, withdrawId]
  );
  if (locked.changes !== 1) {
    const current = await one('SELECT status FROM withdraw_requests WHERE id = ?', [withdrawId]);
    throw new Error(
      current?.status === 'cancelled'
        ? 'Khách đã tự hủy lệnh này. Không chuyển khoản nữa.'
        : 'Yêu cầu không hợp lệ hoặc đã được xử lý'
    );
  }
}

/** Khách tự hủy lệnh rút đang chờ: tiền về lại ví đúng một lần. */
export async function cancelWithdrawByUser(withdrawId, userId) {
  const result = await withTransaction(async (tx) => {
    const request = await tx.one(
      'SELECT * FROM withdraw_requests WHERE id = ? AND user_id = ?',
      [withdrawId, userId]
    );
    if (!request) throw new Error('Không tìm thấy lệnh rút này');
    if (request.status === 'cancelled') throw new Error('Lệnh này đã được hủy trước đó');
    if (request.status !== 'pending') throw new Error('Lệnh này đã được xử lý nên không hủy được nữa');
    if (!withdrawCancelUntil(request)) {
      throw new Error('Lệnh này đã vào bước chuyển tiền nên không tự hủy được. Bạn nhắn hỗ trợ giúp nhé.');
    }

    const changed = await tx.run(
      `UPDATE withdraw_requests
       SET status = 'cancelled', admin_note = ?, processed_at = ${sqlNow()}
       WHERE id = ? AND user_id = ? AND status = 'pending' AND external_payout_ref IS NULL`,
      ['Khách tự hủy lệnh rút', request.id, userId]
    );
    if (changed.changes !== 1) {
      throw new Error('Lệnh này vừa được xử lý nên không hủy được nữa');
    }

    await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [request.amount, userId]);
    const { balance } = await tx.one('SELECT balance FROM users WHERE id = ?', [userId]);
    await tx.run(
      `INSERT INTO wallet_transactions
       (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
       VALUES (?, 'adjust', ?, ?, 'completed', 'withdraw', ?, ?)`,
      [userId, request.amount, balance, request.id, 'Hoàn tiền do bạn hủy lệnh rút']
    );
    await tx.run(
      `UPDATE wallet_transactions SET status = 'rejected'
       WHERE reference_type = 'withdraw' AND reference_id = ? AND type = 'withdraw'`,
      [request.id]
    );
    return { id: request.id, amount: Number(request.amount), balance: Number(balance) };
  });

  await createNotification({
    roleTarget: 'admin',
    type: 'withdraw',
    title: 'Khách hủy lệnh rút',
    body: `Lệnh #${result.id} (${result.amount.toLocaleString('vi-VN')}đ) đã được khách hủy. Không chuyển khoản lệnh này.`,
    meta: { withdrawId: result.id, status: 'cancelled', url: '/admin?tab=withdraw' },
  }).catch(() => {});

  return result;
}

export async function processWithdrawRequest(withdrawId, nextStatus, note = '') {
  if (!['approved', 'rejected', 'paid', 'pending'].includes(nextStatus)) {
    throw new Error('Trạng thái rút tiền không hợp lệ');
  }

  return withTransaction(async (tx) => {
    const request = await tx.one(
      'SELECT * FROM withdraw_requests WHERE id = ?',
      [withdrawId]
    );
    if (!request) throw new Error('Không tìm thấy yêu cầu rút tiền');
    if (request.status === nextStatus) return request;
    if (request.status === 'cancelled') {
      throw new Error('Khách đã tự hủy lệnh này và tiền đã về lại ví. Không chuyển khoản nữa.');
    }
    if (['paid', 'rejected'].includes(request.status)) {
      throw new Error(`Yêu cầu đã kết thúc ở trạng thái ${request.status}`);
    }
    if (
      request.status === 'pending' &&
      !['approved', 'rejected', 'paid'].includes(nextStatus)
    ) {
      throw new Error('Chuyển trạng thái không hợp lệ');
    }
    if (
      request.status === 'processing_payout' &&
      !['approved', 'rejected', 'paid', 'pending'].includes(nextStatus)
    ) {
      throw new Error('Chuyển trạng thái không hợp lệ');
    }
    if (
      request.status === 'approved' &&
      !['rejected', 'paid'].includes(nextStatus)
    ) {
      throw new Error('Chuyển trạng thái không hợp lệ');
    }

    const changed = await tx.run(
      `UPDATE withdraw_requests SET
        status = ?,
        admin_note = ?,
        processed_at = CASE
          WHEN ? IN ('paid', 'rejected') THEN ${sqlNow()}
          ELSE processed_at
        END
       WHERE id = ? AND status = ?`,
      [
        nextStatus,
        String(note || '').slice(0, 500) || null,
        nextStatus,
        request.id,
        request.status,
      ]
    );
    if (changed.changes !== 1) {
      throw new Error('Yêu cầu vừa được xử lý bởi một thao tác khác');
    }

    if (nextStatus === 'rejected') {
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [
        request.amount,
        request.user_id,
      ]);
      const balance = await tx.one('SELECT balance FROM users WHERE id = ?', [
        request.user_id,
      ]);
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'adjust', ?, ?, 'completed', 'withdraw', ?, ?)`,
        [
          request.user_id,
          request.amount,
          balance.balance,
          request.id,
          'Hoàn tiền do từ chối rút',
        ]
      );
    }

    if (nextStatus === 'paid' || nextStatus === 'rejected') {
      await tx.run(
        `UPDATE wallet_transactions SET status = ?
         WHERE reference_type = 'withdraw' AND reference_id = ? AND type = 'withdraw'`,
        [nextStatus === 'paid' ? 'completed' : 'rejected', request.id]
      );
    }

    const finalRequest = await tx.one('SELECT * FROM withdraw_requests WHERE id = ?', [
      request.id,
    ]);
    const currentUserBalRow = await tx.one('SELECT balance FROM users WHERE id = ?', [
      request.user_id,
    ]);
    const currentUserBalance = Number(currentUserBalRow?.balance || 0);

    // Push thông báo App/Điện thoại & Telegram cho user sau khi commit
    setImmediate(async () => {
      try {
        const destLabel =
          request.method === 'momo'
            ? `MoMo ${request.momo_phone || ''}`
            : `${request.bank_name || 'Ngân hàng'} (${request.account_number || ''})`;

        if (nextStatus === 'paid') {
          await createNotification({
            userId: request.user_id,
            type: 'withdraw_paid',
            title: `Rút tiền thành công: ${Number(request.amount).toLocaleString('vi-VN')}đ`,
            body: `Khoản rút ${Number(request.amount).toLocaleString('vi-VN')}đ về ${destLabel} đã được chuyển khoản hoàn tất. Số dư khả dụng: ${currentUserBalance.toLocaleString('vi-VN')}đ.`,
            meta: {
              url: '/withdraw',
              withdrawId: request.id,
              amount: request.amount,
              balanceAfter: currentUserBalance,
              status: 'paid',
              timestamp: Date.now(),
            },
          });
        } else if (nextStatus === 'approved') {
          await createNotification({
            userId: request.user_id,
            type: 'withdraw_approved',
            title: `Đã duyệt lệnh rút: ${Number(request.amount).toLocaleString('vi-VN')}đ`,
            body: `Lệnh rút ${Number(request.amount).toLocaleString('vi-VN')}đ về ${destLabel} đã được duyệt và đang chuyển khoản. Số dư khả dụng: ${currentUserBalance.toLocaleString('vi-VN')}đ.`,
            meta: {
              url: '/withdraw',
              withdrawId: request.id,
              amount: request.amount,
              balanceAfter: currentUserBalance,
              status: 'approved',
              timestamp: Date.now(),
            },
          });
        } else if (nextStatus === 'rejected') {
          await createNotification({
            userId: request.user_id,
            type: 'withdraw_rejected',
            title: `Hoàn tiền lệnh rút: +${Number(request.amount).toLocaleString('vi-VN')}đ`,
            body: `Yêu cầu rút ${Number(request.amount).toLocaleString('vi-VN')}đ bị từ chối (${note || 'Thông tin chưa hợp lệ'}). Hệ thống đã hoàn +${Number(request.amount).toLocaleString('vi-VN')}đ về ví. Số dư khả dụng: ${currentUserBalance.toLocaleString('vi-VN')}đ.`,
            meta: {
              url: '/withdraw',
              withdrawId: request.id,
              amount: request.amount,
              balanceAfter: currentUserBalance,
              status: 'rejected',
              timestamp: Date.now(),
            },
          });
        }

        const { notifyUserTelegram } = await import('./telegramBot.js');
        if (nextStatus === 'paid') {
          await notifyUserTelegram(
            request.user_id,
            `✅ <b>Yêu cầu rút tiền đã được duyệt!</b>\n\n` +
            `💰 Số tiền: <b>${Number(request.amount).toLocaleString('vi-VN')}đ</b>\n` +
            `🏦 Số dư còn lại: <b>${currentUserBalance.toLocaleString('vi-VN')}đ</b>\n` +
            `💬 Ghi chú: ${note || 'Duyệt thủ công'}\n\n` +
            `Tiền đang được chuyển, vui lòng chờ trong vài phút.`,
            true
          );
        } else if (nextStatus === 'rejected') {
          await notifyUserTelegram(
            request.user_id,
            `❌ <b>Yêu cầu rút tiền bị từ chối</b>\n\n` +
            `💰 Số tiền hoàn lại: <b>+${Number(request.amount).toLocaleString('vi-VN')}đ</b>\n` +
            `🏦 Số dư ví hiện tại: <b>${currentUserBalance.toLocaleString('vi-VN')}đ</b>\n` +
            `💬 Lý do: ${note || 'Không đầy đủ điều kiện'}\n\n` +
            `Tiền đã được hoàn lại vào ví. Gõ /sodu để kiểm tra.`,
            true
          );
        }
      } catch (e) {
        // non-blocking
      }
    });

    return finalRequest;
  });
}
