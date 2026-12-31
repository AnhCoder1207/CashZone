import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell, { authLink } from '../components/AuthShell';
import { Field, Notice, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { authApi, setToken } from '../lib/api';
import { clearEmailVerificationSession, loadEmailVerificationSession, saveEmailVerificationSession } from '../lib/emailVerification';

const LINK_ERRORS = {
  invalid_token: 'Link xác minh không đúng.',
  token_expired: 'Link xác minh đã quá 24 giờ.',
  user_not_found: 'Không tìm thấy tài khoản này. Bạn nhắn hỗ trợ giúp nhé.',
  account_banned: 'Tài khoản đã bị khóa. Bạn nhắn hỗ trợ giúp nhé.',
  server_error: 'Máy chủ đang bận. Bạn thử lại sau ít phút.',
};

const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { setUser, verifyEmail } = useAuth();
  const [session, setSession] = useState(loadEmailVerificationSession);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState('');
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState('');
  const [now, setNow] = useState(Date.now());
  // Mở từ nút trong thư: máy chủ đã xác minh và gửi kèm khóa đăng nhập
  const [link, setLink] = useState(() => (params.get('error') ? 'bad' : params.get('verified') === '1' && params.get('t') ? 'opening' : ''));

  useEffect(() => {
    if (link !== 'opening') return;
    setToken(params.get('t'));
    authApi
      .me()
      .then((data) => {
        clearEmailVerificationSession();
        setUser(data.user);
        navigate('/dashboard', { replace: true });
      })
      .catch(() => setLink('signin'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session?.verificationToken) return undefined;
    let alive = true;
    authApi
      .emailVerificationStatus(session.verificationToken)
      .then((data) => {
        if (!alive) return;
        if (data.emailVerified) {
          clearEmailVerificationSession();
          setSession(null);
          setNote({ tone: 'good', text: 'Email đã được xác minh. Bạn đăng nhập được rồi.' });
          return;
        }
        setSession(saveEmailVerificationSession({ ...session, ...data, emailSent: session.emailSent, emailError: session.emailError }));
      })
      .catch((err) => alive && setNote({ tone: 'bad', text: err.message }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wait = session?.savedAt ? Math.max(0, Math.ceil((session.savedAt + (Number(session.retryAfter) || 0) * 1000 - now) / 1000)) : 0;
  const left = session?.codeExpiresAt ? Math.max(0, Math.ceil((new Date(session.codeExpiresAt).getTime() - now) / 1000)) : null;

  async function submit(event) {
    event.preventDefault();
    setNote(null);
    if (!/^\d{6}$/.test(code)) return setWrong('Nhập đủ 6 chữ số trong thư.');
    setWrong('');
    setBusy('code');
    try {
      await verifyEmail(session.verificationToken, code);
      clearEmailVerificationSession();
      return navigate('/dashboard', { replace: true });
    } catch (err) {
      return setWrong(err.message || 'Mã chưa đúng.');
    } finally {
      setBusy('');
    }
  }

  async function resend() {
    setNote(null);
    setBusy('resend');
    try {
      const result = await authApi.resendEmailVerification(session.verificationToken);
      setSession(saveEmailVerificationSession(result));
      setCode('');
      if (result.emailSent) setNote({ tone: 'good', text: `Đã gửi thư mới tới ${result.maskedEmail}.` });
      else if (result.alreadySent) setNote({ tone: 'info', text: 'Thư trước vẫn còn dùng được. Bạn xem lại hộp thư nhé.' });
      else setNote({ tone: 'bad', text: result.emailError || 'Chưa gửi được thư. Bạn thử lại nhé.' });
    } catch (err) {
      setNote({ tone: 'bad', text: err.message });
    } finally {
      setBusy('');
    }
  }

  if (link === 'opening') {
    return (
      <AuthShell title="Đang mở tài khoản" description="Email đã được xác minh.">
        <Spinner size={32} className="leaf" />
      </AuthShell>
    );
  }
  if (link || !session?.verificationToken) {
    return (
      <AuthShell
        title={link === 'bad' ? 'Link không dùng được nữa' : note?.tone === 'good' || link === 'signin' ? 'Email đã được xác minh' : 'Chưa có email nào chờ xác minh'}
        description={link === 'bad' ? LINK_ERRORS[params.get('error')] || LINK_ERRORS.server_error : 'Đăng nhập để tiếp tục. Tài khoản chưa xác minh sẽ được gửi thư mới.'}
        footer={
          <Link to="/register" className={authLink}>
            Tạo tài khoản khác
          </Link>
        }
      >
        <Link to="/login" className="btn-primary btn-tall w-full no-underline">
          Đăng nhập
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Xác minh email"
      description={`Mở thư gửi tới ${session.maskedEmail || 'email của bạn'} và bấm nút trong thư, hoặc nhập mã 6 số ở đây.`}
      footer={
        <>
          Sai địa chỉ?{' '}
          <Link to="/register" className={authLink}>
            Đăng ký lại
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Notice tone="warn">{session.emailSent === false && session.emailError}</Notice>
        <Field label="Mã 6 số" error={wrong} hint={left === null ? 'Mã dùng một lần.' : left > 0 ? `Còn hiệu lực ${minutes(left)}.` : 'Mã đã hết hạn, bấm gửi lại thư.'}>
          <input
            className="input text-center !text-2xl font-bold tabular-nums"
            style={{ minHeight: '3.5rem', letterSpacing: '0.35em' }}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            aria-invalid={wrong ? 'true' : undefined}
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
              setWrong('');
            }}
          />
        </Field>
        {note && <Notice tone={note.tone}>{note.text}</Notice>}
        <button type="submit" className="btn-primary btn-tall w-full" disabled={Boolean(busy)}>
          {busy === 'code' && <Spinner />}
          {busy === 'code' ? 'Đang xác minh' : 'Xác minh'}
        </button>
        <button type="button" className="btn-secondary btn-tall w-full" onClick={resend} disabled={Boolean(busy) || wait > 0}>
          {busy === 'resend' ? 'Đang gửi' : wait > 0 ? `Gửi lại sau ${wait} giây` : 'Gửi lại thư'}
        </button>
      </form>
      <p className="mt-4 text-sm soft">Không thấy thư? Xem mục thư rác hoặc quảng cáo.</p>
    </AuthShell>
  );
}
