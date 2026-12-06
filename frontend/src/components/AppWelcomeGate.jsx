import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { authApi, checkPendingOAuthSession, setToken, startSmartGoogleAuth } from '../lib/api';
import { saveEmailVerificationSession } from '../lib/emailVerification';
import { getAttributionPayload } from '../utils/attributionTracker';

export function isRunningInAppMode() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true;
    if (window.CashZoneNativeNotify) return true;
    const ua = navigator.userAgent || '';
    if (/CashZoneAndroid|CashZoneIOS/i.test(ua)) return true;
    if (document.referrer && document.referrer.startsWith('android-app://')) return true;
    if (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches
    ) {
      return true;
    }
    if (window.navigator.standalone === true) return true;
    const params = new URLSearchParams(window.location.search);
    if (
      params.get('source') === 'pwa' ||
      params.get('app') === '1' ||
      params.get('utm_source') === 'ios_app_profile' ||
      params.get('utm_source') === 'pwa'
    ) {
      sessionStorage.setItem('cz_app_mode_active', '1');
      return true;
    }
    if (sessionStorage.getItem('cz_app_mode_active') === '1') return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function isAppInstalledSync() {
  if (typeof window === 'undefined') return false;
  if (isRunningInAppMode()) {
    try {
      localStorage.setItem('cz_app_installed', '1');
    } catch {
      /* ignore */
    }
    return true;
  }
  try {
    if (
      localStorage.getItem('cz_app_installed') === '1' ||
      localStorage.getItem('pwa_bonus_claimed') === 'true'
    ) {
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

export async function detectAppInstalled() {
  if (isAppInstalledSync()) return true;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.getInstalledRelatedApps === 'function') {
      const relatedApps = await navigator.getInstalledRelatedApps();
      if (Array.isArray(relatedApps) && relatedApps.length > 0) {
        try {
          localStorage.setItem('cz_app_installed', '1');
        } catch {
          /* ignore */
        }
        return true;
      }
    }
  } catch {
    /* ignore */
  }
  return false;
}

export default function AppWelcomeGate({ initialMode = 'login' }) {
  const { user, login, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const pollTimerRef = useRef(null);

  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [regType, setRegType] = useState('phone'); // 'phone' | 'email'
  const [identifier, setIdentifier] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [referralCode, setReferralCode] = useState(params.get('ref') || '');
  const [captcha, setCaptcha] = useState({ token: '', question: '' });
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [error, setError] = useState('');
  const identifierInputRef = useRef(null);
  const passwordInputRef = useRef(null);

  function syncAutofilledInputs() {
    const domId = identifierInputRef.current?.value;
    const domPw = passwordInputRef.current?.value;
    if (typeof domId === 'string' && domId !== identifier) {
      setIdentifier(domId);
    }
    if (typeof domPw === 'string' && domPw !== password) {
      setPassword(domPw);
    }
    return {
      syncedId: typeof domId === 'string' ? domId : identifier,
      syncedPw: typeof domPw === 'string' ? domPw : password,
    };
  }

  async function loadCaptcha() {
    try {
      const data = await authApi.captcha();
      setCaptcha({ token: data.captchaToken, question: data.question });
      setCaptchaAnswer('');
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    const savedId = localStorage.getItem('cz_remembered_login');
    if (savedId) setIdentifier(savedId);
    if (params.get('error')) setError(params.get('error'));
  }, [params]);

  useEffect(() => {
    if (mode === 'register') {
      loadCaptcha();
    }
  }, [mode]);

  const redirectTarget = (() => {
    const r = params.get('redirect') || location.state?.from;
    if (typeof r === 'string' && r.startsWith('/') && !r.startsWith('//') && r !== '/login' && r !== '/register') {
      return r;
    }
    return '/dashboard';
  })();

  useEffect(() => {
    if (user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [user, navigate, redirectTarget]);

  useEffect(() => {
    let active = true;
    let syncing = false;
    const syncGoogle = async () => {
      if (syncing || !active) return;
      syncing = true;
      try {
        const ok = await checkPendingOAuthSession();
        if (ok && active) {
          setGoogleConnecting(true);
          await Promise.race([
            refresh().catch(() => {}),
            new Promise((r) => setTimeout(r, 1500)),
          ]);
          if (active) navigate(redirectTarget, { replace: true });
        }
      } finally {
        syncing = false;
      }
    };
    syncGoogle();
    const interval = setInterval(syncGoogle, 700);
    const onFocusOrVis = () => {
      if (document.visibilityState === 'visible') syncGoogle();
    };
    window.addEventListener('focus', onFocusOrVis);
    window.addEventListener('visibilitychange', onFocusOrVis);
    return () => {
      active = false;
      clearInterval(interval);
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      window.removeEventListener('focus', onFocusOrVis);
      window.removeEventListener('visibilitychange', onFocusOrVis);
    };
  }, [navigate, redirectTarget, refresh]);

  // Đăng nhập nhanh bằng FaceID / Vân tay (WebAuthn Device Biometrics)
  async function handleBiometricLogin() {
    setError('');
    try {
      if (!agreedTerms) {
        setError('Vui lòng tích đồng ý với Điều khoản sử dụng và Chính sách bảo mật để tiếp tục');
        return;
      }
      const savedBioToken = localStorage.getItem('cz_biometric_token');
      const savedId = localStorage.getItem('cz_remembered_login') || identifier;

      if (!window.PublicKeyCredential) {
        toast.error('Thiết bị hoặc trình duyệt hiện tại chưa bật cảm biến Sinh trắc học (FaceID / Vân tay).');
        return;
      }

      if (!savedBioToken) {
        // Nếu người dùng đã nhập mật khẩu, cho phép kích hoạt đăng nhập + lưu FaceID/Vân tay cho lần sau
        if (identifier.trim() && password.length >= 6) {
          toast('Đang xác thực tài khoản và kích hoạt FaceID / Vân tay...', { icon: '🔐' });
          await handleFormSubmit({ preventDefault: () => {} }, true);
          return;
        }
        toast('Vui lòng đăng nhập bằng mật khẩu hoặc Google lần đầu để bật mở khóa FaceID / Vân tay trên máy này!', {
          icon: '👆',
          duration: 4000,
        });
        return;
      }

      // Gọi xác thực sinh trắc học thiết bị nếu có credential ID
      const credIdB64 = localStorage.getItem('cz_biometric_cred_id');
      if (credIdB64 && navigator.credentials?.get) {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const rawId = Uint8Array.from(atob(credIdB64), (c) => c.charCodeAt(0));
        await navigator.credentials.get({
          publicKey: {
            challenge,
            allowCredentials: [{ id: rawId, type: 'public-key' }],
            userVerification: 'required',
            timeout: 60000,
          },
        });
      }

      setToken(savedBioToken);
      await refresh();
      toast.success(`Chào mừng ${savedId || 'bạn'} quay lại bằng FaceID / Vân tay!`);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError('Xác thực FaceID / Vân tay bị hủy hoặc đã hết hạn. Vui lòng nhập mật khẩu.');
    }
  }

  async function registerDeviceBiometricIfSupported(jwtToken, userIdentifier) {
    try {
      if (!jwtToken) return;
      localStorage.setItem('cz_biometric_token', jwtToken);
      if (window.PublicKeyCredential && navigator.credentials?.create && !localStorage.getItem('cz_biometric_cred_id')) {
        const available = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable?.();
        if (available) {
          const challenge = new Uint8Array(32);
          const userId = new Uint8Array(16);
          window.crypto.getRandomValues(challenge);
          window.crypto.getRandomValues(userId);
          const cred = await navigator.credentials.create({
            publicKey: {
              challenge,
              rp: { name: 'CashZone.vn' },
              user: {
                id: userId,
                name: userIdentifier || 'member@cashzone.vn',
                displayName: userIdentifier || 'Thành viên CashZone',
              },
              pubKeyCredParams: [
                { type: 'public-key', alg: -7 },
                { type: 'public-key', alg: -257 },
              ],
              authenticatorSelection: {
                authenticatorAttachment: 'platform',
                userVerification: 'required',
              },
              timeout: 45000,
            },
          });
          if (cred?.rawId) {
            const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
            localStorage.setItem('cz_biometric_cred_id', b64);
          }
        }
      }
    } catch {
      /* ignore optional biometric registration cancel */
    }
  }

  async function handleFormSubmit(e, enableBio = false) {
    e?.preventDefault?.();
    setError('');

    if (!agreedTerms) {
      setError('Vui lòng tích đồng ý với Điều khoản sử dụng và Chính sách bảo mật để tiếp tục');
      return;
    }

    if (mode === 'login') {
      const { syncedId, syncedPw } = syncAutofilledInputs();
      const idTrim = String(syncedId || '').trim();
      const pwVal = String(syncedPw || '');
      if (!idTrim) {
        setError('Vui lòng nhập tài khoản, số điện thoại hoặc email');
        return;
      }
      if (!pwVal || pwVal.length < 6) {
        setError('Vui lòng nhập mật khẩu (tối thiểu 6 ký tự)');
        return;
      }

      setLoading(true);
      try {
        localStorage.setItem('cz_remembered_login', idTrim);
        const result = await login(idTrim, pwVal);
        if (result?.verificationRequired) {
          saveEmailVerificationSession(result);
          navigate('/verify-email', { replace: true });
          return;
        }
        const currentToken = localStorage.getItem('token');
        if (currentToken) {
          localStorage.setItem('cz_biometric_token', currentToken);
          if (enableBio) {
            await registerDeviceBiometricIfSupported(currentToken, idTrim);
          }
        }
        navigate(redirectTarget, { replace: true });
      } catch (err) {
        setError(err.message || 'Thông tin đăng nhập chưa chính xác.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Chế độ Đăng Ký Tài Khoản (Bắt buộc nhập Captcha; Email -> gửi OTP về mail; SĐT -> vào luôn)
    if (!captchaAnswer.trim()) {
      setError('Vui lòng nhập kết quả phép tính xác minh (Captcha)');
      return;
    }
    if (!password || password.length < 6) {
      setError('Mật khẩu phải từ 6 ký tự trở lên');
      return;
    }

    setLoading(true);
    try {
      if (regType === 'phone') {
        const rawPhone = regPhone.trim().replace(/[\s.\-()]/g, '');
        if (!rawPhone) {
          setError('Vui lòng nhập số điện thoại di động Việt Nam');
          setLoading(false);
          return;
        }
        const res = await authApi.registerPhone({
          phone: rawPhone,
          password,
          name: name.trim() || `Thành viên ${rawPhone.slice(-4)}`,
          referralCode: referralCode.trim() || undefined,
          captchaToken: captcha.token,
          captchaAnswer: captchaAnswer.trim(),
          campaignCode: localStorage.getItem('campaignCode') || undefined,
          attribution: getAttributionPayload(),
        });
        if (res?.token) {
          localStorage.setItem('cz_remembered_login', rawPhone);
          setToken(res.token);
          localStorage.setItem('cz_biometric_token', res.token);
          await refresh();
          toast.success('🎉 Đăng ký tài khoản thành công!');
          navigate(redirectTarget, { replace: true });
          return;
        }
      } else {
        const rawEmail = regEmail.trim().toLowerCase();
        if (!rawEmail || !rawEmail.includes('@')) {
          setError('Vui lòng nhập địa chỉ Email hợp lệ');
          setLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('Đăng ký bằng Email yêu cầu mật khẩu từ 8 ký tự trở lên');
          setLoading(false);
          return;
        }
        const res = await authApi.register({
          email: rawEmail,
          password,
          name: name.trim() || rawEmail.split('@')[0],
          referralCode: referralCode.trim() || undefined,
          captchaToken: captcha.token,
          captchaAnswer: captchaAnswer.trim(),
          campaignCode: localStorage.getItem('campaignCode') || undefined,
          attribution: getAttributionPayload(),
        });
        localStorage.setItem('cz_remembered_login', rawEmail);
        if (res?.verificationRequired) {
          saveEmailVerificationSession(res);
          toast.success('📩 Đã gửi mã OTP xác thực về Email của bạn!');
          navigate('/verify-email', { replace: true });
          return;
        }
        if (res?.token) {
          setToken(res.token);
          localStorage.setItem('cz_biometric_token', res.token);
          await refresh();
          navigate(redirectTarget, { replace: true });
        }
      }
    } catch (err) {
      setError(err.message || 'Đăng ký không thành công, vui lòng kiểm tra lại.');
      loadCaptcha();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-[100dvh] w-full bg-white text-slate-900 flex flex-col justify-between px-5 py-5 overflow-y-auto select-none"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(2.75rem, calc(env(safe-area-inset-bottom, 0px) + 1.5rem))',
      }}
    >
      {/* Top Close / Back bar */}
      <div className="max-w-sm mx-auto w-full flex items-center justify-between">
        {!isRunningInAppMode() ? (
          <button
            type="button"
            onClick={() => navigate('/')}
            className="p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-full transition cursor-pointer"
            aria-label="Đóng"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        ) : (
          <div className="h-4" />
        )}
      </div>

      {/* Main Centered Login / Register Card */}
      <div className="max-w-sm mx-auto w-full my-auto py-2">
        {/* Brand Logo */}
        <div className="flex flex-col items-center mb-5">
          <div className="inline-flex items-center gap-1.5 mb-1.5">
            <span className="text-3xl font-black tracking-tight text-emerald-600">Cash</span>
            <span className="text-3xl font-black tracking-tight text-slate-900">Zone</span>
            <span className="rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 px-1.5 py-0.5 text-[11px] font-black text-white shadow-2xs">
              .VN
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            {mode === 'login' ? 'Đăng Nhập' : 'Tạo Tài Khoản Mua Sắm'}
          </h1>
          {mode === 'register' && (
            <p className="text-xs text-slate-500 mt-1 text-center">
              Đăng ký bằng Số điện thoại (vào ngay) hoặc Email (nhận mã OTP)
            </p>
          )}
        </div>

        {mode === 'register' && (
          <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setRegType('phone');
                setError('');
              }}
              className={`py-2.5 rounded-xl transition cursor-pointer ${
                regType === 'phone'
                  ? 'bg-white shadow text-slate-900 font-extrabold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              📱 Dùng Số điện thoại
            </button>
            <button
              type="button"
              onClick={() => {
                setRegType('email');
                setError('');
              }}
              className={`py-2.5 rounded-xl transition cursor-pointer ${
                regType === 'email'
                  ? 'bg-white shadow text-slate-900 font-extrabold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              ✉️ Dùng Email (OTP)
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-bold text-red-600 text-center">
            {error}
          </div>
        )}

        <form onSubmit={(e) => handleFormSubmit(e, false)} className="space-y-3">
          {mode === 'login' ? (
            <div className="relative flex items-center">
              <span className="absolute left-3.5 text-slate-400 pointer-events-none">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <input
                ref={identifierInputRef}
                name="username"
                autoComplete="username"
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                onInput={(e) => setIdentifier(e.target.value)}
                placeholder="Số điện thoại hoặc Email"
                required
                className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 pl-11 pr-4 py-3.5 text-[15px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition"
              />
            </div>
          ) : regType === 'phone' ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Số điện thoại của bạn</label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Ví dụ: 0901234567"
                  required
                  className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Họ và tên của bạn</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  required
                  className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Tên của bạn</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Hoàng Tiến"
                  required
                  className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Email nhận mã OTP</label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="ban@gmail.com"
                  required
                  className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/15 px-3.5 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none transition"
                />
              </div>
            </>
          )}

          {/* Input 2: Password + Eye Toggle */}
          <div>
            {mode === 'register' && (
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Mật khẩu {regType === 'email' ? '(Từ 8 ký tự)' : '(Từ 6 ký tự)'}
              </label>
            )}
            <div className="relative flex items-center rounded-xl border border-slate-200 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/15 transition">
              <span className="pl-3.5 pr-2 text-slate-400 pointer-events-none">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </span>
              <input
                ref={passwordInputRef}
                name="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onInput={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? (regType === 'email' ? 'Từ 8 ký tự' : 'Từ 6 ký tự') : 'Mật khẩu'}
                required
                className="w-full py-3 pr-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none bg-transparent"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.preventDefault();
                  syncAutofilledInputs();
                  setShowPassword((prev) => !prev);
                }}
                className="px-3.5 py-2.5 border-l border-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
                tabIndex={-1}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Xem mật khẩu'}
              >
                {showPassword ? (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Mã giới thiệu <span className="font-normal text-slate-400">(không bắt buộc)</span>
                </label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: CASHZONE hoặc SĐT người mời"
                  className="w-full rounded-xl border border-slate-200 focus:border-emerald-600 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none uppercase"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Kiểm tra nhanh</label>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                  <span className="rounded-xl bg-[#fff3e6] px-3 py-2.5 text-sm font-black tabular-nums text-[#9a4b22]">
                    {captcha.question || '…'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={captchaAnswer}
                    onChange={(e) => setCaptchaAnswer(e.target.value)}
                    placeholder="Kết quả"
                    required
                    className="w-full min-w-0 rounded-xl border border-slate-200 focus:border-emerald-600 px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={loadCaptcha}
                    className="rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2.5 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Đổi
                  </button>
                </div>
              </div>
            </>
          )}

          {mode === 'login' && (
            <div className="text-center py-1">
              <Link
                to="/forgot-password"
                className="text-sm font-bold text-slate-800 hover:text-emerald-600 transition"
              >
                Quên mật khẩu?
              </Link>
            </div>
          )}

          {/* Checkbox đồng ý Điều khoản & Chính sách bảo mật */}
          <label className="flex items-start gap-2.5 cursor-pointer select-none py-1 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={agreedTerms}
              onChange={(e) => {
                setAgreedTerms(e.target.checked);
                if (e.target.checked && error.includes('Điều khoản')) setError('');
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
            />
            <span className="leading-relaxed">
              Tôi đồng ý với{' '}
              <Link to="/terms" className="font-bold text-emerald-700 underline hover:text-emerald-800">
                Điều khoản sử dụng
              </Link>{' '}
              và{' '}
              <Link to="/privacy" className="font-bold text-emerald-700 underline hover:text-emerald-800">
                Chính sách bảo mật
              </Link>{' '}
              của CashZone.vn
            </span>
          </label>

          {/* Main Button + Biometric FaceID / TouchID Button */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-[15px] py-3.5 shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              {loading
                ? 'Đang xử lý...'
                : mode === 'login'
                ? 'Đăng nhập'
                : 'Đăng ký nhận +5.000đ'}
            </button>

            {mode === 'login' && (
              <button
                type="button"
                onClick={handleBiometricLogin}
                title="Đăng nhập nhanh bằng FaceID / Vân tay"
                className="flex h-[50px] w-[52px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-emerald-50 hover:border-emerald-500 text-slate-700 transition cursor-pointer active:scale-95"
              >
                {/* FaceID / Biometric Scan SVG Icon */}
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                  <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  <path d="M9 9h.01" />
                  <path d="M15 9h.01" />
                  <path d="M12 9v4" />
                  <path d="M9.5 15a3.5 3.5 0 0 0 5 0" />
                </svg>
              </button>
            )}
          </div>
        </form>

        {/* Divider Hoặc đăng nhập với */}
        <div className="flex items-center gap-3 my-6">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-semibold text-slate-600">Hoặc đăng nhập với</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        {/* Google 1-Tap Login Icon Button */}
        <div className="flex flex-col items-center justify-center gap-2 mb-6">
          <button
            type="button"
            disabled={googleConnecting}
            onClick={(e) => {
              if (!agreedTerms) {
                setAgreedTerms(true);
              }
              setError('');
              setGoogleConnecting(true);
              const safetyTimer = setTimeout(() => setGoogleConnecting(false), 45000);
              startSmartGoogleAuth({
                e,
                refCode: referralCode.trim(),
                pollTimerRef,
                onCancel: (reason) => {
                  clearTimeout(safetyTimer);
                  setGoogleConnecting(false);
                  if (reason === 'closed') {
                    setError('Chưa nhận được xác nhận từ Google. Nếu bạn đã chọn tài khoản, hãy bấm lại nút Google để thử lại.');
                  }
                },
                onError: (msg) => {
                  clearTimeout(safetyTimer);
                  setGoogleConnecting(false);
                  setError(msg);
                },
                onSuccess: async () => {
                  clearTimeout(safetyTimer);
                  setGoogleConnecting(true);
                  await Promise.race([
                    refresh().catch(() => {}),
                    new Promise((r) => setTimeout(r, 1500)),
                  ]);
                  navigate(redirectTarget, { replace: true });
                },
              });
            }}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-3 px-4 font-bold text-sm text-slate-800 shadow-2xs transition cursor-pointer active:scale-95 disabled:opacity-60"
            title="Đăng nhập bằng Google"
          >
            <svg width="22" height="22" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
              <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
              <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
              <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
            </svg>
            <span>{googleConnecting ? 'Đang kết nối Google vào ứng dụng...' : 'Tiếp tục nhanh bằng Google'}</span>
          </button>
          {googleConnecting &&
            typeof window !== 'undefined' &&
            /iPhone|iPad|iPod/i.test(window.navigator?.userAgent || '') &&
            !/CashZoneIOS/i.test(window.navigator?.userAgent || '') && (
              <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-center text-[12px] leading-snug text-emerald-800">
                Chọn tài khoản Google trên Safari, sau đó <b>quay lại biểu tượng CashZone</b> — ứng dụng sẽ tự đăng nhập.
              </p>
            )}
        </div>

        {/* Bottom Switch Outline Button */}
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError('');
          }}
          className="w-full rounded-xl border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 font-bold text-[15px] py-3.5 transition cursor-pointer"
        >
          {mode === 'login' ? 'Đăng ký tài khoản' : 'Đã có tài khoản? Đăng nhập'}
        </button>
      </div>

      <div className="max-w-sm mx-auto w-full text-center text-[11px] text-slate-400">
        Bằng việc tiếp tục, bạn đồng ý với{' '}
        <Link to="/terms" className="underline hover:text-slate-600">
          Điều khoản &amp; Chính sách
        </Link>{' '}
        của CashZone.vn
      </div>
    </div>
  );
}
