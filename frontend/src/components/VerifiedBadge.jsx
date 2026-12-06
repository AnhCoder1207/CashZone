import React from 'react';

const SIZES = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

/**
 * Official Vector Verified Blue Checkmark Badge
 * Metallic royal blue rosette shield + crisp white inner checkmark
 */
export default function VerifiedBadge({ size = 'md', className = '', title = 'Đã xác minh chính chủ' }) {
  const sizeClass = SIZES[size] || SIZES.md;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      title={title}
    >
      <svg
        className={`${sizeClass} transition-transform hover:scale-110 drop-shadow-[0_1px_4px_rgba(2,132,199,0.7)]`}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15l-4-4 1.41-1.41L11 14.17l6.59-6.59L19 9l-8 8z"
          fill="#0284c7"
        />
      </svg>
    </span>
  );
}
