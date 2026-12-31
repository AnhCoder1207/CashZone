import { useState } from 'react';
import Icon from './Icon';

/** Ô mật khẩu có nút hiện chữ */
export default function PasswordField({ label = 'Mật khẩu', value, onChange, error, hint, autoComplete = 'current-password', aside, inputRef }) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <label className="font-semibold" htmlFor={`field-${autoComplete}-${label}`}>
          {label}
        </label>
        {aside}
      </div>
      <div className="flex items-center rounded-xl border border-slate-300 bg-[var(--ground)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-500/20 dark:border-slate-700">
        <input
          ref={inputRef}
          id={`field-${autoComplete}-${label}`}
          className="input flex-1 !border-0 !bg-transparent !shadow-none"
          type={shown ? 'text' : 'password'}
          value={value}
          maxLength={72}
          autoComplete={autoComplete}
          aria-invalid={error ? 'true' : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="button" className="icon-button !h-11 !w-11 mr-0.5" aria-label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <Icon name={shown ? 'eye-off' : 'eye'} size={19} />
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-1.5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm soft">{hint}</p>
      )}
    </div>
  );
}
