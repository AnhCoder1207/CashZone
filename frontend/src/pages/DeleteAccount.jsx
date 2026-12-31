import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, Field, Notice, Page, PageHead } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export default function DeleteAccount() {
  const { user } = useAuth();
  const [account, setAccount] = useState(user?.email || user?.phone || '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function send(event) {
    event.preventDefault();
    if (!account.trim()) return setError('Nhập email hoặc số điện thoại của tài khoản cần xóa.');
    setError('');
    setBusy(true);
    try {
      await apiFetch('/public/request-account-deletion', { method: 'POST', body: { emailOrPhone: account.trim(), reason } });
      setSent(true);
    } catch (err) {
      setError(err.message || 'Chưa gửi được yêu cầu. Bạn thử lại sau ít phút.');
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  if (sent) {
    return (
      <Page narrow>
        <Empty icon="check-circle" title="Đã nhận yêu cầu xóa" text={`CashZone sẽ xác minh rồi xóa tài khoản ${account.trim()} trong 24 đến 48 giờ làm việc.`}>
          <Link to="/" className="btn-secondary no-underline">
            Về trang chủ
          </Link>
        </Empty>
      </Page>
    );
  }

  return (
    <Page narrow>
      <PageHead title="Yêu cầu xóa tài khoản" text="Bạn có thể yêu cầu xóa tài khoản cùng dữ liệu cá nhân bất cứ lúc nào." />
      <form noValidate onSubmit={send} className="grid gap-5">
        <div>
          <h2 className="font-bold">Trước khi xóa</h2>
          <ul className="mt-2 grid list-disc gap-1.5 pl-5">
            <li>Số dư chưa rút sẽ mất và không khôi phục được. Hãy rút tiền trước.</li>
            <li>Link hoàn tiền đã tạo ngừng hoạt động, lịch sử đơn hàng không xem lại được.</li>
            <li>Email, số điện thoại và tài khoản ngân hàng được xóa hoặc ẩn danh.</li>
          </ul>
        </div>
        <Field label="Email hoặc số điện thoại của tài khoản" error={error}>
          <input className="input" type="text" autoComplete="username" value={account} onChange={(event) => setAccount(event.target.value)} />
        </Field>
        <Field label="Lý do, nếu bạn muốn cho biết">
          <textarea className="input" rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <div>
          <button type="submit" className="btn-danger" disabled={busy}>
            {busy ? 'Đang gửi' : 'Gửi yêu cầu xóa'}
          </button>
        </div>
      </form>
    </Page>
  );
}
