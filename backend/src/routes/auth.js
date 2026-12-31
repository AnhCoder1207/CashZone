import crypto from 'crypto';
import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { one, run, withTransaction, getSetting } from '../db/schema.js';
import {
  hashPassword,
  comparePassword,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  generateReferralCode,
} from '../utils/auth.js';
import { requireAuth } from '../middleware/auth.js';
import {
  limitAuth,
  limitRegister,
  limitRegisterEmail,
  limitCaptcha,
  limitEmailVerification,
  limitEmailVerificationResend,
  limitForgotPassword,
} from '../middleware/rateLimit.js';
import { generateSubId } from '../services/affiliate.js';
import { calculateUserRank } from '../services/rank.js';
import {
  createMathCaptcha,
  verifyMathCaptcha,
  isHoneypotFilled,
} from '../services/captcha.js';
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from '../services/passwordReset.js';
import { sendOtp, verifyOtp } from '../services/sms.js';
import { setMarketingOptIn } from '../services/marketing.js';
import { listPermissions, isStaffRole } from '../services/rbac.js';
import {
  beginEmailVerification,
  emailVerificationStatus,
  resendEmailVerification,
  verifyEmailCode,
  verifyEmailMagicLink,
} from '../services/emailVerification.js';
import { getSiteUrl } from '../services/email.js';
import { bindUserAttribution } from '../services/attributionService.js';

const router = Router();
const MAX_PASSWORD_LENGTH = 72;
const DUMMY_PASSWORD_HASH = hashPassword('not-a-real-user-password');

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > maxLength || /[\u0000-\u001f\u007f]/.test(text)) {
    return null;
  }
  return text;
}

const TRUSTED_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'outlook.com',
  'outlook.com.vn',
  'hotmail.com',
  'hotmail.co.uk',
  'live.com',
  'live.cn',
  'yahoo.com',
  'yahoo.com.vn',
  'ymail.com',
  'msn.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'gmx.com',
  'aol.com',
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'tempmail.com',
  '10minutemail.com',
  'throwaway.email',
  'dispostable.com',
  'dropmail.me',
  'trashmail.com',
  'getnada.com',
  'sharklasers.com',
  'maildrop.cc',
  'yopmail.com',
  'mohmal.com',
  'tempmailo.com',
]);

function isTrustedConsumerEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const parts = email.toLowerCase().trim().split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1];
  if (
    DISPOSABLE_EMAIL_DOMAINS.has(domain) ||
    domain.includes('temp') ||
    domain.includes('dispos') ||
    domain.includes('trash') ||
    domain.includes('fake')
  ) {
    return false;
  }
  return TRUSTED_EMAIL_DOMAINS.has(domain);
}

function normalizeVietnamPhone(value) {
  if (value == null || value === '') return null;
  let phone = String(value).replace(/[\s\.\-\(\)]/g, '').trim();
  if (phone.startsWith('+84')) {
    phone = '0' + phone.slice(3);
  } else if (phone.startsWith('84') && (phone.length === 11 || phone.length === 12)) {
    phone = '0' + phone.slice(2);
  }
  // Standard Vietnamese 10-digit mobile network prefixes (Viettel, Vina, Mobi, Vietnamobile, Gmobile, Wintel/Itelecom)
  const vnPhoneRegex = /^0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])\d{7}$/;
  return vnPhoneRegex.test(phone) ? phone : null;
}

function normalizeOptionalPhone(value) {
  return normalizeVietnamPhone(value);
}

router.get('/referrer', async (req, res) => {
  try {
    let q = req.query.q;
    if (!q || typeof q !== 'string') return res.json({ found: false });
    q = q.trim();
    if (!q) return res.json({ found: false });
    
    const user = await one('SELECT name FROM users WHERE referral_code = ? OR phone = ? LIMIT 1', [q.toUpperCase(), q]);
    if (user) {
      const parts = user.name.split(' ');
      const masked = parts.map((p, i) => i === 0 || i === parts.length - 1 ? p : p[0] + '*'.repeat(p.length - 1)).join(' ');
      return res.json({ found: true, name: masked });
    }
    res.json({ found: false });
  } catch(e) {
    res.json({ found: false });
  }
});

function publicUser(u, referrer = null) {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    name: u.name,
    avatarUrl: u.avatar_url || null,
    dateOfBirth: u.date_of_birth || null,
    referralCode: u.referral_code,
    referredBy: u.referred_by || null,
    referrerName: referrer?.name || u.referrer_name || null,
    referrerCode: referrer?.referral_code || u.referrer_code || null,
    affSubId: generateSubId(u),
    balance: u.balance,
    pendingBalance: u.pending_balance,
    heldBalance: u.held_balance || 0,
    bankName: u.bank_name,
    bankAccount: u.bank_account,
    bankHolder: u.bank_holder,
    momoPhone: u.momo_phone,
    role: u.role,
    status: u.status || 'active',
    marketingOptIn: u.marketing_opt_in !== 0 && u.marketing_opt_in !== false,
    phoneVerified: Boolean(u.phone_verified),
    emailVerified: Boolean(u.email_verified_at),
    createdAt: u.created_at,
    rankInfo: calculateUserRank(u),
  };
}


/** GET /verify-email-link?token=... — Magic link: bấm là xác minh, không cần đăng nhập */
router.get('/verify-email-link', async (req, res) => {
  const siteUrl = getSiteUrl();
  const frontendBase = siteUrl.replace('/api', '').replace(':4000', ':5173') || siteUrl;
  // Fallback sang FRONTEND_URL env hoặc SITE_URL
  const frontUrl = process.env.FRONTEND_URL || siteUrl;

  try {
    const token = req.query.token;
    if (!token || typeof token !== 'string') {
      return res.redirect(`${frontUrl}/verify-email?error=invalid_token`);
    }

    // Verify JWT signature + expiry
    let payload;
    try {
      payload = verifyEmailMagicLink(token);
    } catch {
      return res.redirect(`${frontUrl}/verify-email?error=token_expired`);
    }

    // Tìm user
    const user = await one('SELECT * FROM users WHERE id = ?', [payload.id]);
    if (!user) {
      return res.redirect(`${frontUrl}/verify-email?error=user_not_found`);
    }
    if (user.status === 'banned') {
      return res.redirect(`${frontUrl}/verify-email?error=account_banned`);
    }

    // Kiểm tra auth_version khớp (bảo vệ token cũ sau khi đổi mật khẩu)
    if (Number(payload.ver || 0) !== Number(user.auth_version || 0)) {
      return res.redirect(`${frontUrl}/verify-email?error=token_expired`);
    }

    // Đã xác minh rồi — redirect đến dashboard luôn
    if (user.email_verified_at) {
      const loginToken = signToken(user);
      setAuthCookie(res, loginToken);
      return res.redirect(`${frontUrl}/verify-email?verified=1&already=1&t=${loginToken}`);
    }

    // Xác minh thành công
    await run(
      `UPDATE users SET email_verified_at = COALESCE(email_verified_at, datetime('now')) WHERE id = ?`,
      [user.id]
    );
    // Đánh dấu mã OTP cũ đã dùng
    await run(
      `UPDATE email_verification_codes SET used_at = datetime('now') WHERE user_id = ? AND used_at IS NULL`,
      [user.id]
    ).catch(() => {});

    const verifiedUser = await one('SELECT * FROM users WHERE id = ?', [user.id]);
    const loginToken = signToken(verifiedUser);
    setAuthCookie(res, loginToken);
    // Redirect kèm JWT để frontend tự đăng nhập luôn (không cần gõ lại)
    return res.redirect(`${frontUrl}/verify-email?verified=1&t=${loginToken}`);
  } catch (e) {
    console.error('[verify-email-link]', e.message);
    return res.redirect(`${frontUrl}/verify-email?error=server_error`);
  }
});

/** GET captcha toán — dùng trước đăng ký */
router.get('/captcha', limitCaptcha, (_req, res) => {
  const c = createMathCaptcha();
  res.json({
    captchaToken: c.captchaToken,
    question: c.question,
    expiresAt: c.expiresAt,
  });
});

router.post(
  '/register',
  limitRegister,
  limitRegisterEmail,
  async (req, res) => {
  try {
    // Honeypot: bot điền field ẩn → giả "thành công" chậm, không tạo user
    if (isHoneypotFilled(req.body)) {
      await new Promise((r) => setTimeout(r, 800 + Math.random() * 400));
      return res.json({
        verificationRequired: true,
        verificationToken: 'invalid',
        maskedEmail: '',
        emailSent: true,
      });
    }

    const {
      email,
      password,
      name,
      phone,
      referralCode,
      campaignCode,
      captchaToken,
      captchaAnswer,
    } = req.body;

    const captcha = verifyMathCaptcha(captchaToken, captchaAnswer);
    if (!captcha.ok) {
      return res.status(400).json({ error: captcha.error });
    }

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      typeof name !== 'string'
    ) {
      return res.status(400).json({ error: 'Vui lòng nhập email, mật khẩu và họ tên' });
    }
    if (
      password.length < 8 ||
      password.length > MAX_PASSWORD_LENGTH ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({ error: 'Mật khẩu phải từ 8 đến 72 byte' });
    }
    // Chống email rác / email ảo làm tốn tài nguyên gửi mail
    const emailNorm = email.toLowerCase().trim();
    if (
      emailNorm.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)
    ) {
      return res.status(400).json({ error: 'Email không đúng định dạng' });
    }
    if (!isTrustedConsumerEmail(emailNorm)) {
      return res.status(400).json({
        error:
          'Hệ thống chỉ chấp nhận đăng ký bằng các Email phổ biến (Gmail, iCloud, Outlook, Hotmail, Yahoo, Proton...). Vui lòng không dùng Email rác / Email tạm thời!',
      });
    }

    const nameNorm = cleanText(name, 100);
    if (!nameNorm || nameNorm.length < 2) {
      return res.status(400).json({ error: 'Họ tên phải từ 2 đến 100 ký tự' });
    }

    const phoneNorm = normalizeVietnamPhone(phone);
    if (phone && !phoneNorm) {
      return res.status(400).json({
        error:
          'Số điện thoại không đúng định dạng di động Việt Nam (Ví dụ: 0912345678, 038xxxxxxx, 086xxxxxxx)',
      });
    }

    const exists = await one('SELECT id FROM users WHERE email = ?', [
      emailNorm,
    ]);
    if (exists) {
      return res.status(400).json({ error: 'Email đã được sử dụng' });
    }

    if (phoneNorm) {
      const phoneExists = await one('SELECT id FROM users WHERE phone = ?', [phoneNorm]);
      if (phoneExists) {
        return res.status(400).json({ error: 'Số điện thoại này đã được sử dụng bởi tài khoản khác' });
      }
    }

    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '').split(',')[0].trim();

    let referredBy = null;
    if (referralCode) {
      const q = referralCode.trim();
      const ref = await one(
        'SELECT id, register_ip, last_ip FROM users WHERE referral_code = ? OR phone = ?',
        [q.toUpperCase(), q]
      );
      if (ref) {
        // Chống tự ref cùng IP mạng (trừ localhost dev)
        const isLocal = ['127.0.0.1', '::1', 'localhost', ''].includes(clientIp);
        if (!isLocal && (ref.register_ip === clientIp || ref.last_ip === clientIp)) {
          console.warn(`[Anti-Fraud Ref Blocked] User IP ${clientIp} matched referrer #${ref.id}`);
        } else {
          referredBy = ref.id;
        }
      }
    }

    let code = generateReferralCode();
    while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
      code = generateReferralCode();
    }

    const info = await run(
      `INSERT INTO users
       (email, phone, password_hash, name, referral_code, referred_by, campaign_code, register_ip, last_ip, email_verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        emailNorm,
        phoneNorm,
        hashPassword(password),
        nameNorm,
        code,
        referredBy,
        campaignCode ? String(campaignCode).trim().slice(0, 80) : null,
        clientIp || null,
        clientIp || null,
      ]
    );

    await bindUserAttribution(info.lastInsertRowid, req.body, clientIp);

    const user = await one('SELECT * FROM users WHERE id = ?', [
      info.lastInsertRowid,
    ]);
    const verification = await beginEmailVerification(user, { force: true });
    res.status(201).json(verification);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Đăng ký thất bại' });
  }
});

/** POST /register-phone — Đăng ký tài khoản bằng Số Điện Thoại trực tiếp */
router.post('/register-phone', limitRegister, async (req, res) => {
  try {
    const { phone, name, password, referralCode, captchaToken, captchaAnswer, campaignCode } = req.body || {};

    const c = verifyMathCaptcha(captchaToken, captchaAnswer);
    if (!c.ok) return res.status(400).json({ error: c.error });

    if (!phone || typeof phone !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập số điện thoại' });
    }
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập mật khẩu' });
    }

    const phoneNorm = normalizeVietnamPhone(phone);
    if (!phoneNorm) {
      return res.status(400).json({
        error: 'Số điện thoại không đúng định dạng di động Việt Nam (Ví dụ: 0912345678, 038xxxxxxx, 086xxxxxxx)',
      });
    }

    if (password.length < 6 || password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ error: 'Mật khẩu phải từ 6 đến 72 ký tự' });
    }

    const fallbackName = `Thành viên ${phoneNorm.slice(-4)}`;
    const nameNorm = cleanText(name || fallbackName, 100) || fallbackName;

    const existingPhone = await one('SELECT id FROM users WHERE phone = ?', [phoneNorm]);
    if (existingPhone) {
      return res.status(400).json({ error: 'Số điện thoại này đã được sử dụng bởi tài khoản khác' });
    }

    const synthEmail = `phone_${phoneNorm}@cashzone.vn`;
    const existingEmail = await one('SELECT id FROM users WHERE email = ?', [synthEmail]);
    if (existingEmail) {
      return res.status(400).json({ error: 'Số điện thoại này đã đăng ký trước đó' });
    }

    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '').split(',')[0].trim();

    let referredBy = null;
    if (referralCode) {
      const q = referralCode.trim();
      const ref = await one(
        'SELECT id, register_ip, last_ip FROM users WHERE referral_code = ? OR phone = ?',
        [q.toUpperCase(), q]
      );
      if (ref) {
        const isLocal = ['127.0.0.1', '::1', 'localhost', ''].includes(clientIp);
        if (!isLocal && (ref.register_ip === clientIp || ref.last_ip === clientIp)) {
          console.warn(`[Anti-Fraud Ref Blocked] User IP ${clientIp} matched referrer #${ref.id}`);
        } else {
          referredBy = ref.id;
        }
      }
    }

    let code = generateReferralCode();
    while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
      code = generateReferralCode();
    }

    const info = await run(
      `INSERT INTO users
       (email, phone, password_hash, name, referral_code, referred_by, campaign_code, register_ip, last_ip, email_verified_at, phone_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 1)`,
      [
        synthEmail,
        phoneNorm,
        hashPassword(password),
        nameNorm,
        code,
        referredBy,
        campaignCode ? String(campaignCode).trim().slice(0, 80) : null,
        clientIp || null,
        clientIp || null,
      ]
    );

    await bindUserAttribution(info.lastInsertRowid, req.body, clientIp);

    const user = await one('SELECT * FROM users WHERE id = ?', [info.lastInsertRowid]);
    const token = signToken(user);
    setAuthCookie(res, token);
    res.status(201).json({
      success: true,
      token,
      user: publicUser(user),
      message: 'Đăng ký tài khoản số điện thoại thành công!',
    });
  } catch (e) {
    console.error('[register-phone error]', e);
    res.status(500).json({ error: 'Đăng ký bằng số điện thoại thất bại: ' + e.message });
  }
});

router.post('/login', limitAuth, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email ||
      !password ||
      email.length > 254 ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(400).json({ error: 'Vui lòng nhập email hoặc số điện thoại và mật khẩu' });
    }
    const inputVal = email.trim();
    const phoneNorm = normalizeVietnamPhone(inputVal);

    const user = await one(
      'SELECT * FROM users WHERE email = ? OR phone = ? OR (phone IS NOT NULL AND phone = ?)',
      [inputVal.toLowerCase(), inputVal, phoneNorm || inputVal]
    );
    const passwordMatches = comparePassword(
      password,
      user?.password_hash || DUMMY_PASSWORD_HASH
    );
    if (!user || !passwordMatches) {
      return res.status(401).json({ error: 'Email/Số điện thoại hoặc mật khẩu không đúng' });
    }
    if (user.status === 'banned') {
      return res.status(403).json({ error: 'Tài khoản đã bị khóa' });
    }
    // Chưa xác minh thì mọi API đều từ chối: đưa khách về bước nhập mã, không cho vào một tài khoản không dùng được
    if (!user.email_verified_at && user.email) {
      return res.json(await beginEmailVerification(user));
    }
    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '').split(',')[0].trim();
    if (clientIp) {
      run('UPDATE users SET last_ip = ? WHERE id = ?', [clientIp, user.id]).catch(() => {});
    }
    
    try {
      const { recordUserSession } = await import('../utils/userAgent.js');
      await recordUserSession(user.id, req);
    } catch (err) {
      /* ignore */
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({ token, user: publicUser(user) });
  } catch (e) {
    console.error(e);
    res.status(e.statusCode || 500).json({ error: e.statusCode ? e.message : 'Đăng nhập thất bại' });
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ success: true });
});

router.post(
  '/email-verification/status',
  limitEmailVerification,
  async (req, res) => {
    try {
      const result = await emailVerificationStatus(
        req.body?.verificationToken
      );
      res.json(result);
    } catch (e) {
      res.status(e.statusCode || 400).json({ error: e.message });
    }
  }
);

router.post(
  '/email-verification/resend',
  limitEmailVerificationResend,
  async (req, res) => {
    try {
      const result = await resendEmailVerification(
        req.body?.verificationToken
      );
      res.json(result);
    } catch (e) {
      res.status(e.statusCode || 400).json({ error: e.message });
    }
  }
);

router.post(
  '/email-verification/verify',
  limitEmailVerification,
  async (req, res) => {
    try {
      const result = await verifyEmailCode(
        req.body?.verificationToken,
        req.body?.code
      );
      const token = signToken(result.user);
      setAuthCookie(res, token);
      res.json({
        success: true,
        token,
        user: publicUser(result.user),
        alreadyVerified: result.alreadyVerified,
      });
    } catch (e) {
      res.status(e.statusCode || 400).json({ error: e.message });
    }
  }
);

router.post('/forgot-password', limitForgotPassword, async (req, res) => {
  try {
    const result = await requestPasswordReset(req.body?.email);
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Không gửi được yêu cầu' });
  }
});

router.post('/reset-password', limitForgotPassword, async (req, res) => {
  try {
    const { token, password, captchaToken, captchaAnswer } = req.body || {};
    // optional captcha if provided
    if (captchaToken) {
      const c = verifyMathCaptcha(captchaToken, captchaAnswer);
      if (!c.ok) return res.status(400).json({ error: c.error });
    }
    const result = await resetPasswordWithToken(token, password);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Đặt lại mật khẩu thất bại' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  let fullUser = req.user;
  try {
    const queried = await one(
      `SELECT u.*, ru.name as referrer_name, ru.referral_code as referrer_code
       FROM users u
       LEFT JOIN users ru ON u.referred_by = ru.id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (queried) fullUser = queried;
  } catch {
    /* fallback to req.user on transient DB read hiccup */
  }
  const freshToken = signToken(fullUser);
  setAuthCookie(res, freshToken);
  import('./gamification.js')
    .then(({ syncBetaInviteForUser }) => syncBetaInviteForUser(fullUser, req.headers['user-agent'] || ''))
    .catch(() => {});
  const u = publicUser(fullUser);
  res.json({
    token: freshToken,
    user: u,
    permissions: listPermissions(req.user.role),
    isStaff: isStaffRole(req.user.role),
  });
});

router.get('/checkin-status', requireAuth, async (req, res) => {
  try {
    const u = await one('SELECT checkin_streak, last_checkin_date FROM users WHERE id = ?', [req.user.id]);
    const today = new Date();
    // Chuyển sang múi giờ VN (GMT+7) để so sánh ngày
    const vnTime = new Date(today.getTime() + 7 * 60 * 60 * 1000);
    const todayStr = vnTime.toISOString().split('T')[0];
    
    let streak = u?.checkin_streak || 0;
    let lastDate = u?.last_checkin_date;
    let canCheckin = (lastDate !== todayStr);
    
    res.json({ streak, canCheckin, lastCheckinDate: lastDate });
  } catch(e) {
    res.status(500).json({ error: 'Lỗi lấy trạng thái điểm danh' });
  }
});

router.post('/checkin', requireAuth, async (req, res) => {
  try {
    const todayObj = new Date();
    const vnTime = new Date(todayObj.getTime() + 7 * 60 * 60 * 1000);
    const todayStr = vnTime.toISOString().split('T')[0];
    
    const yesterdayObj = new Date(todayObj.getTime() - 86400000);
    const vnTimeYesterday = new Date(yesterdayObj.getTime() + 7 * 60 * 60 * 1000);
    const yesterdayStr = vnTimeYesterday.toISOString().split('T')[0];
    
    const result = await withTransaction(async (db) => {
      const u = await db.one('SELECT checkin_streak, last_checkin_date, balance FROM users WHERE id = ?', [req.user.id]);
      if (u.last_checkin_date === todayStr) {
        throw new Error('Bạn đã điểm danh hôm nay rồi');
      }
      
      let streak = u.checkin_streak || 0;
      if (u.last_checkin_date === yesterdayStr) {
        streak += 1;
      } else {
        streak = 1;
      }
      
      if (streak > 7) {
        streak = 1;
      }
      
      let reward = Number(getSetting('checkin_reward_normal', 100)) || 100;
      if (streak === 7) {
        reward = Number(getSetting('checkin_reward_day7', 1000)) || 1000;
      }
      
      await db.run('UPDATE users SET checkin_streak = ?, last_checkin_date = ?, balance = balance + ? WHERE id = ?', [streak, todayStr, reward, req.user.id]);
      await db.run('INSERT INTO checkin_logs (user_id, date, reward_amount) VALUES (?, ?, ?)', [req.user.id, todayStr, reward]);
      await db.run('INSERT INTO wallet_transactions (user_id, type, amount, balance_after, status, description) VALUES (?, ?, ?, ?, ?, ?)', [
        req.user.id,
        'checkin_reward',
        reward,
        u.balance + reward,
        'completed',
        `Điểm danh hàng ngày (Chuỗi ${streak} ngày)`
      ]);
      
      return { streak, reward, balanceAfter: u.balance + reward };
    });
    
    res.json(result);
  } catch(e) {
    res.status(400).json({ error: e.message || 'Lỗi điểm danh' });
  }
});

/** Onboarding sau khi Google Sign-in: Cho phép bổ sung SĐT và Mã giới thiệu (chỉ 1 lần duy nhất) */
router.post('/onboarding', requireAuth, async (req, res) => {
  try {
    const { phone, referralCode, skipReferral } = req.body || {};
    const currentUser = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!currentUser) return res.status(404).json({ error: 'Người dùng không tồn tại' });

    let phoneNorm = null;
    if (phone != null && phone !== '') {
      phoneNorm = normalizeOptionalPhone(phone);
      if (!phoneNorm) {
        return res.status(400).json({ error: 'Số điện thoại không hợp lệ' });
      }
      const existingPhone = await one('SELECT id FROM users WHERE phone = ? AND id != ?', [phoneNorm, currentUser.id]);
      if (existingPhone) {
        return res.status(409).json({ error: 'Số điện thoại này đã được sử dụng bởi một tài khoản khác' });
      }
    }

    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '').split(',')[0].trim();
    const isLocal = ['127.0.0.1', '::1', 'localhost', ''].includes(clientIp);

    let referrerId = currentUser.referred_by;
    if (skipReferral && !currentUser.referred_by) {
      referrerId = 1; // admin ID, đánh dấu là đã bỏ qua
    } else if (referralCode && String(referralCode).trim()) {
      if (currentUser.referred_by) {
        return res.status(400).json({ error: 'Tài khoản đã có người giới thiệu, không thể đổi' });
      }
      const codeClean = String(referralCode).trim();
      if (codeClean.toUpperCase() === (currentUser.referral_code || '').toUpperCase() || codeClean === currentUser.phone) {
        return res.status(400).json({ error: 'Bạn không thể tự giới thiệu chính mình' });
      }
      const ref = await one(
        'SELECT id, name, register_ip, last_ip FROM users WHERE (referral_code = ? OR phone = ?) AND id != ? LIMIT 1',
        [codeClean.toUpperCase(), codeClean, currentUser.id]
      );
      if (!ref) {
        return res.status(400).json({ error: 'Mã người giới thiệu hoặc số điện thoại không tồn tại' });
      }
      if (!isLocal && (ref.register_ip === clientIp || ref.last_ip === clientIp)) {
        return res.status(400).json({ error: 'Không thể dùng mã giới thiệu từ cùng địa chỉ mạng' });
      }
      referrerId = ref.id;
    }

    await run(
      `UPDATE users
       SET phone = COALESCE(?, phone),
           referred_by = COALESCE(referred_by, ?)
       WHERE id = ?`,
      [phoneNorm, referrerId, currentUser.id]
    );

    const updatedUser = await one(
      `SELECT u.*, ru.name as referrer_name, ru.referral_code as referrer_code
       FROM users u
       LEFT JOIN users ru ON u.referred_by = ru.id
       WHERE u.id = ?`,
      [currentUser.id]
    );
    res.json({ success: true, user: publicUser(updatedUser) });
  } catch (e) {
    console.error('[onboarding]', e);
    res.status(500).json({ error: e.message || 'Cập nhật thông tin thất bại' });
  }
});

/** Gán mã giới thiệu riêng (cho tài khoản chưa từng có người giới thiệu) */
router.post('/set-referral', requireAuth, async (req, res) => {
  try {
    const { referralCode } = req.body || {};
    if (!referralCode || !String(referralCode).trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập mã người giới thiệu' });
    }
    const currentUser = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!currentUser) return res.status(404).json({ error: 'Người dùng không tồn tại' });
    if (currentUser.referred_by) {
      return res.status(400).json({ error: 'Tài khoản của bạn đã được gắn người giới thiệu rồi (chỉ được nhập 1 lần)' });
    }

    const clientIp = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '').split(',')[0].trim();
    const isLocal = ['127.0.0.1', '::1', 'localhost', ''].includes(clientIp);

    const codeClean = String(referralCode).trim();
    if (codeClean.toUpperCase() === (currentUser.referral_code || '').toUpperCase() || codeClean === currentUser.phone) {
      return res.status(400).json({ error: 'Bạn không thể tự giới thiệu chính mình' });
    }
    const ref = await one(
      'SELECT id, name, register_ip, last_ip FROM users WHERE (referral_code = ? OR phone = ?) AND id != ? LIMIT 1',
      [codeClean.toUpperCase(), codeClean, currentUser.id]
    );
    if (!ref) {
      return res.status(400).json({ error: 'Mã người giới thiệu hoặc số điện thoại không tồn tại' });
    }
    if (!isLocal && (ref.register_ip === clientIp || ref.last_ip === clientIp)) {
      return res.status(400).json({ error: 'Không thể dùng mã giới thiệu từ cùng địa chỉ mạng' });
    }

    await run('UPDATE users SET referred_by = ? WHERE id = ? AND referred_by IS NULL', [ref.id, currentUser.id]);

    const updatedUser = await one(
      `SELECT u.*, ru.name as referrer_name, ru.referral_code as referrer_code
       FROM users u
       LEFT JOIN users ru ON u.referred_by = ru.id
       WHERE u.id = ?`,
      [currentUser.id]
    );
    res.json({ success: true, user: publicUser(updatedUser), message: `Đã kết nối với người giới thiệu: ${ref.name}` });
  } catch (e) {
    console.error('[set-referral]', e);
    res.status(500).json({ error: e.message || 'Gán mã giới thiệu thất bại' });
  }
});

/** OTP SMS */
router.post('/otp/send', limitForgotPassword, async (req, res) => {
  try {
    const r = await sendOtp(req.body?.phone, req.body?.purpose || 'register');
    res.json(r);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/otp/verify', limitForgotPassword, async (req, res) => {
  try {
    const r = await verifyOtp(
      req.body?.phone,
      req.body?.code,
      req.body?.purpose || 'register'
    );
    res.json(r);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/marketing-opt-in', requireAuth, async (req, res) => {
  try {
    const r = await setMarketingOptIn(req.user.id, req.body?.optIn !== false);
    res.json(r);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, phone, bankName, bankAccount, bankHolder, momoPhone, dateOfBirth, avatarUrl } =
      req.body;

    // Validate dateOfBirth format YYYY-MM-DD
    let dobNorm = null;
    if (dateOfBirth != null && dateOfBirth !== '') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
        dobNorm = dateOfBirth;
      } else {
        return res.status(400).json({ error: 'Ngày sinh không hợp lệ (YYYY-MM-DD)' });
      }
    }

    // Validate avatarUrl — allow https URL, /api/avatars/... or compressed data:image/... base64
    let avatarNorm = null;
    if (avatarUrl != null && avatarUrl !== '') {
      const s = String(avatarUrl).trim();
      if (
        /^https?:\/\/.{5,500}$/.test(s) ||
        /^\/api\/avatars\/[a-zA-Z0-9._-]+$/.test(s) ||
        (s.startsWith('data:image/') && s.length <= 350000)
      ) {
        avatarNorm = s;
      } else {
        return res.status(400).json({ error: 'Ảnh đại diện không hợp lệ hoặc vượt quá dung lượng cho phép' });
      }
    }

    const fields = {
      name: name == null ? null : cleanText(name, 100),
      phone: phone == null ? null : normalizeOptionalPhone(phone),
      bankName: bankName == null ? null : cleanText(bankName, 80),
      bankAccount:
        bankAccount == null
          ? null
          : /^\d{5,30}$/.test(String(bankAccount).replace(/\s+/g, ''))
            ? String(bankAccount).replace(/\s+/g, '')
            : null,
      bankHolder: bankHolder == null ? null : cleanText(bankHolder, 100),
      momoPhone:
        momoPhone == null ? null : normalizeOptionalPhone(momoPhone),
    };
    // Để trống bốn ô nhận tiền nghĩa là muốn xóa, không phải giữ số cũ
    for (const [key, original] of Object.entries({ bankName, bankAccount, bankHolder, momoPhone })) {
      if (original === '') fields[key] = '';
    }
    for (const [key, original] of Object.entries({
      name,
      phone,
      bankName,
      bankAccount,
      bankHolder,
      momoPhone,
    })) {
      if (original != null && original !== '' && !fields[key]) {
        return res.status(400).json({ error: `Dữ liệu ${key} không hợp lệ` });
      }
    }

    if (fields.phone) {
      const existingPhone = await one('SELECT id FROM users WHERE phone = ? AND id != ?', [fields.phone, req.user.id]);
      if (existingPhone) {
        return res.status(409).json({ error: 'Số điện thoại này đã được sử dụng bởi một tài khoản khác' });
      }
    }

    // Chống trùng STK ngân hàng (anti-fraud nhiều nick 1 STK)
    if (fields.bankAccount && fields.bankName) {
      const existingBank = await one(
        'SELECT id FROM users WHERE bank_account = ? AND bank_name = ? AND id != ?',
        [fields.bankAccount, fields.bankName, req.user.id]
      );
      if (existingBank) {
        return res.status(409).json({ error: 'Số tài khoản ngân hàng này đã được liên kết với một tài khoản khác trong hệ thống.' });
      }
    }

    await run(
      `UPDATE users SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        bank_name = COALESCE(?, bank_name),
        bank_account = COALESCE(?, bank_account),
        bank_holder = COALESCE(?, bank_holder),
        momo_phone = COALESCE(?, momo_phone),
        date_of_birth = COALESCE(?, date_of_birth),
        avatar_url = COALESCE(?, avatar_url)
       WHERE id = ?`,
      [
        fields.name,
        fields.phone,
        fields.bankName,
        fields.bankAccount,
        fields.bankHolder,
        fields.momoPhone,
        dobNorm,
        avatarNorm,
        req.user.id,
      ]
    );
    const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ user: publicUser(user) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Cập nhật thất bại' });
  }
});

/** POST /api/auth/revoke-other-sessions — Tăng auth_version & cấp lại JWT mới cho thiết bị hiện tại */
router.post('/revoke-other-sessions', requireAuth, async (req, res) => {
  try {
    const { password } = req.body || {};
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'Vui lòng nhập mật khẩu xác nhận' });
    }
    const fullUser = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!fullUser || !fullUser.password_hash) {
      return res.status(400).json({ error: 'Không thể xác minh mật khẩu tài khoản' });
    }
    const { default: bcrypt } = await import('bcryptjs');
    const ok = await bcrypt.compare(password, fullUser.password_hash);
    if (!ok) {
      return res.status(400).json({ error: 'Mật khẩu xác nhận không chính xác' });
    }
    // Tăng auth_version lên +1
    await run('UPDATE users SET auth_version = COALESCE(auth_version, 0) + 1 WHERE id = ?', [req.user.id]);
    const updatedUser = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    // Ký JWT Token mới chứa auth_version mới cho phiên làm việc hiện tại
    const newToken = signToken(updatedUser);
    setAuthCookie(res, newToken);
    res.json({
      success: true,
      token: newToken,
      user: publicUser(updatedUser),
      message: 'Đã đăng xuất tài khoản khỏi tất cả các thiết bị và trình duyệt khác thành công!',
    });
  } catch (e) {
    console.error('[revoke-other-sessions]', e);
    res.status(500).json({ error: 'Không thể thực hiện đăng xuất các phiên khác' });
  }
});

// === Avatar Upload ===
const __authDirname = path.dirname(fileURLToPath(import.meta.url));
const AVATAR_DIR = path.join(__authDirname, '../../data/avatars');
if (!fs.existsSync(AVATAR_DIR)) fs.mkdirSync(AVATAR_DIR, { recursive: true });

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    if (!allowed.includes(ext)) return cb(new Error('Chỉ hỗ trợ JPG, PNG, GIF, WebP'));
    cb(null, `user_${req.user.id}_${Date.now()}${ext}`);
  },
});

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Chỉ cho phép upload ảnh'));
    }
    cb(null, true);
  },
});

router.post('/profile/avatar', requireAuth, (req, res) => {
  uploadAvatar.single('avatar')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Lỗi upload ảnh' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Chưa chọn ảnh' });
    }
    try {
      // Delete old avatar file if exists
      const oldUser = await one('SELECT avatar_url FROM users WHERE id = ?', [req.user.id]);
      if (oldUser?.avatar_url?.includes('/api/avatars/')) {
        const oldFile = path.join(AVATAR_DIR, path.basename(oldUser.avatar_url));
        if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
      }

      const publicUrl = `/api/avatars/${req.file.filename}`;
      await run('UPDATE users SET avatar_url = ? WHERE id = ?', [publicUrl, req.user.id]);
      const user = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
      res.json({ user: publicUser(user) });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Lỗi lưu ảnh đại diện' });
    }
  });
});

let cachedAppleJwks = { keys: [], fetchedAt: 0 };

async function getAppleJwks() {
  if (cachedAppleJwks.keys.length > 0 && Date.now() - cachedAppleJwks.fetchedAt < 3600 * 1000) {
    return cachedAppleJwks.keys;
  }
  const res = await fetch('https://appleid.apple.com/auth/keys', {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('Không tải được khóa xác thực từ Apple');
  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  cachedAppleJwks = { keys, fetchedAt: Date.now() };
  return keys;
}

async function verifyAppleIdentityToken(identityToken, allowedClientIds) {
  const parts = String(identityToken || '').split('.');
  if (parts.length !== 3) throw new Error('identityToken không đúng định dạng JWT');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Thuật toán ký Apple JWT không hợp lệ');
  }

  const keys = await getAppleJwks();
  const jwk = keys.find((k) => k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) throw new Error('Không tìm thấy khóa công khai Apple tương ứng');

  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const sigValid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    publicKey,
    Buffer.from(sigB64, 'base64url')
  );
  if (!sigValid) throw new Error('Chữ ký Apple identityToken không hợp lệ');

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.iss !== 'https://appleid.apple.com') {
    throw new Error('Issuer Apple không hợp lệ');
  }
  if (!payload.exp || Number(payload.exp) < nowSec - 30) {
    throw new Error('Apple identityToken đã hết hạn');
  }
  if (!allowedClientIds.includes(String(payload.aud || ''))) {
    throw new Error('Audience (aud) của Apple identityToken không khớp ứng dụng CashZone');
  }
  if (!payload.sub) {
    throw new Error('Thiếu định danh sub từ Apple');
  }
  return payload;
}

/** POST /api/auth/apple-login — Cryptographically Verified iOS Sign In With Apple */
router.post('/apple-login', limitAuth, async (req, res) => {
  try {
    const rawClientIds = String(
      process.env.APPLE_CLIENT_ID || getSetting('apple_client_id', '') || ''
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawClientIds.length === 0) {
      return res.status(503).json({ error: 'Đăng nhập Apple hiện chưa được cấu hình trên máy chủ' });
    }

    const { identityToken, user: appleUser } = req.body || {};
    if (!identityToken || typeof identityToken !== 'string') {
      return res.status(400).json({ error: 'Thiếu identityToken từ Apple Sign-In' });
    }

    let verifiedPayload;
    try {
      verifiedPayload = await verifyAppleIdentityToken(identityToken, rawClientIds);
    } catch (verifyErr) {
      console.warn('[security] Rejected invalid Apple login token:', verifyErr.message);
      return res.status(401).json({ error: 'Xác thực Apple Sign-In không hợp lệ' });
    }

    const emailFromToken = verifiedPayload.email
      ? String(verifiedPayload.email).toLowerCase().trim()
      : null;
    const isEmailVerified =
      verifiedPayload.email_verified === true || verifiedPayload.email_verified === 'true';

    if (!emailFromToken || !isEmailVerified) {
      return res.status(400).json({ error: 'Tài khoản Apple chưa cung cấp email đã xác minh' });
    }

    const rawGiven = cleanText(appleUser?.name?.givenName || '', 50) || '';
    const rawFamily = cleanText(appleUser?.name?.familyName || '', 50) || '';
    const displayName = `${rawGiven} ${rawFamily}`.trim() || 'Thành viên Apple';

    let user = await one('SELECT * FROM users WHERE LOWER(email) = ?', [emailFromToken]);
    if (user) {
      if (user.status === 'banned') {
        return res.status(403).json({ error: 'Tài khoản đã bị khóa' });
      }
      if (isStaffRole(user.role)) {
        return res.status(403).json({ error: 'Tài khoản quản trị vui lòng đăng nhập bằng mật khẩu' });
      }
    } else {
      let code = generateReferralCode();
      while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
        code = generateReferralCode();
      }
      await run(
        `INSERT INTO users (email, name, referral_code, email_verified_at, created_at)
         VALUES (?, ?, ?, ${sqlNow()}, ${sqlNow()})`,
        [emailFromToken, displayName, code]
      );
      user = await one('SELECT * FROM users WHERE LOWER(email) = ?', [emailFromToken]);
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    res.json({
      token,
      user: publicUser(user),
    });
  } catch (e) {
    console.error('[apple-login]', e);
    res.status(500).json({ error: 'Đăng nhập Apple không thành công' });
  }
});

export default router;
