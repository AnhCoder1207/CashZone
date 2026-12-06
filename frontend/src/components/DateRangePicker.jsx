import { useEffect, useMemo, useRef, useState } from 'react';

function toYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).split('-');
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

export function getPresetRange(presetId, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (presetId) {
    case 'all':
      return { startDate: '', endDate: '', label: 'Tất cả thời gian' };
    case 'today': {
      const s = toYmd(today);
      return { startDate: s, endDate: s, label: 'Hôm nay' };
    }
    case 'yesterday': {
      const yest = new Date(today);
      yest.setDate(today.getDate() - 1);
      const s = toYmd(yest);
      return { startDate: s, endDate: s, label: 'Hôm qua' };
    }
    case 'last7': {
      const start = new Date(today);
      start.setDate(today.getDate() - 6);
      return { startDate: toYmd(start), endDate: toYmd(today), label: '7 ngày gần đây' };
    }
    case 'last30': {
      const start = new Date(today);
      start.setDate(today.getDate() - 29);
      return { startDate: toYmd(start), endDate: toYmd(today), label: '30 ngày gần đây' };
    }
    case 'thisWeek': {
      const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay(); // Mon=1..Sun=7
      const start = new Date(today);
      start.setDate(today.getDate() - (dayOfWeek - 1));
      return { startDate: toYmd(start), endDate: toYmd(today), label: 'Tuần này' };
    }
    case 'lastWeek': {
      const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay();
      const end = new Date(today);
      end.setDate(today.getDate() - dayOfWeek);
      const start = new Date(end);
      start.setDate(end.getDate() - 6);
      return { startDate: toYmd(start), endDate: toYmd(end), label: 'Tuần trước' };
    }
    case 'thisMonth': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: toYmd(start), endDate: toYmd(today), label: 'Tháng này' };
    }
    case 'lastMonth': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: toYmd(start), endDate: toYmd(end), label: 'Tháng trước' };
    }
    case 'thisQuarter': {
      const qMonth = Math.floor(today.getMonth() / 3) * 3;
      const start = new Date(today.getFullYear(), qMonth, 1);
      return { startDate: toYmd(start), endDate: toYmd(today), label: 'Quý này' };
    }
    case 'lastQuarter': {
      const qMonth = Math.floor(today.getMonth() / 3) * 3;
      const start = new Date(today.getFullYear(), qMonth - 3, 1);
      const end = new Date(today.getFullYear(), qMonth, 0);
      return { startDate: toYmd(start), endDate: toYmd(end), label: 'Quý trước' };
    }
    default:
      return { startDate: '', endDate: '', label: 'Tùy chọn' };
  }
}

const PRESET_LIST = [
  { id: 'all', label: 'Tất cả thời gian', quick: true, quickLabel: 'Tất cả' },
  { id: 'today', label: 'Hôm nay', quick: true, quickLabel: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua', quick: true, quickLabel: 'Hôm qua' },
  { id: 'last7', label: '7 ngày gần đây', quick: true, quickLabel: '7 ngày gần đây' },
  { id: 'thisWeek', label: 'Tuần này', quick: false },
  { id: 'lastWeek', label: 'Tuần trước', quick: false },
  { id: 'thisMonth', label: 'Tháng này', quick: true, quickLabel: 'Tháng này' },
  { id: 'lastMonth', label: 'Tháng trước', quick: true, quickLabel: 'Tháng trước' },
  { id: 'thisQuarter', label: 'Quý này', quick: false },
  { id: 'lastQuarter', label: 'Quý trước', quick: false },
  { id: 'custom', label: 'Tùy chọn', quick: false },
];

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function buildMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDow = firstDay.getDay() === 0 ? 7 : firstDay.getDay(); // 1..7
  const prevMonthDays = startDow - 1;
  const cells = [];

  for (let i = prevMonthDays; i > 0; i--) {
    const d = new Date(year, month, 1 - i);
    cells.push({ ymd: toYmd(d), day: d.getDate(), inMonth: false });
  }
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const d = new Date(year, month, i);
    cells.push({ ymd: toYmd(d), day: i, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const nextIdx = cells.length - (prevMonthDays + lastDay.getDate()) + 1;
    const d = new Date(year, month + 1, nextIdx);
    cells.push({ ymd: toYmd(d), day: d.getDate(), inMonth: false });
  }
  return cells;
}

export default function DateRangePicker({
  startDate = '',
  endDate = '',
  onChange,
  showQuickPills = true,
}) {
  const [open, setOpen] = useState(false);
  const [hoverYmd, setHoverYmd] = useState('');
  const [selectingStep, setSelectingStep] = useState(0); // 0 = ready, 1 = picked start waiting end
  const containerRef = useRef(null);

  const now = useMemo(() => new Date(), []);
  // Right calendar shows current month, left calendar shows previous month
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSelectingStep(0);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  // Detect active preset
  const activePreset = useMemo(() => {
    if (!startDate && !endDate) return 'all';
    for (const p of PRESET_LIST) {
      if (p.id === 'custom' || p.id === 'all') continue;
      const r = getPresetRange(p.id);
      if (r.startDate === startDate && r.endDate === endDate) {
        return p.id;
      }
    }
    return 'custom';
  }, [startDate, endDate]);

  const leftMonthDate = useMemo(() => new Date(viewYear, viewMonth - 1, 1), [viewYear, viewMonth]);
  const rightMonthDate = useMemo(() => new Date(viewYear, viewMonth, 1), [viewYear, viewMonth]);

  const leftCells = useMemo(
    () => buildMonthGrid(leftMonthDate.getFullYear(), leftMonthDate.getMonth()),
    [leftMonthDate]
  );
  const rightCells = useMemo(
    () => buildMonthGrid(rightMonthDate.getFullYear(), rightMonthDate.getMonth()),
    [rightMonthDate]
  );

  function selectPreset(presetId) {
    if (presetId === 'custom') {
      setSelectingStep(0);
      return;
    }
    const range = getPresetRange(presetId);
    onChange?.({ startDate: range.startDate, endDate: range.endDate, preset: presetId });
    setSelectingStep(0);
    setOpen(false);
  }

  function handleDayClick(ymd) {
    if (selectingStep === 0 || !startDate) {
      onChange?.({ startDate: ymd, endDate: ymd, preset: 'custom' });
      setSelectingStep(1);
    } else {
      if (ymd < startDate) {
        onChange?.({ startDate: ymd, endDate: startDate, preset: 'custom' });
      } else {
        onChange?.({ startDate, endDate: ymd, preset: 'custom' });
      }
      setSelectingStep(0);
      setOpen(false);
    }
  }

  function shiftMonths(delta) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  const displayLabel = useMemo(() => {
    if (!startDate && !endDate) return 'Tất cả thời gian';
    if (startDate && endDate) {
      return `${formatDisplayDate(startDate)} - ${formatDisplayDate(endDate)}`;
    }
    if (startDate) return `Từ ${formatDisplayDate(startDate)}`;
    return `Đến ${formatDisplayDate(endDate)}`;
  }, [startDate, endDate]);

  const renderCalendarMonth = (monthDate, cells, showPrevArrow, showNextArrow) => {
    const mNum = monthDate.getMonth() + 1;
    const yNum = monthDate.getFullYear();

    return (
      <div className="w-[238px] select-none">
        <div className="mb-2 flex items-center justify-between px-1">
          {showPrevArrow ? (
            <button
              type="button"
              onClick={() => shiftMonths(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Tháng trước"
            >
              ‹
            </button>
          ) : (
            <span className="w-7" />
          )}
          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
            Tháng {mNum} / {yNum}
          </div>
          {showNextArrow ? (
            <button
              type="button"
              onClick={() => shiftMonths(1)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Tháng sau"
            >
              ›
            </button>
          ) : (
            <span className="w-7" />
          )}
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] font-extrabold text-slate-400 mb-1">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-0.5 text-center">
          {cells.map((c) => {
            const isStart = startDate && c.ymd === startDate;
            const isEnd = endDate && c.ymd === endDate;
            const effectiveEnd =
              selectingStep === 1 && hoverYmd
                ? hoverYmd >= startDate
                  ? hoverYmd
                  : startDate
                : endDate;
            const effectiveStart =
              selectingStep === 1 && hoverYmd && hoverYmd < startDate ? hoverYmd : startDate;

            const inRange =
              effectiveStart &&
              effectiveEnd &&
              c.ymd > effectiveStart &&
              c.ymd < effectiveEnd;
            const isSelected = isStart || isEnd;

            return (
              <button
                key={c.ymd}
                type="button"
                onMouseEnter={() => setHoverYmd(c.ymd)}
                onMouseLeave={() => setHoverYmd('')}
                onClick={() => handleDayClick(c.ymd)}
                className={`h-8 text-xs font-bold transition cursor-pointer ${
                  isSelected
                    ? 'rounded-lg bg-blue-600 text-white shadow-xs font-black'
                    : inRange
                    ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                    : c.inMonth
                    ? 'rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    : 'text-slate-300 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                {c.day}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="relative flex flex-wrap items-center gap-1.5">
      {/* Quick 1-Click Filter Pills */}
      {showQuickPills && (
        <div className="flex flex-wrap items-center gap-1">
          {PRESET_LIST.filter((p) => p.quick).map((p) => {
            const isActive = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id)}
                className={`rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                }`}
              >
                {p.quickLabel || p.label}
              </button>
            );
          })}
        </div>
      )}

      {/* AccessTrade-style Date Range Trigger Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition cursor-pointer ${
          open || (startDate && endDate)
            ? 'border-blue-500 bg-blue-50/60 text-blue-700 ring-2 ring-blue-500/15 dark:border-blue-500 dark:bg-blue-950/30 dark:text-blue-300'
            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
        }`}
      >
        <span>📅</span>
        <span className="tabular-nums">{displayLabel}</span>
        <span className="text-[10px] opacity-60">▾</span>
      </button>

      {/* Popover */}
      {open && (
        <div className="fixed inset-x-3 top-20 sm:absolute sm:inset-auto sm:right-0 sm:top-full z-50 mt-2 flex flex-col sm:flex-row overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 animate-fadeIn max-w-[96vw]">
          {/* Left Preset Sidebar */}
          <div className="flex sm:w-40 sm:flex-col gap-1 overflow-x-auto sm:overflow-visible border-b sm:border-b-0 sm:border-r border-slate-100 p-2 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
            {PRESET_LIST.map((p) => {
              const isActive = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPreset(p.id)}
                  className={`shrink-0 rounded-xl px-3 py-2 text-left text-xs font-extrabold transition cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Right Dual-Month Calendar + Direct Inputs */}
          <div className="p-3 sm:p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-4 items-center justify-center">
              {renderCalendarMonth(leftMonthDate, leftCells, true, false)}
              <div className="hidden md:block h-48 w-px bg-slate-100 dark:bg-slate-800" />
              {renderCalendarMonth(rightMonthDate, rightCells, false, true)}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-500">Từ:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) =>
                    onChange?.({
                      startDate: e.target.value,
                      endDate: endDate && endDate >= e.target.value ? endDate : e.target.value,
                      preset: 'custom',
                    })
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <span className="font-bold text-slate-500">Đến:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) =>
                    onChange?.({
                      startDate: startDate && startDate <= e.target.value ? startDate : e.target.value,
                      endDate: e.target.value,
                      preset: 'custom',
                    })
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChange?.({ startDate: '', endDate: '', preset: 'all' });
                    setOpen(false);
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Xóa lọc
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                >
                  Áp dụng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
