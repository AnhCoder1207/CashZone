import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import Icon from './Icon';

export default function ThemeSelector() {
  const { themeMode, changeTheme, themes, dark, toggleDark, snowEnabled, toggleSnow } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const activeTheme = themes.find((t) => t.id === themeMode) || themes[0];

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/90 px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm backdrop-blur-md transition hover:border-brand-400 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-brand-500 dark:hover:bg-slate-800 cursor-pointer"
        title="Đổi chủ đề Giáng Sinh / Màu sắc & Giao diện sáng/tối"
        aria-label="Đổi màu giao diện"
      >
        {themeMode === 'noel' ? (
          <span className="text-sm leading-none">🎄</span>
        ) : (
          <span
            className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white shadow-xs dark:ring-slate-800 transition-all duration-300"
            style={{ backgroundColor: activeTheme.primary }}
          />
        )}
        <span className="hidden xl:inline font-bold text-[11px] text-slate-700 dark:text-slate-200 whitespace-nowrap">
          {themeMode === 'noel' ? 'Giáng Sinh' : activeTheme.name}
        </span>
        <span className="text-slate-400 dark:text-slate-500">
          <Icon name={dark ? 'moon' : 'sun'} size={13} />
        </span>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-[90] w-[290px] max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200/90 bg-white/98 p-3 shadow-2xl backdrop-blur-2xl dark:border-slate-700 dark:bg-slate-900/98 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header with Dark Mode Switch */}
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Chủ đề &amp; Giao diện
            </span>
            <button
              type="button"
              onClick={toggleDark}
              className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold transition cursor-pointer ${
                dark
                  ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title={dark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối Luxury'}
            >
              <Icon name={dark ? 'sun' : 'moon'} size={13} />
              <span>{dark ? 'Nền Tối' : 'Nền Sáng'}</span>
            </button>
          </div>

          {/* Color Themes */}
          <div className="space-y-1.5">
            {themes.map((t) => {
              const isSelected = themeMode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    changeTheme(t.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/40 dark:bg-emerald-950/80 dark:text-emerald-200 dark:ring-emerald-500/60'
                      : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {t.id === 'noel' ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs text-white shadow-xs">
                      🎅
                    </span>
                  ) : (
                    <span
                      className="h-4 w-4 shrink-0 rounded-full shadow-xs ring-2 ring-white dark:ring-slate-900"
                      style={{ backgroundColor: t.primary }}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">{t.name}</span>
                      <span className="shrink-0 whitespace-nowrap rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600 dark:text-slate-300">
                        {t.tag}
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Snowfall Effect Switch when Noel theme is active */}
          {themeMode === 'noel' && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <span>❄️</span>
                <span>Tuyết rơi mùa đông</span>
              </span>
              <button
                type="button"
                onClick={toggleSnow}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                  snowEnabled
                    ? 'bg-red-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {snowEnabled ? 'Đang bật' : 'Đã tắt'}
              </button>
            </div>
          )}

          {/* Language Switcher */}
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5 px-1">
              Ngôn ngữ / Language
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  import('../lib/i18n').then(({ setLang }) => setLang('vi'));
                }}
                className={`py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  (localStorage.getItem('cashzone_lang') || 'vi') === 'vi'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>🇻🇳</span>
                <span>Tiếng Việt</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  import('../lib/i18n').then(({ setLang }) => setLang('en'));
                }}
                className={`py-1.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  localStorage.getItem('cashzone_lang') === 'en'
                    ? 'bg-brand-500 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>🇬🇧</span>
                <span>English</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
