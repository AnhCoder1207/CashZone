import { useState } from 'react';
import Icon from './Icon';
import { Modal } from './ui';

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

const PRESETS = [
  ['all', 'Mọi lúc'],
  ['today', 'Hôm nay'],
  ['yesterday', 'Hôm qua'],
  ['last7', '7 ngày gần đây'],
  ['last30', '30 ngày gần đây'],
  ['thisWeek', 'Tuần này'],
  ['lastWeek', 'Tuần trước'],
  ['thisMonth', 'Tháng này'],
  ['lastMonth', 'Tháng trước'],
  ['thisQuarter', 'Quý này'],
  ['lastQuarter', 'Quý trước'],
];

/** Chọn khoảng ngày: một nút, bấm vào mới mở danh sách khoảng hay dùng và hai ô ngày. */
export default function DateRangePicker({ startDate = '', endDate = '', onChange, className = 'btn-secondary' }) {
  const [open, setOpen] = useState(false);
  const active =
    !startDate && !endDate
      ? 'all'
      : PRESETS.find(([id]) => {
          const range = getPresetRange(id);
          return id !== 'all' && range.startDate === startDate && range.endDate === endDate;
        })?.[0];
  const label =
    PRESETS.find(([id]) => id === active)?.[1] ||
    [startDate && formatDisplayDate(startDate), endDate && formatDisplayDate(endDate)].filter(Boolean).join(' đến ');

  const pick = (id) => {
    const range = getPresetRange(id);
    onChange?.({ startDate: range.startDate, endDate: range.endDate, preset: id });
    setOpen(false);
  };

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="calendar" size={18} />
        {label}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Chọn khoảng thời gian"
        foot={
          <button type="button" className="btn-primary" onClick={() => setOpen(false)}>
            Xong
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map(([id, text]) => (
            <button key={id} type="button" className="chip justify-center" aria-pressed={active === id} onClick={() => pick(id)}>
              {text}
            </button>
          ))}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label>
            <span className="mb-1.5 block text-sm font-semibold">Từ ngày</span>
            <input
              type="date"
              className="input"
              value={startDate}
              onChange={(event) => {
                const from = event.target.value;
                onChange?.({ startDate: from, endDate: endDate && endDate >= from ? endDate : from, preset: 'custom' });
              }}
            />
          </label>
          <label>
            <span className="mb-1.5 block text-sm font-semibold">Đến ngày</span>
            <input
              type="date"
              className="input"
              value={endDate}
              onChange={(event) => {
                const to = event.target.value;
                onChange?.({ startDate: startDate && startDate <= to ? startDate : to, endDate: to, preset: 'custom' });
              }}
            />
          </label>
        </div>
      </Modal>
    </>
  );
}
