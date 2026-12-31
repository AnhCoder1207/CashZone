import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { customAlphabet } from 'nanoid';

const __authUtilDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__authUtilDir, '../../.env') });

const genCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);
const genShort = customAlphabet('abcdefghijkmnopqrstuvwxyz23456789', 8);
const JWT_ISSUER = 'cashzone-api';
const JWT_AUDIENCE = 'cashzone-web';
const EMAIL_VERIFICATION_AUDIENCE = 'cashzone-email-verification';
const EMAIL_MAGIC_LINK_AUDIENCE = 'cashzone-email-magic-link';
export const AUTH_COOKIE_MAX_AGE_SEC = 365 * 24 * 60 * 60; // 365 days

/** Giá trị mẫu đã công khai trong mã nguồn, không được dùng làm khóa ký */
const PUBLIC_SECRETS = new Set([
  'change_this_to_a_long_random_secret_key_2026',
  'change_this_cron_secret_key_2026',
  'cashzone_jwt_secret_key_2026_local',
  'dev-only-secret-change-before-production',
]);
const NEW_SECRET_HINT =
  `Tạo chuỗi mới bằng lệnh: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`;
// Dev chưa đặt JWT_SECRET: dùng khóa ngẫu nhiên, đổi sau mỗi lần khởi động
const DEV_SECRET = crypto.randomBytes(48).toString('hex');

function jwtSecret() {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (process.env.NODE_ENV === 'production' && configured.length < 32) {
    throw new Error(
      'JWT_SECRET phải được cấu hình tối thiểu 32 ký tự trong production'
    );
  }
  if (PUBLIC_SECRETS.has(configured)) {
    throw new Error(`JWT_SECRET đang là giá trị mẫu, ai cũng biết. ${NEW_SECRET_HINT}`);
  }
  return configured || DEV_SECRET;
}

function candidateJwtSecrets() {
  return [jwtSecret()];
}

export function assertSecurityConfig() {
  jwtSecret();
  const cronSecret = String(process.env.CRON_SECRET || '');
  if (PUBLIC_SECRETS.has(cronSecret.trim())) {
    throw new Error(`CRON_SECRET đang là giá trị mẫu, ai cũng biết. ${NEW_SECRET_HINT}`);
  }
  if (
    process.env.NODE_ENV === 'production' &&
    cronSecret &&
    cronSecret.length < 32
  ) {
    throw new Error('CRON_SECRET phải có tối thiểu 32 ký tự trong production');
  }
}

export function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}

export function comparePassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

export function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      ver: Number(user.auth_version || 0),
    },
    jwtSecret(),
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      expiresIn: process.env.JWT_EXPIRES_IN || '365d',
    }
  );
}

export function verifyToken(token) {
  let lastErr = null;
  for (const secret of candidateJwtSecrets()) {
    try {
      return jwt.verify(token, secret, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch (err) {
      lastErr = err;
      try {
        // Fallback cho các token cũ chưa có issuer/audience
        const legacy = jwt.verify(token, secret, { algorithms: ['HS256'] });
        if (legacy && legacy.id && !legacy.purpose) {
          return legacy;
        }
      } catch {}
    }
  }
  throw lastErr || new Error('Invalid token');
}

export function setAuthCookie(res, token) {
  if (!res || !token || typeof res.setHeader !== 'function') return;
  const encoded = encodeURIComponent(token);
  const expires = new Date(Date.now() + AUTH_COOKIE_MAX_AGE_SEC * 1000).toUTCString();
  const baseAttrs = `Path=/; Max-Age=${AUTH_COOKIE_MAX_AGE_SEC}; Expires=${expires}; SameSite=Lax`;
  res.setHeader('Set-Cookie', [
    `token=${encoded}; ${baseAttrs}`,
    `cz_token=${encoded}; ${baseAttrs}`,
  ]);
}

export function clearAuthCookie(res) {
  if (!res || typeof res.setHeader !== 'function') return;
  const expired = 'Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
  res.setHeader('Set-Cookie', [
    `token=; ${expired}`,
    `cz_token=; ${expired}`,
  ]);
}

export function extractTokenFromRequest(req) {
  const header = req?.headers?.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer && bearer !== 'null' && bearer !== 'undefined') {
      try {
        return decodeURIComponent(bearer);
      } catch {
        return bearer;
      }
    }
  }
  const xToken = req?.headers?.['x-auth-token'];
  if (typeof xToken === 'string' && xToken.trim()) {
    try {
      return decodeURIComponent(xToken.trim());
    } catch {
      return xToken.trim();
    }
  }
  const cookieHeader = req?.headers?.cookie;
  if (typeof cookieHeader === 'string' && cookieHeader) {
    const match =
      cookieHeader.match(/(?:^|;\s*)token=([^;]+)/) ||
      cookieHeader.match(/(?:^|;\s*)cz_token=([^;]+)/);
    if (match && match[1]) {
      const raw = match[1].trim();
      if (raw && raw !== 'null' && raw !== 'undefined') {
        try {
          return decodeURIComponent(raw);
        } catch {
          return raw;
        }
      }
    }
  }
  return null;
}

export function signEmailVerificationToken(user) {
  return jwt.sign(
    {
      id: user.id,
      ver: Number(user.auth_version || 0),
      purpose: 'email_verification',
    },
    jwtSecret(),
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: EMAIL_VERIFICATION_AUDIENCE,
      expiresIn: '24h',
    }
  );
}

export function verifyEmailVerificationToken(token) {
  const payload = jwt.verify(token, jwtSecret(), {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: EMAIL_VERIFICATION_AUDIENCE,
  });
  if (payload.purpose !== 'email_verification') {
    throw new Error('Phiên xác minh email không hợp lệ');
  }
  return payload;
}

/**
 * Magic-link token — 24h, dùng 1 lần (backend tự invalidate sau khi verify).
 * Payload: { id, email, ver, purpose: 'email_magic_link' }
 */
export function signEmailMagicLink(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      ver: Number(user.auth_version || 0),
      purpose: 'email_magic_link',
    },
    jwtSecret(),
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      audience: EMAIL_MAGIC_LINK_AUDIENCE,
      expiresIn: '24h',
    }
  );
}

export function verifyEmailMagicLink(token) {
  const payload = jwt.verify(token, jwtSecret(), {
    algorithms: ['HS256'],
    issuer: JWT_ISSUER,
    audience: EMAIL_MAGIC_LINK_AUDIENCE,
  });
  if (payload.purpose !== 'email_magic_link') {
    throw new Error('Link xác minh không hợp lệ');
  }
  return payload;
}

const genCodeNum = customAlphabet('0123456789', 5);

export function generateReferralCode() {
  return 'CZ' + genCodeNum();
}

export function generateShortCode() {
  return genShort();
}
