import { useEffect, useState } from 'react';
import BankSelect from '../components/BankSelect';
import Icon from '../components/Icon';
import StatusPill from '../components/StatusPill';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { useAuth } from '../context/AuthContext';
import { authApi, formatVnd, publicApi, walletApi, apiFetch } from '../lib/api';

const WITHDRAW_LABEL = {
  pending: 'Đang xử lý',
  approved: 'Đã duyệt',
  paid: 'Đã chuyển',
  rejected: 'Không được duyệt',
};

const POPULAR_BANKS = [
  'MBBank',
  'Vietcombank',
  'Techcombank',
  'VPBank',
  'VietinBank',
  'Agribank',
  'ACB',
  'TPBank',
  'Sacombank',
  'BIDV',
];

export default function Withdraw() {
  const { user, refresh, setUser } = useAuth();
  const [method, setMethod] = useState('bank');
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState(user?.bankName || user?.bank_name || '');
  const [bankAccount, setBankAccount] = useState(user?.bankAccount || user?.bank_account || '');
  const [bankHolder, setBankHolder] = useState(user?.bankHolder || user?.bank_holder || '');
  const [momoPhone, setMomoPhone] = useState(user?.momoPhone || user?.momo_phone || user?.phone || '');
  const [withdrawals, setWithdrawals] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [minWithdraw, setMinWithdraw] = useState(20000);
  const [autoPayoutMin, setAutoPayoutMin] = useState(50000);
  const [autoPayoutFee, setAutoPayoutFee] = useState(4200);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpLoading, setOtpLoading] = useState(false);
  const [payoutMode, setPayoutMode] = useState('manual');
  const [isEditingBank, setIsEditingBank] = useState(!user?.bankAccount);

  useEffect(() => {
    if (user) {
      if (!bankName) setBankName(user.bankName || user.bank_name || '');
      if (!bankAccount) setBankAccount(user.bankAccount || user.bank_account || '');
      if (!bankHolder) setBankHolder(user.bankHolder || user.bank_holder || '');
      if (!momoPhone) setMomoPhone(user.momoPhone || user.momo_phone || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (otpCooldown > 0) {
      const timer = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [otpCooldown]);

  const [emailVerifyWithdrawEnabled, setEmailVerifyWithdrawEnabled] = useState(true);

  useEffect(() => {
    Promise.all([
      walletApi.withdrawals(),
      publicApi.config().catch(() => ({ minWithdraw: 20000, emailVerifyWithdrawEnabled: true })),
    ])
      .then(([withdrawalData, config]) => {
        setWithdrawals(withdrawalData.withdrawals || []);
        if (config.emailVerifyWithdrawEnabled !== undefined) {
          setEmailVerifyWithdrawEnabled(Boolean(config.emailVerifyWithdrawEnabled));
        }
        const minimum = Number(config.minWithdraw);
        if (Number.isFinite(minimum) && minimum > 0) setMinWithdraw(minimum);
        const autoMin = Number(config.autoPayoutMin);
        if (Number.isFinite(autoMin) && autoMin > 0) setAutoPayoutMin(autoMin);
        const autoFee = Number(config.autoPayoutFee);
        if (Number.isFinite(autoFee) && autoFee >= 0) setAutoPayoutFee(autoFee);
      })
      .catch((err) => setError(err.message))
      .finally(() => setListLoading(false));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      // Auto save updated bank details to user profile
      const profile = await authApi.updateProfile({
        bankName,
        bankAccount,
        bankHolder,
        momoPhone,
      });
      setUser(profile.user);

      await walletApi.withdraw({
        amount: Number(amount),
        method,
        bankName,
        bankAccount,
        bankHolder,
        momoPhone,
        otp,
        payoutMode: method === 'bank' ? payoutMode : 'manual',
      });
      setMessage(
        'CashZone đã nhận yêu cầu. Trạng thái sẽ được cập nhật trong lịch sử bên dưới.'
      );
      setAmount('');
      setOtp('');
      setOtpSent(false);
      await refresh();
      const data = await walletApi.withdrawals();
      setWithdrawals(data.withdrawals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp() {
    setError('');
    setMessage('');
    setOtpLoading(true);
    try {
      await walletApi.sendWithdrawOtp({ amount: Number(amount) });
      setOtpSent(true);
      setOtpCooldown(60);
      setMessage('Mã OTP đã được gửi thành công đến email đăng ký.');
    } catch (err) {
      setError(err.message || 'Không thể gửi mã OTP. Vui lòng thử lại.');
    } finally {
      setOtpLoading(false);
    }
  }

  const balance = Number(user?.balance || 0);
  const presets = [
    minWithdraw,
    Math.max(minWithdraw, 100000),
    Math.floor(balance / 1000) * 1000,
  ].filter(
    (value, index, items) =>
      value >= minWithdraw && value <= balance && items.indexOf(value) === index
  );

  return (
    <div className="mx-auto max-w-[1280px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <WorkspacePageHeader
        icon="withdraw"
        eyebrow="Số dư hoàn tiền"
        title="Rút tiền về tài khoản"
        description={`Bạn có thể rút tiền linh hoạt qua Chuyển nhanh 24/7 tự động (tối thiểu ${formatVnd(autoPayoutMin)}, phí ${formatVnd(autoPayoutFee)}) hoặc Chuyển thông thường (tối thiểu ${formatVnd(minWithdraw)}, miễn phí).`}
      >
        <div className="rounded-2xl bg-brand-50 px-4 py-3 text-left dark:bg-brand-900/20 sm:text-right">
          <div className="text-[10px] font-black uppercase tracking-wide text-brand-700 dark:text-brand-300">
            Có thể rút
          </div>
          <div className="mt-0.5 text-xl font-black tabular-nums text-brand-800 dark:text-brand-200">
            {formatVnd(balance)}
          </div>
        </div>
      </WorkspacePageHeader>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[0.92fr_1.08fr]">
        <form
          onSubmit={submit}
          className="min-w-0 rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        >
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
              Tạo yêu cầu mới
            </div>
            <h2 className="mt-1 text-xl font-black text-ink dark:text-white">
              Bạn muốn rút bao nhiêu?
            </h2>
          </div>

          <label htmlFor="withdraw-amount" className="mt-5 block text-sm font-bold text-slate-700 dark:text-slate-200">
            Số tiền
          </label>
          <div className="mt-1.5 flex min-w-0 items-center rounded-xl border border-slate-200 bg-white p-1.5 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:ring-brand-900/40">
            <input
              id="withdraw-amount"
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-lg font-black tabular-nums text-ink outline-none dark:text-white"
              type="number"
              min={method === 'bank' && payoutMode === 'auto' ? autoPayoutMin : minWithdraw}
              max={balance || undefined}
              step={1000}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder={String(method === 'bank' && payoutMode === 'auto' ? autoPayoutMin : minWithdraw)}
              required
            />
            <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs font-black text-slate-500 dark:bg-slate-800">
              VNĐ
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {presets.map((value, index) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(String(value))}
                className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-500 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:hover:bg-brand-900/20"
              >
                {index === presets.length - 1 && value === Math.floor(balance / 1000) * 1000
                  ? `Toàn bộ · ${formatVnd(value)}`
                  : formatVnd(value)}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <div className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">
              Nhận tiền qua
            </div>
            <div className="grid grid-cols-2 gap-2">
              <MethodButton
                active={method === 'bank'}
                icon="withdraw"
                label="Ngân hàng"
                onClick={() => setMethod('bank')}
              />
              <MethodButton
                active={method === 'momo'}
                icon="wallet"
                label="MoMo"
                onClick={() => setMethod('momo')}
              />
            </div>
          </div>

          {method === 'bank' && (
            <div className="mt-5">
              <div className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                Hình thức chuyển tiền
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPayoutMode('manual')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    payoutMode === 'manual'
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/10 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    <input
                      type="radio"
                      checked={payoutMode === 'manual'}
                      onChange={() => {}}
                      className="text-brand-500 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Chuyển thông thường
                    </span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">
                      Duyệt trong 24h · Miễn phí (Min {Math.round(minWithdraw / 1000)}k)
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPayoutMode('auto')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    payoutMode === 'auto'
                      ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-900/10 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    <input
                      type="radio"
                      checked={payoutMode === 'auto'}
                      onChange={() => {}}
                      className="text-brand-500 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      ⚡ Chuyển nhanh 24/7
                    </span>
                    <span className="block text-[10px] text-slate-400 mt-0.5">
                      Tự động về ví ngay · Phí {formatVnd(autoPayoutFee)} (Min {Math.round(autoPayoutMin / 1000)}k)
                    </span>
                  </div>
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 space-y-4">
            {method === 'bank' ? (
              <>
                {/* Saved Bank Account Card Badge */}
                {user?.bankAccount && !isEditingBank ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/30 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300">
                        <Icon name="check" size={14} />
                        <span>Đã lưu tài khoản nhận tiền mặc định</span>
                      </div>
                      <div className="text-sm font-black text-slate-900 dark:text-white">
                        {bankName} · <span className="font-mono">{bankAccount}</span>
                      </div>
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase">
                        Chủ tài khoản: {bankHolder}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsEditingBank(true)}
                      className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-50"
                    >
                      ✏️ Thay đổi
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Dãy Nút Chọn Nhanh Ngân Hàng Phổ Biến + Dropdown Tìm Kiếm Tất Cả Ngân Hàng */}
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-center">
                          <label className="text-xs font-bold text-slate-500">Chọn nhanh ngân hàng phổ biến:</label>
                          {user?.bankAccount && (
                            <button
                              type="button"
                              onClick={() => setIsEditingBank(false)}
                              className="text-[11px] font-bold text-slate-400 hover:text-slate-600"
                            >
                              ✖ Hủy sửa
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {POPULAR_BANKS.map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setBankName(b)}
                              className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                                bankName === b || (bankName && bankName.includes(b))
                                  ? 'bg-brand-500 text-white shadow-xs'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {b}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Dropdown tìm kiếm 50+ Ngân Hàng Việt Nam */}
                      <BankSelect value={bankName} onChange={setBankName} required />
                    </div>

                    <Field label="Số tài khoản">
                      <input
                        className="input text-base font-mono"
                        value={bankAccount}
                        onChange={(event) => setBankAccount(event.target.value)}
                        inputMode="numeric"
                        placeholder="Nhập số tài khoản..."
                        required
                      />
                    </Field>

                    <Field label="Tên chủ tài khoản">
                      <input
                        className="input uppercase font-bold"
                        value={bankHolder}
                        onChange={(event) => setBankHolder(event.target.value.toUpperCase())}
                        placeholder="VD: NGUYEN VAN A (Viết hoa không dấu)"
                        required
                      />
                    </Field>

                    <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <span>💾 Thông tin ngân hàng sẽ tự động được lưu lại cho các lần rút sau.</span>
                    </div>
                  </>
                )}
              </>
            ) : (
              <Field label="Số điện thoại MoMo">
                <input
                  className="input text-base"
                  type="tel"
                  value={momoPhone}
                  onChange={(event) => setMomoPhone(event.target.value)}
                  placeholder="Nhập SĐT MoMo..."
                  required
                />
              </Field>
            )}
          </div>

          {/* OTP Verification Block */}
          {emailVerifyWithdrawEnabled && (
            <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                Xác thực mã OTP (Gửi qua Email: {user?.email})
              </label>
              <div className="mt-2 flex gap-3">
                <input
                  className="min-w-0 max-w-[160px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center font-mono text-lg font-black tracking-[0.25em] text-ink outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  type="text"
                  placeholder="------"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required={emailVerifyWithdrawEnabled}
                />
                <button
                  type="button"
                  onClick={sendOtp}
                  disabled={otpCooldown > 0 || otpLoading}
                  className="shrink-0 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-bold text-brand-700 hover:bg-brand-100 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 dark:border-brand-900/40 dark:bg-brand-900/20 dark:text-brand-300 dark:hover:bg-brand-900/30 dark:disabled:bg-slate-800/30"
                >
                  {otpLoading
                    ? 'Đang gửi...'
                    : otpCooldown > 0
                    ? `Gửi lại sau ${otpCooldown}s`
                    : otpSent
                    ? 'Gửi lại OTP'
                    : 'Gửi mã OTP'}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">
                Mã OTP bảo mật được gửi đến email đăng ký của bạn. Vui lòng bấm gửi và kiểm tra hộp thư.
              </p>
            </div>
          )}

          {amount && Number(amount) > 0 && (
            <div className="mt-5 rounded-xl bg-slate-50 border border-slate-150 p-3.5 text-xs text-slate-500 dark:bg-slate-950 dark:border-slate-800">
              <div className="flex justify-between mb-1.5">
                <span>Số dư khấu trừ:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{formatVnd(Number(amount))}</span>
              </div>
              <div className="flex justify-between mb-1.5">
                <span>Phí chuyển khoản:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {method === 'bank' && payoutMode === 'auto' ? formatVnd(autoPayoutFee) : '0đ (Miễn phí)'}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2 font-bold text-sm">
                <span className="text-slate-700 dark:text-slate-300">Thực nhận về ngân hàng:</span>
                <span className="text-brand-600 dark:text-brand-400">
                  {formatVnd(Math.max(0, Number(amount) - (method === 'bank' && payoutMode === 'auto' ? autoPayoutFee : 0)))}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
              {error}
            </div>
          )}
          {message && (
            <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-800 dark:bg-brand-900/25 dark:text-brand-200">
              {message}
            </div>
          )}

          <button
            className="btn-primary mt-5 w-full"
            disabled={
              loading ||
              balance < (method === 'bank' && payoutMode === 'auto' ? autoPayoutMin : minWithdraw) ||
              Number(amount) < (method === 'bank' && payoutMode === 'auto' ? autoPayoutMin : minWithdraw)
            }
          >
            {loading ? 'Đang gửi yêu cầu...' : 'Xác nhận rút tiền'}
          </button>
          {balance < minWithdraw && (
            <p className="mt-2 text-center text-xs leading-5 text-amber-600 dark:text-amber-300">
              Số dư hiện tại chưa đạt mức rút tối thiểu.
            </p>
          )}
        </form>

        <div className="min-w-0 space-y-4">
          <section className="rounded-[22px] bg-[#10211a] dark:bg-slate-900 dark:border dark:border-slate-800 p-5 text-white shadow-sm sm:p-6">
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-300">
              Tiền được xử lý thế nào?
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              <PayoutStep number="1" title="Nhận yêu cầu" text="Khoản rút được tạm trừ khỏi số dư khả dụng." />
              <PayoutStep number="2" title="Kiểm tra thông tin" text="Tên và tài khoản nhận tiền được đối chiếu." />
              <PayoutStep number="3" title="Tiền được chuyển" text="Trạng thái cập nhật ngay trong lịch sử." />
            </div>
          </section>

          <section className="rounded-[22px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h2 className="text-lg font-black text-ink dark:text-white">
                Lịch sử rút tiền
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Các yêu cầu gần nhất của bạn.
              </p>
            </div>

            {listLoading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                ))}
              </div>
            ) : withdrawals.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center px-5 text-center">
                <Icon name="withdraw" size={22} className="text-slate-300" />
                <div className="mt-3 text-sm font-black text-slate-600 dark:text-slate-300">
                  Chưa có yêu cầu rút tiền
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Yêu cầu đầu tiên của bạn sẽ xuất hiện tại đây.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {withdrawals.map((item) => {
                  const netAmount = Math.max(0, Number(item.amount || 0) - Number(item.fee || 0));
                  return (
                    <div key={item.id} className="space-y-2.5 px-4 py-4 sm:px-5 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
                            <Icon name={item.method === 'momo' ? 'wallet' : 'withdraw'} size={17} />
                          </span>
                          <div className="min-w-0">
                            <div className="font-black tabular-nums text-base text-ink dark:text-white flex flex-wrap items-center gap-1.5">
                              <span>{formatVnd(item.amount)}</span>
                              {item.fee > 0 ? (
                                <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/40 dark:text-rose-300 px-2 py-0.5 rounded-full">
                                  -phí {formatVnd(item.fee)} (Thực nhận {formatVnd(netAmount)})
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2 py-0.5 rounded-full">
                                  Miễn phí rút
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200 break-words">
                              {item.method === 'momo' ? (
                                <>📱 Ví MoMo: <span className="font-mono font-bold">{item.momoPhone || 'Đã lưu trong hồ sơ'}</span></>
                              ) : (
                                <>
                                  🏦 {item.bankName || 'Ngân hàng'}
                                  {item.bankAccount ? <span className="font-mono font-bold"> · STK: {item.bankAccount}</span> : null}
                                  {item.bankHolder ? <span className="text-slate-500 dark:text-slate-400"> ({item.bankHolder})</span> : null}
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <StatusPill
                          status={item.status}
                          label={WITHDRAW_LABEL[item.status] || item.status}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pl-13">
                        <span className="font-mono font-bold text-slate-600 dark:text-slate-300">Mã lệnh: #{item.id}</span>
                        <span>·</span>
                        <span className={item.payoutMode === 'auto' ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-slate-600 dark:text-slate-300 font-medium'}>
                          {item.payoutMode === 'auto' ? '⚡ Nhanh 24/7' : '⏳ Chuyển thường (1-3 ngày)'}
                        </span>
                        <span>·</span>
                        <span>Tạo lúc: {new Date(item.createdAt).toLocaleString('vi-VN')}</span>
                        {item.processedAt && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              Duyệt lúc: {new Date(item.processedAt).toLocaleString('vi-VN')}
                            </span>
                          </>
                        )}
                      </div>

                      {item.adminNote ? (
                        <div
                          className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                            item.status === 'rejected'
                              ? 'border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200'
                              : 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200'
                          }`}
                        >
                          <span className="font-black">
                            {item.status === 'rejected' ? '⚠️ Lý do từ chối / Hoàn tiền:' : '📝 Ghi chú đối soát:'}
                          </span>{' '}
                          {item.adminNote}
                        </div>
                      ) : item.status === 'pending' ? (
                        <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                          ⏳ Lệnh rút đang chờ kiểm duyệt và chuyển khoản theo khung giờ đối soát.
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function MethodButton({ active, icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm font-black transition ${
        active
          ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-100 dark:bg-brand-900/25 dark:text-brand-200 dark:ring-brand-900/30'
          : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
      }`}
    >
      <Icon name={icon} size={17} className="shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
        {label}
      </span>
      {children}
    </label>
  );
}

function PayoutStep({ number, title, text }) {
  return (
    <div>
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-400/15 text-xs font-black text-brand-200">
        {number}
      </span>
      <div className="mt-2 text-sm font-black">{title}</div>
      <p className="mt-1 text-xs leading-5 text-slate-400">{text}</p>
    </div>
  );
}
