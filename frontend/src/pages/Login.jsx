import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import AuthShell from '../components/AuthShell';
import AppWelcomeGate, { isRunningInAppMode } from '../components/AppWelcomeGate';
import { useAuth } from '../context/AuthContext';
import { googleAuthStartUrl, publicApi, startSmartGoogleAuth } from '../lib/api';
import { saveEmailVerificationSession } from '../lib/emailVerification';
import Icon from '../components/Icon';

function safeReturnPath(value) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value === '/login' ||
    value === '/register'
  ) {
    return '/dashboard';
  }
  return value;
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleOn, setGoogleOn] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const pollTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
      return;
    }
    if (params.get('error')) setError(params.get('error'));
    publicApi
      .config()
      .then((config) => {
        if (config?.googleAuthEnabled !== undefined) {
          setGoogleOn(Boolean(config.googleAuthEnabled));
        }
        setDemoMode(Boolean(config?.demoMode));
      })
      .catch(() => {});
  }, [user, navigate, params]);

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result?.verificationRequired) {
        saveEmailVerificationSession(result);
        navigate('/verify-email', { replace: true });
        return;
      }
      navigate(safeReturnPath(location.state?.from));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return <AppWelcomeGate initialStep="welcome" initialMode="login" />;
}
export function LegacyLoginUnused() {

  return (
    <AuthShell
      eyebrow="Chào bạn quay lại"
      title="Đăng nhập CashZone"
      description="Tạo link hoàn tiền, xem đơn đang đối soát và rút tiền về tài khoản của bạn."
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-black text-brand-700 hover:underline dark:text-brand-300">
            Tạo tài khoản mới
          </Link>
        </>
      }
    >
      {demoMode && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs leading-5 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100 shadow-xs">
          Tài khoản dùng thử: <code className="font-bold font-mono">demo@cashzone.vn</code> · mật khẩu <code className="font-bold font-mono">demo123</code>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4 font-sans">
        {/* Ô Nhập Tài Khoản Thông Minh (Email hoặc SĐT) */}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
            Email hoặc Số điện thoại
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
              <Icon name="user" size={18} />
            </span>
            <input
              id="login-email"
              className="input !pl-10 text-sm sm:text-base font-medium transition-all focus:ring-2 focus:ring-emerald-500/20"
              type="text"
              placeholder="Nhập Email hoặc Số điện thoại (Ví dụ: 0912345678)"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="username"
            />
          </div>
        </div>

        {/* Ô Nhập Mật Khẩu kèm Nút Chột Mắt Ẩn/Hiện */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Mật khẩu
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-extrabold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative flex items-center">
            <span className="absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none">
              <Icon name="lock" size={18} />
            </span>
            <input
              id="login-password"
              className="input !pl-10 !pr-11 text-sm sm:text-base font-medium transition-all focus:ring-2 focus:ring-emerald-500/20"
              type={showPassword ? 'text' : 'password'}
              placeholder="Nhập mật khẩu của bạn"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                setShowPassword((prev) => !prev);
              }}
              className="absolute right-3.5 p-1 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition-colors rounded-lg"
              title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} />
            </button>
          </div>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50/90 p-3.5 text-xs font-bold text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200 animate-fadeIn">
            {error}
          </div>
        )}

        {/* Nút Đăng Nhập High-End 3D Gradient */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.98] text-white font-black text-sm sm:text-base shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              <span>Đang xử lý đăng nhập...</span>
            </>
          ) : (
            <span>Đăng Nhập Ngay →</span>
          )}
        </button>
      </form>

      {googleOn && (
        <>
          <div className="my-5 flex items-center gap-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            HOẶC ĐĂNG NHẬP NHANH
            <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
          <a
            href={googleAuthStartUrl()}
            onClick={(e) => {
              startSmartGoogleAuth({
                e,
                refCode: '',
                pollTimerRef,
                onError: setError,
              });
            }}
            className="flex w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-extrabold text-sm text-slate-700 shadow-sm transition-all hover:bg-slate-50 hover:shadow-md active:scale-98 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <svg width="20" height="20" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
              <path fill="none" d="M0 0h48v48H0z"/>
            </svg><span>Tiếp tục bằng tài khoản Google</span>
          </a>
        </>
      )}
    </AuthShell>
  );
}
