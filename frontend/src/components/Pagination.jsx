import Icon from './Icon';

export default function Pagination({ page, total, limit, onPageChange }) {
  const pages = Math.ceil(total / limit) || 1;
  if (pages <= 1) return null;
  return (
    <nav aria-label="Chuyển trang" className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800">
      <p data-cut className="min-w-0 text-sm tabular-nums soft">
        {(page - 1) * limit + 1} đến {Math.min(page * limit, total)} trong {total.toLocaleString('vi-VN')}
      </p>
      <div className="flex shrink-0 gap-2">
        <button type="button" className="btn-secondary !px-3" onClick={() => onPageChange(page - 1)} disabled={page === 1} aria-label="Trang trước">
          <Icon name="chevron-right" size={18} className="rotate-180" />
        </button>
        <button type="button" className="btn-secondary !px-3" onClick={() => onPageChange(page + 1)} disabled={page === pages} aria-label="Trang sau">
          <Icon name="chevron-right" size={18} />
        </button>
      </div>
    </nav>
  );
}
