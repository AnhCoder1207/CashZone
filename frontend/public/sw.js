/* CashZone OS Push Notification Service Worker (Không cache HTML/JS để tránh màn trắng) */
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Nhận tín hiệu Web Push (VAPID) trực tiếp từ Server ngay cả khi tắt màn hình / đóng App
self.addEventListener('push', (event) => {
  let payload = {
    title: 'CashZone',
    body: 'Bạn có cập nhật mới về đơn hàng / nhiệm vụ nhận thưởng.',
    icon: '/icon-192-v2026.png?v=20261114',
    badge: '/icon-192-v2026.png?v=20261114',
    url: '/missions',
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/icon-192-v2026.png?v=20261114',
      badge: payload.badge || '/icon-192-v2026.png?v=20261114',
      vibrate: [200, 100, 200, 100, 250],
      tag: payload.tag || 'cashzone-' + (payload.type || 'general'),
      renotify: true,
      data: { url: payload.url || '/missions' },
    })
  );
});

// Nhận tín hiệu hiển thị thông báo hệ thống điện thoại từ trang web/app đang mở
self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'SHOW_PHONE_NOTIFICATION') {
    self.registration.showNotification(data.title || 'CashZone', {
      body: data.body || '',
      icon: '/icon-192-v2026.png?v=20261114',
      badge: '/icon-192-v2026.png?v=20261114',
      vibrate: [200, 100, 200],
      tag: data.tag || 'cz-sys-' + Date.now(),
      renotify: true,
      data: { url: data.url || '/missions' },
    });
  }
});

// Khi người dùng bấm vào thông báo trên thanh trạng thái điện thoại -> Mở thẳng trang đích
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/missions';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => {});
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
