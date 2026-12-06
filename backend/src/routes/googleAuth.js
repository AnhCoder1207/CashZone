/**
 * Google OAuth 2.0 - CashZone
 * Cập nhật: Sử dụng HMAC State Token phi trạng thái (Stateless) chống mất session,
 * tương thích 100% mọi trình duyệt Webview (Zalo, Facebook, Safari, Chrome).
 */
import { Router } from 'express';
import crypto from 'crypto';
import { getSetting, setSetting, one, run, sqlNow } from '../db/schema.js';
import {
  hashPassword,
  signToken,
  setAuthCookie,
  generateReferralCode,
} from '../utils/auth.js';

const router = Router();

function getOAuthSecret() {
  return (
    process.env.JWT_SECRET ||
    clientSecret() ||
    'cashzone_oauth_secure_signing_secret_2026'
  );
}

function clientId() {
  return (
    process.env.GOOGLE_CLIENT_ID ||
    getSetting('google_client_id', '') ||
    ''
  ).trim();
}

function clientSecret() {
  return (
    process.env.GOOGLE_CLIENT_SECRET ||
    getSetting('google_client_secret', '') ||
    ''
  ).trim();
}

function redirectUri(req) {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI.trim().replace(/\/$/, '');
  }
  if (req?.headers?.host && (req.headers.host.includes('localhost') || req.headers.host.includes('127.0.0.1'))) {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    return `${proto}://${req.headers.host}/api/auth/google/callback`;
  }
  return 'https://cashzone.vn/api/auth/google/callback';
}

function frontendBase(req) {
  if (process.env.SITE_URL) {
    return process.env.SITE_URL.trim().replace(/\/$/, '');
  }
  if (req?.headers?.host && (req.headers.host.includes('localhost') || req.headers.host.includes('127.0.0.1'))) {
    const proto = req.headers['x-forwarded-proto'] || 'http';
    const port = req.headers.host.includes(':4000') ? ':5173' : '';
    const host = req.headers.host.split(':')[0];
    return `${proto}://${host}${port || (req.headers.host.includes(':5173') ? ':5173' : '')}`;
  }
  let base = getSetting('site_url', 'https://cashzone.vn').trim();
  if (base.startsWith('http://cashzone.vn')) {
    base = base.replace('http://cashzone.vn', 'https://cashzone.vn');
  }
  return base.replace(/\/$/, '');
}

/**
 * Tạo Signed State Token (Stateless HMAC-SHA256)
 */
function createSignedState(ref = '') {
  const ts = Date.now();
  const nonce = crypto.randomBytes(16).toString('hex');
  const secret = getOAuthSecret();
  const data = `${nonce}.${ts}.${ref || ''}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest('hex').slice(0, 16);
  return Buffer.from(`${data}.${sig}`).toString('base64url');
}

// In-memory store cho pending OAuth sessions (App polling bridge)
const pendingOAuthSessions = new Map();
const inFlightCodeExchanges = new Map();

async function getStoredOAuthSession(sid) {
  if (!sid) return null;
  let entry = pendingOAuthSessions.get(sid);
  if (!entry) {
    try {
      const raw = getSetting(`oauth_sid_${sid}`, '');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.jwt && Date.now() - Number(parsed.createdAt || 0) < 10 * 60 * 1000) {
          entry = parsed;
          pendingOAuthSessions.set(sid, entry);
        }
      }
    } catch {}
  }
  return entry || null;
}

async function exchangeGoogleCodeAndLogin({ code, stateData, req }) {
  const sid = stateData?.sessionId || '';
  if (sid) {
    const existing = await getStoredOAuthSession(sid);
    if (existing?.jwt) {
      return { jwt: existing.jwt, user: existing.user || null };
    }
  }

  const dedupeKey = sid || String(code);
  if (inFlightCodeExchanges.has(dedupeKey)) {
    return inFlightCodeExchanges.get(dedupeKey);
  }

  const task = (async () => {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId(),
        client_secret: clientSecret(),
        redirect_uri: redirectUri(req),
        grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(15000),
    });

    const tokens = await tokenRes.json().catch(() => null);
    if (!tokenRes.ok || !tokens?.access_token) {
      if (sid) {
        const raced = await getStoredOAuthSession(sid);
        if (raced?.jwt) return { jwt: raced.jwt, user: raced.user || null };
      }
      const errMsg = tokens?.error_description || tokens?.error || `HTTP ${tokenRes.status}`;
      throw new Error(`Lỗi xác thực Google: ${errMsg}`);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(15000),
    });

    if (!profileRes.ok) throw new Error('Không lấy được thông tin hồ sơ Google');
    const profile = await profileRes.json().catch(() => null);
    if (!profile?.email) throw new Error('Google không trả về địa chỉ Email');
    if (profile.verified_email === false) {
      throw new Error('Địa chỉ Email Google của bạn chưa được xác minh');
    }

    const email = String(profile.email).toLowerCase().trim();
    let user =
      (await one('SELECT * FROM users WHERE google_id = ?', [profile.id])) ||
      (await one('SELECT * FROM users WHERE LOWER(email) = ?', [email]));

    if (!user) {
      let referredBy = null;
      if (stateData.ref) {
        const q = String(stateData.ref).trim().toUpperCase();
        const refUser = await one(
          'SELECT id FROM users WHERE UPPER(referral_code) = ? OR phone = ? LIMIT 1',
          [q, q]
        );
        if (refUser) referredBy = refUser.id;
      }

      let codeRef = generateReferralCode();
      while (await one('SELECT id FROM users WHERE referral_code = ?', [codeRef])) {
        codeRef = generateReferralCode();
      }

      const randomPass = hashPassword(crypto.randomBytes(24).toString('hex'));
      const googleAvatar = profile.picture || null;

      const info = await run(
        `INSERT INTO users
         (email, password_hash, name, referral_code, referred_by, google_id, phone, marketing_opt_in, email_verified_at, avatar_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ${sqlNow()}, ?, 'active')`,
        [
          email,
          randomPass,
          profile.name || email.split('@')[0],
          codeRef,
          referredBy,
          profile.id,
          null,
          googleAvatar,
        ]
      );
      user = await one('SELECT * FROM users WHERE id = ?', [info.lastInsertRowid]);
    } else {
      if (user.status === 'banned') {
        throw new Error('Tài khoản này đã bị tạm khóa bởi quản trị viên');
      }

      const googleAvatar = profile.picture || user.avatar_url || null;
      await run(
        `UPDATE users
         SET google_id = COALESCE(google_id, ?),
             email_verified_at = COALESCE(email_verified_at, ${sqlNow()}),
             avatar_url = COALESCE(?, avatar_url),
             status = CASE WHEN status = 'inactive' THEN 'active' ELSE status END
         WHERE id = ?`,
        [profile.id, googleAvatar, user.id]
      );
      user = await one('SELECT * FROM users WHERE id = ?', [user.id]);
    }

    const jwt = signToken(user);
    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone || null,
      role: user.role || 'user',
      avatar_url: user.avatar_url || null,
      referral_code: user.referral_code || null,
    };

    if (sid) {
      const sessionPayload = {
        jwt,
        user: safeUser,
        createdAt: Date.now(),
      };
      pendingOAuthSessions.set(sid, sessionPayload);
      setSetting(`oauth_sid_${sid}`, JSON.stringify(sessionPayload)).catch(() => {});
    }

    return { jwt, user: safeUser };
  })();

  inFlightCodeExchanges.set(dedupeKey, task);
  try {
    return await task;
  } finally {
    inFlightCodeExchanges.delete(dedupeKey);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [sid, data] of pendingOAuthSessions.entries()) {
    if ((data.consumedAt && now - data.consumedAt > 20 * 1000) || (now - data.createdAt > 5 * 60 * 1000)) {
      pendingOAuthSessions.delete(sid);
    }
  }
}, 15 * 1000);

/**
 * Xác minh Signed State Token (Hạn dùng 15 phút)
 */
function verifySignedState(stateStr) {
  try {
    if (!stateStr || typeof stateStr !== 'string') return null;
    const raw = Buffer.from(stateStr, 'base64url').toString('utf8');
    const parts = raw.split('.');
    if (parts.length !== 4) return null;
    const [nonce, tsStr, ref, sig] = parts;
    const ts = Number(tsStr);
    if (!ts || isNaN(ts) || Date.now() - ts > 15 * 60 * 1000) {
      return null; // Hết hạn sau 15 phút
    }
    const secret = getOAuthSecret();
    const expectedSig = crypto.createHmac('sha256', secret).update(`${nonce}.${tsStr}.${ref}`).digest('hex').slice(0, 16);
    if (sig === expectedSig) {
      const [refCode, clientMode, sessionId] = (ref || '').split('|');
      return {
        ref: refCode || null,
        clientMode: clientMode || 'web',
        isApp: clientMode === 'app' || clientMode === 'asweb',
        sessionId: sessionId || null,
        ts,
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}

router.get('/check-session', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  const sid = req.query.session_id ? String(req.query.session_id).replace(/[^a-zA-Z0-9_-]/g, '') : '';
  if (!sid) {
    return res.status(400).json({ error: 'Thiếu session_id' });
  }
  let entry = pendingOAuthSessions.get(sid);
  if (!entry) {
    try {
      const raw = getSetting(`oauth_sid_${sid}`, '');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.jwt && Date.now() - Number(parsed.createdAt || 0) < 10 * 60 * 1000) {
          entry = parsed;
          pendingOAuthSessions.set(sid, entry);
        }
      }
    } catch {}
  }
  if (!entry) {
    return res.json({ pending: true });
  }
  if (!entry.consumedAt) {
    entry.consumedAt = Date.now();
  }
  setAuthCookie(res, entry.jwt);
  return res.json({ success: true, token: entry.jwt, user: entry.user || null });
});

router.get('/status', (_req, res) => {
  res.json({
    enabled: Boolean(clientId() && clientSecret()),
    clientId: clientId() ? clientId().slice(0, 12) + '…' : '',
  });
});

function buildGoogleOAuthUrl(req) {
  const id = clientId();
  if (!id || !clientSecret()) return null;

  const referral = /^[A-Z0-9]{4,20}$/i.test(String(req.query.ref || ''))
    ? String(req.query.ref).toUpperCase()
    : '';

  const isAsWeb = req.query.mode === 'asweb';
  const isApp =
    isAsWeb ||
    req.query.platform === 'app' ||
    req.query.isApp === '1' ||
    /CashZone/i.test(req.headers['user-agent'] || '');

  const modeStr = isAsWeb ? 'asweb' : isApp ? 'app' : 'web';
  const sessionId = req.query.session_id ? String(req.query.session_id).replace(/[^a-zA-Z0-9_-]/g, '') : '';

  const stateToken = createSignedState(`${referral}|${modeStr}|${sessionId}`);

  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state: stateToken,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

router.get('/url', (req, res) => {
  const url = buildGoogleOAuthUrl(req);
  if (!url) {
    return res.status(503).json({
      error: 'Google OAuth chưa cấu hình. Cần GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET trên server.',
    });
  }
  res.json({ url });
});

router.get('/start', (req, res) => {
  const url = buildGoogleOAuthUrl(req);
  if (!url) {
    return res.status(503).json({
      error: 'Google OAuth chưa cấu hình. Cần GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET trên server.',
    });
  }
  res.redirect(url);
});

router.post('/exchange', async (req, res) => {
  try {
    const code = req.body?.code || req.query?.code;
    const state = req.body?.state || req.query?.state;
    if (!code) return res.status(400).json({ error: 'Thiếu mã xác thực từ Google (Code)' });
    if (!state || typeof state !== 'string') {
      return res.status(400).json({ error: 'Thiếu tham số bảo mật OAuth (State)' });
    }
    const stateData = verifySignedState(state);
    if (!stateData) {
      return res.status(400).json({ error: 'Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại!' });
    }
    const { jwt, user } = await exchangeGoogleCodeAndLogin({ code, stateData, req });
    setAuthCookie(res, jwt);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, token: jwt, user });
  } catch (e) {
    console.error('[Google OAuth Exchange Error]:', e?.message || e);
    return res.status(400).json({ error: e?.message || 'Google login failed' });
  }
});

router.get('/callback', async (req, res) => {
  const base = frontendBase(req);
  const fail = (msg) => {
    console.error('[Google OAuth Callback Error]:', msg);
    res.redirect(`${base}/login?error=${encodeURIComponent(msg || 'Google login failed')}`);
  };

  try {
    const { code, state, error: googleErr, error_description } = req.query;
    if (googleErr) {
      return fail(error_description || googleErr || 'Đăng nhập Google bị hủy');
    }
    if (!code) return fail('Thiếu mã xác thực từ Google (Code)');
    if (!state || typeof state !== 'string') return fail('Thiếu tham số bảo mật OAuth (State)');

    // Xác minh Signed State Token
    const stateData = verifySignedState(state);
    if (!stateData) {
      return fail('Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại!');
    }

    const { jwt } = await exchangeGoogleCodeAndLogin({ code, stateData, req });
    setAuthCookie(res, jwt);
    res.setHeader('Cache-Control', 'no-store');

    if (stateData?.clientMode === 'asweb') {
      return res.redirect(`cashzone://auth/callback?token=${encodeURIComponent(jwt)}#token=${encodeURIComponent(jwt)}`);
    }

    const reqUa = req.headers['user-agent'] || '';
    const isInsideCashZoneWebView = /CashZoneAndroid|CashZoneIOS/i.test(reqUa);

    // Nếu đang ở trực tiếp bên trong WebView của App CashZone (không phải trình duyệt ngoài),
    // chuyển thẳng vào /auth/callback kèm token để vào thẳng Dashboard ngay lập tức!
    if (isInsideCashZoneWebView && !stateData?.sessionId) {
      return res.redirect(`${base}/auth/callback?token=${encodeURIComponent(jwt)}#token=${encodeURIComponent(jwt)}`);
    }

    const isAndroidReq = /Android/i.test(reqUa);
    const isApp = stateData?.isApp || Boolean(stateData?.sessionId);
    if (isApp) {
      res.removeHeader('Content-Security-Policy');
      const isIosReq = /iPhone|iPad|iPod/i.test(reqUa);
      const isWebClip = Boolean(stateData?.sessionId?.startsWith('clip_'));
      const webFallbackUrl = `${base}/auth/callback?token=${encodeURIComponent(jwt)}#token=${encodeURIComponent(jwt)}`;
      const deepLinkUrl = `cashzone://auth/callback?token=${encodeURIComponent(jwt)}#token=${encodeURIComponent(jwt)}`;
      const androidIntentUrl = `intent://auth/callback?token=${encodeURIComponent(jwt)}#Intent;scheme=cashzone;package=vn.cashzone.app;S.browser_fallback_url=${encodeURIComponent(webFallbackUrl)};end`;
      const initialHref = isAndroidReq ? androidIntentUrl : isWebClip ? webFallbackUrl : deepLinkUrl;
      const initialBtnText = isWebClip ? 'Tiếp Tục Vào CashZone Ngay →' : 'Mở Ứng Dụng CashZone Ngay →';

      return res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Đăng nhập CashZone thành công</title>
</head>
<body style="margin:0;padding:20px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:92vh;box-sizing:border-box;">
  <div style="max-width:400px;width:100%;background:#ffffff;padding:28px 22px;border-radius:24px;border:1px solid #e2e8f0;text-align:center;box-shadow:0 14px 36px rgba(15,23,42,0.08);box-sizing:border-box;">
    <div style="width:60px;height:60px;margin:0 auto 14px;border-radius:50%;background:#10b981;color:#ffffff;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;box-shadow:0 8px 20px rgba(16,185,129,0.28);">✓</div>
    <h2 style="margin:0 0 8px 0;font-size:22px;font-weight:800;color:#0f172a;letter-spacing:-0.3px;">Đăng nhập thành công!</h2>
    <p id="sub-msg" style="margin:0 0 20px 0;font-size:15px;color:#475569;line-height:1.5;">
      Tài khoản Google đã kết nối với <b>CashZone</b>.
    </p>
    <div id="ios-guide" style="display:${isIosReq ? 'block' : 'none'};background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:18px;padding:18px 16px;margin-bottom:18px;text-align:left;color:#064e3b;">
      <div style="font-size:14px;font-weight:800;color:#047857;margin-bottom:12px;">Cách quay lại App CashZone:</div>
      ${isWebClip
        ? `<div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:12px;">
             <span style="flex-shrink:0;width:24px;height:24px;border-radius:50%;background:#10b981;color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;">1</span>
             <span style="font-size:15.5px;line-height:1.5;color:#0f172a;">Bấm <b>◀ CashZone</b> ở góc trên bên trái <span style="color:#475569;">(hoặc mở lại icon CashZone ngoài màn hình chính)</span>.</span>
           </div>
           <div style="display:flex;align-items:flex-start;gap:10px;">
             <span style="flex-shrink:0;width:24px;height:24px;border-radius:50%;background:#10b981;color:#fff;font-size:13px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;">2</span>
             <span style="font-size:15.5px;line-height:1.5;color:#0f172a;">App sẽ <b>tự động đăng nhập</b> ngay lập tức.</span>
           </div>
           <div style="margin-top:12px;padding-top:10px;border-top:1px dashed #a7f3d0;color:#047857;font-size:13px;">Bạn có thể đóng tab Safari này sau khi quay lại app.</div>`
        : '<div style="font-size:15px;line-height:1.6;color:#0f172a;">Bấm <b>◀ CashZone</b> ở góc trên bên trái màn hình (hoặc mở lại icon <b>CashZone</b>) để vào thẳng trang chủ.</div>'}
    </div>
    <a id="continue-btn" href="${initialHref}" style="display:${isWebClip ? 'none' : 'block'};width:100%;box-sizing:border-box;padding:15px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;border-radius:14px;font-weight:800;text-decoration:none;font-size:15px;box-shadow:0 4px 12px rgba(16,185,129,0.3);">
      ${initialBtnText}
    </a>
    ${isWebClip ? `<a href="${webFallbackUrl}" style="display:inline-block;margin-top:4px;padding:8px 12px;color:#059669;font-size:13.5px;font-weight:600;text-decoration:underline;">Hoặc dùng tiếp CashZone trên Safari →</a>` : ''}
  </div>
  <script>
    const jwt = ${JSON.stringify(jwt)};
    const isWebClip = ${JSON.stringify(isWebClip)};
    const webFallbackUrl = ${JSON.stringify(webFallbackUrl)};
    const intentUrl = ${JSON.stringify(androidIntentUrl)};
    const schemeUrl = ${JSON.stringify(deepLinkUrl)};
    try {
      localStorage.setItem("cz_token", jwt);
      localStorage.setItem("token", jwt);
      localStorage.setItem("cz_auth_token_backup", jwt);
      document.cookie = "token=" + encodeURIComponent(jwt) + "; path=/; max-age=31536000; SameSite=Lax";
    } catch(e) {}
    const ua = navigator.userAgent || "";
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isInsideAppWebView = /CashZoneAndroid|CashZoneIOS/i.test(ua);
    if (isInsideAppWebView) {
      window.location.replace(webFallbackUrl);
    } else if (isIOS) {
      document.getElementById("ios-guide").style.display = "block";
      if (!isWebClip) {
        try { window.location.replace(schemeUrl); } catch(e) {}
      }
    } else if (isAndroid) {
      const btn = document.getElementById("continue-btn");
      btn.innerText = "Mở Ứng Dụng CashZone Ngay →";
      btn.href = intentUrl;
      // Chrome Custom Tab: intent:// mở App ngay (an toàn hơn cashzone:// vốn có thể bị chặn / ra trang lỗi)
      try { window.location.replace(intentUrl); } catch(e) {}
      setTimeout(function() {
        if (document.visibilityState !== "hidden") {
          try { window.location.href = schemeUrl; } catch(e) {}
        }
      }, 900);
    }
  </script>
</body>
</html>`);
    }
    
    // Chuyển hướng về Frontend đính kèm token trên cả Query và Fragment để tương thích 100% mọi Webview
    res.redirect(`${base}/auth/callback?token=${encodeURIComponent(jwt)}#token=${encodeURIComponent(jwt)}`);
  } catch (e) {
    console.error('[Google OAuth Catch]', e);
    fail(e.message);
  }
});

export default router;
