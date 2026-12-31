import { formatVnd } from '../lib/api';

/** Chỉ dùng các lần giá CashZone đã ghi được; chưa đủ hai lần thì không nói gì về giá cũ. */
export default function PriceHistory({ benchmark }) {
  const seen = (benchmark?.history || []).map((row) => Number(row.price)).filter((price) => price > 0);
  const sale = benchmark?.nextSaleEvent;
  const now = Number(benchmark?.currentPrice || 0);
  if (seen.length < 2 && !sale) return null;

  const low = Math.min(...seen);
  const high = Math.max(...seen);
  const at = high > low ? ((now - low) / (high - low)) * 100 : 0;
  const days = sale?.daysLeft ?? 0;

  return (
    <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-700 sm:grid-cols-2">
      {seen.length >= 2 && (
        <div>
          <p>
            {high === low ? `Giá không đổi qua ${seen.length} lần CashZone ghi nhận.` : now <= low ? `Thấp nhất trong ${seen.length} lần CashZone ghi nhận.` : `Đã từng thấp hơn: ${formatVnd(low)}.`}
          </p>
          {high > low && (
            <div className="mt-2">
              <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-700">
                <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-brand-600 dark:border-slate-900" style={{ left: `${Math.max(3, Math.min(97, at))}%` }} />
              </div>
              <div className="mt-1.5 flex justify-between tabular-nums soft">
                <span>{formatVnd(low)}</span>
                <span>{formatVnd(high)}</span>
              </div>
            </div>
          )}
        </div>
      )}
      {sale && (
        <p className="soft">
          Đợt giảm giá gần nhất: {String(sale.name).replace(/^Siêu /, '')} ({days === 0 ? 'hôm nay' : `còn ${days} ngày`}).
        </p>
      )}
    </div>
  );
}
