import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatVnd, notifApi, gamificationApi, apiUrl } from '../lib/api';
import Icon from './Icon';
import Logo, { CashZoneAppIcon } from './Logo';
import ThemeSelector from './ThemeSelector';
import UserAvatar from './UserAvatar';
import VerifiedBadge from './VerifiedBadge';
import PwaInstallModal from './PwaInstallModal';
import { isRunningInAppMode } from './AppWelcomeGate';
import QuickLinkBottomSheet from './QuickLinkBottomSheet';
import BackToTop from './BackToTop';
import FloatingSupport from './FloatingSupport';
import SocialProofToast from './SocialProofToast';
import GuestStickyCta from './GuestStickyCta';
import NoelAtmosphere from './NoelAtmosphere';

const APP_PATHS = [
  '/dashboard',
  '/links',
  '/missions',
  '/earn',
  '/campaigns',
  '/app',
  '/tai-app',
  '/orders',
  '/wallet',
  '/rewards',
  '/withdraw',
  '/referrals',
  '/saved',
  '/vouchers',
  '/deals',
  '/guide',
  '/claim',
  '/profile',
  '/admin',
];

const MEMBER_NAV = [
  { to: '/dashboard', label: 'Tổng quan', icon: 'home', hint: 'Việc cần làm hôm nay', group: 'Hoàn tiền' },
  { to: '/app', label: 'Cài App CashZone (+5K)', icon: 'app_cashzone', hint: 'Cài đặt App Android & iOS', group: 'Hoàn tiền' },
  { to: '/rewards', label: '🔥 Điểm Danh Nhận Tiền', icon: 'calendar', hint: 'Điểm danh 7 ngày & Nhận quà miễn phí', group: 'Hoàn tiền' },
  { to: '/links', label: 'Tạo link hoàn tiền', icon: 'link', hint: 'Tạo và mở lại link', group: 'Hoàn tiền' },
  { to: '/missions', label: 'Nhiệm Vụ Săn Thưởng', icon: 'gift', hint: 'Nhiệm vụ mua sắm & Đua top', group: 'Hoàn tiền' },
  { to: '/saved', label: 'Sản phẩm đã lưu', icon: 'bookmark', hint: 'Sản phẩm mua sau', group: 'Hoàn tiền' },
  { to: '/orders', label: 'Đơn hoàn tiền', icon: 'orders', hint: 'Theo dõi đối soát', group: 'Hoàn tiền' },
  { to: '/highlands', label: 'Voucher Highlands', icon: 'coffee', hint: 'Kho mã QR quà tặng Highlands', group: 'Khám phá' },
  { to: '/vouchers', label: 'Săn Mã Giảm Giá', icon: 'tag', hint: 'Mã Sộp Pe mới nhất', group: 'Khám phá' },
  { to: '/deals', label: 'Săn Deal Hot', icon: 'flame', hint: 'Sản phẩm giảm sâu', group: 'Khám phá' },
  { to: '/wallet', label: 'Số dư hoàn tiền', icon: 'wallet', hint: 'Số dư và giao dịch', group: 'Hoàn tiền' },
  { to: '/withdraw', label: 'Rút tiền', icon: 'withdraw', hint: 'Ngân hàng hoặc MoMo', group: 'Tài khoản' },
  { to: '/referrals', label: 'Giới thiệu bạn bè', icon: 'referrals', hint: 'Link mời và thưởng', group: 'Tài khoản' },
  { to: '/guide?tab=telegram', label: 'Hướng dẫn Bot Telegram', icon: 'bot', hint: 'Cách dùng Bot mua sắm', group: 'Tài khoản' },
  { to: '/claim', label: 'Tra cứu đơn', icon: 'claim', hint: 'Kiểm tra đơn chưa thấy', group: 'Tài khoản' },
  { to: '/profile', label: 'Hồ sơ', icon: 'users', hint: 'Thông tin nhận tiền', group: 'Tài khoản' },
];

const PAGE_META = {
  '/dashboard': ['Tổng quan', 'Link, đơn hàng và số dư hoàn tiền của bạn'],
  '/links': ['Tạo link hoàn tiền', 'Tạo link Sộp Pe / Tóp Tóp Sốp và mở lại link đã lưu'],
  '/missions': ['Trung Tâm Nhiệm Vụ', 'Nhiệm vụ mua sắm, cài app PWA và đua top vinh danh'],
  '/earn': ['📲 Tải Ứng Dụng CashZone (Android & iOS)', 'Cài đặt ứng dụng chính thức nhận ngay +5.000đ vào ví'],
  '/campaigns': ['📲 Tải Ứng Dụng CashZone (Android & iOS)', 'Cài đặt ứng dụng chính thức nhận ngay +5.000đ vào ví'],
  '/app': ['📲 Tải Ứng Dụng CashZone (Android & iOS)', 'Cài đặt ứng dụng chính thức nhận ngay +5.000đ vào ví'],
  '/tai-app': ['📲 Tải Ứng Dụng CashZone (Android & iOS)', 'Cài đặt ứng dụng chính thức nhận ngay +5.000đ vào ví'],
  '/orders': ['Đơn hoàn tiền', 'Theo dõi từ lúc ghi nhận đến khi cộng số dư'],
  '/rewards': ['🔥 Điểm Danh Nhận Tiền & Quà Tặng', 'Duy trì chuỗi điểm danh 7 ngày, nhận tiền mặt miễn phí và đổi quà'],
  '/diem-danh': ['🔥 Điểm Danh Nhận Tiền & Quà Tặng', 'Duy trì chuỗi điểm danh 7 ngày, nhận tiền mặt miễn phí và đổi quà'],
  '/checkin': ['🔥 Điểm Danh Nhận Tiền & Quà Tặng', 'Duy trì chuỗi điểm danh 7 ngày, nhận tiền mặt miễn phí và đổi quà'],
  '/wallet': ['Số dư hoàn tiền', 'Tiền có thể rút, đang chờ và lịch sử giao dịch'],
  '/withdraw': ['Rút tiền', 'Chuyển số dư về ngân hàng hoặc MoMo'],
  '/referrals': ['Giới thiệu bạn bè', 'Chia sẻ link mời và nhận thưởng'],
  '/claim': ['Tra cứu đơn', 'Kiểm tra đơn chưa xuất hiện'],
  '/profile': ['Hồ sơ', 'Thông tin cá nhân và tài khoản nhận tiền'],
  '/admin': ['Quản trị', 'Trung tâm vận hành cashback CashZone'],
};

const publicNavClass = ({ isActive }) =>
  `whitespace-nowrap shrink-0 rounded-xl px-2 xl:px-2.5 py-1.5 text-xs font-bold transition ${
    isActive
      ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200'
      : 'text-slate-600 hover:bg-slate-100 hover:text-ink dark:text-slate-300 dark:hover:bg-slate-800'
  }`;

function isStaff(user) {
  return ['admin', 'super_admin', 'finance', 'support'].includes(user?.role);
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function fireSystemPhoneNotification({ id, title, body, url = '/missions' }) {
  if (typeof window === 'undefined') return false;
  let fired = false;

  // 1. Native Android APK Bridge (nếu có)
  try {
    if (window.CashZoneNativeNotify?.postNotification) {
      window.CashZoneNativeNotify.postNotification(
        title || 'CashZone Thông Báo',
        body || '',
        url || '/missions'
      );
      fired = true;
    }
  } catch {}

  // 2. ServiceWorker Registration showNotification (Chuẩn bắt buộc cho Điện thoại Android & iOS PWA)
  try {
    if ('serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
      let reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      }
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title || 'CashZone Thông Báo 🔔', {
          body: body || '',
          icon: '/icon-192-v2026.png',
          badge: '/icon-192-v2026.png',
          vibrate: [200, 100, 200, 100, 250],
          tag: 'cz-phone-' + (id || Date.now()),
          renotify: true,
          data: { url: url || '/missions' },
        });
        fired = true;
      } else if (reg?.active) {
        reg.active.postMessage({
          type: 'SHOW_PHONE_NOTIFICATION',
          title: title || 'CashZone Thông Báo 🔔',
          body: body || '',
          url: url || '/missions',
          tag: 'cz-phone-' + (id || Date.now()),
        });
        fired = true;
      }
    }
  } catch {}

  // 3. Fallback Desktop Notification constructor
  if (!fired) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title || 'CashZone Thông Báo 🔔', {
          body: body || '',
          icon: '/icon-192-v2026.png',
        });
        fired = true;
      }
    } catch {}
  }

  return fired;
}

async function ensureNativeFcmSubscribed() {
  if (typeof window === 'undefined') return false;
  try {
    const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
    if (!isNative) return false;
    const isAndroid = window.Capacitor?.getPlatform?.() === 'android';
    if (isAndroid && window.CashZoneNativeNotify?.hasFirebase && !window.CashZoneNativeNotify.hasFirebase()) {
      // Bản Android chưa có google-services.json -> không gọi PushNotifications.register() để tránh lỗi FirebaseApp
      if (window.CashZoneNativeNotify?.hasPermission && !window.CashZoneNativeNotify.hasPermission()) {
        window.CashZoneNativeNotify.requestPermission();
      }
      return false;
    }
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt') {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== 'granted') return false;

    if (!window.__czFcmListenersAttached) {
      window.__czFcmListenersAttached = true;
      await PushNotifications.addListener('registration', async (tokenObj) => {
        if (tokenObj?.value) {
          await notifApi
            .registerPushToken(tokenObj.value, 'fcm', navigator.userAgent || 'CashZone Android')
            .catch(() => {});
        }
      });
      await PushNotifications.addListener('pushNotificationReceived', (notif) => {
        fireSystemPhoneNotification({
          id: notif?.id || Date.now(),
          title: notif?.title || 'CashZone Thông Báo',
          body: notif?.body || '',
          url: notif?.data?.url || '/missions',
        });
      });
      await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const targetUrl = action?.notification?.data?.url || '/missions';
        if (targetUrl && window.location.pathname !== targetUrl) {
          window.location.href = targetUrl;
        }
      });
    }
    await PushNotifications.register();
    return true;
  } catch {
    return false;
  }
}

async function ensurePhoneWebPushSubscribed(sendTest = false) {
  if (typeof window === 'undefined') return false;
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      return false;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm !== 'granted') return false;

    let reg = await navigator.serviceWorker.getRegistration('/sw.js');
    if (!reg) {
      reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    } else {
      reg.update().catch(() => {});
    }
    await navigator.serviceWorker.ready;

    const vapidRes = await notifApi.vapidPublicKey().catch(() => null);
    if (!vapidRes?.publicKey) return false;

    const targetKeyBytes = urlBase64ToUint8Array(vapidRes.publicKey);
    const savedVapidKey = localStorage.getItem('cz_vapid_pub_key');
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      let isSameKey = savedVapidKey === vapidRes.publicKey;
      try {
        if (sub.options && sub.options.applicationServerKey) {
          const existingBytes = new Uint8Array(sub.options.applicationServerKey);
          if (existingBytes.length === targetKeyBytes.length) {
            isSameKey = existingBytes.every((val, idx) => val === targetKeyBytes[idx]);
          }
        }
      } catch {}
      if (!isSameKey) {
        await sub.unsubscribe().catch(() => {});
        sub = null;
      }
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: targetKeyBytes,
      });
    }
    if (sub) {
      localStorage.setItem('cz_vapid_pub_key', vapidRes.publicKey);
      await notifApi.subscribeWebPush(sub.toJSON ? sub.toJSON() : sub, sendTest);
      return true;
    }
  } catch {}
  return false;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const inAppMode = isRunningInAppMode();
  const [unread, setUnread] = useState(0);
  const [notifs, setNotifs] = useState([]);
  const [openNotif, setOpenNotif] = useState(false);
  const [openPublicMenu, setOpenPublicMenu] = useState(false);
  const [unclaimedMissions, setUnclaimedMissions] = useState(0);
  const [devicePushBanner, setDevicePushBanner] = useState(null);
  const [appUpdateInfo, setAppUpdateInfo] = useState(null);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window && 'PushManager' in window
      ? Notification.permission
      : 'unsupported'
  );
  const pushDismissTimerRef = useRef(null);

  const appMode = Boolean(
    user && APP_PATHS.some((path) => location.pathname === path || location.pathname.startsWith(`${path}/`))
  );
  const pageMeta = useMemo(
    () =>
      PAGE_META[location.pathname] || [
        'CashZone',
        'Hoàn tiền Sộp Pe & Tóp Tóp Sốp rõ ràng, dễ theo dõi',
      ],
    [location.pathname]
  );
  const adminMode = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  useEffect(() => {
    setOpenNotif(false);
    setOpenPublicMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = window.navigator?.userAgent || '';
    const match = ua.match(/CashZoneAndroid\/(\d+)\.(\d+)\.(\d+)/i);
    if (!match && window.Capacitor?.getPlatform?.() !== 'android') return;

    const currentCode = match
      ? Number(match[1]) * 100 + Number(match[2]) * 10 + Number(match[3])
      : 0;

    fetch(apiUrl('/api/public/app-version'), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (!info?.versionCode || !info?.version) return;
        const latestCode = Number(info.versionCode);
        if (currentCode > 0 && currentCode >= latestCode) return;
        const dismissKey = `cz_dismiss_app_update_${info.version}`;
        const dismissedAt = Number(localStorage.getItem(dismissKey) || 0);
        if (dismissedAt && Date.now() - dismissedAt < 12 * 3600 * 1000) return;
        setAppUpdateInfo({
          ...info,
          currentVersion: match ? `${match[1]}.${match[2]}.${match[3]}` : 'cũ',
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkAndroidOverlap = () => {
      const ua = window.navigator?.userAgent || '';
      const isAndroidApp = ua.includes('CashZoneAndroid') || window.Capacitor?.getPlatform?.() === 'android';
      if (isAndroidApp && window.screen?.height && window.innerHeight >= window.screen.height - 16) {
        document.documentElement.classList.add('android-edge-overlap');
      } else {
        document.documentElement.classList.remove('android-edge-overlap');
      }
    };
    checkAndroidOverlap();
    window.addEventListener('resize', checkAndroidOverlap);
    return () => window.removeEventListener('resize', checkAndroidOverlap);
  }, []);

  useEffect(() => {
    if (!user) {
      setUnclaimedMissions(0);
      setDevicePushBanner(null);
      return;
    }

    const triggerDeviceBanner = (latest) => {
      if (!latest) return;
      setDevicePushBanner(latest);
      if (pushDismissTimerRef.current) clearTimeout(pushDismissTimerRef.current);
      pushDismissTimerRef.current = setTimeout(() => {
        setDevicePushBanner(null);
      }, 9000);
      try {
        if (window.navigator?.vibrate) {
          window.navigator.vibrate([200, 100, 200]);
        }
      } catch {}
      const targetUrl =
        latest?.meta?.url ||
        (latest?.type?.includes('mission')
          ? '/missions'
          : latest?.type?.includes('order') || latest?.type?.includes('claim')
            ? '/orders'
            : '/missions');
      fireSystemPhoneNotification({
        id: latest.id,
        title: latest.title,
        body: latest.body,
        url: targetUrl,
      });
    };

    // Tự động đăng ký Native FCM (Android/iOS app) + Web Push (Trình duyệt / PWA)
    ensureNativeFcmSubscribed();
    if ('Notification' in window && Notification.permission === 'granted') {
      ensurePhoneWebPushSubscribed(false).then((ok) => {
        if (!ok) {
          const onRetryGesture = async () => {
            window.removeEventListener('click', onRetryGesture);
            window.removeEventListener('touchend', onRetryGesture);
            await ensurePhoneWebPushSubscribed(false);
          };
          window.addEventListener('click', onRetryGesture, { once: true });
          window.addEventListener('touchend', onRetryGesture, { once: true });
        }
      });
    } else if ('Notification' in window && Notification.permission === 'default') {
      const onFirstGesture = async () => {
        try {
          const perm = await Notification.requestPermission();
          setNotifPerm(perm);
          if (perm === 'granted') {
            await ensurePhoneWebPushSubscribed(true);
          }
        } catch {}
      };
      window.addEventListener('click', onFirstGesture, { once: true });
    }

    const syncNotifications = () => {
      notifApi
        .list()
        .then((d) => {
          const list = d.notifications || [];
          setUnread(d.unread || 0);
          setNotifs(list);

          const storageKey = `cz_last_pushed_notif_${user.id}`;
          const lastSeenId = Number(localStorage.getItem(storageKey) || 0);
          const newestUnread = list.find((n) => !n.isRead);
          if (newestUnread && Number(newestUnread.id) > lastSeenId) {
            localStorage.setItem(storageKey, String(newestUnread.id));
            setDevicePushBanner(newestUnread);
            if (pushDismissTimerRef.current) clearTimeout(pushDismissTimerRef.current);
            pushDismissTimerRef.current = setTimeout(() => {
              setDevicePushBanner(null);
            }, 9000);
            window.dispatchEvent(new Event('notifications-updated'));
          }
        })
        .catch(() => {});
    };

    const fetchUnclaimed = () => {
      gamificationApi
        .missions()
        .then((res) => {
          const count =
            typeof res?.unclaimedCount === 'number'
              ? res.unclaimedCount
              : Array.isArray(res?.missions)
                ? res.missions.filter(
                    (m) =>
                      (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) &&
                      m.approvalStatus !== 'pending_admin'
                  ).length
                : 0;
          setUnclaimedMissions(count);
        })
        .catch(() => {});
    };

    syncNotifications();
    fetchUnclaimed();

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncNotifications();
        fetchUnclaimed();
      }
    }, 10000);

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncNotifications();
        fetchUnclaimed();
      }
    };

    const onInstantSync = () => {
      syncNotifications();
      fetchUnclaimed();
    };

    window.addEventListener('missions-updated', onInstantSync);
    window.addEventListener('notifications-sync', onInstantSync);
    window.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('missions-updated', onInstantSync);
      window.removeEventListener('notifications-sync', onInstantSync);
      window.removeEventListener('visibilitychange', onVis);
    };
  }, [user, location.pathname]);

  async function openBell() {
    setOpenNotif((value) => !value);
    ensurePhoneWebPushSubscribed(false);
    if (!openNotif) {
      try {
        const data = await notifApi.list();
        setNotifs(data.notifications || []);
        setUnread(data.unread || 0);
      } catch {
        // Notifications should not block the workspace.
      }
    }
  }

  async function markAll() {
    await notifApi.readAll();
    setUnread(0);
    setNotifs((items) => items.map((item) => ({ ...item, isRead: true })));
  }

  async function handleNotificationClick(notification) {
    try {
      if (!notification.isRead) {
        await notifApi.read(notification.id);
        setUnread((u) => Math.max(0, u - 1));
        setNotifs((items) =>
          items.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
        );
      }
    } catch {}
    setOpenNotif(false);
    setDevicePushBanner(null);
    const targetUrl =
      notification?.meta?.url ||
      (notification?.type?.includes('mission')
        ? '/missions'
        : notification?.type?.includes('order') || notification?.type?.includes('claim')
          ? '/orders'
          : null);
    if (targetUrl) {
      navigate(targetUrl);
    }
  }

  const devicePushFloatingPopup = devicePushBanner && (
    <div
      className="fixed inset-x-0 top-3 z-[100] mx-auto w-[min(26rem,calc(100vw-1.25rem))] animate-bounce"
      style={{ animationIterationCount: 2, animationDuration: '0.65s' }}
    >
      <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/95 p-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-xl ring-1 ring-white/10">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-lg shadow-sm">
            🔔
          </div>
          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => handleNotificationClick(devicePushBanner)}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping" />
                CASHZONE THÔNG BÁO · VỪA XONG
              </span>
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-extrabold text-white line-clamp-1">
              {devicePushBanner.title}
            </div>
            <div className="mt-0.5 text-xs text-slate-300 leading-snug line-clamp-2">
              {devicePushBanner.body}
            </div>
            <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white">
              <span>Mở xem & Nhận thưởng ngay</span>
              <span>&rarr;</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDevicePushBanner(null)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Đóng thông báo"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );

  async function handleEnableOrTestPhoneNotification() {
    try {
      if (!('Notification' in window) || !('PushManager' in window)) {
        alert('Trên iPhone/iPad: bạn cần bấm Chia sẻ -> Thêm vào Màn hình chính, sau đó mở app CashZone từ màn hình chính để bật thông báo đẩy.');
        return;
      }
      if (Notification.permission !== 'granted') {
        const perm = await Notification.requestPermission();
        setNotifPerm(perm);
        if (perm !== 'granted') {
          alert('Vui lòng cho phép quyền Thông báo (Notifications) trong Cài đặt iPhone -> CashZone -> Thông báo để nhận thông báo lên màn hình khóa!');
          return;
        }
      }
      const subOk = await ensurePhoneWebPushSubscribed(false);
      if (!subOk) {
        alert('Không thể đăng ký thiết bị nhận Push. Hãy thử mở lại CashZone từ biểu tượng trên Màn hình chính.');
        return;
      }
      await notifApi.testPhonePush();
      setOpenNotif(false);
    } catch {}
  }

  const notificationPanel = openNotif && (
    <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-float dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <div>
          <div className="font-bold">Thông báo</div>
          <div className="text-xs text-slate-400">{unread} tin chưa đọc</div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleEnableOrTestPhoneNotification}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-black text-white shadow-2xs cursor-pointer"
          >
            {notifPerm === 'granted' ? '📲 Bắn thử lên ĐT' : '🔔 Bật thông báo ĐT'}
          </button>
          {notifs.length > 0 && (
            <button type="button" className="text-xs font-bold text-brand-700 cursor-pointer" onClick={markAll}>
              Đọc tất cả
            </button>
          )}
        </div>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {notifs.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-400">
            Bạn chưa có thông báo mới.
          </div>
        ) : (
          notifs.slice(0, 20).map((notification) => (
            <div
              key={notification.id}
              onClick={() => handleNotificationClick(notification)}
              className={`cursor-pointer border-b border-slate-100 px-4 py-3 text-sm last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60 ${
                notification.isRead ? '' : 'bg-brand-50/70 dark:bg-brand-900/10'
              }`}
            >
              <div className="flex items-start justify-between gap-2 font-semibold text-slate-800 dark:text-slate-100">
                <span>{notification.title}</span>
                {!notification.isRead && (
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-600" />
                )}
              </div>
              <div className="mt-0.5 text-xs leading-relaxed text-slate-500">
                {notification.body}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  const appUpdateModal = appUpdateInfo ? (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-5 shadow-2xl dark:border-emerald-800/50 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
              🚀 BẢN CẬP NHẬT PHẦN MỀM MỚI
            </span>
            <h3 className="mt-2 text-lg font-black text-ink dark:text-white">
              CashZone v{appUpdateInfo.version} đã sẵn sàng!
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Phiên bản hiện tại: v{appUpdateInfo.currentVersion} → Mới nhất: v{appUpdateInfo.version}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(`cz_dismiss_app_update_${appUpdateInfo.version}`, String(Date.now()));
              setAppUpdateInfo(null);
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        {Array.isArray(appUpdateInfo.releaseNotes) && appUpdateInfo.releaseNotes.length > 0 ? (
          <ul className="mt-3 space-y-1.5 rounded-2xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
            {appUpdateInfo.releaseNotes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">✓</span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-4 flex flex-col gap-2">
          <a
            href={appUpdateInfo.playStoreUrl || 'https://play.google.com/store/apps/details?id=vn.cashzone.app'}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500"
          >
            📲 Cập nhật ngay trên CH Play
          </a>
          <a
            href={appUpdateInfo.apkUrl || '/app-releases/CashZone-v2.5.4.apk'}
            download="CashZone-Latest.apk"
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            📦 Tải file APK trực tiếp (v{appUpdateInfo.version})
          </a>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(`cz_dismiss_app_update_${appUpdateInfo.version}`, String(Date.now()));
              setAppUpdateInfo(null);
            }}
            className="mt-1 text-center text-xs font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (appMode) {
    return (
      <div className="min-h-screen bg-cream text-ink dark:bg-[#07110d] dark:text-slate-100">
        {devicePushFloatingPopup}
        <NoelAtmosphere />
        <aside className={`app-sidebar fixed inset-y-0 left-0 z-40 w-[268px] flex-col overflow-y-auto border-r border-white/5 px-4 py-5 text-white ${adminMode ? 'hidden' : 'hidden lg:flex'}`}>
          <Link to="/" className="mb-7 block px-2">
            <Logo size="md" dark />
          </Link>

          <nav className="space-y-5">
            {['Hoàn tiền', 'Khám phá', 'Tài khoản'].map((group) => (
              <div key={group}>
                <div className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-500">
                  {group}
                </div>
                <div className="space-y-1">
                  {MEMBER_NAV.filter((item) => item.group === group && !(inAppMode && item.to === '/app')).map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `sidebar-link flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                          isActive
                            ? 'is-active bg-white/10 text-white'
                            : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                        }`
                      }
                    >
                      <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.07]">
                        {item.icon === 'app_cashzone' ? (
                          <CashZoneAppIcon className="w-6 h-6 rounded-lg" />
                        ) : (
                          <Icon name={item.icon} size={18} />
                        )}
                        {item.to === '/missions' && unclaimedMissions > 0 && (
                          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                            <span className="relative inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white">
                              {unclaimedMissions}
                            </span>
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2 text-sm font-bold">
                          <span>{item.label}</span>
                          {item.to === '/missions' && unclaimedMissions > 0 && (
                            <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white animate-pulse">
                              Nhận thưởng
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-[10px] text-slate-500">{item.hint}</span>
                      </span>
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {isStaff(user) && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[0.18em] text-slate-500">
                Dành cho đội ngũ
              </div>
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `sidebar-link flex items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                    isActive
                      ? 'is-active bg-brand-500/20 text-brand-200'
                      : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                  }`
                }
              >
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500/15">
                  <Icon name="admin" size={18} />
                </span>
                <span>
                  <span className="block text-sm font-bold">Quản trị hệ thống</span>
                  <span className="block text-[10px] text-slate-500">Trung tâm vận hành</span>
                </span>
              </NavLink>
            </div>
          )}

          <div className="mt-auto rounded-[18px] border border-white/10 bg-white/[0.05] p-3">
            <div className="flex items-center gap-3">
              <UserAvatar user={user} size="md" className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold flex items-center gap-1">
                  <span>{user?.name || 'Thành viên CashZone'}</span>
                  <VerifiedBadge size="xs" />
                </div>
                <div className="text-xs font-bold text-brand-300">{formatVnd(user?.balance)}</div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/10 hover:text-white"
                title="Đăng xuất"
              >
                <Icon name="logout" size={18} />
              </button>
            </div>
          </div>
        </aside>

        <div className={`min-h-screen ${adminMode ? '' : 'lg:pl-[268px]'}`}>
          <header className="safe-top-header sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95">
            <div className="flex h-[64px] sm:h-[68px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <Link to="/" className={adminMode ? '' : 'lg:hidden'}>
                <Logo size="sm" />
              </Link>
              <div className="hidden min-w-0 lg:block">
                <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {pageMeta[0]}
                </div>
                <div className="truncate text-xs text-slate-400">{pageMeta[1]}</div>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <div className="mr-2 hidden items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 dark:bg-brand-900/20 dark:text-brand-200 md:flex">
                  <span className="h-2 w-2 rounded-full bg-brand-500" />
                  Đối soát đang hoạt động
                </div>
                <div className="shrink-0">
                  <ThemeSelector />
                </div>
                <Link to="/profile" className="hidden sm:block" title="Hồ sơ">
                  <UserAvatar size="sm" />
                </Link>
                <div className="relative">
                  <button type="button" onClick={openBell} className="icon-button relative" title="Thông báo">
                    <Icon name="bell" size={18} />
                    {unread > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-shopee px-1 text-[9px] font-black text-white dark:border-slate-950">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </button>
                  {notificationPanel}
                </div>
              </div>
            </div>
          </header>

          <main
            className={`app-content min-h-[calc(100dvh-68px)] pb-24 lg:pb-8`}
          >
            <Outlet />
          </main>
        </div>
        {!inAppMode && <PwaInstallModal />}
        <QuickLinkBottomSheet />
        {appUpdateModal}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink dark:bg-[#07110d] dark:text-slate-100">
      {devicePushFloatingPopup}
      <NoelAtmosphere />
      <header className="safe-top-header sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur-xl dark:border-slate-800 dark:bg-[#0a1510]/95">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-1.5 px-3 sm:h-[70px] sm:gap-2.5 sm:px-5">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <Logo size="md" />
          </Link>

          <nav className="hidden items-center gap-0.5 lg:flex min-w-0">
            <NavLink to="/" end className={publicNavClass}>
              Trang chủ
            </NavLink>
            <NavLink to="/missions" className={publicNavClass}>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span>🎯 Nhiệm Vụ</span>
                <span className="rounded bg-amber-400 px-1 py-0.5 text-[9px] font-black text-slate-950 shadow-2xs">+50K</span>
              </span>
            </NavLink>
            {!inAppMode && (
              <NavLink to="/app" className={publicNavClass}>
                <span className="flex items-center gap-1 whitespace-nowrap">
                  <span>📲 Tải App</span>
                  <span className="rounded bg-emerald-500 px-1 py-0.5 text-[9px] font-black text-white shadow-2xs">+5K</span>
                </span>
              </NavLink>
            )}
            <NavLink to="/rewards" className={publicNavClass}>
              🎁 Điểm Danh
            </NavLink>
            <NavLink to="/deals" className={publicNavClass}>
              🔥 Săn Deal 1K
            </NavLink>
            <NavLink to="/guide" className={publicNavClass}>
              Cách dùng
            </NavLink>

            {/* Dropdown Khám Phá gọn gàng chống tràn thanh menu PC */}
            <div className="relative group shrink-0">
              <button
                type="button"
                className="whitespace-nowrap shrink-0 rounded-xl px-2 xl:px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-ink dark:text-slate-300 dark:hover:bg-slate-800 transition inline-flex items-center gap-1 cursor-pointer"
              >
                <span>✨ Khám phá</span>
                <span className="text-[10px] opacity-70">▾</span>
              </button>
              <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute right-0 top-full pt-2 z-50 w-56">
                <div className="rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900 space-y-0.5">
                  <NavLink
                    to="/highlands"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>☕</span>
                    <span>Voucher Highlands Coffee</span>
                  </NavLink>
                  <NavLink
                    to="/vouchers"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>🏷️</span>
                    <span>Kho Mã Giảm Giá</span>
                  </NavLink>
                  <NavLink
                    to="/membership"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>👑</span>
                    <span>Cấp Bậc VIP</span>
                  </NavLink>
                  <NavLink
                    to="/blog"
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>📰</span>
                    <span>Mẹo Mua Sắm &amp; Blog</span>
                  </NavLink>
                </div>
              </div>
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="shrink-0">
              <ThemeSelector />
            </div>
            {user && (
              <div className="relative shrink-0">
                <button type="button" onClick={openBell} className="icon-button relative !h-9 !w-9" title="Thông báo">
                  <Icon name="bell" size={17} />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-shopee px-1 text-[9px] font-black text-white">
                      {unread > 9 ? '9+' : unread}
                    </span>
                  )}
                </button>
                {notificationPanel}
              </div>
            )}
            {user && isStaff(user) && (
              <Link
                to="/admin"
                className="whitespace-nowrap shrink-0 hidden sm:inline-flex items-center gap-1 rounded-xl bg-shopee/15 px-2.5 py-2 text-xs font-black text-shopee border border-shopee/30 hover:bg-shopee/25 dark:bg-shopee/25 dark:text-orange-300 shadow-2xs transition"
              >
                <span>🛡️</span>
                <span>Admin</span>
              </Link>
            )}
            {user ? (
              <Link
                to="/dashboard"
                className="btn-primary whitespace-nowrap shrink-0 !px-2.5 !py-1.5 sm:!px-3 sm:!py-2 text-[11px] sm:text-sm font-black shadow-xs"
              >
                <Icon name="wallet" size={15} />
                <span>Tài khoản</span>
              </Link>
            ) : (
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="whitespace-nowrap hidden sm:inline-flex items-center justify-center rounded-xl px-3 py-2 text-xs sm:text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="btn-primary whitespace-nowrap !px-3 !py-2 text-xs sm:!px-3.5 sm:text-sm font-bold shrink-0 shadow-xs"
                >
                  <span className="sm:hidden">Tài khoản</span>
                  <span className="hidden sm:inline">Tạo tài khoản</span>
                  <Icon name="arrow" size={14} className="hidden sm:block" />
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setOpenPublicMenu((value) => !value)}
              className="icon-button !h-9 !w-9 shrink-0 lg:!hidden"
              aria-label={openPublicMenu ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={openPublicMenu}
            >
              <span className="flex h-4 w-4 flex-col justify-between">
                <span className={`h-0.5 w-full rounded-full bg-current transition ${openPublicMenu ? 'translate-y-[7px] rotate-45' : ''}`} />
                <span className={`h-0.5 w-full rounded-full bg-current transition ${openPublicMenu ? 'opacity-0' : ''}`} />
                <span className={`h-0.5 w-full rounded-full bg-current transition ${openPublicMenu ? '-translate-y-[7px] -rotate-45' : ''}`} />
              </span>
            </button>
          </div>
        </div>

        {openPublicMenu && (
          <div className="border-t border-slate-100 bg-white px-3 py-3 shadow-soft dark:border-slate-800 dark:bg-[#0a1510] lg:hidden max-h-[82vh] overflow-y-auto">
            <nav className="mx-auto grid max-w-7xl gap-1 sm:px-3">
              {user && isStaff(user) && (
                <Link to="/admin" className="flex items-center justify-between rounded-xl bg-shopee/10 px-3 py-2.5 text-sm font-black text-shopee dark:bg-shopee/20 dark:text-orange-300">
                  <span>🛡️ Trung Tâm Quản Trị Admin</span>
                  <span className="text-xs">&rarr;</span>
                </Link>
              )}
              {user && (
                <Link to="/dashboard" className="flex items-center justify-between rounded-xl bg-brand-50 dark:bg-brand-950/50 px-3 py-2.5 text-sm font-black text-brand-800 dark:text-brand-200">
                  <span>👤 Tài Khoản &amp; Ví Hoàn Tiền ({formatVnd(user?.balance)})</span>
                  <span className="text-xs">&rarr;</span>
                </Link>
              )}
              <Link to="/" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                🏠 Trang chủ
              </Link>
              <Link to="/missions" className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 dark:text-slate-200">
                <span>🎯 Nhiệm Vụ Săn Thưởng</span>
                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">HOT +50K</span>
              </Link>
              {!inAppMode && (
                <Link to="/app" className="flex items-center justify-between rounded-xl bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
                  <div className="flex items-center gap-2.5">
                    <CashZoneAppIcon className="w-6 h-6 rounded-lg shadow-xs" />
                    <span>Tải App CashZone (+5K)</span>
                  </div>
                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] text-white">MỚI</span>
                </Link>
              )}
              <Link to="/rewards" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                🎁 Điểm Danh 7 Ngày &amp; Đua Top
              </Link>
              <Link to="/highlands" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                ☕ Voucher Highlands Coffee
              </Link>
              <Link to="/vouchers" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                🏷️ Mã giảm giá đa sàn
              </Link>
              <Link to="/deals" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                🔥 Săn Deal 1K
              </Link>
              <Link to="/guide" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                📖 Hướng dẫn hoàn tiền &amp; Cài App
              </Link>
              <Link to="/blog" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                📰 Mẹo mua sắm &amp; Blog
              </Link>
              {user ? (
                <Link to="/profile" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25">
                  ⚙️ Hồ sơ cá nhân
                </Link>
              ) : (
                <Link to="/login" className="rounded-xl px-3 py-2 text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25 sm:hidden">
                  🔑 Đăng nhập
                </Link>
              )}
              <button
                type="button"
                onClick={toggle}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-brand-900/25 sm:hidden"
              >
                <Icon name={dark ? 'sun' : 'moon'} size={17} />
                {dark ? 'Dùng giao diện sáng' : 'Dùng giao diện tối'}
              </button>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1 pb-28 lg:pb-0">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200/70 bg-[#10211a] text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-8 md:grid-cols-[1.5fr_1fr_1fr]">
            <div>
              <div className="mb-4 inline-flex">
                <Logo size="lg" dark />
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-400">
                Nền tảng hoàn tiền tiếp thị liên kết độc lập. Tạo link hoàn tiền mua sắm đa sàn, theo dõi đơn và rút tiền về tài khoản của bạn.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-300">
                <span className="h-2 w-2 rounded-full bg-brand-400" />
                Link hoàn tiền → Đơn hợp lệ → Cộng số dư
              </div>
            </div>
            <div>
              <div className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500">
                Khám phá
              </div>
              <ul className="space-y-2 text-sm text-slate-300">
                <li><Link to="/guide" className="hover:text-brand-300">Cách nhận hoàn tiền</Link></li>
                <li><Link to="/vouchers" className="hover:text-brand-300">Mã giảm giá</Link></li>
                <li><Link to="/deals" className="hover:text-brand-300">Săn Deal 1K</Link></li>
                <li><Link to="/blog" className="hover:text-brand-300">Mẹo mua sắm</Link></li>
                <li><Link to="/about" className="hover:text-brand-300">Về chúng tôi (Đính chính thương hiệu)</Link></li>
                <li><Link to="/terms" className="hover:text-brand-300">Điều khoản sử dụng</Link></li>
                <li><Link to="/privacy" className="hover:text-brand-300">Chính sách bảo mật</Link></li>
                <li><Link to="/payment-policy" className="hover:text-brand-300">Chính sách thanh toán</Link></li>
                <li><Link to="/shipping-policy" className="hover:text-brand-300">Chính sách giao nhận</Link></li>
                <li><Link to="/return-policy" className="hover:text-brand-300">Chính sách bảo hành, đổi trả</Link></li>
              </ul>
            </div>
            <div>
              <div className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-slate-500">
                Hỗ trợ khách hàng 24/7
              </div>
              <ul className="space-y-2 text-sm text-slate-300">
                <li>
                  <a href="https://t.me/your_admin" target="_blank" rel="noreferrer" className="hover:text-brand-300 flex items-center gap-2">
                    <span>✈️ Telegram Admin:</span>
                    <span className="font-bold text-white">@your_admin</span>
                  </a>
                </li>
                <li>
                  <a href="https://zalo.me/0901234567" target="_blank" rel="noreferrer" className="hover:text-brand-300 flex items-center gap-2">
                    <span>💬 Zalo hỗ trợ nhanh:</span>
                    <span className="font-bold text-white underline">Nhắn Zalo Admin</span>
                  </a>
                </li>
                <li>
                  <a href="https://fb.com/your.fanpage" target="_blank" rel="noreferrer" className="hover:text-brand-300 flex items-center gap-2">
                    <span>🌐 Facebook Admin:</span>
                    <span className="font-bold text-white">@your.fanpage</span>
                  </a>
                </li>
                <li>
                  <a href="mailto:hotro@cashzone.vn" className="hover:text-brand-300 flex items-center gap-2">
                    <span>✉️ Email:</span>
                    <span className="font-semibold text-slate-300">hotro@cashzone.vn</span>
                  </a>
                </li>
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Đội ngũ hỗ trợ kiểm tra đơn và tài khoản 24/7.
              </p>
            </div>
          </div>
          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-[11px] leading-relaxed text-slate-400 space-y-1.5">
            <p className="font-bold text-slate-300">
              ⚠️ Tuyên bố miễn trừ trách nhiệm thương hiệu (Independent Publisher &amp; Trademark Disclaimer):
            </p>
            <p>
              <strong>CashZone.vn</strong> là nền tảng hoàn tiền và chia sẻ ưu đãi độc lập dành cho người tiêu dùng, hoạt động theo mô hình Đối tác Tiếp thị Liên kết (Independent Affiliate Publisher). CashZone.vn <strong>KHÔNG thuộc sở hữu, không được vận hành, không có quan hệ đại diện hay liên kết thương hiệu trực tiếp</strong> với Sộp Pe, SEA Group hay bất kỳ sàn thương mại điện tử nào được người dùng dán liên kết. Mọi nhãn hiệu, tên thương mại (nếu được nhắc tới trong nội dung hướng dẫn của người dùng) đều thuộc quyền sở hữu của chủ sở hữu tương ứng. Chúng tôi không bao giờ yêu cầu mật khẩu hay thông tin đăng nhập tài khoản sàn TMĐT của người dùng.
            </p>
            <p className="text-slate-500">
              <em>Disclaimer: CashZone.vn is an independent consumer cashback and affiliate publisher platform. We are NOT affiliated with, endorsed by, sponsored by, or operated by Sộp Pe, SEA Group, or any third-party e-commerce marketplace. All product links are processed strictly via public affiliate programs. We never request or store marketplace login credentials.</em>
            </p>
          </div>
          <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} cashzone.vn — Independent Affiliate Cashback Platform</span>
            <span>Cashback được ghi nhận sau khi mạng lưới tiếp thị liên kết đối soát.</span>
          </div>
        </div>
      </footer>
      {!inAppMode && <PwaInstallModal />}
      <QuickLinkBottomSheet />
      <BackToTop />
      <SocialProofToast />
      <GuestStickyCta />
      {appUpdateModal}
    </div>
  );
}
