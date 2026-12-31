import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import { safeCopyText } from '../lib/clipboard';

export const ask = (text, yes, no) => window.kit.ask(text, yes, no);
export const say = (text) => window.kit.say(text);

/** Hỏi một dòng chữ hoặc một con số. Trả về chữ đã nhập, hoặc null khi bấm Thôi. */
export function askText(text, { value = '', yes = 'Đồng ý', no = 'Thôi', type = 'text', min } = {}) {
  return new Promise((done) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'kit-ask';
    const form = document.createElement('form');
    form.noValidate = true;
    const label = document.createElement('label');
    const line = document.createElement('p');
    line.textContent = text;
    const input = Object.assign(document.createElement('input'), { className: 'input mt-4', type: type === 'number' ? 'text' : type, inputMode: type === 'number' ? 'numeric' : 'text', value });
    const wrong = Object.assign(document.createElement('p'), { className: 'mt-1.5 text-sm text-rose-700 dark:text-rose-300' });
    wrong.setAttribute('role', 'alert');
    label.append(line, input, wrong);
    const foot = document.createElement('footer');
    const cancel = Object.assign(document.createElement('button'), { type: 'button', textContent: no });
    const agree = Object.assign(document.createElement('button'), { type: 'submit', value: 'yes', textContent: yes });
    foot.append(cancel, agree);
    form.append(label, foot);
    dialog.append(form);
    let answer = null;
    cancel.onclick = () => dialog.close();
    form.onsubmit = (event) => {
      event.preventDefault();
      if (type === 'number' && !(Number(input.value) >= (min ?? 0) && Number.isInteger(Number(input.value)))) {
        wrong.textContent = `Nhập một số nguyên từ ${min ?? 0} trở lên.`;
        input.focus();
        return;
      }
      answer = input.value.trim();
      dialog.close();
    };
    dialog.addEventListener('close', () => {
      done(answer);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
    input.select();
  });
}

/** Khung của mọi trang trong tài khoản: dùng hết bề rộng, cách nhau đều */
export function Page({ children, narrow = false }) {
  return (
    <div data-frame={narrow ? 'narrow' : ''} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 py-6 lg:py-9">
      {children}
    </div>
  );
}

export function PageHead({ title, text, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 max-w-3xl">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {text && <p className="mt-1.5 soft">{text}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}

export function SectionHead({ title, text, children }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-lg font-bold">{title}</h2>
        {text && <p className="mt-0.5 text-sm soft">{text}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function Spinner({ size = 18, className = '' }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
    />
  );
}

export function Loading({ rows = 4 }) {
  return (
    <div className="grid gap-3" role="status" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ))}
    </div>
  );
}

export function Empty({ icon = 'orders', title, text, children }) {
  return (
    <div className="grid justify-items-center gap-2 px-4 py-12 text-center">
      <span className="mb-1 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="font-bold">{title}</h3>
      {text && <p className="max-w-md text-sm soft">{text}</p>}
      {children && <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

const TONES = {
  info: ['info', 'border-blue-200 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-100'],
  good: ['check-circle', 'border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-100'],
  warn: ['alert-circle', 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100'],
  bad: ['alert-circle', 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-100'],
};

export function Notice({ tone = 'info', children, className = '' }) {
  if (!children) return null;
  const [icon, look] = TONES[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${look} ${className}`}>
      <Icon name={icon} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, foot, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      aria-label={typeof title === 'string' ? title : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === ref.current && onClose()}
      className={`sheet animate-rise ${wide ? 'sheet-wide' : ''}`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-[var(--ground)] py-2.5 pl-5 pr-2.5 dark:border-slate-800">
        <h2 className="min-w-0 text-lg font-bold">{title}</h2>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Đóng">
          <Icon name="x" size={20} />
        </button>
      </div>
      <div className="p-5">{children}</div>
      {foot && (
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-slate-200 bg-[var(--ground)] px-5 py-3 dark:border-slate-800">{foot}</div>
      )}
    </dialog>
  );
}

/** Nút mở một danh sách việc. items: { label, icon, onClick | href | to, danger } */
export function Menu({ label, icon = 'more', items, children, className = 'icon-button', width = 240, onOpen }) {
  const [place, setPlace] = useState(null);
  const button = useRef(null);
  const panel = useRef(null);
  const list = Array.isArray(items) ? items.filter(Boolean) : [];

  useEffect(() => {
    if (!place) return undefined;
    const away = (event) => {
      if (!panel.current?.contains(event.target) && !button.current?.contains(event.target)) setPlace(null);
    };
    const key = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setPlace(null);
        button.current?.focus();
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const all = [...(panel.current?.querySelectorAll('a,button') || [])];
        if (!all.length) return;
        event.preventDefault();
        const at = all.indexOf(document.activeElement);
        all[(at + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus();
      }
    };
    const shut = (event) => !panel.current?.contains(event.target) && setPlace(null);
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', shut);
    window.addEventListener('scroll', shut, true);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', shut);
      window.removeEventListener('scroll', shut, true);
    };
  }, [place]);

  function toggle() {
    if (place) return setPlace(null);
    onOpen?.();
    const box = button.current.getBoundingClientRect();
    const wide = Math.min(width, window.innerWidth - 16);
    const left = Math.max(8, Math.min(box.right - wide, window.innerWidth - wide - 8));
    const below = window.innerHeight - box.bottom;
    const up = below < 280 && box.top > below;
    return setPlace({
      left,
      width: wide,
      maxHeight: (up ? box.top : below) - 16,
      ...(up ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }),
    });
  }

  return (
    <>
      <button ref={button} type="button" className={className} aria-haspopup="menu" aria-expanded={Boolean(place)} aria-label={children ? undefined : label} onClick={toggle}>
        {children || <Icon name={icon} size={20} />}
      </button>
      {place &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            style={place}
            className="fixed z-[95] overflow-y-auto rounded-xl border border-slate-200 bg-[var(--ground)] p-1.5 text-ink shadow-float animate-fadeIn dark:border-slate-700"
          >
            {typeof items === 'function'
              ? items(() => setPlace(null))
              : list.map((item) => {
                  const look = `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold no-underline ${
                    item.danger ? 'text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`;
                  const inside = (
                    <>
                      {item.icon && <Icon name={item.icon} size={18} className="shrink-0" />}
                      <span className="min-w-0 flex-1">{item.label}</span>
                      {item.checked && <Icon name="check" size={18} className="shrink-0 leaf" />}
                    </>
                  );
                  const run = () => {
                    setPlace(null);
                    item.onClick?.();
                  };
                  return item.href ? (
                    <a key={item.label} role="menuitem" href={item.href} target="_blank" rel="noreferrer" className={look} onClick={() => setPlace(null)}>
                      {inside}
                    </a>
                  ) : (
                    <button key={item.label} role="menuitem" type="button" className={look} onClick={run}>
                      {inside}
                    </button>
                  );
                })}
          </div>,
          button.current?.closest('dialog[open]') || document.body
        )}
    </>
  );
}

export function CopyButton({ text, label = 'Sao chép', name = 'Sao chép', done = 'Đã chép', className = 'btn-secondary', onCopied, icon = true }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      aria-label={label ? undefined : copied ? done : name}
      onClick={async () => {
        if (await safeCopyText(text)) {
          setCopied(true);
          onCopied?.();
          setTimeout(() => setCopied(false), 1800);
        } else {
          say('Máy không cho chép. Bạn nhấn giữ vào chữ để chép nhé.');
        }
      }}
    >
      {icon && <Icon name={copied ? 'check' : 'copy'} size={17} />}
      {label && <span aria-live="polite">{copied ? done : label}</span>}
    </button>
  );
}

export function Tabs({ value, onChange, items, label }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" role="tab" className="tab" aria-selected={value === item.id} onClick={() => onChange(item.id)}>
          {item.label}
          {item.count > 0 && <span className="tabular-nums soft">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Chips({ value, onChange, items, label }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" className="chip" aria-pressed={value === item.id} onClick={() => onChange(item.id)}>
          {item.icon && <Icon name={item.icon} size={16} />}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label, className = '' }) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label || placeholder}</span>
      <Icon name="search" size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
      <input className="input !pl-10 !pr-10" type="text" inputMode="search" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      {value && (
        <button type="button" className="icon-button !absolute right-1 top-1/2 !h-9 !w-9 -translate-y-1/2" aria-label="Xóa chữ đang tìm" onClick={() => onChange('')}>
          <Icon name="x" size={16} />
        </button>
      )}
    </label>
  );
}

export function Field({ label, hint, children, error }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-sm text-rose-700 dark:text-rose-300">{error}</span>
      ) : (
        hint && <span className="mt-1.5 block text-sm soft">{hint}</span>
      )}
    </label>
  );
}

/** Phần mở ra khi bấm: câu hỏi thường gặp, chi tiết phụ */
export function Fold({ title, children, open = false }) {
  return (
    <details open={open} className="group border-b hair">
      <summary className="flex cursor-pointer items-center justify-between gap-4 py-4 font-semibold hover:text-brand-700 dark:hover:text-brand-300">
        {title}
        <Icon name="chevron-down" size={20} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="max-w-3xl pb-5 soft">{children}</div>
    </details>
  );
}
