import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, getToken, setToken, clearToken, apiUrl } from '../lib/api';
import {
  captureAdsAttributionParams,
  isRecentlyCreatedUser,
  trackGoogleAdsSignUp,
  trackNativeAppFirstOpen,
} from '../lib/adsTracking';

const AuthContext = createContext(null);
const USER_CACHE_KEY = 'cz_user_cache';

function getCachedUser() {
  const token = getToken();
  if (!token) return null;
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveCachedUser(userData) {
  try {
    if (userData && typeof userData === 'object') {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(userData));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {}
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(getCachedUser);
  // Nếu đã có user trong cache thì không cần chặn loading giao diện, load ngay lập tức
  const [loading, setLoading] = useState(() => !getCachedUser() && Boolean(getToken()));

  const setUser = (newVal) => {
    setUserState((prev) => {
      const resolved = typeof newVal === 'function' ? newVal(prev) : newVal;
      saveCachedUser(resolved);
      return resolved;
    });
  };

  useEffect(() => {
    captureAdsAttributionParams();
    trackNativeAppFirstOpen();
  }, []);

  useEffect(() => {
    if (user?.id && isRecentlyCreatedUser(user)) {
      trackGoogleAdsSignUp({
        method: user.googleId || user.google_id ? 'google' : 'register',
        userId: user.id,
      });
    }
  }, [user]);

  useEffect(() => {
    let mounted = true;
    let retryTimer = null;
    let lastSyncedToken = getToken();

    async function syncSession(attempt = 1) {
      const activeTok = getToken();
      if (!activeTok) {
        if (mounted) {
          saveCachedUser(null);
          setUserState(null);
          setLoading(false);
        }
        return;
      }

      try {
        const d = await authApi.me();
        if (!mounted) return;
        const freshTok = d?.token || getToken() || activeTok;
        if (d?.token && d.token !== lastSyncedToken) {
          lastSyncedToken = d.token;
          setToken(d.token);
        } else {
          lastSyncedToken = freshTok;
        }
        setUser(d.user);
        try {
          if (localStorage.getItem('cz_biometric_enabled') === '1' && freshTok && d?.user) {
            localStorage.setItem('cz_biometric_token', freshTok);
            localStorage.setItem('cz_biometric_user', d.user.email || d.user.phone || d.user.name || '');
          }
        } catch {}
      } catch (e) {
        if (!mounted) return;
        // Chỉ đăng xuất khi máy chủ trả về rõ ràng HTTP 401 Unauthorized (token hết hạn hoặc đổi mật khẩu)
        // Thử lại 1 lần sau 1.2s trước khi xóa token để phòng trường hợp server vừa restart
        if (e.isAuthError) {
          if (attempt < 2) {
            retryTimer = setTimeout(() => {
              if (mounted && getToken()) syncSession(attempt + 1);
            }, 1200);
            return;
          }
          clearToken();
          saveCachedUser(null);
          setUserState(null);
        } else {
          // Lỗi mạng hoặc Server đang Restart (502, 503, Network Error):
          // GIỮ NGUYÊN phiên đăng nhập, KHÔNG đá văng user ra ngoài!
          if (attempt <= 8) {
            const delay = Math.min(attempt * 2000, 12000);
            retryTimer = setTimeout(() => {
              if (mounted && getToken()) syncSession(attempt + 1);
            }, delay);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    if (!lastSyncedToken) {
      saveCachedUser(null);
      setUserState(null);
      setLoading(false);
    } else {
      syncSession();
    }

    const onTokenChanged = (ev) => {
      const newTok = ev?.detail?.token || getToken();
      if (newTok && newTok !== lastSyncedToken) {
        lastSyncedToken = newTok;
        syncSession(1);
      }
    };
    window.addEventListener('cz-auth-token-changed', onTokenChanged);

    return () => {
      mounted = false;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('cz-auth-token-changed', onTokenChanged);
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      setUser,
      async login(email, password) {
        const d = await authApi.login(email, password);
        if (d.verificationRequired) return d;
        setToken(d.token);
        setUser(d.user);
        try {
          if (localStorage.getItem('cz_biometric_enabled') === '1' && d.token) {
            localStorage.setItem('cz_biometric_token', d.token);
            localStorage.setItem('cz_biometric_user', d.user?.email || d.user?.phone || email || '');
          }
        } catch {}
        return d;
      },
      async register(payload) {
        const d = await authApi.register(payload);
        if (d.verificationRequired) return d;
        setToken(d.token);
        setUser(d.user);
        return d;
      },
      async verifyEmail(verificationToken, code) {
        const d = await authApi.verifyEmail(verificationToken, code);
        setToken(d.token);
        setUser(d.user);
        return d;
      },
      logout() {
        authApi. me ? fetch(apiUrl('/api/auth/logout'), { method: 'POST', credentials: 'include' }).catch(() => {}) : null;
        clearToken();
        saveCachedUser(null);
        setUserState(null);
      },
      async refresh() {
        try {
          const d = await authApi.me();
          if (d?.token) setToken(d.token);
          setUser(d.user);
          return d.user;
        } catch (err) {
          if (err.isAuthError && (err.code === 'TOKEN_INVALID' || err.code === 'AUTH_VERSION_MISMATCH' || err.code === 'USER_NOT_FOUND')) {
            clearToken();
            saveCachedUser(null);
            setUserState(null);
          }
          throw err;
        }
      },
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside provider');
  return ctx;
}
