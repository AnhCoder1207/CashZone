import fs from 'node:fs';
import path from 'node:path';
import * as webpush from 'web-push';
import { one, getSetting, setSetting, many, run, sqlNow } from '../db/schema.js';

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';
const MAX_BATCH_SIZE = 100;

let vapidConfigured = false;
let cachedVapidPublicKey = '';
let firebaseMessagingPromise = null;

async function getFirebaseMessaging() {
  if (firebaseMessagingPromise) return firebaseMessagingPromise;
  firebaseMessagingPromise = (async () => {
    try {
      const credPath =
        process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
        path.resolve(process.cwd(), 'firebase-service-account.json');
      let serviceAccount = null;
      if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
        serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
      } else if (fs.existsSync(credPath)) {
        serviceAccount = JSON.parse(fs.readFileSync(credPath, 'utf8'));
      }
      if (!serviceAccount) return null;
      const adminMod = await import('firebase-admin');
      const admin = adminMod.default || adminMod;
      if (!admin.apps?.length) {
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      }
      return admin.messaging();
    } catch {
      return null;
    }
  })();
  return firebaseMessagingPromise;
}

export async function ensureVapidKeys() {
  if (vapidConfigured && cachedVapidPublicKey) return cachedVapidPublicKey;
  try {
    const pubRow = await one('SELECT value FROM settings WHERE key = ?', ['vapid_public_key']).catch(() => null);
    const privRow = await one('SELECT value FROM settings WHERE key = ?', ['vapid_private_key']).catch(() => null);
    let pub = process.env.VAPID_PUBLIC_KEY || pubRow?.value || (await getSetting('vapid_public_key', ''));
    let priv = process.env.VAPID_PRIVATE_KEY || privRow?.value || (await getSetting('vapid_private_key', ''));
    if (!pub || !priv) {
      const generated = webpush.generateVAPIDKeys();
      pub = generated.publicKey;
      priv = generated.privateKey;
      await setSetting('vapid_public_key', pub).catch(() => {});
      await setSetting('vapid_private_key', priv).catch(() => {});
    }
    webpush.setVapidDetails('mailto:hotro@cashzone.vn', pub, priv);
    cachedVapidPublicKey = pub;
    vapidConfigured = true;
    return pub;
  } catch (err) {
    console.warn('[WebPush VAPID init error]:', err?.message);
    return '';
  }
}

export function isExpoPushToken(value) {
  return /^(?:ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,200}\]$/.test(
    String(value || '')
  );
}

export function isWebPushSubscriptionString(value) {
  if (typeof value !== 'string' || !value.startsWith('{')) return false;
  try {
    const parsed = JSON.parse(value);
    return Boolean(parsed?.endpoint && parsed?.keys?.p256dh && parsed?.keys?.auth);
  } catch {
    return false;
  }
}

export async function registerWebPushSubscription(userId, { subscription, deviceName }) {
  const subObj = typeof subscription === 'string' ? JSON.parse(subscription) : subscription;
  if (!subObj?.endpoint || !subObj?.keys?.p256dh || !subObj?.keys?.auth) {
    const error = new Error('Web Push Subscription không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const tokenStr = JSON.stringify({
    endpoint: subObj.endpoint,
    keys: {
      p256dh: subObj.keys.p256dh,
      auth: subObj.keys.auth,
    },
  });
  const safeDeviceName = String(deviceName || 'Phone WebPush')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 120);

  await run(
    `INSERT INTO push_tokens
      (user_id, token, platform, device_name, active, last_seen_at)
     VALUES (?, ?, 'webpush', ?, 1, ${sqlNow()})
     ON CONFLICT(token) DO UPDATE SET
       user_id = excluded.user_id,
       platform = 'webpush',
       device_name = excluded.device_name,
       active = 1,
       last_seen_at = ${sqlNow()}`,
    [userId, tokenStr, safeDeviceName]
  );
  return { registered: true };
}

export async function registerPushToken(userId, { token, platform, deviceName }) {
  const isFcm = platform === 'fcm' || platform === 'android-fcm';
  if (isFcm) {
    if (typeof token !== 'string' || token.trim().length < 20 || token.length > 4096) {
      const error = new Error('FCM token không hợp lệ');
      error.statusCode = 400;
      throw error;
    }
  } else if (!isExpoPushToken(token)) {
    const error = new Error('Push token không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  if (!['android', 'ios', 'fcm', 'android-fcm'].includes(platform)) {
    const error = new Error('Nền tảng thiết bị không hợp lệ');
    error.statusCode = 400;
    throw error;
  }
  const safeDeviceName = String(deviceName || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 120);
  await run(
    `INSERT INTO push_tokens
      (user_id, token, platform, device_name, active, last_seen_at)
     VALUES (?, ?, ?, ?, 1, ${sqlNow()})
     ON CONFLICT(token) DO UPDATE SET
       user_id = excluded.user_id,
       platform = excluded.platform,
       device_name = excluded.device_name,
       active = 1,
       last_seen_at = ${sqlNow()}`,
    [userId, token, platform, safeDeviceName || null]
  );
}

export async function unregisterPushToken(userId, token) {
  if (!isExpoPushToken(token)) return false;
  const result = await run(
    `UPDATE push_tokens SET active = 0, last_seen_at = ${sqlNow()}
     WHERE user_id = ? AND token = ?`,
    [userId, token]
  );
  return result.changes > 0;
}

function resolveTargetUrl(notification) {
  return typeof notification?.meta?.url === 'string'
    ? notification.meta.url
    : notification?.type?.includes('mission')
      ? '/missions'
      : notification?.type?.includes('withdraw')
        ? '/wallet'
        : notification?.type?.includes('order') || notification?.type?.includes('claim')
          ? '/orders'
          : '/dashboard';
}

function messageFor(token, notification) {
  const url = resolveTargetUrl(notification);
  return {
    to: token,
    title: String(notification.title || 'CashZone').slice(0, 100),
    body: String(notification.body || '').slice(0, 240),
    sound: 'default',
    priority: 'high',
    channelId: 'orders',
    data: { url },
  };
}

export async function sendPushToUser(userId, notification) {
  const tokens = await many(
    `SELECT token, platform FROM push_tokens
     WHERE user_id = ? AND active = 1
     ORDER BY last_seen_at DESC`,
    [userId]
  );
  let sent = 0;

  // 1. Gửi Web Push (VAPID) lên Thanh Trạng Thái / Màn Hình Khóa Điện Thoại (Android / iOS PWA / Browser)
  const webPushRows = tokens.filter(
    (r) => r.platform === 'webpush' || isWebPushSubscriptionString(r.token)
  );
  if (webPushRows.length > 0) {
    const pubKey = await ensureVapidKeys();
    if (pubKey) {
      const payloadStr = JSON.stringify({
        title: String(notification.title || 'CashZone').slice(0, 100),
        body: String(notification.body || '').slice(0, 240),
        icon: '/icon-192-v2026.png?v=20261114',
        badge: '/icon-192-v2026.png?v=20261114',
        url: resolveTargetUrl(notification),
        type: notification.type || 'general',
        timestamp: Date.now(),
      });
      for (const row of webPushRows) {
        try {
          const sub = JSON.parse(row.token);
          await webpush.sendNotification(sub, payloadStr, {
            TTL: 86400,
            headers: { Urgency: 'high' },
          });
          sent += 1;
        } catch (err) {
          if (err?.statusCode === 400 || err?.statusCode === 401 || err?.statusCode === 403 || err?.statusCode === 404 || err?.statusCode === 410) {
            await run('UPDATE push_tokens SET active = 0 WHERE token = ?', [row.token]).catch(() => {});
          }
        }
      }
    }
  }

  // 1.5. Gửi Firebase Cloud Messaging (FCM) cho App CH Play Android / iOS Native (nổ màn hình khóa kể cả khi tắt app)
  const fcmTokens = [
    ...new Set(
      tokens
        .filter((r) => r.platform === 'fcm' || r.platform === 'android-fcm')
        .map((r) => r.token)
        .filter(Boolean)
    ),
  ];
  if (fcmTokens.length > 0) {
    const messaging = await getFirebaseMessaging();
    if (messaging) {
      const targetUrl = resolveTargetUrl(notification);
      for (const fcmToken of fcmTokens) {
        try {
          await messaging.send({
            token: fcmToken,
            notification: {
              title: String(notification.title || 'CashZone Thông Báo').slice(0, 100),
              body: String(notification.body || '').slice(0, 240),
            },
            data: {
              url: targetUrl,
              type: String(notification.type || 'general'),
            },
            android: {
              priority: 'high',
              notification: {
                channelId: 'cashzone_alerts_high',
                visibility: 'public',
                priority: 'max',
                defaultSound: true,
                defaultVibrateTimings: true,
              },
            },
            apns: {
              headers: { 'apns-priority': '10' },
              payload: {
                aps: { sound: 'default', badge: 1 },
              },
            },
          });
          sent += 1;
        } catch (err) {
          const code = err?.code || '';
          if (
            code.includes('registration-token-not-registered') ||
            code.includes('invalid-registration-token')
          ) {
            await run('UPDATE push_tokens SET active = 0 WHERE token = ?', [fcmToken]).catch(() => {});
          }
        }
      }
    }
  }

  // 2. Gửi Expo Push nếu có thiết bị Expo
  if (process.env.EXPO_PUSH_ENABLED !== 'false') {
    const valid = [...new Set(tokens.map((row) => row.token).filter(isExpoPushToken))];
    for (let offset = 0; offset < valid.length; offset += MAX_BATCH_SIZE) {
      const batch = valid.slice(offset, offset + MAX_BATCH_SIZE);
      const response = await fetch(EXPO_PUSH_ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
          ...(process.env.EXPO_ACCESS_TOKEN
            ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify(batch.map((token) => messageFor(token, notification))),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        throw new Error(`Expo Push HTTP ${response.status}`);
      }
      const payload = await response.json();
      const tickets = Array.isArray(payload?.data) ? payload.data : [];
      for (let index = 0; index < tickets.length; index += 1) {
        const ticket = tickets[index];
        const token = batch[index];
        if (
          token &&
          ticket?.status === 'error' &&
          ticket?.details?.error === 'DeviceNotRegistered'
        ) {
          await run('UPDATE push_tokens SET active = 0 WHERE token = ?', [token]);
        } else if (ticket?.status === 'ok') {
          sent += 1;
        }
      }
    }
  }

  return { sent };
}
