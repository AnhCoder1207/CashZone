import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import { isStaff } from './nav';
import { Field, Modal, Notice } from './ui';

const PHONE = /^(0|\+?84)\d{9}$/;

/** Hỏi số điện thoại và mã mời một lần, ngay sau khi có tài khoản. */
export default function OnboardingModal() {
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [inviter, setInviter] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [phoneError, setPhoneError] = useState('');

  useEffect(() => {
    const seen = user && localStorage.getItem(`onboarding_dismissed_${user.id}`);
    setOpen(Boolean(user) && !isStaff(user) && !seen && (!user.phone || !user.referredBy));
  }, [user]);

  useEffect(() => {
    const text = code.trim();
    setInviter(null);
    if (text.length < 3) return undefined;
    const timer = setTimeout(() => {
      authApi
        .referrer(text)
        .then((res) => setInviter(res.found ? res.name : false))
        .catch(() => setInviter(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [code]);

  function finish() {
    localStorage.setItem(`onboarding_dismissed_${user.id}`, 'true');
    setOpen(false);
  }

  async function skip() {
    finish();
    if (user.referredBy) return;
    try {
      const res = await authApi.onboarding({ skipReferral: true });
      if (res.user) setUser(res.user);
    } catch {
      /* lần đăng nhập sau máy chủ sẽ nhận lại */
    }
  }

  async function save(event) {
    event.preventDefault();
    const number = phone.replace(/[\s.-]/g, '');
    const invite = code.trim();
    setError('');
    setPhoneError('');
    if (number && !PHONE.test(number)) return setPhoneError('Số điện thoại gồm 10 số, bắt đầu bằng 0.');
    if (!number && !invite) return skip();
    if (invite && inviter === false) return setError('Không tìm thấy người có mã này. Bạn xem lại mã, hoặc xóa đi để bỏ qua.');
    setBusy(true);
    try {
      const res = await authApi.onboarding({ phone: number || undefined, referralCode: invite || undefined });
      finish();
      if (res.user) setUser(res.user);
    } catch (err) {
      setError(err.message || 'Chưa lưu được. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  if (!user) return null;
  return (
    <Modal
      open={open}
      onClose={skip}
      title="Hoàn thiện tài khoản"
      foot={
        <>
          <button type="button" className="btn-quiet" onClick={skip}>
            Để sau
          </button>
          <button type="submit" form="onboarding" className="btn-primary" disabled={busy}>
            {busy ? 'Đang lưu' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="onboarding" noValidate onSubmit={save} className="grid gap-5">
        <Notice tone="bad">{error}</Notice>
        {!user.phone && (
          <Field label="Số điện thoại" hint="Dùng để liên hệ khi có vấn đề với đơn hàng hoặc lần rút tiền." error={phoneError}>
            <input className="input" type="tel" autoComplete="tel" placeholder="0912 345 678" value={phone} onChange={(event) => setPhone(event.target.value)} />
          </Field>
        )}
        {!user.referredBy && (
          <Field label="Mã người mời, nếu có" hint={inviter ? `Người mời: ${inviter}` : 'Mỗi tài khoản nhập được một lần.'}>
            <input className="input" type="text" autoCapitalize="characters" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
          </Field>
        )}
      </form>
    </Modal>
  );
}
