import { NavLink } from 'react-router-dom';
import { day } from '../lib/format';

const DOCUMENTS = [
  ['/terms', 'Điều khoản sử dụng'],
  ['/privacy', 'Chính sách bảo mật'],
  ['/cookies', 'Chính sách cookie'],
  ['/payment-policy', 'Thanh toán'],
  ['/shipping-policy', 'Vận chuyển và giao nhận'],
  ['/return-policy', 'Bảo hành và đổi trả'],
];

/** Khung chung của các trang chính sách: danh sách văn bản ở bên, nội dung đọc ở giữa. */
export default function Document({ title, updated, children }) {
  return (
    <div data-frame className="grid gap-x-14 gap-y-6 py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:py-14">
      <nav aria-label="Các văn bản" className="no-scrollbar -mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0">
        <ul className="flex gap-2 lg:sticky lg:top-28 lg:grid lg:gap-0.5">
          {DOCUMENTS.map(([to, label]) => (
            <li key={to} className="shrink-0">
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-lg px-3 no-underline ${isActive ? 'bg-brand-100 font-semibold text-brand-900 dark:bg-brand-900/60 dark:text-brand-100' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'}`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 max-w-3xl">
        <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-2 soft">Cập nhật ngày {day(updated)}</p>
        <div className="prose-blog mt-8">{children}</div>
      </article>
    </div>
  );
}
