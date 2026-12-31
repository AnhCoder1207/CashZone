import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import BankSelect from '../components/BankSelect';
import { JourneyThing } from '../components/Journey';
import WithdrawalList from '../components/WithdrawalList';
import { Empty, Field, Loading, Notice, Page, PageHead, Spinner, say } from '../components/ui';
import { authApi, formatVnd, walletApi } from '../lib/api';
import useConfig, { terms } from '../lib/useConfig';

const digits = (text) => String(text || '').replace(/\D/g, '');

function Choice({ name, checked, onChange, title, text }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
        checked
          ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/30'
          : 'border-slate-300 hover:border-brand-500 dark:border-slate-700 dark:hover:border-brand-400'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-0.5" />
      <span className="min-w-0">
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm soft">{text}</span>
      </span>
    </label>
  );
}

const Problem = ({ children }) =>
  children ? (
    <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">
      {children}
    </p>
  ) : null;

export default function Withdraw() {
  const { user, refresh, setUser } = useAuth();
  const config = useConfig();
  const { minWithdraw, fastFee, fastMin, fastMax, fastEnabled } = terms(config);
  const needsCode = config ? Boolean(config.emailVerifyWithdrawEnabled) : false;

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [mode, setMode] = useState('manual');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [momoPhone, setMomoPhone] = useState('');
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [wait, setWait] = useState(0);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [list, setList] = useState(null);

  const savedBank = user?.bankAccount || user?.bank_account;

  const fillSaved = useCallback(() => {
    setBankName(user?.bankName || user?.bank_name || '');
    setBankAccount(user?.bankAccount || user?.bank_account || '');
    setBankHolder(user?.bankHolder || user?.bank_holder || '');
  }, [user]);

  useEffect(() => {
    fillSaved();
    setMomoPhone(user?.momoPhone || user?.momo_phone || user?.phone || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadList = useCallback(async () => {
    try {
      const data = await walletApi.withdrawals();
      setList(data.withdrawals || []);
    } catch (err) {
      setList([]);
      setError(err.message || 'Chưa tải được lịch sử rút tiền.');
    }
  }, []);

  useEffect(() => {
    loadList();
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const balance = Number(user?.balance || 0);
  const value = Number(amount || 0);
  const canFast = method === 'bank' && fastEnabled;
  const fast = canFast && mode === 'auto';
  const least = fast ? fastMin : minWithdraw;
  const fee = fast ? fastFee : 0;
  const whole = Math.floor(fast && fastMax ? Math.min(balance, fastMax) : balance);
  const presets = [least, 100_000, 200_000].filter((n, i, all) => n >= least && n < whole && all.indexOf(n) === i);

  function chooseAmount(n) {
    setAmount(String(n));
    setWrong((now) => ({ ...now, amount: '' }));
  }

  function check() {
    const next = {};
    if (!value) next.amount = 'Nhập số tiền bạn muốn rút.';
    else if (value > balance) next.amount = `Ví chỉ còn ${formatVnd(balance)}.`;
    else if (value < least) next.amount = `${fast ? 'Chuyển nhanh' : 'Mỗi lần rút'} từ ${formatVnd(least)} trở lên.`;
    else if (fast && fastMax && value > fastMax) next.amount = `Chuyển nhanh tối đa ${formatVnd(fastMax)} mỗi lệnh. Số lớn hơn thì chọn chuyển thường.`;
    if (!method) next.method = 'Chọn nơi nhận tiền.';
    if (method === 'bank') {
      if (!bankName.trim()) next.bankName = 'Chọn ngân hàng.';
      if (!/^[A-Za-z0-9]{3,35}$/.test(bankAccount.replace(/[\s-]+/g, ''))) next.bankAccount = 'Số tài khoản chỉ gồm chữ số, ít nhất 3 ký tự.';
      if (!bankHolder.trim()) next.bankHolder = 'Nhập tên chủ tài khoản.';
      if (next.bankName || next.bankAccount || next.bankHolder) setEditing(true);
    }
    if (method === 'momo' && !/^(?:\+84|0)\d{9,10}$/.test(momoPhone.replace(/[\s-]+/g, ''))) next.momoPhone = 'Số MoMo gồm 10 chữ số, bắt đầu bằng 0.';
    if (needsCode && code.length !== 6) next.code = codeSent ? 'Nhập đủ 6 số trong email.' : 'Bấm Gửi mã, rồi nhập 6 số trong email.';
    setWrong(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setDone('');
    if (!check()) {
      requestAnimationFrame(() => document.querySelector('[data-withdraw] [role=alert]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setBusy(true);
    try {
      const saved = await authApi.updateProfile({ bankName, bankAccount, bankHolder, momoPhone });
      setUser(saved.user);
      await walletApi.withdraw({ amount: value, method, bankName, bankAccount, bankHolder, momoPhone, otp: code, payoutMode: fast ? 'auto' : 'manual' });
      setDone(`Đã nhận lệnh rút ${formatVnd(value)}. Theo dõi ở lịch sử bên dưới.`);
      setAmount('');
      setCode('');
      setCodeSent(false);
      setEditing(false);
      await refresh();
      await loadList();
    } catch (err) {
      setError(err.message || 'Chưa gửi được lệnh rút. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  async function sendCode() {
    setError('');
    setSending(true);
    try {
      await walletApi.sendWithdrawOtp({ amount: value });
      setCodeSent(true);
      setWait(60);
      setWrong((now) => ({ ...now, code: '' }));
      say('Đã gửi mã, bạn mở email nhé');
    } catch (err) {
      setWrong((now) => ({ ...now, code: err.message || 'Chưa gửi được mã. Bạn thử lại sau ít phút.' }));
    } finally {
      setSending(false);
    }
  }

  return (
    <Page>
      <PageHead title="Rút tiền" text={`Mỗi lần từ ${formatVnd(minWithdraw)}. Chuyển thường không mất phí, tiền tới sau 1 đến 3 ngày làm việc.`} />

      {done && <Notice tone="good">{done}</Notice>}

      <form data-withdraw onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-12">
        <div className="grid min-w-0 content-start gap-8">
          <section>
            <label htmlFor="withdraw-amount" className="text-lg font-bold">
              Rút bao nhiêu?
            </label>
            <div className="relative mt-3">
              <input
                id="withdraw-amount"
                className="input !pr-12 !text-2xl font-bold tabular-nums"
                style={{ minHeight: '3.75rem' }}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={minWithdraw.toLocaleString('vi-VN')}
                aria-invalid={wrong.amount ? 'true' : undefined}
                value={amount ? Number(amount).toLocaleString('vi-VN') : ''}
                onChange={(event) => {
                  setAmount(digits(event.target.value).replace(/^0+/, '').slice(0, 11));
                  setWrong((now) => ({ ...now, amount: '' }));
                }}
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xl font-bold text-slate-500">đ</span>
            </div>
            <Problem>{wrong.amount}</Problem>
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {presets.map((n) => (
                <button key={n} type="button" className="chip" aria-pressed={value === n} onClick={() => chooseAmount(n)}>
                  {formatVnd(n)}
                </button>
              ))}
              {whole >= least && (
                <button type="button" className="chip" aria-pressed={value === whole} onClick={() => chooseAmount(whole)}>
                  {whole < Math.floor(balance) ? 'Tối đa' : 'Tất cả'}, {formatVnd(whole)}
                </button>
              )}
            </div>
            {balance < minWithdraw && (
              <Notice tone="warn" className="mt-3">
                Ví có {formatVnd(balance)}, cần thêm {formatVnd(minWithdraw - balance)} nữa mới rút được.
              </Notice>
            )}
          </section>

          <fieldset>
            <legend className="text-lg font-bold">Nhận ở đâu?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Choice name="method" checked={method === 'bank'} onChange={() => setMethod('bank')} title="Tài khoản ngân hàng" text={savedBank ? `Đã lưu tài khoản đuôi ${String(savedBank).slice(-4)}` : 'Mọi ngân hàng trong nước'} />
              <Choice name="method" checked={method === 'momo'} onChange={() => setMethod('momo')} title="Ví MoMo" text={momoPhone || 'Theo số điện thoại đăng ký ví'} />
            </div>
            <Problem>{wrong.method}</Problem>

            {method === 'bank' && savedBank && !editing && (
              <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-slate-100 py-3 pl-4 pr-3 dark:bg-slate-800">
                <div className="min-w-0">
                  <p data-cut className="font-semibold">
                    {bankName} · <span className="tabular-nums">{bankAccount}</span>
                  </p>
                  <p data-cut className="text-sm soft">{bankHolder}</p>
                </div>
                <button type="button" className="btn-secondary shrink-0" onClick={() => setEditing(true)}>
                  Đổi
                </button>
              </div>
            )}
            {method === 'bank' && (!savedBank || editing) && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <BankSelect value={bankName} onChange={setBankName} />
                  <Problem>{wrong.bankName}</Problem>
                </div>
                <Field label="Số tài khoản" error={wrong.bankAccount}>
                  <input className="input tabular-nums" inputMode="numeric" autoComplete="off" placeholder="0123456789" value={bankAccount} onChange={(event) => setBankAccount(event.target.value)} />
                </Field>
                <Field label="Tên chủ tài khoản" error={wrong.bankHolder}>
                  <input className="input" autoComplete="off" placeholder="NGUYEN VAN A" value={bankHolder} onChange={(event) => setBankHolder(event.target.value.toUpperCase())} />
                </Field>
                <p className="text-sm soft sm:col-span-2">
                  Tài khoản này được lưu lại cho lần sau.{' '}
                  {savedBank && (
                    <button
                      type="button"
                      className="!p-0 font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300"
                      onClick={() => {
                        fillSaved();
                        setEditing(false);
                      }}
                    >
                      Dùng lại tài khoản cũ
                    </button>
                  )}
                </p>
              </div>
            )}
            {method === 'momo' && (
              <div className="mt-4 max-w-sm">
                <Field label="Số điện thoại MoMo" error={wrong.momoPhone}>
                  <input className="input tabular-nums" type="tel" inputMode="tel" placeholder="0901234567" value={momoPhone} onChange={(event) => setMomoPhone(event.target.value)} />
                </Field>
              </div>
            )}
          </fieldset>

          {canFast && (
            <fieldset>
              <legend className="text-lg font-bold">Chuyển nhanh hay thường?</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Choice name="mode" checked={mode === 'manual'} onChange={() => setMode('manual')} title="Chuyển thường" text="Miễn phí, 1 đến 3 ngày làm việc" />
                <Choice
                  name="mode"
                  checked={mode === 'auto'}
                  onChange={() => setMode('auto')}
                  title="Chuyển nhanh"
                  text={`Phí ${formatVnd(fastFee)}, cho lệnh từ ${formatVnd(fastMin)} đến ${formatVnd(fastMax)}`}
                />
              </div>
            </fieldset>
          )}

          {needsCode && (
            <section>
              <label htmlFor="withdraw-code" className="text-lg font-bold">
                Mã xác nhận
              </label>
              <p data-cut className="mt-1 soft">Gửi tới {user?.email}</p>
              <div className="mt-3 flex gap-2">
                <input
                  id="withdraw-code"
                  className="input !w-40 text-center !text-xl font-bold tabular-nums"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="6 số"
                  aria-invalid={wrong.code ? 'true' : undefined}
                  value={code}
                  onChange={(event) => {
                    setCode(digits(event.target.value).slice(0, 6));
                    setWrong((now) => ({ ...now, code: '' }));
                  }}
                />
                <button type="button" className="btn-secondary" style={{ minHeight: '2.75rem' }} onClick={sendCode} disabled={wait > 0 || sending}>
                  {sending && <Spinner />}
                  {wait > 0 ? `Gửi lại sau ${wait}s` : codeSent ? 'Gửi lại mã' : 'Gửi mã'}
                </button>
              </div>
              <Problem>{wrong.code}</Problem>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="scene rounded-2xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-slate-700 dark:text-slate-200">Bạn nhận</p>
                <p className="money text-3xl text-brand-800 dark:text-brand-200">{formatVnd(Math.max(0, value - fee))}</p>
              </div>
              <JourneyThing name="wallet" className="-mt-2 h-auto w-20 shrink-0" />
            </div>
            <dl className="mt-3 grid gap-2 border-t border-brand-200 pt-3 dark:border-brand-900">
              {[
                ['Trừ từ ví', value],
                ['Phí chuyển', fee],
                ['Ví còn lại', Math.max(0, balance - value)],
              ].map(([label, amountOf]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-slate-700 dark:text-slate-200">{label}</dt>
                  <dd className="money !font-semibold">{formatVnd(amountOf)}</dd>
                </div>
              ))}
            </dl>
            <Notice tone="bad" className="mt-4">{error}</Notice>
            <button type="submit" className="btn-primary btn-tall mt-5 w-full" disabled={busy || balance < minWithdraw}>
              {busy ? (
                <>
                  <Spinner />
                  Đang gửi lệnh
                </>
              ) : (
                'Gửi lệnh rút'
              )}
            </button>
          </div>
        </aside>
      </form>

      <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
        <h2 className="text-lg font-bold">Lịch sử rút tiền</h2>
        {!list ? (
          <div className="mt-4">
            <Loading rows={3} />
          </div>
        ) : list.length ? (
          <WithdrawalList items={list} onChanged={loadList} />
        ) : (
          <Empty icon="withdraw" title="Chưa có lệnh rút nào" text="Lệnh đầu tiên của bạn sẽ hiện ở đây, kèm trạng thái chuyển tiền." />
        )}
      </section>
    </Page>
  );
}
