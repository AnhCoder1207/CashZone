import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthShell, { authLink } from '../components/AuthShell';
import PasswordField from '../components/PasswordField';
import { Notice, Spinner } from '../components/ui';
import { authApi } from '../lib/api';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [wrong, setWrong] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const next = {};
    if (password.length < 8) next.password = 'Mật khẩu cần ít nhất 8 ký tự.';
    if (again !== password) next.again = 'Hai lần nhập chưa giống nhau.';
    setWrong(next);
    setError('');
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await authApi.resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      setError(err.message || 'Chưa đổi được mật khẩu. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Link chưa đầy đủ" description="Hãy mở đúng link trong thư, hoặc gửi lại một thư mới.">
        <Link to="/forgot-password" className="btn-primary btn-tall w-full no-underline">
          Gửi thư mới
        </Link>
      </AuthShell>
    );
  }
  if (done) {
    return (
      <AuthShell title="Đã đổi mật khẩu" description="Từ giờ đăng nhập bằng mật khẩu mới.">
        <Link to="/login" replace className="btn-primary btn-tall w-full no-underline">
          Đăng nhập
        </Link>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title="Đặt mật khẩu mới"
      footer={
        <Link to="/login" className={authLink}>
          Quay lại đăng nhập
        </Link>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <PasswordField label="Mật khẩu mới" value={password} onChange={setPassword} error={wrong.password} hint="Ít nhất 8 ký tự." autoComplete="new-password" />
        <PasswordField label="Nhập lại mật khẩu" value={again} onChange={setAgain} error={wrong.again} autoComplete="new-password" />
        <Notice tone="bad">{error}</Notice>
        <button type="submit" className="btn-primary btn-tall w-full" disabled={busy}>
          {busy && <Spinner />}
          {busy ? 'Đang lưu' : 'Lưu mật khẩu mới'}
        </button>
      </form>
    </AuthShell>
  );
}
