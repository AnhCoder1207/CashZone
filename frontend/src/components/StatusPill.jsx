const STATUS_META = {
  pending_review: {
    label: 'Đang đối soát',
    className:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200',
  },
  pending: {
    label: 'Đang đối soát',
    className:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200',
  },
  completed: {
    label: 'Đang đối soát',
    className:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200',
  },
  held: {
    label: 'Đã đối soát · Chờ hoàn',
    className:
      'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/30 dark:text-violet-200',
  },
  paid: {
    label: 'Đã cộng tiền hoàn',
    className:
      'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-200',
  },
  approved: {
    label: 'Đã duyệt',
    className:
      'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-200',
  },
  rejected: {
    label: 'Không được duyệt',
    className:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200',
  },
  cancelled: {
    label: 'Đã hủy',
    className:
      'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export function statusLabel(status) {
  return STATUS_META[status]?.label || status || 'Đang cập nhật';
}

export default function StatusPill({ status, label, className = '' }) {
  const meta = STATUS_META[status] || {
    label: statusLabel(status),
    className:
      'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.06em] ${meta.className} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label || meta.label}
    </span>
  );
}
