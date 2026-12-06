import crypto from 'node:crypto';
import {
  one,
  run,
  sqlNow,
  withTransaction,
  isPostgres,
  getSetting,
} from '../db/schema.js';
import { timingSafeEqualString } from '../utils/security.js';
import { sendEmail } from './email.js';

function ttlSec() {
  const value = parseInt(process.env.OTP_TTL_SECONDS || '300', 10);
  return Number.isInteger(value) ? Math.min(900, Math.max(60, value)) : 300;
}

function hashCode(email, code) {
  const secret = process.env.JWT_SECRET || 'otp';
  return crypto
    .createHmac('sha256', secret)
    .update(`${email}:${code}`)
    .digest('hex');
}

export async function sendEmailOtp(email, name, purpose = 'withdraw', amount = 0) {
  const em = String(email || '').trim().toLowerCase();
  if (!em) throw new Error('Email không hợp lệ');

  const code =
    process.env.NODE_ENV === 'test'
      ? '123456'
      : String(Math.floor(100000 + Math.random() * 900000));

  const ttl = ttlSec();
  const expires = new Date(Date.now() + ttl * 1000).toISOString();

  await withTransaction(async (tx) => {
    if (isPostgres) {
      await tx.one(
        'SELECT pg_advisory_xact_lock(hashtext(?)) AS locked',
        [`otp:${purpose}:${em}`]
      );
    }
    const recent = await tx.one(
      `SELECT * FROM otp_codes WHERE phone = ? AND purpose = ?
       ORDER BY id DESC LIMIT 1`,
      [em, purpose]
    );
    if (recent) {
      const created = new Date(recent.created_at).getTime();
      if (Date.now() - created < 45_000) {
        throw new Error('Gửi OTP quá nhanh. Đợi ~45 giây.');
      }
    }
    await tx.run(
      `INSERT INTO otp_codes (phone, code_hash, purpose, expires_at)
       VALUES (?, ?, ?, ?)`,
      [em, hashCode(em, code), purpose, expires]
    );
  });

  const expiresMinutes = Math.round(ttl / 60);
  try {
    const { sendWithdrawOtpEmail } = await import('./email.js');
    await sendWithdrawOtpEmail({
      to: em,
      name: name || 'Quý khách',
      code,
      amount,
      expiresMinutes,
    });
  } catch (errEmail) {
    console.warn('[sendEmailOtp] Skip/failed to send email:', errEmail.message, 'OTP code:', code);
  }
  return { success: true, email: em, expiresIn: ttl };
}

export async function verifyEmailOtp(email, code, purpose = 'withdraw') {
  const em = String(email || '').trim().toLowerCase();
  const c = String(code || '').trim();
  
  const row = await one(
    `SELECT * FROM otp_codes
     WHERE phone = ? AND purpose = ? AND used_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    [em, purpose]
  );
  if (!row) throw new Error('Mã OTP không tồn tại. Vui lòng bấm gửi lại mã.');
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new Error('Mã OTP đã hết hạn');
  }
  if ((row.attempts || 0) >= 5) throw new Error('Sai mã OTP quá nhiều lần');
  
  if (!timingSafeEqualString(row.code_hash, hashCode(em, c))) {
    await run('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?', [
      row.id,
    ]);
    throw new Error('Mã OTP không chính xác');
  }
  const used = await run(
    `UPDATE otp_codes SET used_at = ${sqlNow()}
     WHERE id = ? AND used_at IS NULL`,
    [row.id]
  );
  if (used.changes !== 1) throw new Error('Mã OTP đã được sử dụng');
  return { success: true, email: em };
}
