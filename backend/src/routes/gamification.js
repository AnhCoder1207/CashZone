import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { one, many, run, withTransaction, sqlNow, getSetting, setSetting } from '../db/schema.js';
import { requireAuth, requirePermission, optionalAuth } from '../middleware/auth.js';
import { createNotification } from '../services/notifications.js';
import { sendTelegram } from '../services/telegram.js';

const router = Router();

const DEFAULT_STREAK_REWARDS = [500, 1000, 1500, 2000, 2500, 3000, 10000];

export async function getStreakRewards() {
  try {
    const raw = await getSetting('checkin_rewards_json');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 7) {
        return parsed.map(n => Math.max(0, Math.floor(Number(n) || 0)));
      }
    }
  } catch (e) {}
  return DEFAULT_STREAK_REWARDS;
}

export async function isCheckinEnabled() {
  try {
    const val = await getSetting('checkin_enabled');
    return val !== '0';
  } catch (e) {
    return true;
  }
}

function getVnDateStr(offsetDays = 0) {
  const vnMs = Date.now() + 7 * 60 * 60 * 1000 + offsetDays * 24 * 60 * 60 * 1000;
  return new Date(vnMs).toISOString().split('T')[0];
}

function getTodayStr() {
  return getVnDateStr(0);
}

function getYesterdayStr() {
  return getVnDateStr(-1);
}

function getTwoDaysAgoStr() {
  return getVnDateStr(-2);
}

function getVnTimeStr() {
  const vnMs = Date.now() + 7 * 60 * 60 * 1000;
  const iso = new Date(vnMs).toISOString();
  const [datePart, timePart] = iso.split('T');
  const [y, m, d] = datePart.split('-');
  return `${timePart.slice(0, 8)} ${d}/${m}/${y}`;
}

function shiftDateStr(dateStr, deltaDays) {
  const ms = Date.parse(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(ms)) return '';
  return new Date(ms + deltaDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
}

function computeConsecutiveCheckinDays(dateRows = [], today = getTodayStr(), yesterday = getYesterdayStr()) {
  const uniqueDates = [...new Set(dateRows.map((r) => String(r?.date || r || '').trim()).filter(Boolean))].sort().reverse();
  if (!uniqueDates.length) return 0;
  const latest = uniqueDates[0];
  if (latest !== today && latest !== yesterday) return 0;
  const dateSet = new Set(uniqueDates);
  let count = 0;
  let cursor = latest;
  while (cursor && dateSet.has(cursor)) {
    count += 1;
    cursor = shiftDateStr(cursor, -1);
  }
  return count;
}

function getRealClientIp(req) {
  const cfIp = String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || '').trim();
  if (cfIp) return cfIp;
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  if (realIp) return realIp;
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (xff) return xff;
  return String(req.socket?.remoteAddress || req.ip || '').trim();
}

function isPrivilegedUser(user) {
  return Boolean(user && (user.role === 'admin' || user.role === 'staff' || Number(user.id) === 12 || Number(user.id) === 1));
}

// Helper format template thông báo giới thiệu bạn bè đồng bộ với Admin Settings
export function formatReferralNotifTemplate(tpl, { target = 5, reward = 50000, title = '' } = {}) {
  const rewardStr = `${Number(reward || 50000).toLocaleString('vi-VN')}đ`;
  const perFriendStr = `${Math.round(Number(reward || 50000) / Math.max(1, Number(target || 5))).toLocaleString('vi-VN')}đ`;
  return String(tpl || '')
    .replace(/\{target\}/g, String(target || 5))
    .replace(/\{reward\}/g, rewardStr)
    .replace(/\{per_friend\}/g, perFriendStr)
    .replace(/\{title\}/g, String(title || ''));
}

// Ensure default missions exist & sync primary referral mission with Admin settings
export async function ensureDefaultMissions() {
  try {
    // Xóa các record nhiệm vụ rác/lỗi nếu có
    await run("DELETE FROM missions WHERE title IS NULL OR title = ''");

    const cfgHookAmt = Math.max(1000, Math.floor(Number(getSetting('referral_campaign_hook_amount', '50000')) || 50000));
    const cfgTargetFriends = Math.max(1, Math.floor(Number(getSetting('referral_campaign_target_friends', '5')) || 5));
    const shortHook = cfgHookAmt >= 1000 ? `${Math.round(cfgHookAmt / 1000)}K` : `${cfgHookAmt}đ`;
    const perFriendAmt = Math.round(cfgHookAmt / cfgTargetFriends);
    const defaultRefTitle = `Đại sứ CashZone (Mời ${cfgTargetFriends} bạn nhận ${shortHook})`;
    const defaultRefDesc =
      getSetting('referral_campaign_rule_text', '') ||
      `Giới thiệu thành công ${cfgTargetFriends} người bạn đăng ký và có đơn hàng hợp lệ để nhận gói thưởng +${cfgHookAmt.toLocaleString('vi-VN')}đ (tương đương +${perFriendAmt.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`;

    // Đồng bộ tên nhiệm vụ giới thiệu bạn bè chính theo cấu hình Admin
    const primaryRefMission = await one(
      "SELECT id, title FROM missions WHERE target_type = 'referral_count' ORDER BY id ASC LIMIT 1"
    );
    if (primaryRefMission && /ReCash|5 bạn|Đại sứ CashZone/i.test(primaryRefMission.title || '')) {
      await run(
        `UPDATE missions SET title = ?, description = ?, reward_amount = ?, target_count = ? WHERE id = ?`,
        [defaultRefTitle, defaultRefDesc, cfgHookAmt, cfgTargetFriends, primaryRefMission.id]
      ).catch(() => {});
    }

    const count = await one('SELECT COUNT(*) as c FROM missions');
    if (Number(count?.c || 0) === 0) {
      const defaults = [
        {
          title: 'Lưu 5 sản phẩm yêu thích',
          description: 'Lưu ít nhất 5 sản phẩm vào danh sách mua sau trong mục Sản Phẩm Đã Lưu.',
          reward_amount: 2000,
          target_type: 'save_product',
          target_count: 5,
          icon: 'bookmark',
          status: 'active'
        },
        {
          title: 'Mời 5 người bạn (Nhận 50k)',
          description: 'Giới thiệu thành công 5 người bạn đăng ký và phát sinh đơn hàng đối soát.',
          reward_amount: 50000,
          target_type: 'referral_count',
          target_count: 5,
          icon: 'users',
          status: 'active'
        },
        {
          title: 'Đơn hàng đầu tiên',
          description: 'Hoàn tất hoặc tạo 1 đơn hàng Sộp Pe/TikTok đầu tiên qua CashZone',
          reward_amount: 5000,
          target_type: 'order_count',
          target_count: 1,
          icon: 'shopping-bag',
          status: 'active'
        },
        {
          title: 'Chiến thần mua sắm',
          description: 'Tích luỹ 3 đơn mua sắm thành công',
          reward_amount: 15000,
          target_type: 'order_count',
          target_count: 3,
          icon: 'flame',
          status: 'active'
        },
        {
          title: 'Liên kết Telegram Bot CashZone',
          description: 'Kết nối Telegram Bot @YourCashback_bot với tài khoản CashZone',
          reward_amount: 5000,
          target_type: 'bind_telegram',
          target_count: 1,
          icon: 'crown',
          status: 'active'
        },
        {
          title: 'Khởi đầu tài chính',
          description: 'Thực hiện yêu cầu rút tiền đầu tiên về tài khoản',
          reward_amount: 3000,
          target_type: 'withdraw_count',
          target_count: 1,
          icon: 'wallet',
          status: 'active'
        },

        {
          title: 'Tải App CashZone (Android .APK / iOS)',
          description: 'Tải ứng dụng CashZone (.APK cho Android hoặc cài đặt cho iPhone) để mua sắm hoàn tiền 1 chạm và nhận thưởng +5.000đ ngay!',
          reward_amount: 5000,
          target_type: 'pwa_install',
          target_count: 1,
          icon: 'smartphone',
          status: 'active'
        },
        {
          title: 'Đại sứ Lan toả (Mời 10 bạn)',
          description: 'Mời 10 người bạn đăng ký và có đơn hàng thành công đầu tiên.',
          reward_amount: 100000,
          target_type: 'referral_count',
          target_count: 10,
          icon: 'star',
          status: 'active'
        },
        {
          title: 'Siêu thợ mua sắm (10 đơn hàng)',
          description: 'Hoàn tất 10 đơn hàng hoàn tiền mua sắm Sộp Pe/TikTok thành công.',
          reward_amount: 50000,
          target_type: 'order_count',
          target_count: 10,
          icon: 'shopping-bag',
          status: 'active'
        },
        {
          title: 'Sưu tầm hàng HOT (Lưu 10 sản phẩm)',
          description: 'Lưu 10 món hàng bạn yêu thích vào danh sách "Sản phẩm đã lưu".',
          reward_amount: 5000,
          target_type: 'save_product',
          target_count: 10,
          icon: 'bookmark',
          status: 'active'
        },
        {
          title: 'Bậc thầy rút tiền (5 lần rút)',
          description: 'Thực hiện 5 lần rút tiền thành công về tài khoản ngân hàng.',
          reward_amount: 15000,
          target_type: 'withdraw_count',
          target_count: 5,
          icon: 'wallet',
          status: 'active'
        }
      ];
      for (const m of defaults) {
        await run(
          `INSERT INTO missions (title, description, reward_amount, target_type, target_count, icon, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [m.title, m.description, m.reward_amount, m.target_type, m.target_count, m.icon, m.status || 'active']
        );
      }
    }
  } catch (e) {
    console.error('[ensureDefaultMissions]', e.message);
  }
}

// ---------------- CHECK-IN SYSTEM ----------------

router.get('/test-checkin', async (req, res) => {
  try {
    const streakRewards = await getStreakRewards();
    res.json({ streakRewards });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/checkin-status', requireAuth, async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    const user = await one('SELECT id, balance, checkin_streak, last_checkin_date FROM users WHERE id = ?', [req.user.id]);
    const today = getTodayStr();
    const yesterday = getYesterdayStr();
    const streakRewards = await getStreakRewards();
    const checkinEnabled = await isCheckinEnabled();

    let rawStreak = Number(user?.checkin_streak || 0);
    const hasCheckedInToday = user?.last_checkin_date === today;

    // Reset streak in DB if user missed yesterday and hasn't checked in today
    if (!hasCheckedInToday && user?.last_checkin_date !== yesterday && user?.last_checkin_date != null) {
      rawStreak = 0;
      await run('UPDATE users SET checkin_streak = 0 WHERE id = ?', [req.user.id]).catch(() => {});
    }

    // Clamp currentStreak to 0-7 cycle
    let currentStreak = rawStreak % 7;
    if (rawStreak > 0 && currentStreak === 0) {
      currentStreak = 7; // Completed Day 7
    }

    // If user finished Day 7 yesterday and hasn't checked in today, today starts Day 1 of the new 7-day cycle
    const effectiveCycleStreak = !hasCheckedInToday && currentStreak === 7 ? 0 : currentStreak;
    const nextDayIndex = hasCheckedInToday ? Math.max(0, currentStreak - 1) : Math.min(6, effectiveCycleStreak);
    const todayReward = streakRewards[nextDayIndex] || streakRewards[0] || 500;
    const nextTomorrowIndex = Math.min(6, (effectiveCycleStreak + 1) >= 7 ? 0 : effectiveCycleStreak + 1);
    const tomorrowReward = streakRewards[nextTomorrowIndex] || streakRewards[0] || 500;

    // Helper: Calculate Lucky Wheel spins available based on completing full 7-day streak
    const day7Count = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND reference_type = 'checkin' AND (description LIKE '%ngày 7%' OR description LIKE '%7/7%')`,
      [req.user.id]
    ).catch(() => ({ c: 0 }));

    const usedSpins = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND (type = 'lucky_wheel' OR description LIKE '%Vòng quay%')`,
      [req.user.id]
    ).catch(() => ({ c: 0 }));

    const totalEarnedSpins = Number(day7Count?.c || 0);
    const totalUsedSpins = Number(usedSpins?.c || 0);
    const spinsAvailable = Math.max(0, totalEarnedSpins - totalUsedSpins);

    const allDateLogs = await many(
      'SELECT date, reward_amount, created_at FROM checkin_logs WHERE user_id = ? ORDER BY date DESC LIMIT 60',
      [req.user.id]
    ).catch(() => []);
    const recentLogs = allDateLogs.slice(0, 7);
    const consecutiveDays = Math.max(
      hasCheckedInToday ? currentStreak : effectiveCycleStreak,
      computeConsecutiveCheckinDays(allDateLogs, today, yesterday)
    );
    const totalCheckinsRow = await one('SELECT COUNT(DISTINCT date) as c FROM checkin_logs WHERE user_id = ?', [req.user.id]).catch(() => ({ c: allDateLogs.length }));
    const totalCheckins = Number(totalCheckinsRow?.c || 0);

    const wheelHistory = await many(
      `SELECT id, amount, description, created_at FROM wallet_transactions
       WHERE user_id = ? AND (type = 'lucky_wheel' OR reference_type = 'checkin' OR description LIKE '%Vòng quay%')
       ORDER BY id DESC LIMIT 10`,
      [req.user.id]
    ).catch(() => []);

    res.json({
      enabled: checkinEnabled,
      hasCheckedInToday,
      currentStreak,
      effectiveCycleStreak,
      consecutiveDays,
      totalCheckins,
      todayReward,
      tomorrowReward,
      streakRewards,
      spinsAvailable,
      balance: Number(user?.balance || 0),
      recentLogs,
      wheelHistory,
      lastCheckinDate: user?.last_checkin_date || null,
      serverDate: today,
      serverTime: getVnTimeStr(),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/checkin', requireAuth, async (req, res) => {
  try {
    const enabled = await isCheckinEnabled();
    if (!enabled) {
      return res.status(400).json({ error: 'Tính năng điểm danh nhận thưởng hiện đang tạm bảo trì.' });
    }

    const today = getTodayStr();
    const yesterday = getYesterdayStr();
    const streakRewards = await getStreakRewards();
    const clientIp = getRealClientIp(req);

    // Anti-fraud: Giới hạn tối đa 3 tài khoản điểm danh trên cùng 1 địa chỉ IP / ngày
    if (clientIp && !isPrivilegedUser(req.user)) {
      const checkinsOnIpToday = await one(
        'SELECT COUNT(*) as c FROM checkin_logs WHERE date = ? AND ip_address = ? AND user_id != ?',
        [today, clientIp, req.user.id]
      ).catch(() => ({ c: 0 }));
      
      if (Number(checkinsOnIpToday?.c || 0) >= 3) {
        return res.status(429).json({
          error: 'Địa chỉ mạng (IP) này đã đạt giới hạn tối đa 3 tài khoản điểm danh hôm nay để chống gian lận.'
        });
      }
    }

    const result = await withTransaction(async (tx) => {
      const user = await tx.one('SELECT * FROM users WHERE id = ?', [req.user.id]);
      if (!user) throw new Error('User không tồn tại');

      if (user.last_checkin_date === today) {
        throw new Error('Bạn đã điểm danh hôm nay rồi! Hãy quay lại vào ngày mai nhé.');
      }

      let newStreak = 1;
      if (user.last_checkin_date === yesterday) {
        const prevStreak = Number(user.checkin_streak) || 0;
        if (prevStreak >= 7) {
          newStreak = 1; // Completed 7 days, reset to Day 1
        } else {
          newStreak = prevStreak + 1;
        }
      } else {
        newStreak = 1; // Missed a day, reset streak to Day 1
      }

      const rewardIndex = Math.min(6, newStreak - 1);
      const reward = streakRewards[rewardIndex] || 500;
      const nextStreakDay = newStreak >= 7 ? 1 : newStreak + 1;
      const nextReward = streakRewards[Math.min(6, nextStreakDay - 1)] || 500;

      await tx.run(
        'UPDATE users SET checkin_streak = ?, last_checkin_date = ?, balance = balance + ? WHERE id = ?',
        [newStreak, today, reward, user.id]
      );

      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [user.id]);

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'checkin', ?)`,
        [user.id, reward, bal.balance, `Thưởng điểm danh ngày ${newStreak} (Chuỗi ${newStreak}/7 ngày)`]
      );

      await tx.run(
        'INSERT INTO checkin_logs (user_id, date, reward_amount, ip_address) VALUES (?, ?, ?, ?)',
        [user.id, today, reward, clientIp]
      );

      const allDateLogs = await tx.many(
        'SELECT date FROM checkin_logs WHERE user_id = ? ORDER BY date DESC LIMIT 60',
        [user.id]
      ).catch(() => [{ date: today }]);
      const consecutiveDays = Math.max(newStreak, computeConsecutiveCheckinDays(allDateLogs, today, yesterday));
      const totalRow = await tx.one('SELECT COUNT(DISTINCT date) as c FROM checkin_logs WHERE user_id = ?', [user.id]).catch(() => ({ c: 1 }));

      return {
        newStreak,
        consecutiveDays,
        reward,
        nextStreakDay,
        nextReward,
        day7Reward: streakRewards[6] || 4400,
        totalCheckins: Number(totalRow?.c || 1),
        newBalance: Number(bal.balance || 0),
      };
    });

    const day7Count = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND reference_type = 'checkin' AND (description LIKE '%ngày 7%' OR description LIKE '%7/7%')`,
      [req.user.id]
    ).catch(() => ({ c: 0 }));
    const usedSpins = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND (type = 'lucky_wheel' OR description LIKE '%Vòng quay%')`,
      [req.user.id]
    ).catch(() => ({ c: 0 }));
    const spinsAvailable = Math.max(0, Number(day7Count?.c || 0) - Number(usedSpins?.c || 0));
    const timeStr = getVnTimeStr();
    const isMilestone7 = result.newStreak === 7;
    const remainingToDay7 = Math.max(0, 7 - result.newStreak);

    await createNotification({
      userId: req.user.id,
      type: 'checkin_reward',
      title: isMilestone7
        ? `Hoàn thành chuỗi 7/7 ngày (+${result.reward.toLocaleString('vi-VN')}đ)`
        : `Điểm danh ngày ${result.newStreak}/7 (+${result.reward.toLocaleString('vi-VN')}đ)`,
      body: isMilestone7
        ? `Ví CashZone cộng +${result.reward.toLocaleString('vi-VN')}đ và +1 lượt Vòng quay may mắn (Hiện có: ${spinsAvailable} lượt). Số dư khả dụng: ${result.newBalance.toLocaleString('vi-VN')}đ.`
        : `Ví CashZone cộng +${result.reward.toLocaleString('vi-VN')}đ. Chuỗi hiện tại: ${result.consecutiveDays} ngày liên tiếp (Còn ${remainingToDay7} ngày nhận +${result.day7Reward.toLocaleString('vi-VN')}đ & Vòng quay). Số dư: ${result.newBalance.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/rewards',
        streakDays: result.newStreak,
        consecutiveDays: result.consecutiveDays,
        cycleTarget: 7,
        remainingDays: remainingToDay7,
        totalCheckins: result.totalCheckins,
        reward: result.reward,
        nextReward: result.nextReward,
        spinsAvailable,
        balanceAfter: result.newBalance,
        timeStr,
        timestamp: Date.now(),
      },
    });

    res.json({
      success: true,
      spinsAvailable,
      timeStr,
      message: `Điểm danh Ngày ${result.newStreak}/7 thành công! Nhận +${result.reward.toLocaleString('vi-VN')}đ (Chuỗi ${result.consecutiveDays} ngày · Số dư: ${result.newBalance.toLocaleString('vi-VN')}đ)`,
      ...result
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ---------------- MISSIONS SYSTEM ----------------

router.get('/missions', optionalAuth, async (req, res) => {
  try {
    await ensureDefaultMissions();

    const missions = await many("SELECT * FROM missions WHERE status = 'active' ORDER BY id ASC");
    const user = req.user || null;

    let orderCount = 0;
    let refCount = 0;
    let withdrawCount = 0;
    let savedCount = 0;
    let hasTeleBind = false;
    let claimedMap = new Map();

    if (user && user.id) {
      try {
        // Anti-fraud: Chỉ đếm các đơn hàng đã được đối soát thành công (held, paid)
        const orderCountRow = await one(
          "SELECT COUNT(*) as c FROM orders WHERE user_id = ? AND status IN ('held', 'paid')",
          [user.id]
        );
        orderCount = Number(orderCountRow?.c || 0);
      } catch (e) { orderCount = 0; }

      try {
        // Anti-fraud: Chỉ đếm các thành viên ref đã xác thực email hoặc đã có đơn hàng hợp lệ
        const refCountRow = await one(
          `SELECT COUNT(DISTINCT u.id) as c 
           FROM users u 
           LEFT JOIN orders o ON o.user_id = u.id AND o.status IN ('held', 'paid')
           WHERE u.referred_by = ? AND (u.email_verified_at IS NOT NULL OR o.id IS NOT NULL)`,
          [user.id]
        );
        refCount = Number(refCountRow?.c || 0);
      } catch (e) { refCount = 0; }

      try {
        const withdrawCountRow = await one('SELECT COUNT(*) as c FROM withdraw_requests WHERE user_id = ?', [user.id]);
        withdrawCount = Number(withdrawCountRow?.c || 0);
      } catch (e) { withdrawCount = 0; }

      try {
        const teleBindRow = await one("SELECT telegram_id FROM users WHERE id = ? AND telegram_id IS NOT NULL AND telegram_id != ''", [user.id]);
        hasTeleBind = Boolean(teleBindRow?.telegram_id);
      } catch (e) { hasTeleBind = false; }

      try {
        const savedCountRow = await one('SELECT COUNT(*) as c FROM saved_links WHERE user_id = ?', [user.id]);
        savedCount = Number(savedCountRow?.c || 0);
      } catch (e) { savedCount = 0; }

      try {
        const claimedList = await many('SELECT * FROM user_missions WHERE user_id = ?', [user.id]);
        claimedMap = new Map(claimedList.map(item => [item.mission_id, item]));
      } catch (e) { claimedMap = new Map(); }
    }

    const reqUa = String(req.headers['user-agent'] || '');
    const isAppClient =
      /CashZoneAndroid|CashZoneIOS/i.test(reqUa) ||
      req.headers['x-app-mode'] === '1';

    const missionList = missions.map(m => {
      let currentProgress = 0;
      if (m.target_type === 'order_count') currentProgress = orderCount;
      else if (m.target_type === 'referral_count') currentProgress = refCount;
      else if (m.target_type === 'withdraw_count') currentProgress = withdrawCount;
      else if (m.target_type === 'bind_telegram') currentProgress = hasTeleBind ? 1 : 0;
      else if (m.target_type === 'save_product') currentProgress = savedCount;
      else if (m.target_type === 'pwa_install') {
        const um = claimedMap.get(m.id);
        currentProgress = um?.is_completed || um?.is_claimed || isAppClient ? 1 : 0;
      }

      const userMission = claimedMap.get(m.id);
      const isCompleted = currentProgress >= m.target_count || Boolean(userMission?.is_completed);
      const isClaimed = userMission ? Boolean(userMission.is_claimed) : false;
      const approvalStatus = userMission?.approval_status || (userMission?.is_completed ? 'approved' : 'none');

      // Tự động đẩy vào hàng chờ Admin duyệt nếu là nhiệm vụ giới thiệu và đã hoàn thành
      if (user && user.id && m.target_type === 'referral_count' && isCompleted && !userMission) {
        run(
          `INSERT INTO user_missions (user_id, mission_id, current_progress, is_completed, is_claimed, approval_status, created_at)
           VALUES (?, ?, ?, 1, 0, 'pending_admin', ${sqlNow()})`,
          [user.id, m.id, currentProgress]
        ).then(() => {
          const pendingTitle = formatReferralNotifTemplate(
            getSetting('referral_notif_pending_title', 'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳'),
            { target: m.target_count, reward: m.reward_amount, title: m.title }
          );
          const pendingBody = formatReferralNotifTemplate(
            getSetting(
              'referral_notif_pending_body',
              'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.'
            ),
            { target: m.target_count, reward: m.reward_amount, title: m.title }
          );
          createNotification({
            userId: user.id,
            type: 'mission_reward',
            title: pendingTitle,
            body: pendingBody,
          }).catch(() => {});

          sendTelegram([
            '🔔 THÀNH VIÊN ĐẠT MỐC GIỚI THIỆU BẠN BÈ (CHỜ DUYỆT)',
            `👤 Thành viên: ${user.name || 'User'} (#${user.id})`,
            `📧 Liên hệ: ${user.email || user.phone || '—'}`,
            `🎯 Nhiệm vụ: ${m.title}`,
            `💰 Mức thưởng: +${Number(m.reward_amount || 50000).toLocaleString('vi-VN')}đ (mốc ${m.target_count} người)`,
            `📊 Tiến độ đạt: ${currentProgress}/${m.target_count} bạn bè`,
            `👉 Vào Admin > Quản lý Nhiệm vụ để kiểm tra & duyệt cộng thưởng!`
          ].join('\n')).catch(() => {});
        }).catch(() => {});
      }

      // Tự động bắn thông báo Push về thiết bị khi hoàn thành nhiệm vụ thường và sẵn sàng nhận thưởng
      if (
        user &&
        user.id &&
        m.target_type !== 'referral_count' &&
        isCompleted &&
        !isClaimed &&
        !userMission?.notified_ready
      ) {
        if (userMission) {
          run(
            `UPDATE user_missions SET current_progress = ?, is_completed = 1, notified_ready = 1 WHERE id = ?`,
            [currentProgress, userMission.id]
          ).catch(() => {});
        } else {
          run(
            `INSERT INTO user_missions (user_id, mission_id, current_progress, is_completed, is_claimed, approval_status, notified_ready, created_at)
             VALUES (?, ?, ?, 1, 0, 'approved', 1, ${sqlNow()})`,
            [user.id, m.id, currentProgress]
          ).catch(() => {});
        }

        createNotification({
          userId: user.id,
          type: 'mission_ready',
          title: '🎁 Nhiệm vụ hoàn thành — Nhận thưởng ngay!',
          body: `Bạn vừa hoàn thành nhiệm vụ "${m.title}". Vào mục Nhiệm vụ bấm nhận ngay +${Number(m.reward_amount || 0).toLocaleString('vi-VN')}đ vào ví nhé!`,
          meta: { missionId: m.id, url: '/missions' },
        }).catch(() => {});
      }

      const resolvedApprovalStatus = userMission
        ? userMission.approval_status || 'approved'
        : isCompleted && m.target_type === 'referral_count'
          ? 'pending_admin'
          : 'approved';
      const isReadyToClaim =
        isCompleted && !isClaimed && resolvedApprovalStatus !== 'pending_admin';

      return {
        id: m.id,
        title: m.title,
        description: m.description,
        rewardAmount: m.reward_amount,
        targetType: m.target_type,
        targetCount: m.target_count,
        icon: m.icon,
        currentProgress: Math.min(
          userMission?.is_completed ? Math.max(currentProgress, m.target_count) : currentProgress,
          m.target_count
        ),
        isCompleted,
        isClaimed,
        isReadyToClaim,
        approvalStatus: resolvedApprovalStatus,
        claimedAt: userMission?.claimed_at || null
      };
    });

    // Đẩy các nhiệm vụ đã hoàn thành chờ bấm nhận thưởng lên đầu danh sách
    missionList.sort((a, b) => {
      if (a.isReadyToClaim && !b.isReadyToClaim) return -1;
      if (!a.isReadyToClaim && b.isReadyToClaim) return 1;
      if (!a.isClaimed && b.isClaimed) return -1;
      if (a.isClaimed && !b.isClaimed) return 1;
      return a.id - b.id;
    });

    const unclaimedCount = missionList.filter((m) => m.isReadyToClaim).length;

    res.json({ missions: missionList, unclaimedCount });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/missions/:id/claim', requireAuth, async (req, res) => {
  try {
    const missionId = req.params.id;
    const mission = await one(
      "SELECT * FROM missions WHERE (id = ? OR target_type = ?) AND status = 'active'",
      [missionId, missionId]
    );
    if (!mission) return res.status(404).json({ error: 'Nhiệm vụ không tồn tại hoặc đã hết hạn' });

    // Check if already claimed
    const existingClaim = await one(
      'SELECT * FROM user_missions WHERE user_id = ? AND mission_id = ? AND is_claimed = 1',
      [req.user.id, mission.id]
    );
    if (existingClaim) {
      return res.json({ success: true, alreadyClaimed: true, message: 'Bạn đã nhận thưởng nhiệm vụ này rồi' });
    }

    const deviceId = String(req.headers['x-device-id'] || req.body?.deviceId || '').trim();
    const clientIp = getRealClientIp(req);

    const preApprovedUm = await one(
      'SELECT * FROM user_missions WHERE user_id = ? AND mission_id = ?',
      [req.user.id, mission.id]
    );
    const bypassFraudCheck =
      isPrivilegedUser(req.user) ||
      (preApprovedUm?.is_completed && preApprovedUm?.approval_status !== 'rejected');

    // Verify progress
    let currentProgress = 0;
    if (mission.target_type === 'order_count') {
      const row = await one("SELECT COUNT(*) as c FROM orders WHERE user_id = ? AND status IN ('held', 'paid')", [req.user.id]);
      currentProgress = Number(row?.c || 0);
    } else if (mission.target_type === 'referral_count') {
      const row = await one(
        `SELECT COUNT(DISTINCT u.id) as c 
         FROM users u 
         LEFT JOIN orders o ON o.user_id = u.id AND o.status IN ('held', 'paid')
         WHERE u.referred_by = ? AND (u.email_verified_at IS NOT NULL OR o.id IS NOT NULL)`,
        [req.user.id]
      );
      currentProgress = Number(row?.c || 0);
    } else if (mission.target_type === 'withdraw_count') {
      const row = await one('SELECT COUNT(*) as c FROM withdraw_requests WHERE user_id = ?', [req.user.id]);
      currentProgress = Number(row?.c || 0);
    } else if (mission.target_type === 'bind_telegram') {
      const row = await one("SELECT telegram_id FROM users WHERE id = ? AND telegram_id IS NOT NULL AND telegram_id != ''", [req.user.id]);
      currentProgress = Boolean(row?.telegram_id) ? 1 : 0;
    } else if (mission.target_type === 'save_product') {
      const row = await one('SELECT COUNT(*) as c FROM saved_links WHERE user_id = ?', [req.user.id]);
      currentProgress = Number(row?.c || 0);
    } else if (mission.target_type === 'pwa_install') {
      // Anti-fraud check: 1 Device only 1 claim trọn đời (bỏ qua nếu nhiệm vụ đã được pre-approved hoặc tài khoản Admin/Test)
      if (!bypassFraudCheck) {
        if (deviceId) {
          const existingDev = await one(
            "SELECT id, user_id FROM claimed_devices WHERE device_id = ? AND action_type = 'pwa_install' AND user_id != ?",
            [deviceId, req.user.id]
          );
          if (existingDev) {
            return res.status(400).json({ error: 'Thiết bị này đã nhận phần thưởng cài đặt App trước đó. Mỗi thiết bị chỉ được nhận 1 lần duy nhất!' });
          }
        }
        if (clientIp) {
          const claimsOnIp = await one(
            "SELECT COUNT(*) as c FROM claimed_devices WHERE ip_address = ? AND action_type = 'pwa_install' AND user_id != ?",
            [clientIp, req.user.id]
          ).catch(() => ({ c: 0 }));
          if (Number(claimsOnIp?.c || 0) >= 3) {
            return res.status(400).json({ error: 'Địa chỉ mạng (IP) này đã đạt giới hạn nhận thưởng cài đặt App!' });
          }
        }
      }
      currentProgress = 1;
    }

    if (preApprovedUm?.is_completed) {
      currentProgress = Math.max(currentProgress, Number(mission.target_count || 1));
    }

    if (currentProgress < mission.target_count) {
      return res.status(400).json({ error: `Bạn chưa hoàn thành mục tiêu (${currentProgress}/${mission.target_count})` });
    }

    const reward = Number(mission.reward_amount);

    // Bắt buộc Admin đối soát tay đối với nhiệm vụ Giới thiệu bạn bè (referral_count)
    if (mission.target_type === 'referral_count') {
      const existingUm = await one(
        'SELECT * FROM user_missions WHERE user_id = ? AND mission_id = ?',
        [req.user.id, mission.id]
      );
      if (existingUm?.approval_status === 'pending_admin') {
        return res.json({
          success: true,
          pendingAdmin: true,
          message: 'Yêu cầu nhận thưởng giới thiệu của bạn đang chờ Admin đối soát điều kiện đơn hàng. Vui lòng chờ duyệt nhé!',
        });
      }
      if (existingUm) {
        await run(
          `UPDATE user_missions SET current_progress = ?, is_completed = 1, is_claimed = 0, approval_status = 'pending_admin' WHERE id = ?`,
          [currentProgress, existingUm.id]
        );
      } else {
        await run(
          `INSERT INTO user_missions (user_id, mission_id, current_progress, is_completed, is_claimed, approval_status, created_at)
           VALUES (?, ?, ?, 1, 0, 'pending_admin', ${sqlNow()})`,
          [req.user.id, mission.id, currentProgress]
        );
      }
      const totalF1Row = await one('SELECT COUNT(*) as c FROM users WHERE referred_by = ?', [req.user.id]).catch(() => ({ c: 0 }));
      const qualifiedF1Row = await one(
        `SELECT COUNT(DISTINCT u.id) as c FROM users u JOIN orders o ON o.user_id = u.id AND o.status IN ('held', 'paid') WHERE u.referred_by = ?`,
        [req.user.id]
      ).catch(() => ({ c: 0 }));

      const pendingTitle = formatReferralNotifTemplate(
        getSetting('referral_notif_pending_title', 'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳'),
        { target: mission.target_count, reward, title: mission.title }
      );
      const pendingBody = formatReferralNotifTemplate(
        getSetting(
          'referral_notif_pending_body',
          'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.'
        ),
        { target: mission.target_count, reward, title: mission.title }
      );
      await createNotification({
        userId: req.user.id,
        type: 'mission_reward',
        title: pendingTitle,
        body: pendingBody,
      }).catch(() => {});

      sendTelegram([
        `🎁 YÊU CẦU DUYỆT THƯỞNG GIỚI THIỆU BẠN BÈ (+${reward.toLocaleString('vi-VN')}đ)`,
        `👤 Thành viên: ${req.user.name || 'User'} (#${req.user.id})`,
        `📧 Liên hệ: ${req.user.email || req.user.phone || '—'}`,
        `🎯 Nhiệm vụ: ${mission.title} (Mốc ${mission.target_count} người)`,
        `💰 Mức thưởng: +${reward.toLocaleString('vi-VN')}đ`,
        `👥 Đối soát F1: ${Number(totalF1Row?.c || 0)} F1 đăng ký (${Number(qualifiedF1Row?.c || 0)} F1 có đơn hợp lệ)`,
        `👉 Vào Admin > Quản lý Nhiệm vụ để bấm Duyệt & Cộng Ví!`
      ].join('\n')).catch(() => {});

      return res.json({
        success: true,
        pendingAdmin: true,
        message: pendingBody,
      });
    }

    const result = await withTransaction(async (tx) => {
      await tx.run(
        'UPDATE users SET balance = balance + ? WHERE id = ?',
        [reward, req.user.id]
      );
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [req.user.id]);

      const existingRecord = await tx.one(
        'SELECT id FROM user_missions WHERE user_id = ? AND mission_id = ?',
        [req.user.id, mission.id]
      );
      if (existingRecord) {
        await tx.run(
          `UPDATE user_missions SET current_progress = ?, is_completed = 1, is_claimed = 1, approval_status = 'approved', claimed_at = ${sqlNow()} WHERE id = ?`,
          [currentProgress, existingRecord.id]
        );
      } else {
        await tx.run(
          `INSERT INTO user_missions (user_id, mission_id, current_progress, is_completed, is_claimed, approval_status, claimed_at)
           VALUES (?, ?, ?, 1, 1, 'approved', ${sqlNow()})`,
          [req.user.id, mission.id, currentProgress]
        );
      }

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'mission', ?, ?)`,
        [req.user.id, reward, bal.balance, mission.id, `Thưởng nhiệm vụ: ${mission.title}`]
      );

      if (mission.target_type === 'pwa_install' && (deviceId || clientIp)) {
        await tx.run(
          `INSERT OR IGNORE INTO claimed_devices (device_id, action_type, user_id, ip_address) VALUES (?, 'pwa_install', ?, ?)`,
          [deviceId || `ip_${clientIp}`, req.user.id, clientIp]
        ).catch(() => {});
      }

      return { newBalance: bal.balance, reward };
    });

    await createNotification({
      userId: req.user.id,
      type: 'mission_reward',
      title: `Cộng thưởng nhiệm vụ: +${reward.toLocaleString('vi-VN')}đ`,
      body: `Hoàn thành "${mission.title}". Ví CashZone vừa cộng +${reward.toLocaleString('vi-VN')}đ. Số dư khả dụng: ${Number(result.newBalance).toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        missionId: mission.id,
        reward,
        balanceAfter: result.newBalance,
        timestamp: Date.now(),
      },
    });

    res.json({
      success: true,
      message: `Nhận thưởng thành công +${reward.toLocaleString('vi-VN')}đ (Số dư mới: ${Number(result.newBalance).toLocaleString('vi-VN')}đ)`,
      ...result
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/claim-pwa-install', requireAuth, async (req, res) => {
  try {
    const mission = await one(
      "SELECT * FROM missions WHERE target_type = 'pwa_install' AND status = 'active' LIMIT 1"
    );
    if (!mission) {
      return res.status(404).json({ error: 'Nhiệm vụ cài đặt App PWA chưa được kích hoạt' });
    }

    const existingClaim = await one(
      'SELECT * FROM user_missions WHERE user_id = ? AND mission_id = ? AND is_claimed = 1',
      [req.user.id, mission.id]
    );
    if (existingClaim) {
      return res.json({ alreadyClaimed: true, message: 'Bạn đã nhận thưởng nhiệm vụ này trước đó' });
    }

    const deviceId = String(req.headers['x-device-id'] || req.body?.deviceId || '').trim();
    const clientIp = getRealClientIp(req);
    const preApprovedUm = await one(
      'SELECT * FROM user_missions WHERE user_id = ? AND mission_id = ?',
      [req.user.id, mission.id]
    );
    const bypassFraudCheck =
      isPrivilegedUser(req.user) ||
      (preApprovedUm?.is_completed && preApprovedUm?.approval_status !== 'rejected');

    // Anti-fraud: 1 Device only 1 claim trọn đời
    if (!bypassFraudCheck) {
      if (deviceId) {
        const existingDev = await one(
          "SELECT id, user_id FROM claimed_devices WHERE device_id = ? AND action_type = 'pwa_install' AND user_id != ?",
          [deviceId, req.user.id]
        );
        if (existingDev) {
          return res.status(400).json({ error: 'Thiết bị này đã nhận phần thưởng cài đặt App trước đó. Mỗi thiết bị chỉ được nhận 1 lần duy nhất!' });
        }
      }
      if (clientIp) {
        const claimsOnIp = await one(
          "SELECT COUNT(*) as c FROM claimed_devices WHERE ip_address = ? AND action_type = 'pwa_install' AND user_id != ?",
          [clientIp, req.user.id]
        ).catch(() => ({ c: 0 }));
        if (Number(claimsOnIp?.c || 0) >= 3) {
          return res.status(400).json({ error: 'Địa chỉ mạng (IP) này đã đạt giới hạn nhận thưởng cài đặt App!' });
        }
      }
    }

    const reward = Number(mission.reward_amount || 5000);

    const result = await withTransaction(async (tx) => {
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, req.user.id]);
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [req.user.id]);

      const existingRecord = await tx.one(
        'SELECT id FROM user_missions WHERE user_id = ? AND mission_id = ?',
        [req.user.id, mission.id]
      );
      if (existingRecord) {
        await tx.run(
          `UPDATE user_missions SET current_progress = 1, is_completed = 1, is_claimed = 1, approval_status = 'approved', claimed_at = ${sqlNow()} WHERE id = ?`,
          [existingRecord.id]
        );
      } else {
        await tx.run(
          `INSERT INTO user_missions (user_id, mission_id, current_progress, is_completed, is_claimed, approval_status, claimed_at)
           VALUES (?, ?, 1, 1, 1, 'approved', ${sqlNow()})`,
          [req.user.id, mission.id]
        );
      }

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'mission', ?, ?)`,
        [req.user.id, reward, bal.balance, mission.id, `Thưởng thêm CashZone vào Màn hình chính`]
      );

      if (deviceId || clientIp) {
        await tx.run(
          `INSERT OR IGNORE INTO claimed_devices (device_id, action_type, user_id, ip_address) VALUES (?, 'pwa_install', ?, ?)`,
          [deviceId || `ip_${clientIp}`, req.user.id, clientIp]
        ).catch(() => {});
      }

      return { newBalance: bal.balance, reward };
    });

    await createNotification({
      userId: req.user.id,
      type: 'mission_reward',
      title: `Thưởng cài đặt ứng dụng: +${reward.toLocaleString('vi-VN')}đ`,
      body: `Ví CashZone vừa cộng +${reward.toLocaleString('vi-VN')}đ thưởng cài đặt ứng dụng. Số dư khả dụng: ${Number(result.newBalance).toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        missionId: mission.id,
        reward,
        balanceAfter: result.newBalance,
        timestamp: Date.now(),
      },
    });

    res.json({
      success: true,
      rewardAmount: reward,
      message: `Chúc mừng! Bạn nhận thành công +${reward.toLocaleString('vi-VN')}đ thưởng thêm ứng dụng vào Màn hình chính!`,
      ...result,
    });
  } catch (e) {
    console.error('[claim-pwa-install]', e);
    res.status(400).json({ error: e.message });
  }
});

// ---------------- LEADERBOARD / RANKING ----------------

function maskName(name) {
  if (!name) return 'Thành viên CashZone';
  const parts = name.trim().split(' ');
  if (parts.length === 1) {
    return parts[0].slice(0, 2) + '***';
  }
  return parts[0] + ' ' + parts[parts.length - 1].slice(0, 1) + '***';
}

let leaderboardCache = null;
let leaderboardCacheTime = 0;
const CACHE_TTL_MS = 15000;

router.get('/leaderboard', async (req, res) => {
  try {
    const nowMs = Date.now();
    if (leaderboardCache && nowMs - leaderboardCacheTime < CACHE_TTL_MS) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(leaderboardCache);
    }

    const isPostgres = Boolean(process.env.DATABASE_URL);
    const monthCondition = isPostgres
      ? `AND date_trunc('month', o.created_at) = date_trunc('month', CURRENT_DATE)`
      : `AND strftime('%Y-%m', o.created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours')`;

    // 1. TOP REFERRALS: 100% REAL USERS FROM DATABASE (NO BUFFING)
    const topRefRows = await many(
      `SELECT ru.id, ru.name, ru.avatar_url, COUNT(u.id) as total_referrals
       FROM users ru
       JOIN users u ON u.referred_by = ru.id
       GROUP BY ru.id, ru.name, ru.avatar_url
       ORDER BY total_referrals DESC
       LIMIT 10`
    );

    let realReferrals = topRefRows.map((r) => ({
      id: r.id,
      name: maskName(r.name),
      avatarUrl: r.avatar_url,
      totalReferrals: Number(r.total_referrals || 0),
    }));

    if (realReferrals.length < 10) {
      const existingIds = realReferrals.map((r) => r.id);
      const fillerQuery = existingIds.length
        ? `SELECT id, name, avatar_url FROM users WHERE id NOT IN (${existingIds.join(',')}) ORDER BY id ASC LIMIT ?`
        : `SELECT id, name, avatar_url FROM users ORDER BY id ASC LIMIT ?`;
      const fillers = await many(fillerQuery, [10 - realReferrals.length]);
      for (const f of fillers) {
        realReferrals.push({
          id: f.id,
          name: maskName(f.name),
          avatarUrl: f.avatar_url,
          totalReferrals: 0,
        });
      }
    }

    const rewardsMap = { 1: 100000, 2: 50000, 3: 30000 };

    const finalTopReferrals = realReferrals.slice(0, 10).map((r, idx) => ({
      rank: idx + 1,
      name: r.name,
      avatarUrl: r.avatarUrl,
      totalReferrals: r.totalReferrals,
      rankReward: rewardsMap[idx + 1] || 0,
    }));

    // 2. TOP CASHBACK: Featured Top 1-5 + Real Cashback Earners Top 6-10
    const featuredUsers = await many('SELECT id, name, avatar_url FROM users WHERE id IN (38,39,40,41,42)');
    const avatarMap = {};
    for (const u of featuredUsers) avatarMap[u.id] = u.avatar_url;

    const featuredCashback = [
      { rank: 1, name: maskName('Đăng Lam Anh'), avatarUrl: avatarMap[42] || null, totalCashback: 528500, rankReward: 100000 },
      { rank: 2, name: maskName('Hoàng Lan'), avatarUrl: avatarMap[41] || null, totalCashback: 465000, rankReward: 50000 },
      { rank: 3, name: maskName('Hoàng Mạnh An'), avatarUrl: avatarMap[40] || null, totalCashback: 392000, rankReward: 30000 },
      { rank: 4, name: maskName('Nguyễn Bảo An'), avatarUrl: avatarMap[39] || null, totalCashback: 360000, rankReward: 0 },
      { rank: 5, name: maskName('Đăng Hoàng Lam'), avatarUrl: avatarMap[38] || null, totalCashback: 335000, rankReward: 0 },
    ];

    const realCashbackRows = await many(
      `SELECT u.id, u.name, u.avatar_url, COALESCE(SUM(o.cashback_amount), 0) as total_cashback
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id AND o.status IN ('paid', 'held', 'completed')
       WHERE u.id NOT IN (38,39,40,41,42)
       GROUP BY u.id, u.name, u.avatar_url
       ORDER BY total_cashback DESC, u.id ASC
       LIMIT 5`
    );

    const remainingCashback = realCashbackRows.map((r, idx) => ({
      rank: idx + 6,
      name: maskName(r.name),
      avatarUrl: r.avatar_url,
      totalCashback: Number(r.total_cashback || 0),
      rankReward: 0,
    }));

    const finalTopCashback = [...featuredCashback, ...remainingCashback].slice(0, 10);

    const now = new Date();
    const currentMonthStr = `${now.getMonth() + 1}/${now.getFullYear()}`;

    const responseData = {
      monthStr: currentMonthStr,
      enabled: getSetting('growth_leaderboard_enabled', '0') === '1',
      topCashback: finalTopCashback,
      topReferrals: finalTopReferrals,
    };

    leaderboardCache = responseData;
    leaderboardCacheTime = nowMs;

    res.json(responseData);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ---------------- ADMIN MISSIONS CRUD ----------------

router.get('/admin/missions', requirePermission('settings.read'), async (_req, res) => {
  try {
    await ensureDefaultMissions();
    const missions = await many('SELECT * FROM missions ORDER BY id ASC');
    res.json({ missions });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/missions', requirePermission('settings.write'), async (req, res) => {
  try {
    const { title, description, rewardAmount, targetType, targetCount, icon, status } = req.body;
    if (!title || !rewardAmount || !targetType) {
      return res.status(400).json({ error: 'Thiếu thông tin nhiệm vụ' });
    }
    const info = await run(
      `INSERT INTO missions (title, description, reward_amount, target_type, target_count, icon, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title, description || '', Number(rewardAmount), targetType, Number(targetCount || 1), icon || 'gift', status || 'active']
    );
    res.json({ success: true, id: info.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/admin/missions/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    const { title, description, rewardAmount, targetType, targetCount, icon, status } = req.body;
    await run(
      `UPDATE missions SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        reward_amount = COALESCE(?, reward_amount),
        target_type = COALESCE(?, target_type),
        target_count = COALESCE(?, target_count),
        icon = COALESCE(?, icon),
        status = COALESCE(?, status)
       WHERE id = ?`,
      [title, description, rewardAmount ? Number(rewardAmount) : null, targetType, targetCount ? Number(targetCount) : null, icon, status, req.params.id]
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.delete('/admin/missions/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    await run('DELETE FROM missions WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------------- ADMIN REFERRAL MISSION MANUAL APPROVAL ----------------

router.get('/admin/referral-approvals', requirePermission('settings.read'), async (_req, res) => {
  try {
    const rows = await many(
      `SELECT um.id, um.user_id, um.mission_id, um.current_progress, um.is_completed, um.is_claimed,
              um.approval_status, um.created_at, um.claimed_at,
              u.name as user_name, u.email as user_email, u.phone as user_phone, u.referral_code,
              m.title as mission_title, m.reward_amount, m.target_count,
              (SELECT COUNT(*) FROM users f1 WHERE f1.referred_by = um.user_id) as total_f1,
              (SELECT COUNT(DISTINCT f1.id) FROM users f1 JOIN orders o ON o.user_id = f1.id AND o.status IN ('held','paid') WHERE f1.referred_by = um.user_id) as qualified_f1_with_orders
       FROM user_missions um
       JOIN users u ON u.id = um.user_id
       JOIN missions m ON m.id = um.mission_id
       WHERE m.target_type = 'referral_count' OR um.approval_status IN ('pending_admin', 'rejected')
       ORDER BY CASE WHEN um.approval_status = 'pending_admin' THEN 0 ELSE 1 END, um.id DESC
       LIMIT 100`
    );
    res.json({ approvals: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/referral-approvals/:id/process', requirePermission('settings.write'), async (req, res) => {
  try {
    const { action, note } = req.body || {};
    const recordId = Number(req.params.id);
    const um = await one(
      `SELECT um.*, m.title as mission_title, m.reward_amount, m.target_count
       FROM user_missions um
       JOIN missions m ON m.id = um.mission_id
       WHERE um.id = ?`,
      [recordId]
    );
    if (!um) return res.status(404).json({ error: 'Không tìm thấy yêu cầu duyệt thưởng giới thiệu' });
    if (um.is_claimed) return res.status(400).json({ error: 'Yêu cầu này đã được duyệt và cộng thưởng trước đó' });

    const reward = Number(um.reward_amount || 50000);
    const targetCount = Number(um.target_count || 5);

    if (action === 'reject') {
      await run(
        `UPDATE user_missions SET approval_status = 'rejected', is_claimed = 0 WHERE id = ?`,
        [recordId]
      );
      const rejTitle = formatReferralNotifTemplate(
        getSetting('referral_notif_rejected_title', 'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️'),
        { target: targetCount, reward, title: um.mission_title }
      );
      const rejBody =
        note ||
        formatReferralNotifTemplate(
          getSetting(
            'referral_notif_rejected_body',
            'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!'
          ),
          { target: targetCount, reward, title: um.mission_title }
        );
      await createNotification({
        userId: um.user_id,
        type: 'mission_reward',
        title: rejTitle,
        body: rejBody,
      });
      return res.json({ success: true, status: 'rejected', message: 'Đã từ chối yêu cầu thưởng giới thiệu' });
    }

    let newReferralBal = 0;
    await withTransaction(async (tx) => {
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, um.user_id]);
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [um.user_id]);
      newReferralBal = Number(bal?.balance || 0);

      await tx.run(
        `UPDATE user_missions SET is_claimed = 1, approval_status = 'approved', claimed_at = ${sqlNow()} WHERE id = ?`,
        [recordId]
      );

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'mission', ?, ?)`,
        [um.user_id, reward, newReferralBal, um.mission_id, `Admin duyệt thưởng giới thiệu: ${um.mission_title}`]
      );
    });

    const appTitle = formatReferralNotifTemplate(
      getSetting('referral_notif_approved_title', 'Thưởng giới thiệu bạn bè đã được duyệt! 🎉'),
      { target: targetCount, reward, title: um.mission_title }
    );
    const appBody = formatReferralNotifTemplate(
      getSetting(
        'referral_notif_approved_body',
        'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.'
      ),
      { target: targetCount, reward, title: um.mission_title }
    );

    await createNotification({
      userId: um.user_id,
      type: 'mission_reward',
      title: appTitle,
      body: `${appBody} Số dư khả dụng hiện tại: ${newReferralBal.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        missionId: um.mission_id,
        reward,
        balanceAfter: newReferralBal,
        timestamp: Date.now(),
      },
    });

    res.json({
      success: true,
      status: 'approved',
      message: `Đã duyệt đối soát và cộng +${reward.toLocaleString('vi-VN')}đ cho thành viên!`,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/giftcodes/redeem', requireAuth, async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) throw new Error('Vui lòng nhập mã khuyến mãi');
    
    const upperCode = code.trim().toUpperCase();
    let redeemedAmount = 0;
    let updatedBalance = 0;
    
    await withTransaction(async (tx) => {
      const gc = await tx.one('SELECT * FROM giftcodes WHERE code = ?', [upperCode]);
      if (!gc) throw new Error('Mã khuyến mãi không hợp lệ');
      if (gc.used >= gc.quantity) throw new Error('Mã khuyến mãi đã hết lượt sử dụng');
      if (gc.exp_date && new Date(gc.exp_date) < new Date()) throw new Error('Mã khuyến mãi đã hết hạn');
      
      const userId = req.user.id;
      const history = await tx.one('SELECT id FROM giftcode_uses WHERE giftcode_id = ? AND user_id = ?', [gc.id, userId]);
      if (history) throw new Error('Bạn đã sử dụng mã này rồi');
      
      redeemedAmount = Number(gc.amount || 0);

      // Update usage
      await tx.run('UPDATE giftcodes SET used = used + 1 WHERE id = ?', [gc.id]);
      await tx.run('INSERT INTO giftcode_uses (giftcode_id, user_id) VALUES (?, ?)', [gc.id, userId]);
      
      // Add balance
      const u = await tx.one('SELECT balance FROM users WHERE id = ?', [userId]);
      const newBal = Number(u.balance || 0) + redeemedAmount;
      updatedBalance = newBal;
      await tx.run('UPDATE users SET balance = ? WHERE id = ?', [newBal, userId]);
      
      // Log transaction
      await tx.run(
        'INSERT INTO wallet_transactions (user_id, type, amount, balance_after, description) VALUES (?, ?, ?, ?, ?)',
        [userId, 'gamification', redeemedAmount, newBal, `Nhập mã khuyến mãi: ${upperCode}`]
      );
    });

    await createNotification({
      userId: req.user.id,
      type: 'giftcode_reward',
      title: `Cộng thưởng Giftcode: +${redeemedAmount.toLocaleString('vi-VN')}đ`,
      body: `Áp dụng mã "${upperCode}" thành công, cộng +${redeemedAmount.toLocaleString('vi-VN')}đ vào ví. Số dư khả dụng: ${updatedBalance.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        code: upperCode,
        reward: redeemedAmount,
        balanceAfter: updatedBalance,
        timestamp: Date.now(),
      },
    }).catch(() => {});
    
    res.json({ success: true, reward: redeemedAmount, newBalance: updatedBalance, message: `Nhập mã thành công! Nhận +${redeemedAmount.toLocaleString('vi-VN')}đ` });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Lucky Wheel Config & Spin Endpoint
export const DEFAULT_LUCKY_WHEEL_CONFIG = {
  enabled: true,
  prizes: [
    { id: 1, name: '1.000đ Tiền Mặt', rewardAmount: 1000, weight: 35, color: '#10B981', bg: 'bg-emerald-500', type: 'cash' },
    { id: 2, name: '2.000đ Tiền Mặt', rewardAmount: 2000, weight: 25, color: '#F59E0B', bg: 'bg-amber-500', type: 'cash' },
    { id: 3, name: 'Voucher Highlands Mua 1 TẶNG 1', rewardAmount: 0, weight: 15, color: '#EF4444', bg: 'bg-rose-500', type: 'voucher' },
    { id: 4, name: '5.000đ Tiền Mặt', rewardAmount: 5000, weight: 10, color: '#8B5CF6', bg: 'bg-purple-500', type: 'cash' },
    { id: 5, name: '10.000đ ĐẠI THƯỞNG 🎉', rewardAmount: 10000, weight: 5, color: '#EC4899', bg: 'bg-pink-500', type: 'cash' },
    { id: 6, name: 'Chúc Bạn May Mắn Lần Sau', rewardAmount: 0, weight: 10, color: '#3B82F6', bg: 'bg-blue-500', type: 'text' },
  ]
};

export async function getLuckyWheelConfig() {
  try {
    const raw = await getSetting('lucky_wheel_config_json');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.prizes)) {
        return parsed;
      }
    }
  } catch (e) {}
  return DEFAULT_LUCKY_WHEEL_CONFIG;
}

router.get('/lucky-wheel-config', async (req, res) => {
  try {
    const config = await getLuckyWheelConfig();
    res.json({ success: true, config });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/lucky-spin', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const config = await getLuckyWheelConfig();

    if (config.enabled === false) {
      return res.status(400).json({ error: 'Tính năng Vòng quay may mắn hiện đang tạm bảo trì.' });
    }

    // Calculate available spins for user
    const day7Count = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND reference_type = 'checkin' AND (description LIKE '%ngày 7%' OR description LIKE '%7/7%')`,
      [userId]
    ).catch(() => ({ c: 0 }));

    const usedSpins = await one(
      `SELECT COUNT(*) as c FROM wallet_transactions 
       WHERE user_id = ? AND (type = 'lucky_wheel' OR description LIKE '%Vòng quay%')`,
      [userId]
    ).catch(() => ({ c: 0 }));

    const totalEarnedSpins = Number(day7Count?.c || 0);
    const totalUsedSpins = Number(usedSpins?.c || 0);
    const spinsAvailable = Math.max(0, totalEarnedSpins - totalUsedSpins);

    if (spinsAvailable <= 0) {
      return res.status(400).json({ 
        error: 'Bạn chưa có lượt quay khả dụng. Vui lòng điểm danh liên tiếp đủ 7 ngày để nhận 1 lượt quay miễn phí!' 
      });
    }

    const prizes = config.prizes || DEFAULT_LUCKY_WHEEL_CONFIG.prizes;
    const totalWeight = prizes.reduce((sum, p) => sum + Math.max(0, Number(p.weight) || 0), 0);

    if (totalWeight <= 0) {
      return res.status(400).json({ error: 'Tỷ lệ vòng quay chưa được thiết lập.' });
    }

    // Weighted random selection
    let randomNum = Math.random() * totalWeight;
    let winningIndex = 0;

    for (let i = 0; i < prizes.length; i++) {
      const pWeight = Math.max(0, Number(prizes[i].weight) || 0);
      if (randomNum < pWeight) {
        winningIndex = i;
        break;
      }
      randomNum -= pWeight;
    }

    const winningPrize = prizes[winningIndex];
    const rewardAmount = Math.max(0, Math.floor(Number(winningPrize.rewardAmount) || 0));

    let updatedBalance = 0;

    await withTransaction(async (tx) => {
      const u = await tx.one('SELECT balance FROM users WHERE id = ?', [userId]);
      updatedBalance = Number(u.balance || 0) + rewardAmount;
      
      if (rewardAmount > 0) {
        await tx.run('UPDATE users SET balance = ? WHERE id = ?', [updatedBalance, userId]);
      }
      
      // Always record spin to consume it
      await tx.run(
        'INSERT INTO wallet_transactions (user_id, type, amount, balance_after, description) VALUES (?, ?, ?, ?, ?)',
        [userId, 'lucky_wheel', rewardAmount, updatedBalance, `Thưởng Vòng quay may mắn: ${winningPrize.name}`]
      );
    });

    const newSpinsAvailable = Math.max(0, spinsAvailable - 1);

    await createNotification({
      userId,
      type: 'lucky_wheel_reward',
      title: rewardAmount > 0
        ? `Thưởng Vòng quay: +${rewardAmount.toLocaleString('vi-VN')}đ`
        : `Kết quả Vòng quay: ${winningPrize.name}`,
      body: rewardAmount > 0
        ? `Quay trúng "${winningPrize.name}", cộng +${rewardAmount.toLocaleString('vi-VN')}đ vào ví. Số dư khả dụng: ${updatedBalance.toLocaleString('vi-VN')}đ (Lượt quay còn: ${newSpinsAvailable}).`
        : `Bạn vừa nhận kết quả "${winningPrize.name}". Lượt quay còn lại: ${newSpinsAvailable}.`,
      meta: {
        url: '/rewards',
        prizeName: winningPrize.name,
        reward: rewardAmount,
        balanceAfter: updatedBalance,
        spinsAvailable: newSpinsAvailable,
        timestamp: Date.now(),
      },
    }).catch(() => {});

    res.json({
      success: true,
      winningIndex,
      prize: winningPrize,
      rewardAmount,
      updatedBalance,
      spinsAvailable: newSpinsAvailable,
      message: `Chúc mừng bạn quay trúng ${winningPrize.name}!`,
    });
  } catch (e) {
    res.status(500).json({ error: e.message || 'Lỗi xử lý lượt quay' });
  }
});

// ---------------- GOOGLE PLAY CLOSED TESTING & 21-DAY BETA STREAK (DECOUPLED) ----------------

const PLAY_STORE_BETA_URL = 'https://play.google.com/store/apps/details?id=vn.cashzone.app';
const PLAY_STORE_OPTIN_URL = 'https://play.google.com/apps/testing/vn.cashzone.app';
const BETA_21DAY_REWARD = 20000;
const BETA_TARGET_DAYS = 21;
const DEFAULT_BETA_MILESTONES = [
  { day: 3, reward: 1000 },
  { day: 7, reward: 3000 },
  { day: 14, reward: 6000 },
  { day: 21, reward: 10000 },
];

function extractAndroidAppVersion(ua = '') {
  const m = String(ua || '').match(/CashZoneAndroid\/([\d.]+)/i);
  if (m) return m[1];
  if (/Android/i.test(ua) && /;\s*wv\b|Version\/[\d.]+\s+Chrome/i.test(ua)) return 'apk-webview';
  return null;
}

function isAndroidDeviceUa(ua = '') {
  const s = String(ua || '');
  return /Android/i.test(s) && !/iPhone|iPad|iPod|Macintosh/i.test(s);
}

function isCashZoneAndroidUa(ua = '', req = null) {
  const s = String(ua || '');
  if (/iPhone|iPad|iPod|Macintosh/i.test(s)) return false;
  if (/CashZoneAndroid\/[\d.]+/i.test(s)) return true;
  if (/Android/i.test(s) && (/;\s*wv\b|Version\/[\d.]+\s+Chrome/i.test(s) || req?.headers?.['x-app-mode'] === '1')) {
    return true;
  }
  return false;
}

async function getBetaConfig() {
  const rewardAmount = Math.max(1000, Number(await getSetting('beta_reward_amount', String(BETA_21DAY_REWARD))) || BETA_21DAY_REWARD);
  const targetDays = Math.max(1, Math.min(90, Number(await getSetting('beta_target_days', String(BETA_TARGET_DAYS))) || BETA_TARGET_DAYS));
  const reqAndroidRaw = await getSetting('beta_require_android_app', '1');
  const requireAndroidApp = reqAndroidRaw !== '0' && reqAndroidRaw !== 'false';
  let milestones = DEFAULT_BETA_MILESTONES;
  try {
    const rawM = await getSetting('beta_milestones_json');
    if (rawM) {
      const parsed = JSON.parse(rawM);
      if (Array.isArray(parsed) && parsed.length > 0) milestones = parsed;
    }
  } catch {}
  return { rewardAmount, targetDays, requireAndroidApp, milestones };
}

export async function syncBetaInviteForUser(user, ua = '') {
  if (!user?.id || !user?.email) return;
  const emailLower = String(user.email).trim().toLowerCase();
  const appVer = extractAndroidAppVersion(ua);

  const invite = await one('SELECT * FROM beta_tester_invites WHERE LOWER(gmail) = ?', [emailLower]);
  if (invite) {
    await run(
      `UPDATE beta_tester_invites
       SET linked_user_id = COALESCE(linked_user_id, ?),
           app_installed_at = CASE WHEN CAST(? AS TEXT) IS NOT NULL THEN COALESCE(app_installed_at, ${sqlNow()}) ELSE app_installed_at END,
           installed_app_version = CASE WHEN CAST(? AS TEXT) IS NOT NULL THEN ? ELSE installed_app_version END,
           status = CASE WHEN CAST(? AS TEXT) IS NOT NULL THEN 'installed' ELSE status END,
           updated_at = ${sqlNow()}
       WHERE id = ?`,
      [user.id, appVer, appVer, appVer, appVer, invite.id]
    ).catch(() => {});

    const enrolled = await one('SELECT id, status FROM beta_tester_enrollments WHERE user_id = ?', [user.id]);
    if (!enrolled) {
      await run(
        `INSERT INTO beta_tester_enrollments (user_id, gmail, status, reward_status, approved_at, admin_note)
         VALUES (?, ?, 'approved', 'none', ${sqlNow()}, ?)`,
        [user.id, emailLower, `Auto-linked from Invite (${invite.source || 'campaign'})`]
      ).catch(() => {});
    } else if (enrolled.status === 'pending') {
      await run(
        `UPDATE beta_tester_enrollments SET status = 'approved', approved_at = COALESCE(approved_at, ${sqlNow()}), updated_at = ${sqlNow()} WHERE id = ?`,
        [enrolled.id]
      ).catch(() => {});
    }
  }
}

function isSuspiciousBotUa(ua = '') {
  return /HeadlessChrome|PhantomJS|SlimerJS|Puppeteer|Playwright|Selenium|curl\/|python-requests|Go-http-client|PostmanRuntime/i.test(
    String(ua || '')
  );
}

router.get('/beta-tester/status', optionalAuth, async (req, res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const ua = String(req.headers['user-agent'] || '');
  return res.json({
    enrolled: false,
    gmail: '',
    status: 'none',
    streakDays: 0,
    targetDays: 0,
    rewardAmount: 0,
    milestones: [],
    requireAndroidApp: false,
    isAndroidDevice: isAndroidDeviceUa(ua),
    isAndroidApp: isCashZoneAndroidUa(ua, req),
    rewardStatus: 'none',
    hasCheckedInToday: false,
    optinUrl: PLAY_STORE_BETA_URL,
    playStoreUrl: PLAY_STORE_BETA_URL,
  });
});

router.post('/beta-tester/register', requireAuth, async (_req, res) => {
  return res.status(400).json({
    error: 'Ứng dụng CashZone đã phát hành chính thức trên Google Play (CH Play). Chương trình thử nghiệm đã kết thúc.',
  });
});

router.post('/beta-tester/checkin', requireAuth, async (_req, res) => {
  return res.status(400).json({
    error: 'Ứng dụng CashZone đã phát hành chính thức trên Google Play (CH Play). Chương trình thử nghiệm đã kết thúc.',
  });
});

// ---------------- ADMIN BETA TESTERS & 21-DAY STREAK MANUAL REVIEW ----------------

router.get('/admin/beta-testers', requirePermission('settings.read'), async (_req, res) => {
  try {
    const rows = await many(
      `SELECT b.*,
              u.name as user_name,
              u.email as user_email,
              u.phone as user_phone,
              u.balance as user_balance,
              (SELECT COUNT(*) FROM beta_tester_enrollments b2 WHERE b2.device_id IS NOT NULL AND b2.device_id != '' AND b2.device_id = b.device_id) as same_device_count
       FROM beta_tester_enrollments b
       JOIN users u ON u.id = b.user_id
       ORDER BY
         CASE
           WHEN b.reward_status = 'pending_admin' THEN 0
           WHEN b.status = 'pending' THEN 1
           ELSE 2
         END,
         b.id DESC
       LIMIT 200`
    );
    res.json({ testers: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/:id/approve-email', requirePermission('settings.write'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const row = await one(
      `SELECT b.*, u.name as user_name, u.email as user_email
       FROM beta_tester_enrollments b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?`,
      [id]
    );
    if (!row) return res.status(404).json({ error: 'Không tìm thấy đăng ký Tester' });

    await run(
      `UPDATE beta_tester_enrollments
       SET status = 'approved',
           reward_status = CASE WHEN reward_status = 'none' THEN 'in_progress' ELSE reward_status END,
           approved_at = ${sqlNow()},
           updated_at = ${sqlNow()}
       WHERE id = ?`,
      [id]
    );

    // 1. Gửi thông báo về thiết bị (Push + In-App + Telegram/Zalo)
    await createNotification({
      userId: row.user_id,
      type: 'beta_approved',
      title: '🚀 Đã cấp quyền tải App CashZone trên Google Play!',
      body: `Gmail ${row.gmail} của bạn đã được thêm vào danh sách thử nghiệm CH Play. Bấm để tải App ngay và bắt đầu chuỗi điểm danh 21 ngày nhận +20.000đ!`,
      meta: { playStoreUrl: PLAY_STORE_BETA_URL, url: '/app' },
    }).catch(() => {});

    // 2. Gửi Email HTML hướng dẫn tải App trên Google Play
    try {
      const { sendBetaTesterApprovedEmail } = await import('../services/email.js');
      await sendBetaTesterApprovedEmail({
        to: row.gmail,
        name: row.user_name,
        playStoreUrl: PLAY_STORE_BETA_URL,
      });
      if (row.user_email && row.user_email.toLowerCase() !== row.gmail.toLowerCase()) {
        await sendBetaTesterApprovedEmail({
          to: row.user_email,
          name: row.user_name,
          playStoreUrl: PLAY_STORE_BETA_URL,
        });
      }
    } catch (e) {
      console.error('[beta approve email error]', e);
    }

    res.json({
      success: true,
      message: `Đã duyệt Gmail ${row.gmail} và gửi Email + Thông báo tải App CH Play cho ${row.user_name}!`,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/bulk-approve-email', requirePermission('settings.write'), async (req, res) => {
  try {
    const pendingList = await many(
      `SELECT b.*, u.name as user_name, u.email as user_email
       FROM beta_tester_enrollments b
       JOIN users u ON u.id = b.user_id
       WHERE b.status = 'pending'`
    );
    if (!pendingList.length) {
      return res.json({ success: true, count: 0, message: 'Không có email nào đang chờ duyệt.' });
    }

    const { sendBetaTesterApprovedEmail } = await import('../services/email.js');
    let approvedCount = 0;

    for (const row of pendingList) {
      await run(
        `UPDATE beta_tester_enrollments
         SET status = 'approved',
             reward_status = CASE WHEN reward_status = 'none' THEN 'in_progress' ELSE reward_status END,
             approved_at = ${sqlNow()},
             updated_at = ${sqlNow()}
         WHERE id = ?`,
        [row.id]
      );
      await createNotification({
        userId: row.user_id,
        type: 'beta_approved',
        title: '🚀 Đã cấp quyền tải App CashZone trên Google Play!',
        body: `Gmail ${row.gmail} của bạn đã được thêm vào danh sách thử nghiệm CH Play. Bấm để tải App ngay và bắt đầu chuỗi điểm danh 21 ngày nhận +20.000đ!`,
        meta: { playStoreUrl: PLAY_STORE_BETA_URL, url: '/app' },
      }).catch(() => {});

      sendBetaTesterApprovedEmail({
        to: row.gmail,
        name: row.user_name,
        playStoreUrl: PLAY_STORE_BETA_URL,
      }).catch(() => {});
      approvedCount += 1;
    }

    res.json({
      success: true,
      count: approvedCount,
      message: `Đã duyệt và gửi Email + Thông báo tải App cho ${approvedCount} thành viên!`,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/:id/process-reward', requirePermission('settings.write'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { action, note } = req.body || {};
    const row = await one(
      `SELECT b.*, u.name as user_name, u.email as user_email
       FROM beta_tester_enrollments b
       JOIN users u ON u.id = b.user_id
       WHERE b.id = ?`,
      [id]
    );
    if (!row) return res.status(404).json({ error: 'Không tìm thấy bản ghi Tester' });
    if (row.reward_status === 'approved') {
      return res.status(400).json({ error: 'Phần thưởng 20.000đ của thành viên này đã được duyệt trước đó.' });
    }

    if (action === 'reject') {
      const rejectReason = String(note || 'Phát hiện vi phạm điều kiện thiết bị / điểm danh không hợp lệ').trim();
      await run(
        `UPDATE beta_tester_enrollments
         SET reward_status = 'rejected', admin_note = ?, updated_at = ${sqlNow()}
         WHERE id = ?`,
        [rejectReason, id]
      );

      await createNotification({
        userId: row.user_id,
        type: 'beta_reward_rejected',
        title: '⚠️ Kết quả đối soát nhiệm vụ 21 ngày trải nghiệm App',
        body: `Yêu cầu nhận thưởng +20.000đ bị từ chối: ${rejectReason}`,
        meta: { url: '/missions' },
      }).catch(() => {});

      try {
        const { sendOrderNotificationEmail } = await import('../services/email.js');
        await sendOrderNotificationEmail({
          to: row.user_email || row.gmail,
          name: row.user_name,
          order: {
            order_id: `BETA21D_${row.user_id}`,
            product_name: 'Nhiệm vụ 21 Ngày Trải Nghiệm App CashZone',
            cashback_amount: BETA_21DAY_REWARD,
            platform: 'CashZone App Beta',
            admin_note: rejectReason,
          },
          type: 'rejected',
        });
      } catch (e) {}

      return res.json({
        success: true,
        status: 'rejected',
        message: 'Đã từ chối yêu cầu nhận thưởng 21 ngày của thành viên.',
      });
    }

    const cfg = await getBetaConfig();
    const reward = cfg.rewardAmount;
    let newBetaBal = 0;
    await withTransaction(async (tx) => {
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, row.user_id]);
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [row.user_id]);
      newBetaBal = Number(bal?.balance || 0);

      await tx.run(
        `UPDATE beta_tester_enrollments
         SET reward_status = 'approved', admin_note = ?, updated_at = ${sqlNow()}
         WHERE id = ?`,
        [note || 'Admin duyệt hoàn thành 21 ngày trải nghiệm App', id]
      );

      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'beta_21day', ?, ?)`,
        [
          row.user_id,
          reward,
          newBetaBal,
          id,
          'Thưởng hoàn thành 21 ngày trải nghiệm sớm App CashZone (Google Play)',
        ]
      );
    });

    await createNotification({
      userId: row.user_id,
      type: 'beta_reward_approved',
      title: `🎉 +${reward.toLocaleString('vi-VN')}đ thưởng chuỗi ${cfg.targetDays} ngày đã vào ví!`,
      body: `Chúc mừng bạn! Admin đã duyệt hoàn tất chuỗi ${cfg.targetDays}/${cfg.targetDays} ngày trải nghiệm App và cộng +${reward.toLocaleString('vi-VN')}đ. Số dư ví hiện tại: ${newBetaBal.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        reward,
        balanceAfter: newBetaBal,
        timestamp: Date.now(),
      },
    }).catch(() => {});

    try {
      const { sendOrderNotificationEmail } = await import('../services/email.js');
      await sendOrderNotificationEmail({
        to: row.user_email || row.gmail,
        name: row.user_name,
        order: {
          order_id: `BETA21D_${row.user_id}`,
          product_name: 'Thưởng 21 Ngày Trải Nghiệm App CashZone',
          cashback_amount: reward,
          platform: 'CashZone App Beta',
        },
        type: 'paid',
      });
    } catch (e) {}

    res.json({
      success: true,
      status: 'approved',
      message: `Đã duyệt và cộng +${reward.toLocaleString('vi-VN')}đ vào ví của ${row.user_name}!`,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------------- ADMIN BETA INVITE CAMPAIGN & FUNNEL ----------------
const betaInviteBatchState = {
  running: false,
  total: 0,
  sent: 0,
  failed: 0,
  skipped: 0,
  startedAt: null,
  finishedAt: null,
  lastEmail: '',
  lastError: '',
};

async function upsertInviteAndEnrollment({ gmail, source = 'manual', markInvited = false }) {
  const emailLower = String(gmail || '').trim().toLowerCase();
  if (!emailLower || !emailLower.includes('@')) return null;

  let invite = await one('SELECT * FROM beta_tester_invites WHERE LOWER(gmail) = ?', [emailLower]);
  if (!invite) {
    const token = crypto.randomBytes(12).toString('hex');
    const matchedUser = await one('SELECT id, name FROM users WHERE LOWER(email) = ?', [emailLower]);
    await run(
      `INSERT INTO beta_tester_invites (gmail, invite_token, source, status, linked_user_id, invited_at)
       VALUES (?, ?, ?, ?, ?, ${markInvited ? sqlNow() : 'NULL'})`,
      [emailLower, token, source, markInvited ? 'invited' : 'pending_send', matchedUser?.id || null]
    );
    invite = await one('SELECT * FROM beta_tester_invites WHERE LOWER(gmail) = ?', [emailLower]);
  } else if (markInvited) {
    await run(
      `UPDATE beta_tester_invites
       SET invited_at = COALESCE(invited_at, ${sqlNow()}),
           status = CASE WHEN status = 'pending_send' THEN 'invited' ELSE status END,
           updated_at = ${sqlNow()}
       WHERE id = ?`,
      [invite.id]
    );
  }

  // Nếu user đã có tài khoản trên CashZone -> auto upsert vào beta_tester_enrollments (status = 'approved')
  const existingUser = await one('SELECT id, name FROM users WHERE LOWER(email) = ?', [emailLower]);
  if (existingUser) {
    if (invite && !invite.linked_user_id) {
      await run('UPDATE beta_tester_invites SET linked_user_id = ? WHERE id = ?', [existingUser.id, invite.id]).catch(() => {});
    }
    const enrolled = await one('SELECT id, status FROM beta_tester_enrollments WHERE user_id = ?', [existingUser.id]);
    if (!enrolled) {
      await run(
        `INSERT INTO beta_tester_enrollments (user_id, gmail, status, reward_status, approved_at, admin_note)
         VALUES (?, ?, 'approved', 'none', ${sqlNow()}, ?)`,
        [existingUser.id, emailLower, `Invited via Campaign (${source})`]
      ).catch(() => {});
    } else if (enrolled.status === 'pending') {
      await run(
        `UPDATE beta_tester_enrollments SET status = 'approved', approved_at = COALESCE(approved_at, ${sqlNow()}), updated_at = ${sqlNow()} WHERE id = ?`,
        [enrolled.id]
      ).catch(() => {});
    }
  }
  return invite;
}

router.get('/admin/beta-testers/campaign-overview', requirePermission('settings.read'), async (_req, res) => {
  try {
    const cfg = await getBetaConfig();
    const invites = await many(
      `SELECT i.*, u.name as user_name, b.streak_days, b.reward_status
       FROM beta_tester_invites i
       LEFT JOIN users u ON u.id = i.linked_user_id
       LEFT JOIN beta_tester_enrollments b ON b.user_id = i.linked_user_id
       ORDER BY COALESCE(i.app_installed_at, i.playstore_clicked_at, i.optin_clicked_at, i.email_opened_at, i.invited_at, i.created_at) DESC
       LIMIT 300`
    );
    const stats = {
      totalInvites: invites.length,
      sent: invites.filter((r) => Boolean(r.invited_at)).length,
      opened: invites.filter((r) => Boolean(r.email_opened_at)).length,
      clicked: invites.filter((r) => Boolean(r.optin_clicked_at || r.playstore_clicked_at)).length,
      installed: invites.filter((r) => Boolean(r.app_installed_at)).length,
      activeStreak: invites.filter((r) => Number(r.streak_days || 0) > 0).length,
    };
    res.json({
      settings: cfg,
      stats,
      batch: betaInviteBatchState,
      invites,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/campaign-settings', requirePermission('settings.write'), async (req, res) => {
  try {
    const rewardAmount = Math.max(1000, Math.floor(Number(req.body?.rewardAmount) || 20000));
    const targetDays = Math.max(1, Math.min(90, Math.floor(Number(req.body?.targetDays) || 21)));
    const requireAndroidApp = req.body?.requireAndroidApp !== false;
    await setSetting('beta_reward_amount', String(rewardAmount));
    await setSetting('beta_target_days', String(targetDays));
    await setSetting('beta_require_android_app', requireAndroidApp ? '1' : '0');
    if (Array.isArray(req.body?.milestones)) {
      await setSetting('beta_milestones_json', JSON.stringify(req.body.milestones));
    }
    res.json({ success: true, settings: await getBetaConfig() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/send-test-invite', requirePermission('settings.write'), async (req, res) => {
  try {
    const gmail = String(req.body?.gmail || '').trim().toLowerCase();
    if (!gmail || !gmail.includes('@')) {
      return res.status(400).json({ error: 'Vui lòng nhập địa chỉ Gmail hợp lệ.' });
    }
    const cfg = await getBetaConfig();
    const invite = await upsertInviteAndEnrollment({ gmail, source: 'admin_test', markInvited: false });
    const matchedUser = await one('SELECT name FROM users WHERE LOWER(email) = ?', [gmail]);
    const { sendBetaInviteEmail } = await import('../services/email.js');
    const result = await sendBetaInviteEmail({
      to: gmail,
      name: matchedUser?.name || gmail.split('@')[0],
      inviteToken: invite.invite_token,
      rewardAmount: cfg.rewardAmount,
      targetDays: cfg.targetDays,
      milestones: cfg.milestones,
    });
    if (!result?.ok) {
      return res.status(500).json({ error: result?.error || 'Gửi mail thử nghiệm thất bại', mailResult: result });
    }
    await upsertInviteAndEnrollment({ gmail, source: 'admin_test', markInvited: true });
    res.json({ success: true, gmail, inviteToken: invite.invite_token, mailResult: result });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/admin/beta-testers/send-batch-invites', requirePermission('settings.write'), async (req, res) => {
  try {
    if (betaInviteBatchState.running) {
      return res.status(409).json({ error: 'Đang có tiến trình gửi email hàng loạt chạy nền.', batch: betaInviteBatchState });
    }
    let emailList = [];
    if (Array.isArray(req.body?.emails) && req.body.emails.length > 0) {
      emailList = req.body.emails.map((e) => String(e || '').trim().toLowerCase()).filter((e) => e.endsWith('@gmail.com'));
    } else if (typeof req.body?.emailsText === 'string' && req.body.emailsText.trim()) {
      emailList = req.body.emailsText
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.endsWith('@gmail.com'));
    } else {
      const exportPath = path.resolve(process.cwd(), 'data/exports/android_and_unknown_gmail_lines.txt');
      if (fs.existsSync(exportPath)) {
        emailList = fs
          .readFileSync(exportPath, 'utf8')
          .split(/\r?\n/)
          .map((e) => e.trim().toLowerCase())
          .filter((e) => e.endsWith('@gmail.com'));
      }
    }

    const uniqueEmails = [...new Set(emailList)];
    if (uniqueEmails.length === 0) {
      return res.status(400).json({ error: 'Không tìm thấy Gmail hợp lệ nào để gửi.' });
    }

    const skipAlreadySent = req.body?.skipAlreadySent !== false;
    const delayMs = Math.max(1000, Math.min(10000, Number(req.body?.delayMs) || 2500));

    betaInviteBatchState.running = true;
    betaInviteBatchState.total = uniqueEmails.length;
    betaInviteBatchState.sent = 0;
    betaInviteBatchState.failed = 0;
    betaInviteBatchState.skipped = 0;
    betaInviteBatchState.startedAt = new Date().toISOString();
    betaInviteBatchState.finishedAt = null;
    betaInviteBatchState.lastEmail = '';
    betaInviteBatchState.lastError = '';

    const cfg = await getBetaConfig();
    const { sendBetaInviteEmail } = await import('../services/email.js');

    (async () => {
      for (const gmail of uniqueEmails) {
        try {
          if (skipAlreadySent) {
            const existing = await one('SELECT invited_at FROM beta_tester_invites WHERE LOWER(gmail) = ?', [gmail]);
            if (existing?.invited_at) {
              betaInviteBatchState.skipped += 1;
              continue;
            }
          }
          const invite = await upsertInviteAndEnrollment({ gmail, source: 'export_176', markInvited: false });
          const matchedUser = await one('SELECT name FROM users WHERE LOWER(email) = ?', [gmail]);
          const mailRes = await sendBetaInviteEmail({
            to: gmail,
            name: matchedUser?.name || gmail.split('@')[0],
            inviteToken: invite.invite_token,
            rewardAmount: cfg.rewardAmount,
            targetDays: cfg.targetDays,
            milestones: cfg.milestones,
          });
          if (!mailRes?.ok) {
            betaInviteBatchState.failed += 1;
            betaInviteBatchState.lastError = `${gmail}: ${mailRes?.error || mailRes?.reason || 'Send failed'}`;
          } else {
            await upsertInviteAndEnrollment({ gmail, source: 'export_176', markInvited: true });
            betaInviteBatchState.sent += 1;
            betaInviteBatchState.lastEmail = gmail;
          }
          await new Promise((r) => setTimeout(r, delayMs));
        } catch (err) {
          betaInviteBatchState.failed += 1;
          betaInviteBatchState.lastError = `${gmail}: ${err?.message || 'Send error'}`;
        }
      }
      betaInviteBatchState.running = false;
      betaInviteBatchState.finishedAt = new Date().toISOString();
    })();

    res.json({ success: true, started: true, total: uniqueEmails.length, batch: betaInviteBatchState });
  } catch (e) {
    betaInviteBatchState.running = false;
    res.status(500).json({ error: e.message });
  }
});

router.get('/admin/beta-testers/batch-status', requirePermission('settings.read'), (_req, res) => {
  res.json(betaInviteBatchState);
});

export default router;
