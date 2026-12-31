import { useCallback, useEffect, useRef, useState } from 'react';
import { notifApi, gamificationApi } from './api';
import { ensureNativeFcmSubscribed, ensurePhoneWebPushSubscribed } from './phoneNotifications';

const pushSupported = () => typeof window !== 'undefined' && Boolean(window.Notification) && 'PushManager' in window;

export function notificationTarget(notification) {
  if (notification?.meta?.url) return notification.meta.url;
  if (notification?.type?.includes('mission')) return '/missions';
  if (notification?.type?.includes('order') || notification?.type?.includes('claim')) return '/orders';
  if (notification?.type?.includes('withdraw')) return '/withdraw';
  return null;
}

/** Thông báo trong web, đăng ký đẩy lên điện thoại và số nhiệm vụ chờ nhận thưởng. */
export default function useNotifications(user) {
  const [list, setList] = useState([]);
  const [unread, setUnread] = useState(0);
  const [unclaimed, setUnclaimed] = useState(0);
  const [banner, setBanner] = useState(null);
  const [permission, setPermission] = useState(() => (pushSupported() ? Notification.permission : 'unsupported'));
  const bannerTimer = useRef(null);
  const userId = user?.id;
  const lastWithdrawal = useRef(0);

  // Mỗi tab theo dõi riêng, kể cả khi một tab khác đã đọc thông báo.
  useEffect(() => {
    const changes = list.filter((item) => item.type === 'withdraw' && Number(item.id) > lastWithdrawal.current);
    if (!changes.length) return;
    lastWithdrawal.current = Math.max(...changes.map((item) => Number(item.id)));
    window.dispatchEvent(new CustomEvent('withdrawals-updated', { detail: changes }));
  }, [list]);

  useEffect(() => {
    if (!userId) {
      setUnclaimed(0);
      setBanner(null);
      return undefined;
    }

    // Tự động đăng ký Native FCM (Android/iOS app) + Web Push (Trình duyệt / PWA)
    ensureNativeFcmSubscribed();
    const retry = () => {
      window.removeEventListener('click', retry);
      window.removeEventListener('touchend', retry);
      ensurePhoneWebPushSubscribed(false);
    };
    if (Boolean(window.Notification) && Notification.permission === 'granted') {
      ensurePhoneWebPushSubscribed(false).then((ok) => {
        if (ok) return;
        window.addEventListener('click', retry, { once: true });
        window.addEventListener('touchend', retry, { once: true });
      });
    }

    const sync = () => {
      notifApi
        .list()
        .then((data) => {
          const next = data.notifications || [];
          setUnread(data.unread || 0);
          setList(next);
          const key = `cz_last_pushed_notif_${userId}`;
          const newest = next.find((item) => !item.isRead);
          if (newest && Number(newest.id) > Number(localStorage.getItem(key) || 0)) {
            localStorage.setItem(key, String(newest.id));
            setBanner(newest);
            clearTimeout(bannerTimer.current);
            bannerTimer.current = setTimeout(() => setBanner(null), 9000);
            window.dispatchEvent(new Event('notifications-updated'));
          }
        })
        .catch(() => {});
      gamificationApi
        .missions()
        .then((res) => {
          if (typeof res?.unclaimedCount === 'number') return setUnclaimed(res.unclaimedCount);
          const ready = (res?.missions || []).filter(
            (m) => (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) && m.approvalStatus !== 'pending_admin'
          );
          return setUnclaimed(ready.length);
        })
        .catch(() => {});
    };
    const whenSeen = () => document.visibilityState === 'visible' && sync();

    sync();
    const timer = setInterval(whenSeen, 15000);
    window.addEventListener('missions-updated', sync);
    window.addEventListener('notifications-sync', sync);
    document.addEventListener('visibilitychange', whenSeen);
    return () => {
      clearInterval(timer);
      clearTimeout(bannerTimer.current);
      window.removeEventListener('click', retry);
      window.removeEventListener('touchend', retry);
      window.removeEventListener('missions-updated', sync);
      window.removeEventListener('notifications-sync', sync);
      document.removeEventListener('visibilitychange', whenSeen);
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    try {
      const data = await notifApi.list();
      setList(data.notifications || []);
      setUnread(data.unread || 0);
    } catch {
      /* chuông không được chặn trang */
    }
  }, []);

  const readAll = useCallback(async () => {
    await notifApi.readAll();
    setUnread(0);
    setList((items) => items.map((item) => ({ ...item, isRead: true })));
  }, []);

  const readOne = useCallback(async (notification) => {
    setBanner(null);
    if (notification.isRead) return;
    try {
      await notifApi.read(notification.id);
      setUnread((count) => Math.max(0, count - 1));
      setList((items) => items.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item)));
    } catch {
      /* mở trang vẫn tiếp tục */
    }
  }, []);

  /** Trả về câu cần nói với khách */
  const enablePhone = useCallback(async () => {
    if (!pushSupported()) {
      return 'Trên iPhone và iPad: bấm Chia sẻ, chọn Thêm vào Màn hình chính, rồi mở CashZone từ màn hình chính để bật thông báo.';
    }
    if (Notification.permission !== 'granted') {
      const next = await Notification.requestPermission();
      setPermission(next);
      if (next !== 'granted') return 'Trình duyệt đang chặn thông báo. Mở phần cài đặt của trang này và cho phép Thông báo.';
    }
    if (!(await ensurePhoneWebPushSubscribed(false))) {
      return 'Chưa đăng ký được thiết bị này. Thử mở lại CashZone rồi bấm lần nữa.';
    }
    try {
      await notifApi.testPhonePush();
      return 'Đã gửi một thông báo thử tới thiết bị này.';
    } catch (error) {
      return error.message || 'Chưa gửi được thông báo thử.';
    }
  }, []);

  return { list, unread, unclaimed, banner, permission, refresh, readAll, readOne, enablePhone, hideBanner: () => setBanner(null) };
}
