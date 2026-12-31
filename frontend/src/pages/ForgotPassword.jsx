import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthShell, { authLink } from '../components/AuthShell';
import { Field, Notice, Spinner } from '../components/ui';
import { authApi } from '../lib/api';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [wrong, setWrong] = useState('');
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSent('');
    const mail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(mail)) return setWrong('Nhập email bạn dùng để đăng ký.');
    setWrong('');
    setBusy(true);
    try {
      const res = await authApi.forgotPassword(mail);
      return setSent(res.message || 'Nếu email này có tài khoản, thư đặt lại mật khẩu đã được gửi.');
    } catch (err) {
      return setError(err.message || 'Chưa gửi được thư. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      title="Quên mật khẩu"
      description="Nhập email đã đăng ký. Link đặt lại mật khẩu trong thư dùng được 1 giờ."
      footer={
        <Link to="/login" className={authLink}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Email" error={wrong}>
          <input
            className="input"
            type="email"
            autoCapitalize="none"
            autoComplete="email"
            value={email}
            aria-invalid={wrong ? 'true' : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setWrong('');
            }}
          />
        </Field>
        <Notice tone="bad">{error}</Notice>
        <Notice tone="good">{sent && `${sent} Không thấy thì xem mục thư rác.`}</Notice>
        <button type="submit" className="btn-primary btn-tall w-full" disabled={busy}>
          {busy && <Spinner />}
          {busy ? 'Đang gửi' : sent ? 'Gửi lại thư' : 'Gửi thư đặt lại'}
        </button>
      </form>
      <p className="mt-4 text-sm soft">Đăng ký bằng số điện thoại? Nhắn hỗ trợ để được xác minh và cấp lại.</p>
    </AuthShell>
  );
}
