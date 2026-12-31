import { lazy, Suspense, useEffect } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { useAuth } from './context/AuthContext';
import { setToken, checkPendingOAuthSession, apiUrl } from './lib/api';
import Layout from './components/Layout';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import AppWelcomeGate, { isRunningInAppMode } from './components/AppWelcomeGate';
import SeoHead from './components/SeoHead';
import FloatingSupport from './components/FloatingSupport';
import MobileBottomNav from './components/MobileBottomNav';
import PwaInstall from './components/PwaInstall';
import OnboardingModal from './components/OnboardingModal';
import ErrorBoundary from './components/ErrorBoundary';
import ScrollToTop from './components/ScrollToTop';
import { initAttributionTracking } from './utils/attributionTracker';

function lazyWithRetry(importFn) {
  return lazy(async () => {
    try {
      const mod = await importFn();
      if (mod && (typeof mod === 'object' || typeof mod === 'function') && 'default' in mod) {
        return mod;
      }
      throw new Error('Dynamic import resolved without default export');
    } catch (error) {
      // Thử tải lại module 1 lần sau 350ms (phòng trường hợp mạng di động chập chờn tức thời)
      try {
        await new Promise((r) => setTimeout(r, 350));
        const retryMod = await importFn();
        if (retryMod && (typeof retryMod === 'object' || typeof retryMod === 'function') && 'default' in retryMod) {
          return retryMod;
        }
      } catch {
        /* fallback reload */
      }

      if (typeof window !== 'undefined') {
        const lastReload = Number(sessionStorage.getItem('last_chunk_reload_time') || 0);
        if (Date.now() - lastReload > 8000) {
          sessionStorage.setItem('last_chunk_reload_time', String(Date.now()));
          window.location.replace(window.location.pathname + window.location.search);
          return new Promise(() => {});
        }
      }

      // Luôn trả về object có thuộc tính `default` hợp lệ để React.lazy tuyệt đối không bao giờ văng lỗi "reading 'default'"
      return {
        default: function ChunkFallbackView() {
          return (
            <div className="py-16 px-4 text-center">
              <p className="text-sm text-slate-500 mb-3">
                Kết nối mạng không ổn định hoặc trang vừa có bản cập nhật mới.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
              >
                Tải lại trang ngay
              </button>
            </div>
          );
        },
      };
    }
  });
}

const VerifyEmail = lazyWithRetry(() => import('./pages/VerifyEmail'));
const AuthCallback = lazyWithRetry(() => import('./pages/AuthCallback'));
const ForgotPassword = lazyWithRetry(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyWithRetry(() => import('./pages/ResetPassword'));
const Terms = lazyWithRetry(() => import('./pages/Terms'));
const Privacy = lazyWithRetry(() => import('./pages/Privacy'));
const About = lazyWithRetry(() => import('./pages/About'));
const Cookies = lazyWithRetry(() => import('./pages/Cookies'));
const PaymentPolicy = lazyWithRetry(() => import('./pages/PaymentPolicy'));
const ShippingPolicy = lazyWithRetry(() => import('./pages/ShippingPolicy'));
const ReturnPolicy = lazyWithRetry(() => import('./pages/ReturnPolicy'));
const DeleteAccount = lazyWithRetry(() => import('./pages/DeleteAccount'));
const Deals = lazyWithRetry(() => import('./pages/Deals'));
const Membership = lazyWithRetry(() => import('./pages/Membership'));

const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'));
const Links = lazyWithRetry(() => import('./pages/Links'));
const Orders = lazyWithRetry(() => import('./pages/Orders'));
const Wallet = lazyWithRetry(() => import('./pages/Wallet'));
const Referrals = lazyWithRetry(() => import('./pages/Referrals'));
const Withdraw = lazyWithRetry(() => import('./pages/Withdraw'));
const Claim = lazyWithRetry(() => import('./pages/Claim'));
const Profile = lazyWithRetry(() => import('./pages/Profile'));
const Blog = lazyWithRetry(() => import('./pages/Blog'));
const Guide = lazyWithRetry(() => import('./pages/Guide'));
const Vouchers = lazyWithRetry(() => import('./pages/Vouchers'));
const HighlandsVouchers = lazyWithRetry(() => import('./pages/HighlandsVouchers'));
const Rewards = lazyWithRetry(() => import('./pages/Rewards'));
const Missions = lazyWithRetry(() => import('./pages/Missions'));
const EarnCampaigns = lazyWithRetry(() => import('./pages/EarnCampaigns'));
const Admin = lazyWithRetry(() => import('./pages/Admin'));
const SavedProducts = lazyWithRetry(() => import('./pages/SavedProducts'));

function Private({ children }) {
  const { user, loading } = useAuth();
  if (loading && !user) {
    return (
      <div className="py-20 text-center text-slate-400">Đang tải phiên đăng nhập...</div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const isAppMode = isRunningInAppMode();

  // Tự động đồng bộ phiên đăng nhập Google & Kiểm tra cập nhật OTA tự động khi mở App
  useEffect(() => {
    checkPendingOAuthSession();

    const checkAppOtaUpdate = async () => {
      try {
        const res = await fetch(apiUrl('/api/public/app-version'), { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.version) {
          const prevVer = localStorage.getItem('cz_app_ota_version');
          if (prevVer && prevVer !== data.version) {
            localStorage.setItem('cz_app_ota_version', data.version);
            if ('serviceWorker' in navigator) {
              navigator.serviceWorker
                .getRegistrations()
                .then((regs) =>
                  Promise.allSettled(
                    (regs || []).map((r) => Promise.resolve(r?.update?.()).catch(() => {}))
                  )
                )
                .catch(() => {});
            }
            toast.success(`Đã tự động cập nhật lên phiên bản v${data.version} mới nhất!`, { icon: '🚀', duration: 4000 });
          } else if (!prevVer) {
            localStorage.setItem('cz_app_ota_version', data.version);
          }
        }
      } catch {
        /* ignore */
      }
    };
    checkAppOtaUpdate();

    const onResume = () => {
      if (document.visibilityState === 'visible') {
        checkPendingOAuthSession();
        checkAppOtaUpdate();
      }
    };
    window.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', checkPendingOAuthSession);
    window.addEventListener('pageshow', checkPendingOAuthSession);
    return () => {
      window.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', checkPendingOAuthSession);
      window.removeEventListener('pageshow', checkPendingOAuthSession);
    };
  }, []);

  // Native Deep Link handling (Google OAuth return & Universal Links) & Android Back Button
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) {
      return;
    }

    let subHandle = null;
    let stateHandle = null;
    let backHandle = null;

    const handleAppUrl = async (urlStr) => {
      if (!urlStr) return;
      try {
        // Trường hợp Android App Links chặn trực tiếp URL callback OAuth từ Google (?code=...&state=...)
        if (urlStr.includes('/api/auth/google/callback')) {
          try {
            if (Capacitor.isPluginAvailable('Browser')) {
              await Browser.close().catch(() => {});
            }
          } catch {}
          const urlObj = new URL(urlStr);
          const code = urlObj.searchParams.get('code');
          const state = urlObj.searchParams.get('state');
          if (code && state) {
            const res = await fetch(apiUrl('/api/auth/google/exchange'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ code, state }),
            });
            const data = await res.json().catch(() => null);
            if (data?.success && data?.token) {
              try {
                localStorage.removeItem('cz_pending_oauth_sid');
                localStorage.removeItem('cz_pending_oauth_ts');
                if (data.user && typeof data.user === 'object') {
                  localStorage.setItem('cz_user_cache', JSON.stringify(data.user));
                }
              } catch {}
              setToken(data.token);
              if (window.location.pathname !== '/dashboard') {
                window.history.replaceState(null, '', '/dashboard');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }
              return;
            }
          }
          checkPendingOAuthSession();
          return;
        }

        if (urlStr.includes('/auth/callback') || urlStr.includes('cashzone://auth/callback')) {
          try {
            if (Capacitor.isPluginAvailable('Browser')) {
              await Browser.close().catch(() => {});
            }
          } catch {}
          const normalized = urlStr.replace('cashzone://auth/callback', 'https://cashzone.vn/auth/callback');
          const urlObj = new URL(normalized);
          const fragment = new URLSearchParams(urlObj.hash.replace(/^#/, ''));
          const token = urlObj.searchParams.get('token') || fragment.get('token');
          if (token) {
            try {
              localStorage.removeItem('cz_pending_oauth_sid');
              localStorage.removeItem('cz_pending_oauth_ts');
            } catch {}
            setToken(token);
            if (window.location.pathname !== '/dashboard') {
              window.history.replaceState(null, '', '/dashboard');
              window.dispatchEvent(new PopStateEvent('popstate'));
            }
          }
        }
      } catch (err) {
        console.warn('[Deep Link App Handle Error]:', err);
      }
    };

    try {
      CapApp.getLaunchUrl()
        .then((res) => {
          if (res?.url) handleAppUrl(res.url);
        })
        .catch(() => {});

      CapApp.addListener('appUrlOpen', (event) => {
        handleAppUrl(event?.url);
      })
        .then((h) => {
          subHandle = h;
        })
        .catch((err) => {
          console.warn('[CapApp appUrlOpen not supported]:', err?.message);
        });

      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          checkPendingOAuthSession();
        }
      })
        .then((h) => {
          stateHandle = h;
        })
        .catch(() => {});
    } catch {}

    // Lắng nghe phím Back vật lý / cử chỉ vuốt quay lại - CHỈ ÁP DỤNG TRÊN ANDROID
    if (Capacitor.getPlatform() === 'android') {
      try {
        CapApp.addListener('backButton', ({ canGoBack }) => {
          try {
            if (Capacitor.isPluginAvailable('Browser')) {
              Browser.close().catch(() => {});
            }
          } catch {}

          const path = window.location.pathname;
          if (path === '/' || path === '/dashboard') {
            CapApp.minimizeApp().catch(() => {});
          } else if (canGoBack || window.history.length > 1) {
            window.history.back();
          } else {
            window.location.replace('/');
          }
        })
          .then((h) => {
            backHandle = h;
          })
          .catch((err) => {
            console.warn('[CapApp backButton not supported]:', err?.message);
          });
      } catch {}
    }

    return () => {
      if (subHandle && typeof subHandle.remove === 'function') {
        try {
          subHandle.remove();
        } catch {}
      }
      if (stateHandle && typeof stateHandle.remove === 'function') {
        try {
          stateHandle.remove();
        } catch {}
      }
      if (backHandle && typeof backHandle.remove === 'function') {
        try {
          backHandle.remove();
        } catch {}
      }
    };
  }, []);

  // Global hook for Omnichannel Attribution (6 Channels) + Scientific Traffic Origin Tracking
  useEffect(() => {
    initAttributionTracking();
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlCampaign = searchParams.get('c') || searchParams.get('utm_campaign') || searchParams.get('utm_source');
      const refParam = searchParams.get('ref');
      const referrer = document.referrer ? document.referrer.toLowerCase() : '';
      const currentHost = window.location.hostname.toLowerCase();

      // 1. Phân tích nguồn truy cập (Source Detection)
      let detectedSource = 'direct';

      if (urlCampaign) {
        detectedSource = urlCampaign.trim().toLowerCase();
      } else if (refParam) {
        detectedSource = 'referral_link';
      } else if (referrer && !referrer.includes(currentHost)) {
        if (referrer.includes('google.')) detectedSource = 'google_search';
        else if (referrer.includes('coccoc.')) detectedSource = 'coccoc_search';
        else if (referrer.includes('facebook.com') || referrer.includes('fb.me') || referrer.includes('fb.com')) detectedSource = 'facebook';
        else if (referrer.includes('tiktok.com')) detectedSource = 'tiktok';
        else if (referrer.includes('zalo.me')) detectedSource = 'zalo';
        else if (referrer.includes('t.me') || referrer.includes('telegram.org')) detectedSource = 'telegram';
        else if (referrer.includes('youtube.com') || referrer.includes('youtu.be')) detectedSource = 'youtube';
        else {
          try {
            const refHostname = new URL(referrer).hostname;
            detectedSource = refHostname.replace(/^www\./, '');
          } catch {
            detectedSource = 'organic_web';
          }
        }
      }

      // Lưu mã chiến dịch cho luồng đăng ký (nếu có chiến dịch mới)
      if (urlCampaign) {
        localStorage.setItem('campaignCode', detectedSource);
      }

      // 2. Chống SPAM F5 (Session Deduplication):
      // Trong 1 phiên duyệt web (Session), nếu cùng nguồn thì chỉ ghi nhận 1 lượt truy cập duy nhất
      const sessionTracked = sessionStorage.getItem('cz_session_tracked');
      if (sessionTracked === detectedSource && !urlCampaign) {
        return; // Đã đếm lượt trong phiên này, không đếm trùng khi F5
      }

      sessionStorage.setItem('cz_session_tracked', detectedSource);

      // 3. Gửi tín hiệu ghi nhận traffic về server
      fetch(apiUrl('/api/public/track-click'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          c: detectedSource,
          ref: referrer || undefined,
          path: window.location.pathname
        })
      }).catch(() => {});
    } catch (err) {
      console.error('Traffic tracking error:', err);
    }
  }, []);

  const isAuthBypassRoute = [
    '/auth/callback',
    '/verify-email',
    '/forgot-password',
    '/reset-password',
    '/terms',
    '/privacy',
  ].some((p) => location.pathname.startsWith(p));

  if (isAppMode && !loading && !user && !isAuthBypassRoute) {
    return (
      <>
        <SeoHead />
        <ErrorBoundary>
          <AppWelcomeGate
            initialStep="welcome"
            initialMode={location.pathname === '/register' ? 'register' : 'login'}
          />
          <Toaster position="top-center" />
        </ErrorBoundary>
      </>
    );
  }

  return (
    <>
      <SeoHead />
      <ErrorBoundary>
        <ScrollToTop />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={user ? <Navigate to="/dashboard" replace /> : <Home />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="verify-email" element={<LazyPage label="Đang xác thực email..."><VerifyEmail /></LazyPage>} />
            <Route path="auth/callback" element={<LazyPage label="Đang xử lý đăng nhập..."><AuthCallback /></LazyPage>} />
            <Route path="forgot-password" element={<LazyPage label="Đang mở trang khôi phục..."><ForgotPassword /></LazyPage>} />
            <Route path="reset-password" element={<LazyPage label="Đang mở đặt lại mật khẩu..."><ResetPassword /></LazyPage>} />
            <Route
              path="guide"
              element={
                <LazyPage label="Đang mở hướng dẫn...">
                  <Guide />
                </LazyPage>
              }
            />
            <Route
              path="vouchers"
              element={
                <LazyPage label="Đang tải voucher...">
                  <Vouchers />
                </LazyPage>
              }
            />
            <Route
              path="highlands"
              element={
                <LazyPage label="Đang nạp kho voucher Highlands...">
                  <HighlandsVouchers />
                </LazyPage>
              }
            />
            <Route
              path="highlands-vouchers"
              element={
                <LazyPage label="Đang nạp kho voucher Highlands...">
                  <HighlandsVouchers />
                </LazyPage>
              }
            />
            <Route path="deals" element={<LazyPage label="Đang tải Flash Sale & Deals..."><Deals /></LazyPage>} />
            <Route path="membership" element={<LazyPage label="Đang tải quyền lợi thành viên..."><Membership /></LazyPage>} />
            <Route
              path="rewards"
              element={
                <LazyPage label="Đang tải trang điểm danh nhận quà...">
                  <Rewards />
                </LazyPage>
              }
            />
            <Route
              path="diem-danh"
              element={
                <LazyPage label="Đang tải trang điểm danh nhận quà...">
                  <Rewards />
                </LazyPage>
              }
            />
            <Route
              path="checkin"
              element={
                <LazyPage label="Đang tải trang điểm danh nhận quà...">
                  <Rewards />
                </LazyPage>
              }
            />
            <Route
              path="missions"
              element={
                <LazyPage label="Đang tải trung tâm nhiệm vụ...">
                  <Missions />
                </LazyPage>
              }
            />
            <Route
              path="earn"
              element={
                <LazyPage label="Đang tải trung tâm chiến dịch & tải app...">
                  <EarnCampaigns />
                </LazyPage>
              }
            />
            <Route
              path="campaigns"
              element={
                <LazyPage label="Đang tải trung tâm chiến dịch & tải app...">
                  <EarnCampaigns />
                </LazyPage>
              }
            />
            <Route
              path="app"
              element={
                <LazyPage label="Đang tải trang cài đặt ứng dụng CashZone...">
                  <EarnCampaigns />
                </LazyPage>
              }
            />
            <Route
              path="tai-app"
              element={
                <LazyPage label="Đang tải trang cài đặt ứng dụng CashZone...">
                  <EarnCampaigns />
                </LazyPage>
              }
            />
            <Route path="terms" element={<LazyPage label="Đang tải điều khoản..."><Terms /></LazyPage>} />
            <Route path="privacy" element={<LazyPage label="Đang tải chính sách..."><Privacy /></LazyPage>} />
            <Route path="about" element={<LazyPage label="Đang tải giới thiệu..."><About /></LazyPage>} />
            <Route path="cookies" element={<LazyPage label="Đang tải chính sách cookies..."><Cookies /></LazyPage>} />
            <Route path="payment-policy" element={<LazyPage label="Đang tải chính sách..."><PaymentPolicy /></LazyPage>} />
            <Route path="shipping-policy" element={<LazyPage label="Đang tải chính sách..."><ShippingPolicy /></LazyPage>} />
            <Route path="return-policy" element={<LazyPage label="Đang tải chính sách..."><ReturnPolicy /></LazyPage>} />
            <Route path="delete-account" element={<LazyPage label="Đang mở trang xóa tài khoản..."><DeleteAccount /></LazyPage>} />
            <Route
              path="blog"
              element={
                <LazyPage label="Đang mở cẩm nang...">
                  <Blog />
                </LazyPage>
              }
            />
            <Route
              path="blog/:slug"
              element={
                <LazyPage label="Đang mở bài viết...">
                  <Blog />
                </LazyPage>
              }
            />
            <Route
              path="dashboard"
              element={
                <Private>
                  <LazyPage label="Đang mở tài khoản...">
                    <Dashboard />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="links"
              element={
                <Private>
                  <LazyPage label="Đang mở danh sách link hoàn tiền...">
                    <Links />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="saved"
              element={
                <Private>
                  <LazyPage label="Đang tải sản phẩm đã lưu...">
                    <SavedProducts />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="orders"
              element={
                <Private>
                  <LazyPage label="Đang mở đơn cashback...">
                    <Orders />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="wallet"
              element={<Navigate to="/dashboard" replace />}
            />
            <Route
              path="referrals"
              element={
                <Private>
                  <LazyPage label="Đang mở trang giới thiệu...">
                    <Referrals />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="withdraw"
              element={
                <Private>
                  <LazyPage label="Đang mở rút tiền...">
                    <Withdraw />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="claim"
              element={
                <Private>
                  <LazyPage label="Đang mở hỗ trợ đơn...">
                    <Claim />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="profile"
              element={
                <Private>
                  <LazyPage label="Đang mở tài khoản...">
                    <Profile />
                  </LazyPage>
                </Private>
              }
            />
            <Route
              path="admin"
              element={
                <Private>
                  <Suspense fallback={<PageLoader label="Đang mở khu vực quản trị..." />}>
                    <Admin />
                  </Suspense>
                </Private>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </ErrorBoundary>
      <FloatingSupport />
      <MobileBottomNav />
      <PwaInstall />
      <OnboardingModal />
      <Toaster position="top-right" reverseOrder={false} toastOptions={{ duration: 4000 }} />
    </>
  );
}

function LazyPage({ children, label }) {
  return <Suspense fallback={<PageLoader label={label} />}>{children}</Suspense>;
}

function PageLoader({ label }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="text-center">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
        <p className="mt-3 text-sm font-bold text-slate-500">{label}</p>
      </div>
    </div>
  );
}
