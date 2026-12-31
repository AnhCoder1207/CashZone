import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import confetti from 'canvas-confetti';
import AuthShell, { authLink } from '../components/AuthShell';
import GoogleButton from '../components/GoogleButton';
import Icon from '../components/Icon';
import PasswordField from '../components/PasswordField';
import { CopyButton, Field, Notice, Spinner, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { trackGoogleAdsSignUp } from '../lib/adsTracking';
import { authApi, setToken } from '../lib/api';
import { saveEmailVerificationSession } from '../lib/emailVerification';
import { getAttributionPayload } from '../utils/attributionTracker';
import { safeReturnPath } from './Login';

const PHONE = /^(0|\+?84)(3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])\d{7}$/;
const MAILS = ['gmail.com', 'icloud.com', 'me.com', 'mac.com', 'outlook.com', 'outlook.com.vn', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'yahoo.com', 'yahoo.com.vn', 'ymail.com', 'msn.com', 'proton.me', 'protonmail.com', 'zoho.com', 'gmx.com', 'aol.com'];

function Welcome({ user, target }) {
  return (
    <AuthShell title={`Chào ${user?.name || 'bạn'}, tài khoản đã sẵn sàng`} description="Dán link món đầu tiên bạn định mua để xem được hoàn bao nhiêu.">
      <dl className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
        <div className="flex items-baseline justify-between gap-4 py-3">
          <dt className="shrink-0 soft">Đăng nhập bằng</dt>
          <dd data-cut className="font-semibold">{user?.phone || user?.email}</dd>
        </div>
        {user?.referralCode && (
          <div className="flex items-center justify-between gap-4 py-1.5">
            <dt className="shrink-0 soft">Mã giới thiệu của bạn</dt>
            <dd className="flex items-center gap-1 font-semibold">
              {user.referralCode}
              <CopyButton text={user.referralCode} label="" className="icon-button" />
            </dd>
          </div>
        )}
      </dl>
      <div className="mt-6 grid gap-2">
        <Link to={target} replace className="btn-primary btn-tall no-underline">
          Vào ví của tôi
        </Link>
        <Link to="/missions" replace className="btn-secondary btn-tall no-underline">
          Xem nhiệm vụ có thưởng
        </Link>
      </div>
    </AuthShell>
  );
}

export default function Register() {
  const { user, register, refresh } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const invited = params.get('ref') || '';
  const target = safeReturnPath(params.get('redirect') || location.state?.from);
  const [by, setBy] = useState(params.get('email') ? 'email' : 'phone');
  const [form, setForm] = useState({ name: '', email: params.get('email') || '', phone: '', password: '', referralCode: invited, answer: '', website: '' });
  const [agreed, setAgreed] = useState(false);
  const [captcha, setCaptcha] = useState({ token: '', question: '' });
  const [referrer, setReferrer] = useState('');
  const [more, setMore] = useState(Boolean(invited));
  const [wrong, setWrong] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  const set = (key, value) => {
    setForm((now) => ({ ...now, [key]: value }));
    setWrong((now) => (now[key] ? { ...now, [key]: '' } : now));
  };

  const loadCaptcha = useCallback(async () => {
    try {
      const data = await authApi.captcha();
      setCaptcha({ token: data.captchaToken, question: data.question });
      setForm((now) => ({ ...now, answer: '' }));
    } catch (err) {
      setError(err.message || 'Chưa tải được câu xác minh. Bạn thử lại nhé.');
    }
  }, []);

  useEffect(() => {
    loadCaptcha();
  }, [loadCaptcha]);

  useEffect(() => {
    if (user && !done && !busy) navigate(target, { replace: true });
  }, [user, done, busy, navigate, target]);

  // Hiện tên người mời để khách biết mã đúng
  useEffect(() => {
    const code = form.referralCode.trim();
    setReferrer('');
    if (code.length < 6) return undefined;
    const timer = setTimeout(() => {
      authApi
        .referrer(code)
        .then((res) => setReferrer(res.found && res.name ? res.name : ''))
        .catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [form.referralCode]);

  function check() {
    const next = {};
    const phone = form.phone.trim().replace(/[\s.\-()]/g, '');
    if (by === 'phone' && !PHONE.test(phone)) next.phone = 'Nhập số di động Việt Nam, ví dụ 0912345678.';
    if (by === 'email') {
      const mail = form.email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(mail)) next.email = 'Nhập địa chỉ email của bạn.';
      else if (!MAILS.includes(mail.split('@')[1])) next.email = 'Dùng Gmail, iCloud, Outlook, Yahoo hoặc Proton để nhận được thư xác minh.';
    }
    const least = by === 'phone' ? 6 : 8;
    if (form.password.length < least) next.password = `Mật khẩu cần ít nhất ${least} ký tự.`;
    if (!form.answer.trim()) next.answer = 'Nhập kết quả phép tính.';
    if (!agreed) next.agreed = 'Bạn cần đồng ý để tạo tài khoản.';
    setWrong(next);
    return !Object.keys(next).length;
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!check()) return;
    setBusy(true);
    const common = {
      name: form.name.trim() || undefined,
      password: form.password,
      referralCode: form.referralCode.trim(),
      campaignCode: localStorage.getItem('campaignCode') || undefined,
      attribution: getAttributionPayload(),
      captchaToken: captcha.token,
      captchaAnswer: form.answer.trim(),
    };
    try {
      let result;
      if (by === 'phone') {
        result = await authApi.registerPhone({ ...common, phone: form.phone.trim() });
      } else {
        const email = form.email.trim();
        result = await register({ ...common, email, name: common.name || email.split('@')[0], phone: form.phone.trim() || undefined, website: form.website });
      }
      trackGoogleAdsSignUp({ method: by, userId: result?.user?.id });
      localStorage.setItem('cz_remembered_login', by === 'phone' ? form.phone.trim() : form.email.trim());
      if (result?.verificationRequired) {
        saveEmailVerificationSession(result);
        navigate('/verify-email', { replace: true });
        return;
      }
      setDone(result?.user || { name: form.name, email: form.email, phone: form.phone });
      if (result?.token) setToken(result.token);
      await refresh().catch(() => {});
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) confetti({ particleCount: 90, spread: 80, origin: { y: 0.5 } });
    } catch (err) {
      if (/phép tính/i.test(err.message || '')) setWrong({ answer: err.message });
      else setError(err.message || 'Chưa tạo được tài khoản. Bạn thử lại nhé.');
      loadCaptcha();
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Welcome user={done} target={target} />;

  return (
    <AuthShell
      title="Tạo tài khoản"
      description="Miễn phí. Tiền hoàn được ghi vào tài khoản này."
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link to={`/login${location.search}`} className={authLink}>
            Đăng nhập
          </Link>
        </>
      }
    >
      <Tabs
        label="Đăng ký bằng"
        value={by}
        onChange={(id) => {
          setBy(id);
          setWrong({});
          setError('');
        }}
        items={[
          { id: 'phone', label: 'Số điện thoại' },
          { id: 'email', label: 'Email' },
        ]}
      />
      <form onSubmit={submit} noValidate className="mt-5 grid gap-4">
        {by === 'phone' ? (
          <Field label="Số điện thoại" error={wrong.phone}>
            <input className="input" type="tel" autoComplete="tel" placeholder="0912345678" value={form.phone} aria-invalid={wrong.phone ? 'true' : undefined} onChange={(event) => set('phone', event.target.value)} />
          </Field>
        ) : (
          <Field label="Email" error={wrong.email} hint="Thư xác minh sẽ gửi tới địa chỉ này.">
            <input className="input" type="email" autoCapitalize="none" autoComplete="email" value={form.email} aria-invalid={wrong.email ? 'true' : undefined} onChange={(event) => set('email', event.target.value)} />
          </Field>
        )}
        <PasswordField value={form.password} onChange={(value) => set('password', value)} error={wrong.password} hint={`Ít nhất ${by === 'phone' ? 6 : 8} ký tự.`} autoComplete="new-password" />

        {/* Ô bẫy máy tự điền: người thật không thấy */}
        <input className="hidden" tabIndex={-1} aria-hidden="true" autoComplete="off" name="website" value={form.website} onChange={(event) => set('website', event.target.value)} />

        {more ? (
          <>
            <Field label="Họ và tên" hint="Không bắt buộc. Nên trùng tên tài khoản ngân hàng.">
              <input className="input" autoComplete="name" value={form.name} onChange={(event) => set('name', event.target.value)} />
            </Field>
            {by === 'email' && (
              <Field label="Số điện thoại" hint="Không bắt buộc. Dùng khi rút về MoMo.">
                <input className="input" type="tel" autoComplete="tel" value={form.phone} onChange={(event) => set('phone', event.target.value)} />
              </Field>
            )}
            <Field label="Mã hoặc số điện thoại người mời" hint={referrer ? `Người mời: ${referrer}` : 'Không bắt buộc.'}>
              <input className="input" autoComplete="off" value={form.referralCode} onChange={(event) => set('referralCode', event.target.value)} />
            </Field>
          </>
        ) : (
          <button type="button" className="btn-quiet justify-self-start !px-0 hover:!bg-transparent hover:underline" aria-expanded="false" onClick={() => setMore(true)}>
            <Icon name="plus" size={17} />
            Thêm tên và mã người mời
          </button>
        )}

        <Field label={captcha.question ? `Kết quả của ${String(captcha.question).replace(/\s*=\s*\??\s*$/, '')}` : 'Câu xác minh'} error={wrong.answer}>
          <span className="flex gap-2">
            <input className="input" inputMode="numeric" autoComplete="off" value={form.answer} aria-invalid={wrong.answer ? 'true' : undefined} onChange={(event) => set('answer', event.target.value)} />
            <button type="button" className="btn-secondary" style={{ minHeight: '2.75rem' }} onClick={loadCaptcha}>
              Đổi câu khác
            </button>
          </span>
        </Field>

        <div>
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(event) => {
                setAgreed(event.target.checked);
                setWrong((now) => ({ ...now, agreed: '' }));
              }}
            />
            <span>
              Tôi đồng ý với{' '}
              <Link to="/terms" className={authLink}>
                điều khoản
              </Link>{' '}
              và{' '}
              <Link to="/privacy" className={authLink}>
                chính sách bảo mật
              </Link>
            </span>
          </label>
          {wrong.agreed && (
            <p role="alert" className="mt-1 text-sm text-rose-700 dark:text-rose-300">
              {wrong.agreed}
            </p>
          )}
        </div>

        <Notice tone="bad">{error}</Notice>
        <button type="submit" className="btn-primary btn-tall w-full" disabled={busy}>
          {busy && <Spinner />}
          {busy ? 'Đang tạo tài khoản' : 'Tạo tài khoản'}
        </button>
      </form>
      <GoogleButton refCode={form.referralCode.trim()} label="Đăng ký bằng Google" onError={setError} onSuccess={() => refresh().catch(() => {})} />
    </AuthShell>
  );
}
