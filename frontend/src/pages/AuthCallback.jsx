import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { authApi, setToken, clearToken } from '../lib/api';
import { isRecentlyCreatedUser, trackGoogleAdsSignUp } from '../lib/adsTracking';

/** Google OAuth: token ở URL fragment để không gửi vào access log/referrer. */
export default function AuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const token = fragment.get('token') || params.get('token');
    const err = params.get('error');
    if (err) {
      navigate(`/login?error=${encodeURIComponent(err)}`, { replace: true });
      return;
    }
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    setToken(token);
    authApi
      .me()
      .then((d) => {
        if (isRecentlyCreatedUser(d?.user)) {
          trackGoogleAdsSignUp({ method: 'google', userId: d.user.id });
        }
        setUser(d.user);
        navigate('/dashboard', { replace: true });
      })
      .catch(() => {
        clearToken();
        navigate('/login?error=session', { replace: true });
      });
  }, [params, navigate, setUser]);

  return (
    <div className="grid min-h-[60vh] place-content-center justify-items-center gap-4 soft" role="status">
      <Spinner size={32} className="leaf" />
      Đang đăng nhập bằng Google
    </div>
  );
}
