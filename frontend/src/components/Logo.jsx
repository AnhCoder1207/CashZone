import React, { useId } from 'react';
import { useTheme } from '../context/ThemeContext';

export function CashZoneAppIcon({ className = 'w-12 h-12 rounded-2xl' }) {
  const uid = useId().replace(/:/g, '');
  const cashGradId = `cz-cash-${uid}`;
  const vnGradId = `cz-vn-${uid}`;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm ring-1 ring-emerald-500/30 select-none ${className}`}
      aria-label="CashZone.vn"
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={cashGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id={vnGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" rx="26" fill="#FFFFFF" />
        <text
          x="60"
          y="53"
          textAnchor="middle"
          fill={`url(#${cashGradId})`}
          fontFamily="'Be Vietnam Pro', system-ui, -apple-system, sans-serif"
          fontSize="38"
          fontWeight="900"
          letterSpacing="-1.2"
        >
          Cash
        </text>
        <text
          x="44"
          y="91"
          textAnchor="middle"
          fill="#0F172A"
          fontFamily="'Be Vietnam Pro', system-ui, -apple-system, sans-serif"
          fontSize="31"
          fontWeight="900"
          letterSpacing="-1"
        >
          Zone
        </text>
        <rect x="83" y="67" width="30" height="26" rx="7" fill={`url(#${vnGradId})`} />
        <text
          x="98"
          y="85"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="'Be Vietnam Pro', system-ui, -apple-system, sans-serif"
          fontSize="13.5"
          fontWeight="900"
          letterSpacing="0.2"
        >
          .VN
        </text>
      </svg>
    </div>
  );
}

export function GooglePlayIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M3.609 1.814L13.792 12 3.61 22.186a1.78 1.78 0 0 1-.61-1.346V3.16c0-.535.23-.998.609-1.346z"
        fill="#4285F4"
      />
      <path
        d="M17.185 8.607L5.268 1.69A1.75 1.75 0 0 0 3.609 1.814L13.792 12l3.393-3.393z"
        fill="#34A853"
      />
      <path
        d="M3.609 22.186a1.75 1.75 0 0 0 1.659.124l11.917-6.917L13.792 12 3.609 22.186z"
        fill="#EA4335"
      />
      <path
        d="M20.996 10.82l-3.811-2.213L13.792 12l3.393 3.393 3.811-2.213c.805-.468.805-1.892 0-2.36z"
        fill="#FBBC05"
      />
    </svg>
  );
}

export function AppleLogoIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

export default function Logo({ size = 'md', dark = false, className = '' }) {
  const { themeMode } = useTheme();
  const isNoel = themeMode === 'noel';

  const sizeClasses = {
    sm: 'text-lg',
    fit: 'text-lg sm:text-2xl',
    md: 'text-2xl',
    lg: 'text-3xl sm:text-4xl',
  };

  const badgeSizeClasses = {
    sm: 'text-[9px] px-1.5 py-0.5',
    fit: 'text-[9px] px-1.5 py-0.5 sm:text-[11px] sm:px-2',
    md: 'text-[11px] px-2 py-0.5',
    lg: 'text-xs px-2.5 py-1',
  };

  return (
    <span
      className={`relative inline-flex items-center gap-1.5 font-[900] tracking-tight select-none ${
        sizeClasses[size] || sizeClasses.md
      } ${className}`}
    >
      {isNoel && (
        <span
          className="pointer-events-none -mr-1 inline-flex items-center justify-center drop-shadow-[0_2px_4px_rgba(220,38,38,0.35)]"
          title="Giáng Sinh An Lành cùng CashZone.vn"
        >
          🎄
        </span>
      )}
      <span
        className={
          isNoel
            ? 'bg-gradient-to-r from-red-600 via-emerald-600 to-teal-600 dark:from-red-400 dark:via-emerald-400 dark:to-teal-300 bg-clip-text text-transparent'
            : 'bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent'
        }
      >
        Cash
      </span>
      <span className={dark ? 'text-white' : 'text-slate-900 dark:text-white'}>
        Zone
      </span>
      <span
        className={`rounded-lg font-extrabold text-white shadow-sm ${
          isNoel
            ? 'bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 ring-1 ring-amber-300/50'
            : 'bg-gradient-to-r from-amber-500 to-orange-500'
        } ${badgeSizeClasses[size] || badgeSizeClasses.md}`}
      >
        .VN {isNoel && size !== 'sm' ? '❄️' : ''}
      </span>
    </span>
  );
}
