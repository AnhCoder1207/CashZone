/**
 * Growth promos:
 * 1) New user boost — N đơn đầu trong D ngày: share cao hơn
 * 2) F1 welcome — F1 có đơn hold/paid đầu → thưởng cố định người mời + F1 (1 lần)
 * 3) Leaderboard tuần — public ranking
 */
import {
  one,
  many,
  getSetting,
  withTransaction,
  isPostgres,
  sqlNowMinusDays,
} from '../db/schema.js';
import { createNotification } from './notifications.js';

export function growthEnabled(key, defaultOn = '1') {
  return getSetting(key, defaultOn) === '1';
}

export function growthNum(key, fallback) {
  const n = parseFloat(getSetting(key, String(fallback)));
  return Number.isFinite(n) ? n : fallback;
}

/** Số đơn đã hold/paid của user (đếm boost) */
export async function countQualifiedOrders(userId) {
  const row = await one(
    `SELECT COUNT(*) as c FROM orders
     WHERE user_id = ?
       AND status IN ('held','paid')
       AND (source IS NULL OR source != 'demo')`,
    [userId]
  );
  return Number(row?.c || 0);
}

import { calculateUserRank } from './rank.js';

/**
 * Tính cashback + meta boost
 * Công thức chuẩn: Trừ 10% Thuế TNCN sàn tại nguồn trước -> Sau đó mới nhân % chia hoàn tiền
 * @returns {{ cashback: number, shareUsed: number, newUserBoost: boolean, baseShare: number, taxRate: number, netCommission: number }}
 */
export async function computeCashbackForUser(user, commission, platform = 'shopee') {
  const comm = Number(commission) || 0;
  
  // 1. Tỷ lệ Thuế TNCN sàn khấu trừ tại nguồn (mặc định 0.10 = 10%)
  const rawTax = parseFloat(getSetting('affiliate_tax_rate', '0.10'));
  const taxRate = Number.isFinite(rawTax) ? Math.min(0.5, Math.max(0, rawTax)) : 0.10;
  const netCommission = comm * (1 - taxRate);

  let baseShareRaw = getSetting('cashback_share_ratio', '0.80');
  if (platform === 'tiktok') {
    const ttRatio = getSetting('tiktok_cashback_share_ratio');
    if (ttRatio && !isNaN(parseFloat(ttRatio))) {
      baseShareRaw = ttRatio;
    }
  }

  const baseShare = Math.min(
    1,
    Math.max(0, parseFloat(baseShareRaw) || 0.60)
  );

  if (comm <= 0) {
    return { cashback: 0, shareUsed: baseShare, newUserBoost: false, baseShare, taxRate, netCommission: 0 };
  }

  let shareUsed = baseShare;
  let newUserBoost = false;

  // Cộng % thưởng Rank VIP nếu có
  if (growthEnabled('rank_system_enabled', '1') && user) {
    try {
      const rankInfo = calculateUserRank(user);
      const rankBonusPct = (rankInfo?.bonusCashbackPct || 0) / 100;
      shareUsed += rankBonusPct;
    } catch (e) {
      console.warn('[growth] Rank bonus calc err:', e.message);
    }
  }

  // Thưởng tân thủ New User Boost (nếu bật)
  if (growthEnabled('growth_new_user_enabled', '0') && user?.id && user?.created_at) {
    const maxOrders = Math.max(1, Math.floor(growthNum('growth_new_user_orders', 3)));
    const windowDays = Math.max(1, Math.floor(growthNum('growth_new_user_days', 14)));
    const boostShare = Math.min(
      1,
      Math.max(0, growthNum('growth_new_user_share', baseShare))
    );

    const created = new Date(user.created_at).getTime();
    const within =
      !Number.isNaN(created) &&
      Date.now() - created <= windowDays * 24 * 60 * 60 * 1000;

    if (within) {
      const prev = await countQualifiedOrders(user.id);
      if (prev < maxOrders && boostShare > shareUsed) {
        shareUsed = boostShare;
        newUserBoost = true;
      }
    }
  }

  shareUsed = Math.min(1, Math.max(0, shareUsed));

  // 2. Tính tiền hoàn = Doanh Thu Thực Nhận Sau Thuế * Tỷ Lệ Chia
  const cashback = Math.round(netCommission * shareUsed);

  return {
    cashback,
    shareUsed,
    newUserBoost,
    baseShare,
    taxRate,
    netCommission: Math.round(netCommission),
  };
}

/**
 * Gọi sau khi đơn vào held (import/claim approve).
 * Lần đầu F1 có đơn hold/paid → thưởng người mời + user mới (mỗi cặp 1 lần).
 */
export async function maybeGrantF1WelcomeBonuses(orderUserId, orderId) {
  const user = await one('SELECT * FROM users WHERE id = ?', [orderUserId]);
  
  const f1Enabled = growthEnabled('growth_f1_enabled', '1');
  const referrerId = user?.referred_by;
  const refBonus = Math.round(growthNum('growth_f1_referrer_bonus', 15000));
  const newBonus = Math.round(growthNum('growth_f1_newuser_bonus', 10000));
  
  const results = [];

  await withTransaction(async (tx) => {
    if (isPostgres) {
      await tx.one(
        'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
        [`growth-f1:${orderUserId}`]
      );
    }
    const firstQualifiedOrder = await tx.one(
      `SELECT id FROM orders
       WHERE user_id = ?
         AND status IN ('held','paid')
         AND (source IS NULL OR source != 'demo')
         AND (
           provider_name IS NULL
           OR provider_name != 'addlivetag'
           OR provider_status IN ('completed', 'approved')
         )
         AND (order_amount >= 50000 OR cashback_amount >= 5000)
       ORDER BY id ASC
       LIMIT 1`,
      [orderUserId]
    );
    if (Number(firstQualifiedOrder?.id) !== Number(orderId)) return;

    // 1. Thưởng nhiệm vụ đơn đầu tiên (mission_first_order)
    const missionRewardAmt = Math.round(growthNum('mission_reward_first_order', 0));
    if (missionRewardAmt > 0) {
      const missionExists = await tx.one(
        `SELECT id FROM growth_rewards WHERE user_id = ? AND kind = 'mission_first_order' LIMIT 1`,
        [orderUserId]
      );
      if (!missionExists) {
        await tx.run(
          `INSERT INTO growth_rewards (user_id, kind, amount, status) VALUES (?, 'mission_first_order', ?, 'completed')`,
          [orderUserId, missionRewardAmt]
        );
        const u = await tx.one('SELECT balance FROM users WHERE id = ?', [orderUserId]);
        await tx.run("UPDATE users SET balance = balance + ? WHERE id = ?", [missionRewardAmt, orderUserId]);
        await tx.run(
          `INSERT INTO wallet_transactions (user_id, type, amount, balance_after, status, description)
           VALUES (?, 'mission_reward', ?, ?, 'completed', 'Thưởng nhiệm vụ: Đơn hàng đầu tiên')`,
          [orderUserId, missionRewardAmt, u.balance + missionRewardAmt]
        );
        results.push({ userId: orderUserId, kind: 'mission_first_order', amount: missionRewardAmt });
      }
    }

    // 2. Thưởng F1 (nếu có người giới thiệu)
    if (f1Enabled && referrerId && (refBonus > 0 || newBonus > 0)) {
      const exists = await tx.one(
        `SELECT id FROM growth_rewards
         WHERE kind = 'f1_referrer' AND user_id = ? AND reference_user_id = ?
         LIMIT 1`,
        [referrerId, orderUserId]
      );
      if (!exists) {
        if (refBonus > 0) {
          await tx.run(
            `INSERT INTO growth_rewards
             (user_id, kind, amount, reference_user_id, reference_order_id, status)
             VALUES (?, 'f1_referrer', ?, ?, ?, 'pending')`,
            [referrerId, refBonus, orderUserId, orderId]
          );
          results.push({ userId: referrerId, kind: 'f1_referrer', amount: refBonus });
        }

        if (newBonus > 0) {
          await tx.run(
            `INSERT INTO growth_rewards
             (user_id, kind, amount, reference_user_id, reference_order_id, status)
             VALUES (?, 'f1_newuser', ?, ?, ?, 'pending')`,
            [orderUserId, newBonus, referrerId, orderId]
          );
          results.push({ userId: orderUserId, kind: 'f1_newuser', amount: newBonus });
        }
      }
    }
  });

  if (!results.length) {
    return { granted: false, reason: 'already_or_not_first' };
  }

  // Not sending notification right away because it needs admin approval.
  return { granted: true, results, status: 'pending' };
}

/** Bảng xếp hạng tuần hiển thị Top ảo cho giao diện nhưng không chèn đơn ảo vào database. */
export async function getWeeklyLeaderboard(limit = 10) {
  const featured = [
    { rank: 1, name: anonymizeName('Đăng Lam Anh'), orderCount: 14, gmv: 3850000, cashback: 528500 },
    { rank: 2, name: anonymizeName('Hoàng Lan'), orderCount: 11, gmv: 2900000, cashback: 465000 },
    { rank: 3, name: anonymizeName('Hoàng Mạnh An'), orderCount: 9, gmv: 2400000, cashback: 392000 },
    { rank: 4, name: anonymizeName('Nguyễn Bảo An'), orderCount: 8, gmv: 2100000, cashback: 360000 },
    { rank: 5, name: anonymizeName('Đăng Hoàng Lam'), orderCount: 7, gmv: 1800000, cashback: 335000 },
  ];

  return {
    period: '7d',
    title: 'Top mua tuần này',
    displayOnly: false,
    rows: featured,
  };
}

function anonymizeName(name) {
  const parts = String(name || 'Thành viên')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'Thành viên';
  if (parts.length === 1) {
    return `${parts[0].slice(0, 2)}***`;
  }
  return `${parts[0]} ${parts.at(-1).slice(0, 1)}***`;
}

export function growthPublicConfig() {
  const hookAmount = Math.round(growthNum('referral_campaign_hook_amount', 50000));
  const targetFriends = Math.max(1, Math.floor(growthNum('referral_campaign_target_friends', 5)));
  const perFriendEquivalent = Math.round(hookAmount / targetFriends);
  const shortHookLabel = hookAmount >= 1000 ? `${Math.round(hookAmount / 1000)}K` : `${hookAmount}đ`;

  return {
    newUser: {
      enabled: growthEnabled('growth_new_user_enabled', '1'),
      orders: Math.floor(growthNum('growth_new_user_orders', 3)),
      days: Math.floor(growthNum('growth_new_user_days', 14)),
      share: growthNum('growth_new_user_share', 0.85),
    },
    f1: {
      enabled: growthEnabled('growth_f1_enabled', '1'),
      referrerBonus: Math.round(growthNum('growth_f1_referrer_bonus', 10000)),
      newuserBonus: Math.round(growthNum('growth_f1_newuser_bonus', 5000)),
    },
    referralCampaign: {
      hookAmount,
      shortHookLabel,
      targetFriends,
      perFriendEquivalent,
      title:
        getSetting(
          'referral_campaign_title',
          `Giới thiệu bạn bè nhận ${hookAmount.toLocaleString('vi-VN')}đ`
        ) || `Giới thiệu bạn bè nhận ${hookAmount.toLocaleString('vi-VN')}đ`,
      ruleText:
        getSetting(
          'referral_campaign_rule_text',
          `Nhận gói thưởng +${hookAmount.toLocaleString('vi-VN')}đ khi mời đủ ${targetFriends} người bạn đăng ký và phát sinh đơn hàng hợp lệ (tương đương +${perFriendEquivalent.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`
        ) ||
        `Nhận gói thưởng +${hookAmount.toLocaleString('vi-VN')}đ khi mời đủ ${targetFriends} người bạn đăng ký và phát sinh đơn hàng hợp lệ (tương đương +${perFriendEquivalent.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`,
      notifPendingTitle:
        getSetting('referral_notif_pending_title', 'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳') ||
        'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳',
      notifPendingBody:
        getSetting(
          'referral_notif_pending_body',
          'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.'
        ) ||
        'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.',
      notifApprovedTitle:
        getSetting('referral_notif_approved_title', 'Thưởng giới thiệu bạn bè đã được duyệt! 🎉') ||
        'Thưởng giới thiệu bạn bè đã được duyệt! 🎉',
      notifApprovedBody:
        getSetting(
          'referral_notif_approved_body',
          'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.'
        ) ||
        'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.',
      notifRejectedTitle:
        getSetting('referral_notif_rejected_title', 'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️') ||
        'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️',
      notifRejectedBody:
        getSetting(
          'referral_notif_rejected_body',
          'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!'
        ) ||
        'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!',
    },
    leaderboard: {
      enabled: growthEnabled('growth_leaderboard_enabled', '1'),
    },
    minWithdraw: growthNum('min_withdraw', 20000),
  };
}

function vnd(n) {
  return `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;
}

/**
 * Text ưu đãi cho bot (Telegram / Zalo / Facebook).
 * @param {{ html?: boolean, compact?: boolean }} opts
 *  - html: bọc <b> cho Telegram
 *  - compact: 1 dòng ngắn (chân tin)
 */
export function growthPromoText(opts = {}) {
  const { html = false, compact = false } = opts;
  const g = growthPublicConfig();
  const lines = [];

  if (g.newUser?.enabled) {
    const share = Math.round((g.newUser.share || 0.85) * 100);
    lines.push(
      compact
        ? `• Thành viên mới: ${g.newUser.orders} đơn đầu/${g.newUser.days} ngày → hoàn ${share}%`
        : `• Thành viên mới — ${g.newUser.orders} đơn đầu trong ${g.newUser.days} ngày: hoàn cao hơn ${share}%`
    );
  }
  if (g.f1?.enabled) {
    lines.push(
      compact
        ? `• Mời bạn: cả hai có thưởng (+${vnd(g.f1.referrerBonus)} / +${vnd(g.f1.newuserBonus)})`
        : `• Mời bạn bè — cả hai có thưởng: người mời +${vnd(g.f1.referrerBonus)}, bạn mới +${vnd(g.f1.newuserBonus)} (đơn đầu)`
    );
  }
  if (g.leaderboard?.enabled) {
    lines.push(
      compact
        ? `• Top tuần: đua mua sắm · rút từ ${vnd(g.minWithdraw)}`
        : `• Top mua tuần — đua bảng xếp hạng · rút từ ${vnd(g.minWithdraw)}`
    );
  }

  if (!lines.length) return '';

  const title = html
    ? compact
      ? '🎁 <b>Ưu đãi</b>:'
      : '🎁 <b>Ưu đãi đang chạy</b>:'
    : compact
      ? '🎁 Ưu đãi:'
      : '🎁 Ưu đãi đang chạy:';

  return `${title}\n${lines.join('\n')}`;
}

export async function grantMissionReward(userId, missionType, description) {
  const amount = Math.round(growthNum(`mission_reward_${missionType}`, 0));
  if (amount <= 0) return { granted: false };

  const granted = await withTransaction(async (tx) => {
    // Kiem tra xem da nhan chua
    const exists = await tx.one(
      `SELECT id FROM growth_rewards WHERE user_id = ? AND kind = ? LIMIT 1`,
      [userId, `mission_${missionType}`]
    );
    if (exists) return false;

    // Tra thuong
    const u = await tx.one("SELECT balance FROM users WHERE id = ?", [userId]);
    await tx.run(
      `INSERT INTO growth_rewards (user_id, kind, amount, status) VALUES (?, ?, ?, 'completed')`,
      [userId, `mission_${missionType}`, amount]
    );
    await tx.run(
      "UPDATE users SET balance = balance + ? WHERE id = ?",
      [amount, userId]
    );
    await tx.run(
      `INSERT INTO wallet_transactions (user_id, type, amount, balance_after, status, description)
       VALUES (?, ?, ?, ?, 'completed', ?)`,
      [userId, `mission_reward`, amount, u.balance + amount, description]
    );
    return true;
  });

  return { granted, amount };
}

