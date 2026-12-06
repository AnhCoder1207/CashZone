import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import confetti from 'canvas-confetti';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { authApi, googleAuthStartUrl, publicApi, setToken, startSmartGoogleAuth } from '../lib/api';
import { saveEmailVerificationSession } from '../lib/emailVerification';
import Icon from '../components/Icon';
import { getAttributionPayload } from '../utils/attributionTracker';
import { trackGoogleAdsSignUp } from '../lib/adsTracking';

export default function Register() {
  const { user, register, refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const referralFromUrl = params.get('ref') || '';
  const emailFromUrl = params.get('email') || '';
  const [showOptional, setShowOptional] = useState(Boolean(referralFromUrl));
  const pollTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);
  const [form, setForm] = useState({
    name: '',
    email: emailFromUrl,
    phone: '',
    password: '',
    referralCode: referralFromUrl,
    captchaAnswer: '',
    website: '',
  });
  const [captcha, setCaptcha] = useState({ token: '', question: '' });
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleOn, setGoogleOn] = useState(true);
  const [regSuccessData, setRegSuccessData] = useState(null);
  const [isJustRegistered, setIsJustRegistered] = useState(false);
  const [countdown, setCountdown] = useState(8);
  const [copiedRef, setCopiedRef] = useState(false);

  async function loadCaptcha() {
    try {
      const data = await authApi.captcha();
      setCaptcha({ token: data.captchaToken, question: data.question });
      setForm((current) => ({ ...current, captchaAnswer: '' }));
    } catch (err) {
      setError(err.message || 'Chưa tải được câu xác minh. Bạn thử lại nhé.');
    }
  }

  const [referrerName, setReferrerName] = useState('');

  useEffect(() => {
    const q = (form.referralCode || '').trim();
    if (q.length < 6) {
      setReferrerName('');
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await authApi.referrer(q);
        if (res.found && res.name) setReferrerName(res.name);
        else setReferrerName('');
      } catch (e) {
        setReferrerName('');
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.referralCode]);

  useEffect(() => {
    if (user && !regSuccessData && !isJustRegistered) {
      navigate('/dashboard', { replace: true });
      return;
    }
    loadCaptcha();
    publicApi.config().then(c => {
      if (c?.googleAuthEnabled !== undefined) {
        setGoogleOn(Boolean(c.googleAuthEnabled));
      }
    }).catch(() => {});
  }, [user, navigate, regSuccessData, isJustRegistered]);

  // Countdown timer redirect sau khi đăng ký thành công
  useEffect(() => {
    if (!regSuccessData) return;
    if (countdown <= 0) {
      navigate('/dashboard', { replace: true });
      return;
    }
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [regSuccessData, countdown, navigate]);

  function set(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const [regType, setRegType] = useState('phone'); // 'phone' | 'email'

  const handleCopyRef = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code)?.catch?.(() => {});
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    if (!agreedTerms) {
      setError('Vui lòng tích đồng ý với Điều khoản sử dụng và Chính sách bảo mật để tiếp tục.');
      return;
    }
    setLoading(true);
    try {
      if (regType === 'phone') {
        const rawPhone = form.phone.trim().replace(/[\s\.\-\(\)]/g, '');
        if (!rawPhone) {
          setError('Vui lòng nhập số điện thoại di động Việt Nam');
          setLoading(false);
          return;
        }
        const vnPhoneRegex = /^(0|\+?84)(3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])\d{7}$/;
        if (!vnPhoneRegex.test(rawPhone)) {
          setError('Số điện thoại không đúng định dạng di động Việt Nam (Ví dụ: 0912345678, 038xxxxxxx, 086xxxxxxx)');
          setLoading(false);
          return;
        }
        if (!form.captchaAnswer.trim()) {
          setError('Bạn nhập giúp kết quả xác minh nhé.');
          setLoading(false);
          return;
        }
        const res = await authApi.registerPhone({
          phone: form.phone,
          name: form.name,
          password: form.password,
          referralCode: form.referralCode,
          campaignCode: localStorage.getItem('campaignCode') || undefined,
          attribution: getAttributionPayload(),
          captchaToken: captcha.token,
          captchaAnswer: form.captchaAnswer,
        });

        if (res.token) {
          setToken(res.token);
          if (refresh) await refresh();

          trackGoogleAdsSignUp({ method: 'phone', userId: res?.user?.id });
          setIsJustRegistered(true);
          setRegSuccessData({
            user: res.user,
            type: 'phone',
          });
          
          confetti({
            particleCount: 160,
            spread: 90,
            origin: { y: 0.5 },
            colors: ['#10b981', '#f59e0b', '#3b82f6', '#ec4899']
          });
          return;
        }
      } else {
        const rawEmail = (form.email || '').trim().toLowerCase();
        const allowedDomains = ['gmail.com', 'icloud.com', 'me.com', 'mac.com', 'outlook.com', 'outlook.com.vn', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'yahoo.com', 'yahoo.com.vn', 'ymail.com', 'msn.com', 'proton.me', 'protonmail.com', 'zoho.com', 'gmx.com', 'aol.com'];
        const domain = rawEmail.split('@')[1] || '';
        if (!allowedDomains.includes(domain)) {
          setError('Hệ thống chỉ chấp nhận đăng ký bằng các Email phổ biến (Gmail, iCloud, Outlook, Hotmail, Yahoo, Proton...). Vui lòng không dùng Email ảo!');
          setLoading(false);
          return;
        }
        if (!form.captchaAnswer.trim()) {
          setError('Bạn nhập giúp kết quả xác minh nhé.');
          setLoading(false);
          return;
        }
        const result = await register({
          name: form.name,
          email: form.email,
          phone: form.phone?.trim() || undefined,
          password: form.password,
          referralCode: form.referralCode,
          campaignCode: localStorage.getItem('campaignCode') || undefined,
          attribution: getAttributionPayload(),
          captchaToken: captcha.token,
          captchaAnswer: form.captchaAnswer,
          website: form.website,
        });

        if (result?.verificationRequired) {
          trackGoogleAdsSignUp({ method: 'email', userId: result?.user?.id });
          saveEmailVerificationSession(result);
          navigate('/verify-email', { replace: true });
          return;
        }

        if (result?.token) {
          setToken(result.token);
        }
        if (refresh) await refresh();

        trackGoogleAdsSignUp({ method: 'email', userId: result?.user?.id });
        setIsJustRegistered(true);
        setRegSuccessData({
          user: result?.user || { name: form.name, email: form.email, phone: form.phone },
          type: 'email',
        });

        confetti({
          particleCount: 160,
          spread: 90,
          origin: { y: 0.5 },
          colors: ['#10b981', '#f59e0b', '#3b82f6', '#ec4899']
        });
      }
    } catch (err) {
      setError(err.message);
      loadCaptcha();
    } finally {
      setLoading(false);
    }
  }

  const handleFinishRegisterAndProceed = async (targetPath = '/dashboard') => {
    if (refresh) await refresh();
    navigate(targetPath, { replace: true });
  };

  // GIAO DIỆN TRANG THÔNG BÁO ĐĂNG KÝ THÀNH CÔNG ĐẲNG CẤP
  if (regSuccessData) {
    const registeredUser = regSuccessData.user;
    return (
      <AuthShell
        eyebrow="Chào mừng thành viên mới"
        title="Đăng Ký Thành Công!"
        description="Tài khoản của bạn đã được khởi tạo sẵn sàng cho hoạt động săn hoàn tiền."
      >
        <div className="space-y-6 animate-fadeIn">
          {/* Card Thông báo Hoành tráng */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 p-6 sm:p-7 text-white shadow-2xl border border-emerald-400/30">
            <div className="relative z-10 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl shadow-inner border border-white/30 animate-bounce">
                🎉
              </div>

              <div>
                <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider">
                  TẠO TÀI KHOẢN THÀNH CÔNG 100%
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white mt-1.5 leading-tight">
                  Chúc mừng, {registeredUser.name || 'Thành viên mới'}!
                </h2>
                <p className="text-xs text-emerald-100 mt-1">
                  Tài khoản CashZone của bạn đã sẵn sàng tích luỹ tiền hoàn.
                </p>
              </div>

              {/* Thông tin tài khoản */}
              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-emerald-100 font-medium">Tài khoản đăng nhập:</span>
                  <span className="font-extrabold text-white">{registeredUser.phone || registeredUser.email}</span>
                </div>

                {registeredUser.referralCode && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/15">
                    <span className="text-emerald-100 font-medium">Mã giới thiệu của bạn:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-amber-300 text-sm tracking-wider">
                        {registeredUser.referralCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyRef(registeredUser.referralCode)}
                        className="px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-[10px] font-bold text-white transition"
                      >
                        {copiedRef ? '✓ Đã chép' : 'Sao chép'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Banner Quà chào mừng */}
              <div className="p-3.5 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-200 text-xs font-bold flex items-center gap-3">
                <span className="text-xl shrink-0">🎁</span>
                <div>
                  Thưởng nóng: Nhận thêm <strong>+5.000đ</strong> khi thêm ứng dụng CashZone vào Màn hình chính!
                </div>
              </div>
            </div>
          </div>

          {/* Thanh Tiến Độ Đếm Ngược Tự Động */}
          <div className="space-y-2 text-center">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tự động đăng nhập vào Trang chủ sau <strong className="text-brand-600 dark:text-brand-400 text-sm">{countdown}s</strong>...
            </div>
            <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-500 transition-all duration-1000 ease-linear"
                style={{ width: `${(countdown / 8) * 100}%` }}
              ></div>
            </div>
          </div>

          {/* 2 Nút Điều Hướng Nhanh */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleFinishRegisterAndProceed('/dashboard')}
              className="btn-primary w-full py-3.5 text-sm font-black shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>🚀 Vào Trang Chủ Bắt Đầu Săn Hoàn Tiền</span>
            </button>

            <button
              type="button"
              onClick={() => handleFinishRegisterAndProceed('/missions')}
              className="w-full py-3 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 dark:hover:bg-amber-900 font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>🎯 Nhận thêm +50K tại Trung Tâm Nhiệm Vụ</span>
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Bắt đầu với CashZone"
      title="Tạo tài khoản mua sắm"
      description="Đăng ký tài khoản trong 5 giây để nhận hoàn tiền khi mua sắm mỗi ngày"
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-black text-brand-700 hover:underline dark:text-brand-300">
            Đăng nhập
          </Link>
        </>
      }
    >
      {/* 2-TAB REGISTRATION SELECTOR */}
      <div className="mb-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800 text-xs font-bold">
        <button
          type="button"
          onClick={() => { setRegType('phone'); setError(''); }}
          className={`py-2.5 rounded-xl transition ${regType === 'phone' ? 'bg-white dark:bg-slate-900 shadow text-slate-900 dark:text-white font-extrabold' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'}`}
        >
          📱 Dùng Số điện thoại
        </button>
        <button
          type="button"
          onClick={() => { setRegType('email'); setError(''); }}
          className={`py-2.5 rounded-xl transition ${regType === 'email' ? 'bg-white dark:bg-slate-900 shadow text-slate-900 dark:text-white font-extrabold' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'}`}
        >
          ✉️ Dùng Email
        </button>
      </div>

      {referralFromUrl && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-3 text-xs leading-5 text-brand-900 dark:border-brand-800 dark:bg-brand-900/25 dark:text-brand-100">
          <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
          Mã mời <strong>{referralFromUrl}</strong> đã được áp dụng.
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4" autoComplete="on">
        {regType === 'phone' ? (
          <>
            <div>
              <label htmlFor="register-phone" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Số điện thoại của bạn
              </label>
              <input
                id="register-phone"
                className="input text-base"
                type="tel"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
                placeholder="Ví dụ: 0901234567"
                required
                autoComplete="tel"
              />
            </div>
            <div>
              <label htmlFor="register-phone-name" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Họ và tên của bạn
              </label>
              <input
                id="register-phone-name"
                className="input text-base"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
                placeholder="Ví dụ: Nguyễn Văn A"
                required
                autoComplete="name"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="register-name" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Tên của bạn
              </label>
              <input
                id="register-name"
                className="input text-base"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
                placeholder="Ví dụ: Hoàng Tiến"
                required
                autoComplete="name"
              />
            </div>
            <div>
              <label htmlFor="register-email" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Email
              </label>
              <input
                id="register-email"
                className="input text-base"
                type="email"
                value={form.email}
                onChange={(event) => set('email', event.target.value)}
                required
                autoComplete="email"
                placeholder="ban@email.com"
              />
            </div>
          </>
        )}

        <div>
          <label htmlFor="register-password" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
            Mật khẩu
          </label>
          <input
            id="register-password"
            className="input text-base"
            type="password"
            value={form.password}
            onChange={(event) => set('password', event.target.value)}
            minLength={8}
            maxLength={72}
            required
            autoComplete="new-password"
            placeholder="Từ 8 ký tự"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowOptional((value) => !value)}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-3 text-left text-sm font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Số điện thoại và mã giới thiệu
          <span className={`text-slate-400 transition ${showOptional ? 'rotate-180' : ''}`}>
            ↓
          </span>
        </button>

        {showOptional && (
          <div className="space-y-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
            <div>
              <label htmlFor="register-phone-opt" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Số điện thoại <span className="font-normal text-slate-400">(không bắt buộc)</span>
              </label>
              <input
                id="register-phone-opt"
                className="input text-base"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
                autoComplete="tel"
                placeholder="Dùng khi nhận tiền qua MoMo"
              />
            </div>
            <div>
              <label htmlFor="register-referral" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
                Mã giới thiệu hoặc Số điện thoại <span className="font-normal text-slate-400">(nếu có)</span>
              </label>
              <input
                id="register-referral"
                className="input uppercase"
                value={form.referralCode}
                onChange={(event) => set('referralCode', event.target.value.toUpperCase())}
                placeholder="Ví dụ: CashZone.Vn hoặc 0912345678"
              />
              {referrerName && (
                <div className="mt-1.5 text-sm text-brand-600 dark:text-brand-400 font-medium">
                  👤 Người giới thiệu: {referrerName}
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="captcha-answer" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
            Kiểm tra nhanh
          </label>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
            <span className="rounded-xl bg-[#fff3e6] px-3 py-3 text-sm font-black tabular-nums text-[#9a4b22] dark:bg-amber-950/30 dark:text-amber-200">
              {captcha.question || '…'}
            </span>
            <input
              id="captcha-answer"
              className="input min-w-0 text-base"
              inputMode="numeric"
              placeholder="Kết quả"
              value={form.captchaAnswer}
              onChange={(event) => set('captchaAnswer', event.target.value)}
              required
            />
            <button
              type="button"
              className="btn-secondary !px-3 !py-3 text-xs"
              onClick={loadCaptcha}
              aria-label="Đổi câu xác minh"
            >
              Đổi
            </button>
          </div>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer select-none py-1 text-xs text-slate-600 dark:text-slate-300">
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
            <Link to="/terms" className="font-bold text-emerald-700 dark:text-emerald-400 underline hover:text-emerald-800">
              điều khoản sử dụng
            </Link>{' '}
            và{' '}
            <Link to="/privacy" className="font-bold text-emerald-700 dark:text-emerald-400 underline hover:text-emerald-800">
              chính sách bảo mật
            </Link>
            .
          </span>
        </label>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-6 text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
            {error}
          </div>
        )}

        <button className="btn-primary w-full py-3.5 text-sm font-extrabold" disabled={loading}>
          {loading ? 'Đang tạo tài khoản...' : 'Đăng Ký Tài Khoản'}
        </button>
      </form>

      {googleOn && (
        <>
          <div className="my-4 flex items-center gap-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            hoặc
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
          <a
            href={googleAuthStartUrl(referralFromUrl)}
            onClick={(e) => {
              if (!agreedTerms) {
                e.preventDefault();
                setError('Vui lòng tích đồng ý với Điều khoản sử dụng và Chính sách bảo mật để tiếp tục.');
                return;
              }
              startSmartGoogleAuth({
                e,
                refCode: referralFromUrl,
                pollTimerRef,
                onError: setError,
              });
            }}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:shadow-md active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <svg width="20" height="20" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              <path fill="none" d="M0 0h48v48H0z"/>
            </svg>
            Tiếp tục với Google
          </a>
        </>
      )}
    </AuthShell>
  );
}
