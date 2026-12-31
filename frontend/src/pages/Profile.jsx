import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BankSelect from '../components/BankSelect';
import Icon from '../components/Icon';
import PasswordField from '../components/PasswordField';
import UserAvatar from '../components/UserAvatar';
import { isStaff } from '../components/nav';
import { CopyButton, Field, Modal, Notice, Page, Spinner, ask, say } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiFetch, authApi, facebookApi, formatVnd, setToken, telegramApi, zaloApi } from '../lib/api';
import { birthDateError, todayInVietnam } from '../lib/birthDate';
import { quickSignInOn, turnOffQuickSignIn, turnOnQuickSignIn } from '../lib/quickSignIn';

const FIELDS = [
  ['name', 'name'],
  ['phone', 'phone'],
  ['dateOfBirth', 'date_of_birth'],
  ['bankName', 'bank_name'],
  ['bankAccount', 'bank_account'],
  ['bankHolder', 'bank_holder'],
  ['momoPhone', 'momo_phone'],
];
const formOf = (user) => Object.fromEntries(FIELDS.map(([key, old]) => [key, user?.[key] || user?.[old] || '']));
const PHONE = /^(0|\+?84)\d{9}$/;
const digits = (text) => String(text || '').replace(/[\s.\-()]/g, '');

/** Cắt vuông giữa ảnh và thu về 300 điểm để tải nhanh */
function squarePhoto(file, size = 300) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh này. Chọn ảnh JPG hoặc PNG nhé.'));
    };
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const side = Math.min(image.width, image.height);
      canvas.width = canvas.height = size;
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      const shown = canvas.toDataURL('image/jpeg', 0.85);
      canvas.toBlob((blob) => resolve({ shown, file: blob ? new File([blob], 'avatar.jpg', { type: 'image/jpeg' }) : file }), 'image/jpeg', 0.85);
    };
    image.src = url;
  });
}

function PhotoDialog({ open, onClose }) {
  const { user, setUser, refresh } = useAuth();
  const [photo, setPhoto] = useState(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPhoto(null);
    setAddress('');
    setError('');
  }, [open]);

  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    if (file.size > 15 * 1024 * 1024) return setError('Ảnh lớn hơn 15 MB. Chọn ảnh nhẹ hơn nhé.');
    try {
      setPhoto(await squarePhoto(file));
      setAddress('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function save() {
    const url = address.trim();
    if (!photo && !/^https?:\/\/\S+$/.test(url)) return setError('Chọn một ảnh, hoặc dán địa chỉ ảnh bắt đầu bằng https://.');
    setBusy(true);
    setError('');
    try {
      let result;
      if (photo) {
        // Cất ảnh nhỏ thẳng trong hồ sơ: tệp trên máy chủ Render mất sau mỗi lần cập nhật
        result = await authApi.updateProfile({ avatarUrl: photo.shown }).catch(() => authApi.uploadAvatar(photo.file));
      } else {
        result = await authApi.updateProfile({ avatarUrl: url });
      }
      if (result?.user) setUser(result.user);
      await refresh().catch(() => {});
      onClose();
      say('Đã đổi ảnh đại diện');
    } catch (err) {
      setError(err.message || 'Chưa lưu được ảnh. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Đổi ảnh đại diện"
      foot={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Để sau
          </button>
          <button type="button" className="btn-primary" onClick={save} disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang lưu' : 'Lưu ảnh'}
          </button>
        </>
      }
    >
      <div className="flex items-center gap-5">
        <UserAvatar key={photo?.shown || address} name={user?.name} avatarUrl={photo?.shown || (/^https?:/.test(address) ? address : user?.avatarUrl)} size="xl" showBadge={false} />
        <label className="btn-secondary cursor-pointer focus-within:ring-4 focus-within:ring-brand-500/30">
          <Icon name="image" size={18} />
          Chọn ảnh từ máy
          <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="sr-only" onChange={choose} />
        </label>
      </div>
      <div className="mt-5">
        <Field label="Hoặc dán địa chỉ ảnh">
          <input
            className="input"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
              setPhoto(null);
              setError('');
            }}
          />
        </Field>
      </div>
      <Notice tone="bad" className="mt-4">{error}</Notice>
    </Modal>
  );
}

const CHANNELS = {
  telegram: { name: 'Telegram', icon: 'send', api: telegramApi },
  zalo: { name: 'Zalo', icon: 'chat', api: zaloApi },
  facebook: { name: 'Messenger', icon: 'globe', api: facebookApi },
};

function Channels() {
  const [state, setState] = useState(null);
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    Promise.all(Object.entries(CHANNELS).map(async ([id, channel]) => [id, await channel.api.bindStatus().catch(() => null)])).then((all) => setState(Object.fromEntries(all)));
  useEffect(() => {
    load();
  }, []);

  async function connect(id) {
    setBusy(id);
    setError('');
    try {
      const data = await CHANNELS[id].api.bindCode();
      setLink({ ...data, id });
    } catch (err) {
      setError(err.message || 'Chưa tạo được mã liên kết. Bạn thử lại nhé.');
    } finally {
      setBusy('');
    }
  }

  // Telegram luôn hiện; Zalo và Messenger chỉ khi Admin đã bật bot
  const shown = Object.entries(CHANNELS).filter(([id]) => (id === 'telegram' ? state?.telegram?.botEnabled !== false : state?.[id]?.botEnabled === true));
  if (!state || !shown.length) return null;
  const command = link ? (link.id === 'telegram' ? `/start BIND_${link.code}` : `lienket ${link.code}`) : '';

  return (
    <section>
      <h2 className="text-lg font-bold">Tạo link ngay trong khung chat</h2>
      <p className="mt-0.5 soft">Nối tài khoản rồi gửi link món hàng cho bot, bot trả về link hoàn tiền của bạn.</p>
      <Notice tone="bad" className="mt-3">{error}</Notice>
      <ul className="mt-2 divided">
        {shown.map(([id, channel]) => (
          <li key={id} className="flex items-center gap-3 py-3">
            <Icon name={channel.icon} size={22} className="shrink-0 leaf" />
            <span className="min-w-0 flex-1 font-semibold">{channel.name}</span>
            {state[id]?.linked ? (
              <span className="flex items-center gap-1.5 leaf">
                <Icon name="check" size={18} /> Đã nối
              </span>
            ) : (
              <button type="button" className="btn-secondary" onClick={() => connect(id)} disabled={Boolean(busy)} aria-label={`Nối ${channel.name}`}>
                {busy === id ? 'Đang tạo mã' : 'Nối'}
              </button>
            )}
          </li>
        ))}
      </ul>
      <Modal
        open={Boolean(link)}
        onClose={() => {
          setLink(null);
          load();
        }}
        title={link ? `Nối ${CHANNELS[link.id].name}` : ''}
      >
        {link && (
          <>
            <p>{link.id === 'telegram' ? 'Mở bot bằng nút dưới đây rồi bấm Start. Bot sẽ báo đã nối.' : `Gửi đúng dòng này cho bot ${CHANNELS[link.id].name} của CashZone. Bot sẽ báo đã nối.`}</p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-100 py-2 pl-4 pr-2 dark:bg-slate-800">
              <strong className="min-w-0 break-all tabular-nums">{command}</strong>
              <CopyButton text={command} label="Chép" />
            </div>
            {link.startLink && (
              <a href={link.startLink} target="_blank" rel="noreferrer" className="btn-primary btn-tall mt-4 w-full no-underline">
                Mở bot Telegram
              </a>
            )}
            <p className="mt-4 text-sm soft">Mã dùng một lần, hết hạn sau 10 phút. Đừng gửi mã này cho người khác.</p>
          </>
        )}
      </Modal>
    </section>
  );
}

function Referrer() {
  const { user, setUser } = useAuth();
  const [code, setCode] = useState('');
  const [found, setFound] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const has = user?.referredBy && user.referredBy !== 1;

  useEffect(() => {
    const text = code.trim();
    setFound(null);
    if (text.length < 3) return undefined;
    const timer = setTimeout(() => {
      authApi
        .referrer(text)
        .then((res) => setFound(res.found ? res.name : false))
        .catch(() => setFound(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [code]);

  async function save(event) {
    event.preventDefault();
    if (!code.trim()) return setError('Nhập mã hoặc số điện thoại của người mời bạn.');
    setBusy(true);
    setError('');
    try {
      const res = await authApi.setReferral(code.trim());
      if (res.user) setUser(res.user);
      return say('Đã ghi người mời');
    } catch (err) {
      return setError(err.message || 'Chưa ghi được người mời.');
    } finally {
      setBusy(false);
    }
  }

  if (has || user?.referredBy) {
    return has ? (
      <p className="mt-3 soft">
        Người mời bạn: <strong className="text-slate-900 dark:text-white">{user.referrerName || user.referrerCode || 'thành viên CashZone'}</strong>
      </p>
    ) : null;
  }
  return (
    <form onSubmit={save} noValidate className="mt-4">
      <Field label="Ai mời bạn?" error={error || (found === false ? 'Không thấy người nào có mã này.' : '')} hint={found ? `Người mời: ${found}` : 'Mã hoặc số điện thoại. Chỉ nhập được một lần.'}>
        <span className="flex gap-2">
          <input
            className="input"
            autoComplete="off"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError('');
            }}
          />
          <button type="submit" className="btn-secondary" style={{ minHeight: '2.75rem' }} disabled={busy}>
            Lưu
          </button>
        </span>
      </Field>
    </form>
  );
}

function Security() {
  const { user, setUser } = useAuth();
  const [quick, setQuick] = useState(quickSignInOn);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState(null);
  const [asking, setAsking] = useState(false);
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState('');

  async function toggle() {
    setNote(null);
    if (quick) {
      turnOffQuickSignIn();
      setQuick(false);
      return setNote({ tone: 'good', text: 'Đã tắt. Lần sau đăng nhập bằng mật khẩu.' });
    }
    setBusy('quick');
    try {
      await turnOnQuickSignIn(user);
      setQuick(true);
      return setNote({ tone: 'good', text: 'Đã bật trên máy này. Lần sau chỉ cần Face ID hoặc vân tay.' });
    } catch (err) {
      return setNote({ tone: 'bad', text: err.message });
    } finally {
      setBusy('');
    }
  }

  async function signOutOthers(event) {
    event.preventDefault();
    if (!password) return setWrong('Nhập mật khẩu để xác nhận.');
    setBusy('others');
    setWrong('');
    try {
      const res = await apiFetch('/auth/revoke-other-sessions', { method: 'POST', body: { password } });
      if (res.token) setToken(res.token);
      if (res.user) setUser(res.user);
      setAsking(false);
      setPassword('');
      return setNote({ tone: 'good', text: 'Các máy khác đã bị đăng xuất.' });
    } catch (err) {
      return setWrong(err.message || 'Chưa đăng xuất được các máy khác.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section>
      <h2 className="text-lg font-bold">Đăng nhập và bảo mật</h2>
      {note && <Notice tone={note.tone} className="mt-3">{note.text}</Notice>}
      <ul className="mt-2 divided">
        <li className="flex items-center gap-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Face ID hoặc vân tay</span>
            <span className="block text-sm soft">{quick ? 'Đang bật trên máy này' : 'Vào nhanh trên máy này, không cần mật khẩu'}</span>
          </span>
          <button type="button" className="btn-secondary" onClick={toggle} disabled={Boolean(busy)}>
            {busy === 'quick' ? 'Đang chờ máy' : quick ? 'Tắt' : 'Bật'}
          </button>
        </li>
        <li className="flex items-center gap-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Mật khẩu</span>
            <span className="block text-sm soft">Link đổi mật khẩu gửi qua email</span>
          </span>
          <Link to="/forgot-password" className="btn-secondary no-underline">
            Đổi
          </Link>
        </li>
        <li className="flex items-center gap-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Các máy khác</span>
            <span className="block text-sm soft">Dùng khi nghi có người vào tài khoản</span>
          </span>
          <button type="button" className="btn-secondary" onClick={() => setAsking(true)}>
            Đăng xuất hết
          </button>
        </li>
      </ul>
      <Modal open={asking} onClose={() => setAsking(false)} title="Đăng xuất mọi máy khác">
        <form onSubmit={signOutOthers} noValidate className="grid gap-4">
          <p>Máy bạn đang dùng vẫn giữ đăng nhập. Tài khoản tạo bằng Google cần đặt mật khẩu trước.</p>
          <PasswordField label="Mật khẩu hiện tại" value={password} onChange={setPassword} error={wrong} />
          <button type="submit" className="btn-primary btn-tall" disabled={busy === 'others'}>
            {busy === 'others' && <Spinner />}
            {busy === 'others' ? 'Đang đăng xuất' : 'Đăng xuất các máy khác'}
          </button>
        </form>
      </Modal>
    </section>
  );
}

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [form, setForm] = useState(() => formOf(user));
  const [wrong, setWrong] = useState({});
  const [note, setNote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [looking, setLooking] = useState(false);
  const typed = useRef(false);
  const saved = formOf(user);
  const changed = FIELDS.some(([key]) => form[key] !== saved[key]);
  const rank = user?.rankInfo;

  useEffect(() => {
    typed.current = false;
    setForm(formOf(user));
  }, [user]);

  function set(key, value) {
    if (key === 'bankAccount' || key === 'bankName') typed.current = true;
    setForm((now) => ({ ...now, [key]: value }));
    setWrong((now) => (now[key] ? { ...now, [key]: '' } : now));
    setNote(null);
  }

  // Có số và ngân hàng mới thì hỏi tên chủ tài khoản
  useEffect(() => {
    const number = form.bankAccount.trim();
    if (!typed.current || number.length < 6 || !form.bankName) return undefined;
    let alive = true;
    const timer = setTimeout(async () => {
      setLooking(true);
      const res = await apiFetch('/wallet/lookup-bank-account', { method: 'POST', body: { bankName: form.bankName, accountNumber: number } }).catch(() => null);
      if (!alive) return;
      setLooking(false);
      if (res?.accountName) setForm((now) => ({ ...now, bankHolder: res.accountName }));
    }, 600);
    return () => {
      alive = false;
      setLooking(false);
      clearTimeout(timer);
    };
  }, [form.bankAccount, form.bankName]);

  async function save(event) {
    event.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Nhập tên của bạn.';
    if (form.phone && !PHONE.test(digits(form.phone))) next.phone = 'Số điện thoại cần đủ 10 số.';
    if (form.momoPhone && !PHONE.test(digits(form.momoPhone))) next.momoPhone = 'Số MoMo cần đủ 10 số.';
    if (form.bankAccount && !/^\d{5,30}$/.test(digits(form.bankAccount))) next.bankAccount = 'Số tài khoản chỉ gồm chữ số, ít nhất 5 số.';
    if (form.bankAccount && !form.bankHolder.trim()) next.bankHolder = 'Nhập tên chủ tài khoản.';
    const dateError = birthDateError(form.dateOfBirth);
    if (dateError) next.dateOfBirth = dateError;
    setWrong(next);
    if (Object.keys(next).length) return setNote({ tone: 'bad', text: 'Có ô cần sửa, xem dòng đỏ bên dưới từng ô.' });
    setBusy(true);
    setNote(null);
    try {
      const result = await authApi.updateProfile({ ...form, bankAccount: digits(form.bankAccount) });
      setUser(result.user);
      return setNote({ tone: 'good', text: 'Đã lưu.' });
    } catch (err) {
      return setNote({ tone: 'bad', text: err.message || 'Chưa lưu được. Bạn thử lại nhé.' });
    } finally {
      setBusy(false);
    }
  }

  const link = `${window.location.origin}/register?ref=${user?.referralCode || ''}`;

  return (
    <Page>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <button type="button" className="relative rounded-full !p-0" onClick={() => setPhoto(true)} aria-label="Đổi ảnh đại diện">
          <UserAvatar size="lg" showBadge={false} />
          <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--ground)] bg-brand-600 text-white">
            <Icon name="edit" size={15} />
          </span>
        </button>
        <div className="min-w-0 flex-1 basis-56">
          <h1 data-cut className="text-2xl font-bold sm:text-3xl">{user?.name || 'Thành viên CashZone'}</h1>
          <p data-cut className="soft">{user?.email || user?.phone}</p>
          {user?.email && user.emailVerified === false && <p className="text-sm text-amber-800 dark:text-amber-300">Email chưa xác minh</p>}
        </div>
        <Link to="/membership" className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-2.5 no-underline hover:border-brand-500 dark:border-slate-700 max-sm:w-full">
          <Icon name="award" size={24} className="leaf" />
          <span>
            <span className="block font-semibold">Hạng {rank?.rankName || 'Tân Thủ'}</span>
            <span className="block text-sm soft">{rank?.nextRankName ? `còn ${formatVnd(rank.amountNeeded)} để lên ${rank.nextRankName}` : 'hạng cao nhất'}</span>
          </span>
        </Link>
      </header>

      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <form onSubmit={save} noValidate className="grid content-start gap-8">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-lg font-bold">Thông tin của bạn</legend>
            <Field label="Họ và tên" error={wrong.name}>
              <input className="input" autoComplete="name" value={form.name} aria-invalid={wrong.name ? 'true' : undefined} onChange={(event) => set('name', event.target.value)} />
            </Field>
            <Field label="Số điện thoại" error={wrong.phone}>
              <input className="input" type="tel" autoComplete="tel" value={form.phone} aria-invalid={wrong.phone ? 'true' : undefined} onChange={(event) => set('phone', event.target.value)} />
            </Field>
            <Field label="Ngày sinh" error={wrong.dateOfBirth}>
              <input className="input" type="date" value={String(form.dateOfBirth).slice(0, 10)} max={todayInVietnam()} aria-invalid={wrong.dateOfBirth ? true : undefined} onChange={(event) => set('dateOfBirth', event.target.value)} />
            </Field>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-lg font-bold">Nơi nhận tiền</legend>
            <BankSelect value={form.bankName} onChange={(value) => set('bankName', value)} />
            <Field label="Số tài khoản" error={wrong.bankAccount}>
              <input className="input" inputMode="numeric" autoComplete="off" value={form.bankAccount} aria-invalid={wrong.bankAccount ? 'true' : undefined} onChange={(event) => set('bankAccount', event.target.value)} />
            </Field>
            <Field label="Tên chủ tài khoản" error={wrong.bankHolder} hint={looking ? 'Đang hỏi ngân hàng' : 'Viết không dấu, đúng như trên thẻ.'}>
              <input className="input" autoComplete="off" value={form.bankHolder} aria-invalid={wrong.bankHolder ? 'true' : undefined} onChange={(event) => set('bankHolder', event.target.value.toUpperCase())} />
            </Field>
            <Field label="Số MoMo" error={wrong.momoPhone} hint="Để trống nếu chỉ rút về ngân hàng.">
              <input className="input" type="tel" autoComplete="off" value={form.momoPhone} aria-invalid={wrong.momoPhone ? 'true' : undefined} onChange={(event) => set('momoPhone', event.target.value)} />
            </Field>
          </fieldset>
          <div>
            {note && <Notice tone={note.tone} className="mb-4">{note.text}</Notice>}
            <button type="submit" className="btn-primary btn-tall" disabled={busy || !changed}>
              {busy && <Spinner />}
              {busy ? 'Đang lưu' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>

        <div className="grid content-start gap-9">
          <section>
            <h2 className="text-lg font-bold">Mã giới thiệu</h2>
            <div className="spread mt-2">
              <strong data-whole className="text-2xl tabular-nums">{user?.referralCode || '–'}</strong>
              <CopyButton text={link} label="Chép link mời" />
            </div>
            <Referrer />
          </section>
          <Channels />
          <Security />
          <nav aria-label="Việc khác" className="grid gap-1 border-t border-slate-200 pt-4 dark:border-slate-800">
            {[
              ['/claim', 'claim', 'Tìm đơn chưa thấy'],
              ['/privacy', 'shield', 'Chính sách bảo mật'],
              isStaff(user) && ['/admin', 'admin', 'Trang quản trị'],
              ['/delete-account', 'trash', 'Xóa tài khoản'],
            ]
              .filter(Boolean)
              .map(([to, icon, label]) => (
                <Link key={to} to={to} className="flex min-h-11 items-center gap-3 no-underline hover:text-brand-700 dark:hover:text-brand-300">
                  <Icon name={icon} size={19} className="soft" />
                  {label}
                </Link>
              ))}
            <button type="button" className="flex min-h-11 items-center gap-3 !px-0 text-left text-rose-700 dark:text-rose-300" onClick={async () => (await ask('Đăng xuất khỏi máy này?', 'Đăng xuất', 'Ở lại')) && logout()}>
              <Icon name="logout" size={19} />
              Đăng xuất
            </button>
          </nav>
        </div>
      </div>
      <PhotoDialog open={photo} onClose={() => setPhoto(false)} />
    </Page>
  );
}
