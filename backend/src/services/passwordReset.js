import crypto from 'crypto';
import { one, run, sqlNow, withTransaction } from '../db/schema.js';
import { hashPassword } from '../utils/auth.js';
import { sendPasswordResetEmail, isEmailConfigured } from './email.js';
import { getSetting } from '../db/schema.js';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function siteBase() {
  return (
    process.env.SITE_URL ||
    getSetting('site_url', '') ||
    process.env.PUBLIC_URL ||
    'http://localhost:5173'
  ).replace(/\/$/, '');
}

/**
 * Tạo token + gửi email. Luôn trả message chung (không lộ email tồn tại).
 */
export async function requestPasswordReset(email) {
  const startedAt = Date.now();
  const finish = async (result) => {
    if (process.env.NODE_ENV === 'production') {
      const minimumMs = 250 + crypto.randomInt(0, 101);
      const remaining = minimumMs - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
    }
    return result;
  };
  const emailNorm = String(email || '')
    .toLowerCase()
    .trim();
  const generic = {
    success: true,
    message:
      'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu.',
    emailConfigured: isEmailConfigured(),
  };

  if (!emailNorm) return finish(generic);

  const user = await one('SELECT * FROM users WHERE email = ?', [emailNorm]);
  if (!user || user.status === 'banned') {
    return finish(generic);
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  // vô hiệu token cũ
  await run(
    `UPDATE password_resets SET used_at = ${sqlNow()}
     WHERE user_id = ? AND used_at IS NULL`,
    [user.id]
  );

  await run(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES (?, ?, ?)`,
    [user.id, tokenHash, expiresAt]
  );

  const resetUrl = `${siteBase()}/reset-password?token=${rawToken}`;

  const delivery = sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl,
  });
  if (process.env.NODE_ENV === 'production') {
    void delivery.catch((e) => {
      console.error('[password-reset] email fail', e.message);
    });
    return finish(generic);
  }

  try {
    const sent = await delivery;
    if (
      process.env.EMAIL_DEV_LOG === '1' &&
      process.env.NODE_ENV !== 'production'
    ) {
      console.log('[password-reset]', user.email, resetUrl, sent);
    }
  } catch (e) {
    console.error('[password-reset] email fail', e.message);
    // Vẫn trả generic — có thể admin xem log
  }

  // Dev helper: trả link khi EMAIL_DEV_LOG (chỉ non-prod)
  if (
    process.env.EMAIL_DEV_LOG === '1' &&
    process.env.NODE_ENV !== 'production'
  ) {
    return { ...generic, devResetUrl: resetUrl, emailConfigured: isEmailConfigured() };
  }

  return finish(generic);
}

export async function resetPasswordWithToken(token, newPassword) {
  if (!token || typeof token !== 'string') {
    throw new Error('Token không hợp lệ');
  }
  if (
    typeof newPassword !== 'string' ||
    newPassword.length < 8 ||
    newPassword.length > 72 ||
    Buffer.byteLength(newPassword, 'utf8') > 72
  ) {
    throw new Error('Mật khẩu phải từ 8 đến 72 byte');
  }

  const tokenHash = hashToken(token);
  const row = await one(
    `SELECT * FROM password_resets
     WHERE token_hash = ? AND used_at IS NULL
     LIMIT 1`,
    [tokenHash]
  );
  if (!row) throw new Error('Link đặt lại không hợp lệ hoặc đã dùng');

  const exp = new Date(row.expires_at).getTime();
  if (!Number.isFinite(exp) || Date.now() > exp) {
    throw new Error('Link đặt lại đã hết hạn. Yêu cầu lại.');
  }

  const user = await one('SELECT * FROM users WHERE id = ?', [row.user_id]);
  if (!user) throw new Error('Tài khoản không tồn tại');

  const passwordHash = hashPassword(newPassword);
  await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE password_resets SET used_at = ${sqlNow()}
       WHERE id = ? AND used_at IS NULL`,
      [row.id]
    );
    if (claimed.changes !== 1) {
      throw new Error('Link đặt lại đã được sử dụng');
    }
    await tx.run(
      `UPDATE users
       SET password_hash = ?, auth_version = COALESCE(auth_version, 0) + 1
       WHERE id = ?`,
      [passwordHash, user.id]
    );
    await tx.run(
      `UPDATE password_resets SET used_at = ${sqlNow()}
       WHERE user_id = ? AND used_at IS NULL`,
      [user.id]
    );
  });

  return { success: true, message: 'Đổi mật khẩu thành công. Hãy đăng nhập.' };
}
