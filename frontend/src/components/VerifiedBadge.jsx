const SIZES = { xs: 14, sm: 16, md: 20, lg: 24 };

export default function VerifiedBadge({ size = 'md', className = '', title = 'Đã xác minh' }) {
  const px = SIZES[size] || SIZES.md;
  return (
    <svg role="img" aria-label={title} viewBox="0 0 24 24" width={px} height={px} className={`shrink-0 text-blue-600 dark:text-blue-300 ${className}`}>
      <path d="M12 2 9.4 3.9 6.2 3.8 5.3 6.9 2.7 8.8 3.8 11.8 2.7 14.9 5.3 16.7 6.2 19.8 9.4 19.7 12 21.6 14.6 19.7 17.8 19.8 18.7 16.7 21.3 14.9 20.2 11.8 21.3 8.8 18.7 6.9 17.8 3.8 14.6 3.9Z" fill="currentColor" />
      <path d="m8 12 2.7 2.700L16 9.3" fill="none" stroke="var(--ground)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
