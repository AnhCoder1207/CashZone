import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import StatusPill from '../components/StatusPill';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { formatVnd, walletApi } from '../lib/api';

export default function Wallet() {
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [wallet, txData, withdrawalData] = await Promise.all([
        walletApi.summary(),
        walletApi.transactions(),
        walletApi.withdrawals(),
      ]);
      setSummary(wallet);
      setTransactions(txData.transactions || []);
      setWithdrawals(withdrawalData.withdrawals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const available = Number(summary?.balance || 0);
  const waiting =
    Number(summary?.heldBalance || summary?.heldCashback || 0) +
    Number(summary?.pendingBalance || 0);
  const received = transactions
    .filter((item) => Number(item.amount) > 0)
    .reduce((total, item) => total + Number(item.amount), 0);

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <WorkspacePageHeader
        icon="wallet"
        eyebrow="Hoàn tiền Sộp Pe"
        title="Tiền hoàn của bạn"
        description="Xem khoản đang chờ Sộp Pe xác nhận, số dư có thể rút và lịch sử cộng trừ."
      >
        <Link to="/withdraw" className="btn-primary">
          Rút tiền
          <Icon name="arrow" size={16} />
        </Link>
      </WorkspacePageHeader>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
          {error}
          <button type="button" onClick={load} className="ml-2 font-black underline">
            Thử lại
          </button>
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-3">
        <MoneyCard
          icon="withdraw"
          label="Có thể rút"
          value={loading ? '—' : formatVnd(available)}
          description="Số dư đã qua đối soát"
          primary
        />
        <MoneyCard
          icon="clock"
          label="Đang đối soát"
          value={loading ? '—' : formatVnd(waiting)}
          description="Chưa thể rút lúc này"
          tone="amber"
        />
        <MoneyCard
          icon="activity"
          label="Tổng tiền đã nhận"
          value={loading ? '—' : formatVnd(received)}
          description="Các khoản đã cộng vào số dư"
          tone="blue"
        />
      </section>

      <section className="grid min-w-0 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="min-w-0 rounded-[22px] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-ink dark:text-white">
                Lịch sử giao dịch
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tiền hoàn, thưởng giới thiệu và các lần rút.
              </p>
            </div>
            <Icon name="activity" size={20} className="text-brand-700 dark:text-brand-300" />
          </div>

          {loading ? (
            <div className="mt-5 space-y-2">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : transactions.length === 0 ? (
            <EmptyWallet
              icon="activity"
              title="Chưa có giao dịch"
              description="Khi đơn được duyệt hoặc bạn nhận thưởng, khoản tiền sẽ xuất hiện ở đây."
            />
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map((item) => (
                <div key={item.id} className="flex min-w-0 items-center gap-3 py-3.5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      Number(item.amount) >= 0
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                    }`}
                  >
                    <Icon name={Number(item.amount) >= 0 ? 'wallet' : 'withdraw'} size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                      {item.description || 'Giao dịch hoàn tiền'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      {new Date(item.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                  <div
                    className={`shrink-0 text-sm font-black tabular-nums ${
                      Number(item.amount) >= 0
                        ? 'text-brand-700 dark:text-brand-300'
                        : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {Number(item.amount) >= 0 ? '+' : ''}
                    {formatVnd(item.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-[22px] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <div>
            <h2 className="text-lg font-black text-ink dark:text-white">
              Yêu cầu rút gần đây
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Theo dõi tiền đang được chuyển về bạn.
            </p>
          </div>

          {loading ? (
            <div className="mt-5 h-28 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
          ) : withdrawals.length === 0 ? (
            <EmptyWallet
              icon="withdraw"
              title="Bạn chưa rút tiền lần nào"
              description="Khi số dư đủ mức tối thiểu, bạn có thể rút về ngân hàng hoặc MoMo."
            />
          ) : (
            <div className="mt-4 space-y-2">
              {withdrawals.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-950"
                >
                  <div className="min-w-0">
                    <div className="font-black tabular-nums text-ink dark:text-white">
                      {formatVnd(item.amount)}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">
                      {item.method === 'momo' ? 'MoMo' : 'Ngân hàng'} ·{' '}
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                  <StatusPill status={item.status} />
                </div>
              ))}
            </div>
          )}
          <Link to="/withdraw" className="btn-secondary mt-4 w-full !py-2.5 text-sm">
            Xem và tạo yêu cầu rút
          </Link>
        </div>
      </section>
    </div>
  );
}

function MoneyCard({ icon, label, value, description, primary = false, tone }) {
  const styles = primary
    ? 'bg-brand-700 text-white border-brand-700'
    : tone === 'amber'
      ? 'bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-900/50'
      : 'bg-sky-50 border-sky-200 dark:bg-sky-950/20 dark:border-sky-900/50';
  return (
    <article className={`min-w-0 rounded-[20px] border p-4 sm:p-5 ${styles}`}>
      <div className="flex items-center justify-between gap-3">
        <div className={`text-xs font-bold ${primary ? 'text-brand-100' : 'text-slate-500'}`}>
          {label}
        </div>
        <Icon
          name={icon}
          size={18}
          className={primary ? 'text-brand-200' : tone === 'amber' ? 'text-amber-600' : 'text-sky-600'}
        />
      </div>
      <div
        className={`mt-3 break-words text-2xl font-black tracking-[-0.04em] tabular-nums sm:text-3xl ${
          primary ? 'text-white' : 'text-ink dark:text-white'
        }`}
      >
        {value}
      </div>
      <div className={`mt-1 text-[11px] ${primary ? 'text-brand-100/70' : 'text-slate-400'}`}>
        {description}
      </div>
    </article>
  );
}

function EmptyWallet({ icon, title, description }) {
  return (
    <div className="mt-4 flex min-h-44 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-700 dark:bg-slate-950">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm dark:bg-slate-900">
        <Icon name={icon} size={18} />
      </span>
      <div className="mt-3 text-sm font-black text-slate-700 dark:text-slate-200">{title}</div>
      <p className="mt-1 max-w-xs text-xs leading-5 text-slate-400">{description}</p>
    </div>
  );
}
