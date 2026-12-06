import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import AuthShell from '../components/AuthShell';
import { useAuth } from '../context/AuthContext';
import { authApi, setToken } from '../lib/api';
import {
  clearEmailVerificationSession,
  loadEmailVerificationSession,
  saveEmailVerificationSession,
} from '../lib/emailVerification';

function secondsUntil(timestamp) {
  if (!timestamp) return 0;
  return Math.max(0, Math.ceil((new Date(timestamp).getTime() - Date.now()) / 1000));
}

const ERROR_MESSAGES = {
  invalid_token: 'Link xác minh không hợp lệ. Vui lòng đăng nhập lại để nhận link mới.',
  token_expired: 'Link xác minh đã hết hạn (24h). Vui lòng đăng nhập lại để nhận link mới.',
  user_not_found: 'Không tìm thấy tài khoản. Vui lòng liên hệ hỗ trợ.',
  account_banned: 'Tài khoản đã bị khoá. Vui lòng liên hệ hỗ trợ.',
  server_error: 'Có lỗi xảy ra. Vui lòng thử lại sau.',
};

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setUser, verifyEmail } = useAuth();
  const [session, setSession] = useState(() => loadEmailVerificationSession());
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [magicLinkState, setMagicLinkState] = useState(null); // null | 'loading' | 'success' | 'error'

  // ─── Magic link handler (chạy 1 lần khi mount) ───────────────────────
  useEffect(() => {
    const verified = searchParams.get('verified');
    const jwtToken = searchParams.get('t');
    const errorCode = searchParams.get('error');

    if (errorCode) {
      setMagicLinkState('error');
      setError(ERROR_MESSAGES[errorCode] || ERROR_MESSAGES.server_error);
      return;
    }

    if (verified === '1' && jwtToken) {
      setMagicLinkState('loading');
      setToken(jwtToken);
      authApi
        .me()
        .then((d) => {
          setUser(d.user);
          clearEmailVerificationSession();
          setMagicLinkState('success');
          setTimeout(() => navigate('/dashboard', { replace: true }), 1500);
        })
        .catch(() => {
          setMagicLinkState('error');
          setError('Không thể đăng nhập tự động. Vui lòng đăng nhập thủ công.');
        });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session?.verificationToken) return;
    let active = true;
    authApi
      .emailVerificationStatus(session.verificationToken)
      .then((data) => {
        if (!active) return;
        if (data.emailVerified) {
          clearEmailVerificationSession();
          setSession(null);
          setMessage('Email đã được xác minh. Bạn có thể đăng nhập.');
          return;
        }
        const next = saveEmailVerificationSession({
          ...session,
          ...data,
          emailSent: session.emailSent,
          emailError: session.emailError,
        });
        setSession(next);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resendAvailableAt = useMemo(
    () =>
      session?.savedAt
        ? session.savedAt + (Number(session.retryAfter) || 0) * 1000
        : 0,
    [session]
  );
  const resendSeconds = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000));
  const expirySeconds = secondsUntil(session?.codeExpiresAt);

  async function onSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!session?.verificationToken) {
      setError('Phiên xác minh không còn. Vui lòng đăng nhập lại.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Bạn hãy nhập đủ 6 chữ số trong email.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyEmail(session.verificationToken, code);
      clearEmailVerificationSession();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function resend() {
    if (!session?.verificationToken || resendSeconds > 0 || resending) return;
    setError('');
    setMessage('');
    setResending(true);
    try {
      const result = await authApi.resendEmailVerification(
        session.verificationToken
      );
      const next = saveEmailVerificationSession(result);
      setSession(next);
      setCode('');
      if (result.emailSent) {
        setMessage(`Đã gửi email mới tới ${result.maskedEmail}.`);
      } else if (result.alreadySent) {
        setMessage('Email trước vẫn còn hiệu lực. Bạn kiểm tra lại hộp thư nhé.');
      } else {
        setError(result.emailError || 'Chưa gửi được email. Vui lòng thử lại.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  // ─── Magic link: loading ──────────────────────────────────────────────
  if (magicLinkState === 'loading') {
    return (
      <AuthShell eyebrow="Đang xác minh" title="Vui lòng chờ..." description="">
        <div className="flex flex-col items-center gap-4 py-6">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
          <p className="text-sm text-slate-500">Đang xác minh email và đăng nhập tự động...</p>
        </div>
      </AuthShell>
    );
  }

  // ─── Magic link: success ──────────────────────────────────────────────
  if (magicLinkState === 'success') {
    return (
      <AuthShell eyebrow="Xác minh thành công" title="🎉 Email đã được xác minh!" description="">
        <div className="flex flex-col items-center gap-4 py-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl dark:bg-emerald-900/40">
            ✅
          </div>
          <p className="text-center text-sm text-slate-500">
            Tài khoản đã được kích hoạt. Đang chuyển hướng đến trang chủ...
          </p>
        </div>
      </AuthShell>
    );
  }

  // ─── Magic link: error ────────────────────────────────────────────────
  if (magicLinkState === 'error') {
    return (
      <AuthShell
        eyebrow="Xác minh email"
        title="Link không còn hợp lệ"
        description=""
        footer={
          <Link to="/login" className="font-black text-brand-700 hover:underline dark:text-brand-300">
            Về trang đăng nhập
          </Link>
        }
      >
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
          {error}
        </div>
        <Link to="/login" className="btn-primary flex w-full justify-center">
          Đăng nhập lại để nhận link mới
        </Link>
      </AuthShell>
    );
  }

  // ─── Hết session OTP ─────────────────────────────────────────────────
  if (!session?.verificationToken) {
    return (
      <AuthShell
        eyebrow="Xác minh tài khoản"
        title="Phiên xác minh đã kết thúc"
        description="Đăng nhập lại để hệ thống gửi link xác minh mới qua email."
        footer={
          <Link to="/register" className="font-black text-brand-700 hover:underline dark:text-brand-300">
            Tạo tài khoản khác
          </Link>
        }
      >
        {message && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
            {error}
          </div>
        )}
        <Link to="/login" className="btn-primary flex w-full justify-center">
          Về trang đăng nhập
        </Link>
      </AuthShell>
    );
  }

  // ─── OTP form (dự phòng) ──────────────────────────────────────────────
  return (
    <AuthShell
      eyebrow="Còn một bước"
      title="Xác minh email"
      description={`Link xác minh đã gửi tới ${session.maskedEmail || 'email của bạn'}.`}
      footer={
        <>
          Sai địa chỉ email?{' '}
          <Link to="/login" className="font-black text-brand-700 hover:underline dark:text-brand-300">
            Quay lại đăng nhập
          </Link>
        </>
      }
    >
      {session.emailSent === false && session.emailError && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100">
          {session.emailError}
        </div>
      )}

      <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-sm leading-6 text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/25 dark:text-sky-200">
        📧 Kiểm tra hộp thư và bấm nút <strong>✅ Xác Minh Email Ngay</strong> trong email để xác minh tức thì — không cần nhập mã.
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label htmlFor="email-verification-code" className="mb-2 block text-sm font-bold text-slate-700 dark:text-slate-200">
            Mã OTP dự phòng (6 số)
          </label>
          <input
            id="email-verification-code"
            className="input text-center text-2xl font-black tracking-[0.35em] tabular-nums"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder="000000"
            autoFocus
            required
          />
          <p className="mt-2 text-center text-xs text-slate-400">
            {session.codeExpiresAt
              ? expirySeconds > 0
                ? `Mã hết hạn sau ${Math.floor(expirySeconds / 60)}:${String(
                    expirySeconds % 60
                  ).padStart(2, '0')}`
                : 'Mã đã hết hạn — hãy gửi lại email mới.'
              : 'Mã dùng một lần và có hiệu lực trong thời gian ngắn.'}
          </p>
        </div>

        {message && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm leading-6 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-200">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-6 text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
            {error}
          </div>
        )}

        <button className="btn-primary w-full" disabled={submitting}>
          {submitting ? 'Đang xác minh...' : 'Xác minh bằng mã OTP'}
        </button>

        <button
          type="button"
          className="btn-secondary w-full"
          onClick={resend}
          disabled={resending || resendSeconds > 0}
        >
          {resending
            ? 'Đang gửi...'
            : resendSeconds > 0
              ? `Gửi lại sau ${resendSeconds}s`
              : 'Gửi lại email xác minh'}
        </button>
      </form>

      <p className="mt-4 text-center text-xs leading-5 text-slate-400">
        Nếu chưa thấy email, hãy kiểm tra mục Spam/Quảng cáo.
      </p>
    </AuthShell>
  );
}
