const LOOKS = {
  wait: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
  step: 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200',
  good: 'bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200',
  bad: 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
  still: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
};

const STATUS = {
  tracking: ['Chờ lên đơn', 'still'],
  pending_review: ['Chờ duyệt', 'wait'],
  pending: ['Chờ duyệt', 'wait'],
  completed: ['Chờ duyệt', 'wait'],
  held: ['Chờ cộng ví', 'step'],
  processing_payout: ['Đang chuyển', 'step'],
  approved: ['Đã duyệt', 'good'],
  paid: ['Đã cộng ví', 'good'],
  rejected: ['Không được duyệt', 'bad'],
  cancelled: ['Đã hủy', 'still'],
};

export const statusLabel = (status) => STATUS[status]?.[0] || status || 'Đang cập nhật';

export default function StatusPill({ status, label, className = '' }) {
  return (
    <span data-whole className={`badge shrink-0 ${LOOKS[STATUS[status]?.[1] || 'still']} ${className}`}>
      {label || statusLabel(status)}
    </span>
  );
}
