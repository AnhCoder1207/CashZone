// Thông báo lên màn hình điện thoại: ứng dụng Android/iOS, PWA và trình duyệt.
import { notifApi } from './api';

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

export async function fireSystemPhoneNotification({ id, title, body, url = '/missions' }) {
  if (typeof window === 'undefined') return false;
  let fired = false;

  // 1. Native Android APK Bridge (nếu có)
  try {
    if (window.CashZoneNativeNotify?.postNotification) {
      window.CashZoneNativeNotify.postNotification(
        title || 'CashZone',
        body || '',
        url || '/missions'
      );
      fired = true;
    }
  } catch {}

  // 2. ServiceWorker Registration showNotification (Chuẩn bắt buộc cho Điện thoại Android & iOS PWA)
  try {
    if ('serviceWorker' in navigator && Boolean(window.Notification) && Notification.permission === 'granted') {
      let reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (!reg) {
        reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      }
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title || 'CashZone', {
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
          title: title || 'CashZone',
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
      if (Boolean(window.Notification) && Notification.permission === 'granted') {
        new Notification(title || 'CashZone', {
          body: body || '',
          icon: '/icon-192-v2026.png',
        });
        fired = true;
      }
    } catch {}
  }

  return fired;
}

export async function ensureNativeFcmSubscribed() {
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
          title: notif?.title || 'CashZone',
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

export async function ensurePhoneWebPushSubscribed(sendTest = false) {
  if (typeof window === 'undefined') return false;
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.Notification) {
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
