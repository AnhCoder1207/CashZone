import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatVnd, walletApi } from '../lib/api';
import { dayTime } from '../lib/format';
import StatusPill from './StatusPill';
import { Notice, ask, say } from './ui';

const LABEL = {
  pending: 'Chờ chuyển',
  processing_payout: 'Đang chuyển',
  approved: 'Đã duyệt',
  paid: 'Đã chuyển',
  rejected: 'Không chuyển',
  cancelled: 'Đã hủy',
};

const minutesLeft = (until) => Math.ceil((new Date(until).getTime() - Date.now()) / 60_000);

function whereTo(item) {
  if (item.method === 'store') return (item.bankName || 'Đổi quà').replace(/^Store:\s*/, 'Đổi quà: ');
  if (item.method === 'momo') return ['Ví MoMo', item.momoPhone].filter(Boolean).join(' ');
  return [item.bankName || 'Ngân hàng', item.bankAccount, item.bankHolder].filter(Boolean).join(' · ');
}

function Row({ item, busy, onCancel }) {
  const net = Math.max(0, Number(item.amount || 0) - Number(item.fee || 0));
  const left = item.cancelUntil ? minutesLeft(item.cancelUntil) : 0;
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="money text-lg">{formatVnd(net)}</span>
            {item.fee > 0 && <span className="text-sm soft">trừ ví {formatVnd(item.amount)}, phí {formatVnd(item.fee)}</span>}
          </div>
          <p data-cut className="mt-0.5 text-slate-700 dark:text-slate-200">{whereTo(item)}</p>
          <p className="mt-0.5 text-sm soft">
            Lệnh {item.id} · {dayTime(item.createdAt)}
            {item.payoutMode === 'auto' && ' · chuyển nhanh'}
          </p>
        </div>
        <StatusPill status={item.status} label={LABEL[item.status]} />
      </div>
      {left > 0 && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-50 py-1.5 pl-3 pr-1.5 dark:bg-slate-800/60">
          <span className="min-w-0 text-sm text-slate-700 dark:text-slate-200">Tự hủy được trong {left} phút nữa</span>
          <button type="button" className="btn-secondary !min-h-9 shrink-0" disabled={busy} onClick={() => onCancel(item)}>
            {busy ? 'Đang hủy' : 'Hủy lệnh'}
          </button>
        </div>
      )}
      {item.adminNote && item.status !== 'cancelled' && (
        <Notice tone={item.status === 'rejected' ? 'bad' : 'info'} className="mt-3">
          {item.adminNote}
        </Notice>
      )}
    </li>
  );
}

/** Danh sách lệnh rút, dùng ở Tổng quan và trang Rút tiền. onChanged gọi sau khi hủy xong. */
export default function WithdrawalList({ items, onChanged }) {
  const { refresh } = useAuth();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [, tick] = useState(0);
  const waiting = items.some((item) => item.cancelUntil);

  // Số phút còn lại tự giảm khi khách để trang mở
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => tick((n) => n + 1), 15_000);
    return () => clearInterval(timer);
  }, [waiting]);

  async function cancel(item) {
    const sure = await ask(`Hủy lệnh rút ${formatVnd(item.amount)}? Tiền về lại ví ngay, bạn rút lại lúc nào cũng được.`, 'Hủy lệnh rút', 'Giữ lệnh');
    if (!sure) return;
    setBusy(item.id);
    setError('');
    try {
      await walletApi.cancelWithdraw(item.id);
      say(`Đã hủy lệnh, ${formatVnd(item.amount)} về lại ví`);
      await refresh();
    } catch (err) {
      setError(err.message || 'Chưa hủy được lệnh này. Bạn thử lại nhé.');
    } finally {
      setBusy(null);
      await onChanged?.();
    }
  }

  return (
    <>
      <Notice tone="bad">{error}</Notice>
      <ul className="divided">
        {items.map((item) => (
          <Row key={item.id} item={item} busy={busy === item.id} onCancel={cancel} />
        ))}
      </ul>
    </>
  );
}
