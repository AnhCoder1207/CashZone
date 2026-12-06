import { one, many, run } from '../db/schema.js';

export async function createNotification({
  userId = null,
  roleTarget = null,
  type,
  title,
  body,
  meta = null,
}) {
  const info = await run(
    `INSERT INTO notifications (user_id, role_target, type, title, body, meta)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      roleTarget,
      type,
      title,
      body,
      meta ? JSON.stringify(meta) : null,
    ]
  );

  if (userId) {
    import('./pushNotifications.js')
      .then(({ sendPushToUser }) =>
        sendPushToUser(userId, { type, title, body, meta })
      )
      .catch(() => {});
    try {
      const u = await one(
        'SELECT zalo_id, telegram_id, telegram_muted FROM users WHERE id = ?',
        [userId]
      );
      const msg = `${title}\n${body || ''}`.trim();
      if (u?.zalo_id) {
        import('./zcaPersonal.js')
          .then(async ({ isZcaOnline, sendZcaText }) => {
            if (isZcaOnline()) {
              return sendZcaText(u.zalo_id, msg);
            }
            const { sendZaloText } = await import('./zalo.js');
            return sendZaloText(u.zalo_id, msg);
          })
          .catch(() => {});
      }
      if (u?.telegram_id && !Number(u?.telegram_muted)) {
        import('./telegram.js')
          .then(({ sendTelegramTo }) => sendTelegramTo(u.telegram_id, msg))
          .catch(() => {});
      }
    } catch {
      /* ignore */
    }
  }

  return info.lastInsertRowid;
}

export async function listNotifications(user, { limit = 50 } = {}) {
  if (['admin', 'super_admin'].includes(user.role)) {
    return many(
      `SELECT n.*,
        CASE
          WHEN n.user_id = ? THEN n.is_read
          WHEN nr.user_id IS NOT NULL THEN 1
          ELSE 0
        END AS viewer_is_read
       FROM notifications n
       LEFT JOIN notification_reads nr
         ON nr.notification_id = n.id AND nr.user_id = ?
       WHERE n.user_id = ? OR n.role_target = 'admin' OR n.role_target = 'all'
       ORDER BY n.created_at DESC LIMIT ?`,
      [user.id, user.id, user.id, limit]
    );
  }
  return many(
    `SELECT n.*,
      CASE
        WHEN n.user_id = ? THEN n.is_read
        WHEN nr.user_id IS NOT NULL THEN 1
        ELSE 0
      END AS viewer_is_read
     FROM notifications n
     LEFT JOIN notification_reads nr
       ON nr.notification_id = n.id AND nr.user_id = ?
     WHERE n.user_id = ? OR n.role_target = 'all'
     ORDER BY n.created_at DESC LIMIT ?`,
    [user.id, user.id, user.id, limit]
  );
}

export async function markRead(user, id) {
  const notification = await one(
    'SELECT id, user_id, role_target FROM notifications WHERE id = ?',
    [id]
  );
  if (!notification) return false;
  if (Number(notification.user_id) === Number(user.id)) {
    await run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [
      id,
      user.id,
    ]);
    return true;
  }
  const mayReadBroadcast =
    notification.role_target === 'all' ||
    (notification.role_target === 'admin' &&
      ['admin', 'super_admin'].includes(user.role));
  if (!mayReadBroadcast) return false;
  await run(
    `INSERT INTO notification_reads (notification_id, user_id)
     VALUES (?, ?)
     ON CONFLICT(notification_id, user_id) DO NOTHING`,
    [id, user.id]
  );
  return true;
}

export async function markAllRead(user) {
  await run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [
    user.id,
  ]);
  const canReadAdmin = ['admin', 'super_admin'].includes(user.role) ? 1 : 0;
  await run(
    `INSERT INTO notification_reads (notification_id, user_id)
     SELECT id, ? FROM notifications
     WHERE role_target = 'all' OR (? = 1 AND role_target = 'admin')
     ON CONFLICT(notification_id, user_id) DO NOTHING`,
    [user.id, canReadAdmin]
  );
}
