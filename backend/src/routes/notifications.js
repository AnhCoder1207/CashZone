import { Router } from 'express';
import { one, many, getSetting, setSetting } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createNotification,
  listNotifications,
  markRead,
  markAllRead,
} from '../services/notifications.js';
import {
  ensureVapidKeys,
  registerPushToken,
  registerWebPushSubscription,
  sendPushToUser,
  unregisterPushToken,
} from '../services/pushNotifications.js';

const router = Router();
const lastBackgroundPushByUser = new Map();

function getVnTimeStr() {
  const vnMs = Date.now() + 7 * 60 * 60 * 1000;
  const iso = new Date(vnMs).toISOString();
  const [datePart, timePart] = iso.split('T');
  const [y, m, d] = datePart.split('-');
  return `${timePart.slice(0, 8)} ${d}/${m}/${y}`;
}

function getVnTodayStr() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().split('T')[0];
}

async function buildRealtimeUserSummary(userId) {
  const today = getVnTodayStr();
  const timeStr = getVnTimeStr();
  const u = await one('SELECT id, name, balance, pending_balance, held_balance, checkin_streak, last_checkin_date FROM users WHERE id = ?', [userId]).catch(() => null);
  const totalCheckinsRow = await one('SELECT COUNT(DISTINCT date) as c FROM checkin_logs WHERE user_id = ?', [userId]).catch(() => ({ c: 0 }));
  const betaRow = await one('SELECT streak_days, last_checkin_date, status FROM beta_tester_enrollments WHERE user_id = ?', [userId]).catch(() => null);
  const readyMissionsRow = await one(
    'SELECT COUNT(*) as c, COALESCE(SUM(m.reward_amount), 0) as total_reward FROM user_missions um JOIN missions m ON m.id = um.mission_id WHERE um.user_id = ? AND um.is_completed = 1 AND um.is_claimed = 0',
    [userId]
  ).catch(() => ({ c: 0, total_reward: 0 }));

  const balance = Number(u?.balance || 0);
  const streak7 = Number(u?.checkin_streak || 0);
  const checkedInToday = u?.last_checkin_date === today;
  const totalCheckins = Number(totalCheckinsRow?.c || 0);
  const betaStreak = Number(betaRow?.streak_days || 0);
  const readyCount = Number(readyMissionsRow?.c || 0);
  const readyReward = Number(readyMissionsRow?.total_reward || 0);

  return {
    timeStr,
    balance,
    streak7,
    checkedInToday,
    totalCheckins,
    betaStreak,
    readyCount,
    readyReward,
  };
}

router.get('/vapid-public-key', async (_req, res) => {
  const publicKey = await ensureVapidKeys();
  res.json({ publicKey });
});

router.post('/web-push-subscribe', requireAuth, async (req, res) => {
  try {
    await registerWebPushSubscription(req.user.id, {
      subscription: req.body?.subscription,
      deviceName: req.body?.deviceName || req.headers['user-agent'] || 'Mobile WebPush',
    });
    if (req.body?.sendTest) {
      const rt = await buildRealtimeUserSummary(req.user.id);
      await sendPushToUser(req.user.id, {
        type: 'mission_ready',
        title: rt.readyCount > 0 ? `Có ${rt.readyCount} nhiệm vụ chờ nhận (+${rt.readyReward.toLocaleString('vi-VN')}đ)` : `Cập nhật tài khoản CashZone`,
        body: `Số dư khả dụng: ${rt.balance.toLocaleString('vi-VN')}đ · Điểm danh: ${rt.streak7}/7 ngày (Tổng ${rt.totalCheckins} ngày)${rt.readyCount > 0 ? ` · Nhấn để nhận +${rt.readyReward.toLocaleString('vi-VN')}đ.` : '.'}`,
        meta: { url: rt.readyCount > 0 ? '/missions' : '/rewards', ...rt },
      }).catch(() => {});
    }
    res.json({ success: true });
  } catch (error) {
    res.status(Number(error.statusCode) || 400).json({ error: error.message });
  }
});

router.post('/test-phone-push', requireAuth, async (req, res) => {
  try {
    const rt = await buildRealtimeUserSummary(req.user.id);
    const defaultTitle =
      rt.readyCount > 0
        ? `Nhiệm vụ chờ nhận: +${rt.readyReward.toLocaleString('vi-VN')}đ`
        : !rt.checkedInToday
          ? `Nhắc điểm danh ngày ${Math.min(7, rt.streak7 + 1)}/7`
          : `Số dư khả dụng: ${rt.balance.toLocaleString('vi-VN')}đ`;
    const defaultBody =
      `Chuỗi điểm danh: ${rt.streak7}/7 ngày (${rt.checkedInToday ? 'Đã điểm danh hôm nay' : 'Chưa điểm danh hôm nay — Nhấn vào điểm danh ngay'})` +
      (rt.betaStreak > 0 ? ` · Chuỗi CH Play: ${rt.betaStreak}/21 ngày` : '') +
      (rt.readyCount > 0 ? ` · Nhấn để nhận +${rt.readyReward.toLocaleString('vi-VN')}đ.` : '.');

    const finalTitle = req.body?.title || defaultTitle;
    const finalBody = req.body?.body || defaultBody;
    const targetUrl = rt.readyCount > 0 ? '/missions' : '/rewards';

    const id = await createNotification({
      userId: req.user.id,
      type: 'mission_ready',
      title: finalTitle,
      body: finalBody,
      meta: {
        url: targetUrl,
        testPush: true,
        ...rt,
        timestamp: Date.now(),
      },
    });

    res.json({ success: true, id, realtime: rt });
  } catch (error) {
    res.status(Number(error?.statusCode) || 500).json({ error: error.message });
  }
});

router.post('/app-backgrounded', requireAuth, async (req, res) => {
  // Đã tắt tự động bắn push mỗi lần thoát/ẩn app để tránh spam người dùng;
  // hệ thống nhắc nhở chạy theo 2 khung giờ cố định (09:30 sáng & 20:00 tối).
  return res.json({ scheduled: false, reason: 'disabled_to_prevent_spam' });
});

router.get('/', requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const rows = await listNotifications(req.user);
  res.json({
    notifications: rows.map((n) => {
      let parsedMeta = null;
      if (n.meta) {
        try {
          parsedMeta = typeof n.meta === 'string' ? JSON.parse(n.meta) : n.meta;
        } catch {
          parsedMeta = null;
        }
      }
      return {
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        meta: parsedMeta,
        isRead: Boolean(n.viewer_is_read ?? n.is_read),
        createdAt: n.created_at,
      };
    }),
    unread: rows.filter((n) => !(n.viewer_is_read ?? n.is_read)).length,
  });
});

router.post('/:id/read', requireAuth, async (req, res) => {
  await markRead(req.user, req.params.id);
  res.json({ success: true });
});

router.post('/read-all', requireAuth, async (req, res) => {
  await markAllRead(req.user);
  res.json({ success: true });
});

router.post('/push-token', requireAuth, async (req, res) => {
  try {
    await registerPushToken(req.user.id, {
      token: req.body?.token,
      platform: req.body?.platform,
      deviceName: req.body?.deviceName,
    });
    res.json({ success: true });
  } catch (error) {
    res.status(Number(error.statusCode) || 400).json({ error: error.message });
  }
});

router.delete('/push-token', requireAuth, async (req, res) => {
  await unregisterPushToken(req.user.id, req.body?.token);
  res.json({ success: true });
});

const lastCronReengageByUser = new Map();

export async function sendScheduledReengagementPushes() {
  try {
    const vnDate = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const todayStr = vnDate.toISOString().split('T')[0];
    const mins = vnDate.getUTCHours() * 60 + vnDate.getUTCMinutes();

    let slot = '';
    if (mins >= 9 * 60 + 30 && mins < 12 * 60) {
      slot = 'morning';
    } else if (mins >= 20 * 60 && mins < 22 * 60 + 30) {
      slot = 'evening';
    } else {
      return { pushedCount: 0, skipped: 'outside_schedule' };
    }

    const slotKey = `reengage_${todayStr}_${slot}`;
    let sentUserIds = [];
    try {
      const raw = await getSetting(slotKey, '[]');
      const parsed = JSON.parse(raw || '[]');
      if (Array.isArray(parsed)) sentUserIds = parsed.map(Number);
    } catch {
      sentUserIds = [];
    }
    const sentSet = new Set(sentUserIds);

    const activeUsers = await many(
      'SELECT DISTINCT user_id FROM push_tokens WHERE active = 1'
    );
    let pushedCount = 0;

    for (const row of activeUsers) {
      const uid = Number(row.user_id);
      if (!uid || sentSet.has(uid)) continue;

      const rt = await buildRealtimeUserSummary(uid);
      if (rt.readyCount > 0) {
        sentSet.add(uid);
        await sendPushToUser(uid, {
          type: 'reengage_reminder',
          title: `Nhiệm vụ chờ nhận: +${rt.readyReward.toLocaleString('vi-VN')}đ`,
          body: `Bạn có ${rt.readyCount} nhiệm vụ hoàn thành chưa nhận thưởng (+${rt.readyReward.toLocaleString('vi-VN')}đ). Số dư: ${rt.balance.toLocaleString('vi-VN')}đ. Nhấn để nhận ngay!`,
          meta: { url: '/missions', ...rt, timestamp: Date.now() },
        }).catch(() => {});
        pushedCount += 1;
      } else if (!rt.checkedInToday) {
        sentSet.add(uid);
        const nextDay = Math.min(7, (rt.streak7 % 7) + 1);
        await sendPushToUser(uid, {
          type: 'reengage_reminder',
          title: `Nhắc điểm danh ngày ${nextDay}/7 nhận thưởng`,
          body: `Bạn chưa điểm danh hôm nay (Chuỗi: ${rt.streak7}/7 ngày · Số dư: ${rt.balance.toLocaleString('vi-VN')}đ). Nhấn vào ứng dụng điểm danh giữ chuỗi ngay!`,
          meta: { url: '/rewards', ...rt, timestamp: Date.now() },
        }).catch(() => {});
        pushedCount += 1;
      }
    }

    if (pushedCount > 0) {
      await setSetting(slotKey, JSON.stringify([...sentSet])).catch(() => {});
    }
    return { pushedCount, slot };
  } catch {
    return { pushedCount: 0 };
  }
}

export default router;
