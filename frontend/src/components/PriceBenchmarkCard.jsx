import React, { useMemo, useState } from 'react';

function fmtVnd(n) {
  return `${Math.round(Number(n || 0)).toLocaleString('vi-VN')}đ`;
}

export default function PriceBenchmarkCard({ benchmark, cashbackAmount = 0 }) {
  const [expanded, setExpanded] = useState(false);

  const signal = benchmark?.signal || 'WAIT_SALE';
  const theme = useMemo(() => {
    switch (signal) {
      case 'BUY_NOW':
        return {
          pillClass:
            'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300',
          dotClass: 'bg-emerald-500',
          badgeText: '🔥 Vùng đáy giá',
          shortTip: 'Giá đang tốt, chốt đơn ngay để tối ưu hoàn tiền.',
        };
      case 'OVERPRICED':
        return {
          pillClass:
            'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:bg-rose-500/20 dark:text-rose-300',
          dotClass: 'bg-rose-500',
          badgeText: '⚠️ Giá đang cao',
          shortTip: 'Nên săn kèm voucher khung giờ vàng để giảm giá thực trả.',
        };
      case 'WAIT_SALE':
      default:
        return {
          pillClass:
            'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300',
          dotClass: 'bg-amber-500',
          badgeText: '⏳ Giá vừa tầm',
          shortTip: 'Mức giá ổn định, áp thêm mã giảm giá sẽ hời hơn.',
        };
    }
  }, [signal]);

  if (!benchmark || !benchmark.currentPrice) return null;

  const {
    currentPrice = 0,
    minPrice = 0,
    maxPrice = 0,
    avgPrice = 0,
    netPriceAfterCashback = 0,
    positionPercent = 35,
    adviceText = '',
    nextSaleEvent = null,
    sampleCount = 1,
    goldenHours = ['00:00', '09:00', '12:00', '21:00'],
  } = benchmark;

  const cashback = Math.round(Number(cashbackAmount || benchmark.cashbackAmount || 0));
  const effectiveNet =
    netPriceAfterCashback || Math.max(0, Number(currentPrice) - Number(cashback));
  const savingAmount = Math.max(0, Number(currentPrice) - Number(effectiveNet));
  const clampedPos = Math.max(4, Math.min(96, Number(positionPercent || 35)));
  const computedAvg = avgPrice || Math.round((Number(minPrice) + Number(maxPrice)) / 2);
  const daysLeft = nextSaleEvent?.daysLeft ?? nextSaleEvent?.daysUntil;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
      {/* Row 1: Signal badge + Net price after cashback */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${theme.pillClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${theme.dotClass}`} />
            {theme.badgeText}
          </span>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            · {Math.max(3, Number(sampleCount || 1))} mốc 90d
          </span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Sau hoàn:
          </span>
          <span className="text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
            {fmtVnd(effectiveNet)}
          </span>
          {savingAmount > 0 && (
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
              -{fmtVnd(savingAmount)}
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Compact price range bar */}
      <div className="mt-2.5">
        <div className="relative h-2 w-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500">
          <div className="absolute top-0 bottom-0 left-1/4 w-[1.5px] bg-white/60" />
          <div className="absolute top-0 bottom-0 left-3/4 w-[1.5px] bg-white/60" />
          <div
            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-slate-900 shadow-md transition-all duration-300 dark:border-slate-900 dark:bg-white"
            style={{ left: `${clampedPos}%` }}
            title={`Hiện tại: ${fmtVnd(currentPrice)} (${clampedPos}%)`}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] leading-tight">
          <span className="text-slate-500 dark:text-slate-400">
            Đáy <b className="text-emerald-600 dark:text-emerald-400">{fmtVnd(minPrice)}</b>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            TB <b className="text-slate-700 dark:text-slate-200">{fmtVnd(computedAvg)}</b>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Đỉnh <b className="text-rose-600 dark:text-rose-400">{fmtVnd(maxPrice)}</b>
          </span>
        </div>
      </div>

      {/* Row 3: Compact smart tip + expandable details */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
        <div className="flex items-center gap-1.5 min-w-0 text-slate-600 dark:text-slate-300">
          {nextSaleEvent ? (
            <span className="truncate">
              ⏰ <b>{nextSaleEvent.name}</b>{' '}
              <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                ({daysLeft === 0 ? 'Hôm nay' : `còn ${daysLeft} ngày`})
              </span>
            </span>
          ) : (
            <span className="truncate">💡 {adviceText || theme.shortTip}</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
        >
          {expanded ? 'Thu gọn ▲' : 'Chi tiết ▼'}
        </button>
      </div>

      {expanded && (
        <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-600 dark:bg-slate-950/60 dark:text-slate-300 space-y-1">
          {adviceText && <p>• {adviceText}</p>}
          <p>
            • Khung giờ săn voucher tốt:{' '}
            <b className="text-slate-800 dark:text-slate-100">{goldenHours.join(' · ')}</b>
          </p>
          {nextSaleEvent?.dateStr && (
            <p>
              • Đợt sale kế tiếp: <b>{nextSaleEvent.name}</b> ({nextSaleEvent.dateStr})
            </p>
          )}
        </div>
      )}
    </div>
  );
}
