import { useEffect, useMemo, useRef, useState } from 'react';
import {
  VN_BANKS,
  bankLabel,
  filterBanks,
  findBankByStoredName,
} from '../lib/banks';

const OTHER = '__OTHER__';

/**
 * Chọn ngân hàng: tìm kiếm trong list + tùy chọn gõ tay nếu thiếu
 */
export default function BankSelect({ value, onChange, required }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [modeOther, setModeOther] = useState(false);
  const wrapRef = useRef(null);

  const matched = useMemo(() => findBankByStoredName(value), [value]);
  const list = useMemo(() => filterBanks(q), [q]);

  useEffect(() => {
    // Nếu value không khớp list → chế độ gõ tay
    if (value && !matched) setModeOther(true);
  }, [value, matched]);

  useEffect(() => {
    function onDoc(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  function pick(bank) {
    if (bank === OTHER) {
      setModeOther(true);
      onChange('');
      setOpen(false);
      setQ('');
      return;
    }
    setModeOther(false);
    onChange(bankLabel(bank));
    setOpen(false);
    setQ('');
  }

  const display =
    modeOther && value
      ? value
      : matched
        ? bankLabel(matched)
        : value || '';

  return (
    <div ref={wrapRef} className="relative">
      <label className="mb-1 block text-sm font-medium">Ngân hàng</label>

      {!modeOther ? (
        <>
          <button
            type="button"
            className="input flex w-full items-center justify-between text-left font-normal"
            onClick={() => setOpen((v) => !v)}
          >
            <span className={display ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}>
              {display || 'Chọn ngân hàng…'}
            </span>
            <span className="text-slate-400">▾</span>
          </button>

          {open && (
            <div className="absolute z-30 mt-1 max-h-72 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 p-2 dark:border-slate-800">
                <input
                  className="input !py-2 text-sm"
                  placeholder="Tìm: VCB, MB, Techcombank…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  autoFocus
                />
              </div>
              <ul className="max-h-52 overflow-y-auto py-1 text-sm">
                {list.map((b) => (
                  <li key={b.short + b.bin}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-orange-50 dark:hover:bg-slate-800"
                      onClick={() => pick(b)}
                    >
                      <span>
                        <b className="text-shopee">{b.short}</b>
                        <span className="text-slate-600 dark:text-slate-300">
                          {' '}
                          — {b.name}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {b.bin}
                      </span>
                    </button>
                  </li>
                ))}
                {!list.length && (
                  <li className="px-3 py-2 text-slate-400">Không thấy — chọn « Ngân hàng khác »</li>
                )}
                <li className="border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    className="w-full px-3 py-2.5 text-left font-semibold text-shopee hover:bg-orange-50 dark:hover:bg-slate-800"
                    onClick={() => pick(OTHER)}
                  >
                    + Ngân hàng khác (tự gõ)
                  </button>
                </li>
              </ul>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-2">
          <input
            className="input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Gõ tên ngân hàng (vd: Ngân hàng XYZ)"
            required={required}
          />
          <button
            type="button"
            className="text-xs font-semibold text-sky-600 hover:underline"
            onClick={() => {
              setModeOther(false);
              onChange(matched ? bankLabel(matched) : '');
            }}
          >
            ← Chọn từ danh sách có sẵn
          </button>
        </div>
      )}

      {/* Hidden input for HTML5 required when using button select */}
      {!modeOther && (
        <input
          tabIndex={-1}
          className="sr-only"
          value={value}
          onChange={() => {}}
          required={required}
        />
      )}

      <p className="mt-1 text-xs text-slate-400">
        {VN_BANKS.length}+ NH phổ biến · không có trong list thì « Ngân hàng khác »
      </p>
    </div>
  );
}
