import { many, one, withTransaction } from '../db/schema.js';
import { sendTelegram } from './telegram.js';

/**
 * Kiểm toán toàn vẹn sổ cái ví (Wallet Ledger Integrity & Auto Ledger Guard)
 * Đối chiếu users.balance, held_balance, pending_balance với lịch sử giao dịch và đơn hàng thật.
 * Hỗ trợ tự động chữa lành (autoHeal) sai lệch số dư tạm giữ/chờ duyệt và cảnh báo Telegram Admin.
 */
export async function runWalletLedgerAudit({ autoHeal = false, notifyTelegram = false } = {}) {
  const users = await many(
    `SELECT id, name, email, balance, held_balance, pending_balance, status
     FROM users
     ORDER BY id ASC`
  );

  const anomalies = [];
  const healed = [];
  let totalBalanceChecked = 0;
  let totalHeldChecked = 0;

  for (const u of users) {
    const bal = Math.round(Number(u.balance) || 0);
    const held = Math.round(Number(u.held_balance) || 0);
    const pending = Math.round(Number(u.pending_balance) || 0);

    totalBalanceChecked += bal;
    totalHeldChecked += held;

    // 1. Kiểm tra số dư âm bất thường
    if (bal < 0 || held < 0 || pending < 0) {
      anomalies.push({
        userId: u.id,
        email: u.email,
        type: 'NEGATIVE_BALANCE',
        detail: `balance=${bal}, held=${held}, pending=${pending}`,
      });
    }

    // 2. Đối chiếu held_balance với tổng đơn hàng đang ở trạng thái 'held'
    const heldOrdersRow = await one(
      `SELECT COALESCE(SUM(cashback_amount), 0) as sumHeld
       FROM orders
       WHERE user_id = ? AND status = 'held'`,
      [u.id]
    );
    const expectedHeld = Math.round(Number(heldOrdersRow?.sumHeld) || 0);
    if (Math.abs(held - expectedHeld) > 10) {
      anomalies.push({
        userId: u.id,
        email: u.email,
        type: 'HELD_BALANCE_MISMATCH',
        userHeld: held,
        ordersHeld: expectedHeld,
        diff: held - expectedHeld,
      });
    }

    // 3. Đối chiếu pending_balance với tổng đơn hàng đang chờ duyệt
    const pendingOrdersRow = await one(
      `SELECT COALESCE(SUM(cashback_amount), 0) as sumPending
       FROM orders
       WHERE user_id = ? AND status IN ('pending', 'completed', 'pending_review')`,
      [u.id]
    );
    const expectedPending = Math.round(Number(pendingOrdersRow?.sumPending) || 0);
    if (Math.abs(pending - expectedPending) > 10) {
      anomalies.push({
        userId: u.id,
        email: u.email,
        type: 'PENDING_BALANCE_MISMATCH',
        userPending: pending,
        ordersPending: expectedPending,
        diff: pending - expectedPending,
      });
    }

    if (autoHeal && (held !== expectedHeld || pending !== expectedPending)) {
      await withTransaction(async (tx) => {
        await tx.run(
          `UPDATE users SET held_balance = ?, pending_balance = ? WHERE id = ?`,
          [Math.max(0, expectedHeld), Math.max(0, expectedPending), u.id]
        );
      });
      healed.push({
        userId: u.id,
        email: u.email,
        prevHeld: held,
        nextHeld: Math.max(0, expectedHeld),
        prevPending: pending,
        nextPending: Math.max(0, expectedPending),
      });
    }
  }

  // 4. Kiểm tra đơn hàng bị cộng tiền hoàn khả dụng trùng lặp thực tế (đã trừ các bút toán thu hồi adjust)
  const duplicateOrderPayouts = await many(
    `SELECT wt.reference_id as orderId,
            wt.user_id as userId,
            SUM(CASE WHEN wt.type = 'cashback' THEN 1 ELSE 0 END) as cnt,
            SUM(wt.amount) as netPaid,
            COALESCE(o.cashback_amount, 0) as expectedCashback
     FROM wallet_transactions wt
     LEFT JOIN orders o ON o.id = wt.reference_id
     WHERE wt.type IN ('cashback', 'adjust')
       AND wt.status = 'completed'
       AND wt.reference_type = 'order'
       AND wt.reference_id IS NOT NULL
     GROUP BY wt.reference_id, wt.user_id, o.cashback_amount
     HAVING SUM(CASE WHEN wt.type = 'cashback' THEN 1 ELSE 0 END) > 1
        AND SUM(wt.amount) > COALESCE(o.cashback_amount, 0) + 10`
  );
  for (const dup of duplicateOrderPayouts) {
    anomalies.push({
      userId: dup.userId,
      type: 'DUPLICATE_ORDER_PAYOUT',
      detail: `order #${dup.orderId} net paid ${dup.netPaid}đ > expected ${dup.expectedCashback}đ`,
    });
  }

  const stuckPayouts = await many(
    `SELECT id, user_id, amount, method, external_payout_ref, created_at, admin_note
     FROM withdraw_requests
     WHERE status = 'processing_payout'`
  );

  if (notifyTelegram && anomalies.length > 0) {
    const lines = anomalies.slice(0, 6).map((a) => {
      if (a.type === 'HELD_BALANCE_MISMATCH') {
        return `• User #${a.userId} (${a.email}): lệch held ${a.userHeld.toLocaleString('vi-VN')}đ -> chuẩn ${a.ordersHeld.toLocaleString('vi-VN')}đ`;
      }
      if (a.type === 'PENDING_BALANCE_MISMATCH') {
        return `• User #${a.userId} (${a.email}): lệch pending ${a.userPending.toLocaleString('vi-VN')}đ -> chuẩn ${a.ordersPending.toLocaleString('vi-VN')}đ`;
      }
      return `• User #${a.userId}: ${a.type} (${a.detail || ''})`;
    });
    const tgText =
      `🛡️ <b>[Auto Ledger Guard — Kiểm Toán Ví Hàng Đêm]</b>\n` +
      `━━━━━━━━━━━━━━━━━━\n` +
      `👥 Đã quét: <b>${users.length}</b> tài khoản\n` +
      `⚠️ Phát hiện: <b>${anomalies.length}</b> điểm lệch\n` +
      (healed.length > 0
        ? `✅ Đã tự động cân bằng lại <code>held/pending</code> cho <b>${healed.length}</b> tài khoản!\n`
        : '') +
      `\n${lines.join('\n')}`;
    await sendTelegram(tgText, { parse_mode: 'HTML' }).catch(() => {});
  }

  return {
    auditedAt: new Date().toISOString(),
    usersChecked: users.length,
    totalBalanceChecked,
    totalHeldChecked,
    anomalyCount: anomalies.length,
    healedCount: healed.length,
    anomalies,
    healed,
    inFlightAutoPayouts: stuckPayouts,
  };
}
