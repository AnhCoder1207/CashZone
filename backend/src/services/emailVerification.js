import crypto from 'node:crypto';

import {
  isPostgres,
  one,
  run,
  sqlNow,
  sqlNowMinusSeconds,
  withTransaction,
} from '../db/schema.js';
import {
  signEmailVerificationToken,
  verifyEmailVerificationToken,
  signEmailMagicLink,
  verifyEmailMagicLink,
} from '../utils/auth.js';
import { sendEmailVerificationCode, getSiteUrl } from './email.js';

export { verifyEmailMagicLink };

const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;

export class EmailVerificationError extends Error {
  constructor(message, { statusCode = 400, code = 'EMAIL_VERIFICATION_ERROR' } = {}) {
    super(message);
    this.name = 'EmailVerificationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function ttlMinutes() {
  const value = Number.parseInt(
    process.env.EMAIL_VERIFICATION_TTL_MINUTES || '10',
    10
  );
  return Math.min(30, Math.max(5, Number.isFinite(value) ? value : 10));
}

function verificationSecret() {
  return (
    process.env.EMAIL_VERIFICATION_SECRET ||
    process.env.JWT_SECRET ||
    'email-verification-dev-secret'
  );
}

function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function hashCode(userId, code) {
  return crypto
    .createHmac('sha256', verificationSecret())
    .update(`${userId}:${code}`)
    .digest('hex');
}

function equalHash(left, right) {
  const a = Buffer.from(String(left || ''), 'hex');
  const b = Buffer.from(String(right || ''), 'hex');
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function maskEmail(email) {
  const [local = '', domain = ''] = String(email || '').split('@');
  if (!local || !domain) return '';
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.min(6, Math.max(3, local.length - visible.length)))}@${domain}`;
}

function timestampMillis(value) {
  if (value instanceof Date) return value.getTime();
  const raw = String(value || '').trim();
  const sqliteUtc =
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
      ? `${raw.replace(' ', 'T')}Z`
      : raw;
  return new Date(sqliteUtc).getTime();
}

function secondsSince(value) {
  const timestamp = timestampMillis(value);
  if (!Number.isFinite(timestamp)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
}

function expiresAtIso() {
  return new Date(Date.now() + ttlMinutes() * 60_000).toISOString();
}

async function resolveChallenge(challengeToken) {
  if (typeof challengeToken !== 'string' || challengeToken.length > 4096) {
    throw new EmailVerificationError('Phiên xác minh email không hợp lệ');
  }
  let payload;
  try {
    payload = verifyEmailVerificationToken(challengeToken);
  } catch {
    throw new EmailVerificationError(
      'Phiên xác minh đã hết hạn. Vui lòng đăng nhập lại để nhận mã mới.',
      { statusCode: 401, code: 'VERIFICATION_SESSION_EXPIRED' }
    );
  }
  const user = await one('SELECT * FROM users WHERE id = ?', [payload.id]);
  if (
    !user ||
    Number(payload.ver || 0) !== Number(user.auth_version || 0)
  ) {
    throw new EmailVerificationError(
      'Phiên xác minh đã hết hạn. Vui lòng đăng nhập lại.',
      { statusCode: 401, code: 'VERIFICATION_SESSION_EXPIRED' }
    );
  }
  if (user.status === 'banned') {
    throw new EmailVerificationError('Tài khoản đã bị khóa', {
      statusCode: 403,
      code: 'ACCOUNT_BANNED',
    });
  }
  return user;
}

function publicChallenge(user, extra = {}) {
  return {
    verificationRequired: !user.email_verified_at,
    verificationToken: signEmailVerificationToken(user),
    maskedEmail: maskEmail(user.email),
    emailVerified: Boolean(user.email_verified_at),
    expiresInMinutes: ttlMinutes(),
    ...extra,
  };
}

export async function beginEmailVerification(user, { force = false } = {}) {
  if (!user?.id) {
    throw new EmailVerificationError('Tài khoản không tồn tại', {
      statusCode: 404,
      code: 'ACCOUNT_NOT_FOUND',
    });
  }
  if (user.email_verified_at) {
    return publicChallenge(user, { emailSent: false });
  }

  const issuance = await withTransaction(async (tx) => {
    if (isPostgres) {
      await tx.one(
        'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
        [`email-verification:${user.id}`]
      );
    }

    const latest = await tx.one(
      `SELECT * FROM email_verification_codes
       WHERE user_id = ? AND used_at IS NULL
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [user.id]
    );
    const elapsed = latest ? secondsSince(latest.created_at) : Infinity;
    if (!force && latest && elapsed < RESEND_COOLDOWN_SECONDS) {
      return {
        skipped: true,
        retryAfter: RESEND_COOLDOWN_SECONDS - elapsed,
        codeExpiresAt: latest.expires_at,
      };
    }

    const hourly = await tx.one(
      `SELECT COUNT(*) AS c FROM email_verification_codes
       WHERE user_id = ? AND created_at >= ${sqlNowMinusSeconds(3600)}`,
      [user.id]
    );
    if (Number(hourly?.c || 0) >= MAX_SENDS_PER_HOUR) {
      throw new EmailVerificationError(
        'Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau 1 giờ.',
        { statusCode: 429, code: 'EMAIL_SEND_LIMIT' }
      );
    }

    const code = generateCode();
    const expiry = expiresAtIso();
    await tx.run(
      `UPDATE email_verification_codes
       SET used_at = ${sqlNow()}
       WHERE user_id = ? AND used_at IS NULL`,
      [user.id]
    );
    const inserted = await tx.run(
      `INSERT INTO email_verification_codes
       (user_id, code_hash, expires_at)
       VALUES (?, ?, ?)`,
      [user.id, hashCode(user.id, code), expiry]
    );
    return {
      skipped: false,
      id: inserted.lastInsertRowid,
      code,
      codeExpiresAt: expiry,
    };
  });

  if (issuance.skipped) {
    return publicChallenge(user, {
      emailSent: false,
      alreadySent: true,
      retryAfter: issuance.retryAfter,
      codeExpiresAt: issuance.codeExpiresAt,
    });
  }

  try {
    // Tạo magic link (không có TTL trên DB, JWT tự expire 24h)
    const magicToken = signEmailMagicLink(user);
    const siteUrl = getSiteUrl().replace(/\/$/, '');
    const magicLink = `${siteUrl}/api/auth/verify-email-link?token=${encodeURIComponent(magicToken)}`;

    const sent = await sendEmailVerificationCode({
      to: user.email,
      name: user.name,
      code: issuance.code,
      expiresMinutes: ttlMinutes(),
      magicLink,
    });
    if (!sent?.ok) throw new Error(sent?.reason || 'Email provider unavailable');
    return publicChallenge(user, {
      emailSent: true,
      retryAfter: RESEND_COOLDOWN_SECONDS,
      codeExpiresAt: issuance.codeExpiresAt,
    });
  } catch (error) {
    await run(
      'DELETE FROM email_verification_codes WHERE id = ? AND used_at IS NULL',
      [issuance.id]
    ).catch(() => {});
    console.error('[email-verification] send failed', error.message);
    return publicChallenge(user, {
      emailSent: false,
      retryAfter: 0,
      codeExpiresAt: null,
      emailError:
        'Chưa gửi được mã xác minh. Vui lòng kiểm tra cấu hình email hoặc bấm gửi lại.',
    });
  }
}

export async function resendEmailVerification(challengeToken) {
  const user = await resolveChallenge(challengeToken);
  return beginEmailVerification(user);
}

export async function emailVerificationStatus(challengeToken) {
  const user = await resolveChallenge(challengeToken);
  const latest = await one(
    `SELECT expires_at, created_at FROM email_verification_codes
     WHERE user_id = ? AND used_at IS NULL
     ORDER BY created_at DESC, id DESC LIMIT 1`,
    [user.id]
  );
  const elapsed = latest ? secondsSince(latest.created_at) : Infinity;
  return publicChallenge(user, {
    codeExpiresAt: latest?.expires_at || null,
    retryAfter:
      latest && elapsed < RESEND_COOLDOWN_SECONDS
        ? RESEND_COOLDOWN_SECONDS - elapsed
        : 0,
  });
}

export async function verifyEmailCode(challengeToken, code) {
  const user = await resolveChallenge(challengeToken);
  if (user.email_verified_at) return { user, alreadyVerified: true };
  const normalizedCode = String(code || '').trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    throw new EmailVerificationError('Mã xác minh phải gồm đúng 6 chữ số');
  }

  const result = await withTransaction(async (tx) => {
    if (isPostgres) {
      await tx.one(
        'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
        [`email-verification:${user.id}`]
      );
    }
    const currentUser = await tx.one('SELECT * FROM users WHERE id = ?', [
      user.id,
    ]);
    if (currentUser?.email_verified_at) {
      return { user: currentUser, alreadyVerified: true };
    }

    const row = await tx.one(
      `SELECT * FROM email_verification_codes
       WHERE user_id = ? AND used_at IS NULL
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [user.id]
    );
    if (!row) {
      throw new EmailVerificationError(
        'Chưa có mã xác minh hợp lệ. Vui lòng bấm gửi lại mã.',
        { code: 'CODE_NOT_FOUND' }
      );
    }
    if (Number(row.attempts || 0) >= MAX_ATTEMPTS) {
      throw new EmailVerificationError(
        'Bạn đã nhập sai quá nhiều lần. Vui lòng gửi lại mã mới.',
        { statusCode: 429, code: 'CODE_ATTEMPTS_EXCEEDED' }
      );
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      throw new EmailVerificationError(
        'Mã xác minh đã hết hạn. Vui lòng gửi lại mã mới.',
        { code: 'CODE_EXPIRED' }
      );
    }

    const valid = equalHash(
      hashCode(user.id, normalizedCode),
      row.code_hash
    );
    if (!valid) {
      await tx.run(
        `UPDATE email_verification_codes
         SET attempts = attempts + 1
         WHERE id = ? AND used_at IS NULL AND attempts < ?`,
        [row.id, MAX_ATTEMPTS]
      );
      const remaining = Math.max(0, MAX_ATTEMPTS - Number(row.attempts || 0) - 1);
      return {
        verificationError: {
          message:
            remaining > 0
              ? `Mã xác minh không đúng. Bạn còn ${remaining} lần thử.`
              : 'Mã không đúng và đã bị khóa. Vui lòng gửi lại mã mới.',
          code: 'CODE_INVALID',
        },
      };
    }

    const claimed = await tx.run(
      `UPDATE email_verification_codes
       SET used_at = ${sqlNow()}
       WHERE id = ? AND used_at IS NULL AND attempts < ?`,
      [row.id, MAX_ATTEMPTS]
    );
    if (claimed.changes !== 1) {
      throw new EmailVerificationError(
        'Mã vừa được sử dụng hoặc đã hết hiệu lực. Vui lòng thử lại.',
        { code: 'CODE_ALREADY_USED' }
      );
    }
    await tx.run(
      `UPDATE users
       SET email_verified_at = COALESCE(email_verified_at, ${sqlNow()})
       WHERE id = ?`,
      [user.id]
    );
    await tx.run(
      `UPDATE email_verification_codes
       SET used_at = ${sqlNow()}
       WHERE user_id = ? AND used_at IS NULL`,
      [user.id]
    );
    return {
      user: await tx.one('SELECT * FROM users WHERE id = ?', [user.id]),
      alreadyVerified: false,
    };
  });
  if (result?.verificationError) {
    throw new EmailVerificationError(result.verificationError.message, {
      code: result.verificationError.code,
    });
  }
  return result;
}

export const __testing = {
  generateCode,
  hashCode,
  equalHash,
  ttlMinutes,
  timestampMillis,
};
