import { useId } from 'react';
import { useTheme } from '../context/ThemeContext';

/** Cashi, trợ lý của trang. Chỉ đội mũ đỏ khi chọn giao diện Giáng sinh. */
export default function CashiAvatar({ size = 36, className = '' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { themeMode } = useTheme();
  const noel = themeMode === 'noel';
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`${id}a`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="rgb(var(--brand-500))" />
          <stop offset="1" stopColor="rgb(var(--brand-800))" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="rgb(var(--brand-100))" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill={`url(#${id}a)`} />
      <rect x="7.5" y="26" width="5.5" height="14" rx="2.7" fill="rgb(var(--accent-400))" />
      <rect x="51" y="26" width="5.5" height="14" rx="2.7" fill="rgb(var(--accent-400))" />
      <rect x="12.5" y="16" width="39" height="35" rx="13" fill={`url(#${id}b)`} />
      <rect x="17.5" y="24" width="29" height="17" rx="8" fill="rgb(var(--brand-950))" />
      <circle cx="25.5" cy="32" r="3.2" fill="rgb(var(--brand-300))" />
      <circle cx="38.5" cy="32" r="3.2" fill="rgb(var(--brand-300))" />
      <path d="M28 45.5Q32 48 36 45.5" fill="none" stroke="rgb(var(--brand-700))" strokeWidth="2.2" strokeLinecap="round" />
      {noel && (
        <>
          <path d="M16 18C18 9 28 5 39 6 46 7 49 10 52 15L45 18Z" fill="#c81e1e" />
          <rect x="14" y="15.5" width="34" height="5" rx="2.5" fill="#fff" />
          <circle cx="52" cy="15" r="4" fill="#fff" />
        </>
      )}
    </svg>
  );
}
