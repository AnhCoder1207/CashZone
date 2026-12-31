import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell, { authLink } from '../components/AuthShell';
import GoogleButton from '../components/GoogleButton';
import Icon from '../components/Icon';
import PasswordField from '../components/PasswordField';
import { Field, Notice, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { checkPendingOAuthSession, setToken } from '../lib/api';
import { saveEmailVerificationSession } from '../lib/emailVerification';
import { forgetStrayKey, quickSignIn, quickSignInName, quickSignInOn } from '../lib/quickSignIn';

/** Chỉ quay về trang trong nhà, không theo địa chỉ lạ trên thanh địa chỉ. */
export function safeReturnPath(value) {
  const ok = typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') && !/^\/(login|register)\b/.test(value);
  return ok ? value : '/dashboard';
}

const GOOGLE_ERRORS = { session: 'Phiên đăng nhập Google đã hết hạn. Bạn thử lại nhé.' };

export default function Login({ from }) {
  const { user, login, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const target = safeReturnPath(params.get('redirect') || location.state?.from || from);
  const [account, setAccount] = useState(() => localStorage.getItem('cz_remembered_login') || '');
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState({});
  const [error, setError] = useState(() => GOOGLE_ERRORS[params.get('error')] || params.get('error') || '');
  const [busy, setBusy] = useState('');
  const accountInput = useRef(null);
  const passwordInput = useRef(null);

  useEffect(forgetStrayKey, []);
  useEffect(() => {
    if (user) navigate(target, { replace: true });
  }, [user, navigate, target]);

  // Quay lại từ cửa sổ Google: nhận phiên vừa đăng nhập
  useEffect(() => {
    const check = async () => (await checkPendingOAuthSession()) && refresh().catch(() => {});
    check();
    const timer = setInterval(() => localStorage.getItem('cz_pending_oauth_sid') && check(), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(event) {
    event.preventDefault();
    // Trình duyệt tự điền có khi không báo cho React: đọc thẳng từ ô nhập
    const id = String(accountInput.current?.value || account).trim();
    const pass = String(passwordInput.current?.value || password);
    setAccount(id);
    setPassword(pass);
    const next = { account: id ? '' : 'Nhập email hoặc số điện thoại.', password: pass ? '' : 'Nhập mật khẩu.' };
    setWrong(next);
    setError('');
    if (next.account || next.password) return;
    setBusy('password');
    try {
      const result = await login(id, pass);
      localStorage.setItem('cz_remembered_login', id);
      if (result?.verificationRequired) {
        saveEmailVerificationSession(result);
        navigate('/verify-email', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Chưa đăng nhập được. Bạn thử lại nhé.');
    } finally {
      setBusy('');
    }
  }

  async function quick() {
    setError('');
    setBusy('quick');
    try {
      setToken(await quickSignIn());
      await refresh();
    } catch (err) {
      setError(err.isAuthError ? 'Phiên đã lưu hết hạn. Đăng nhập bằng mật khẩu một lần rồi bật lại trong Hồ sơ.' : err.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <AuthShell
      title="Đăng nhập"
      footer={
        <>
          Chưa có tài khoản?{' '}
          <Link to={`/register${location.search}`} className={authLink}>
            Tạo tài khoản
          </Link>
        </>
      }
    >
      {quickSignInOn() && (
        <button type="button" className="btn-secondary btn-tall mb-5 w-full" onClick={quick} disabled={Boolean(busy)}>
          {busy === 'quick' ? <Spinner /> : <Icon name="lock" size={18} />}
          <span data-cut className="min-w-0">Vào bằng Face ID hoặc vân tay{quickSignInName() ? `, ${quickSignInName()}` : ''}</span>
        </button>
      )}
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Email hoặc số điện thoại" error={wrong.account}>
          <input ref={accountInput} className="input" type="text" inputMode="email" autoCapitalize="none" autoComplete="username" value={account} aria-invalid={wrong.account ? 'true' : undefined} onChange={(event) => setAccount(event.target.value)} />
        </Field>
        <PasswordField
          inputRef={passwordInput}
          value={password}
          onChange={setPassword}
          error={wrong.password}
          aside={
            <Link to="/forgot-password" className={authLink}>
              Quên mật khẩu?
            </Link>
          }
        />
        <Notice tone="bad">{error}</Notice>
        <button type="submit" className="btn-primary btn-tall w-full" disabled={Boolean(busy)}>
          {busy === 'password' && <Spinner />}
          {busy === 'password' ? 'Đang đăng nhập' : 'Đăng nhập'}
        </button>
      </form>
      <GoogleButton onError={setError} onSuccess={() => refresh().catch(() => {})} />
    </AuthShell>
  );
}
