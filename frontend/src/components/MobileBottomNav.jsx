import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useVisualViewport from '../hooks/useVisualViewport';
import Icon from './Icon';
import MobileDrawer from './MobileDrawer';
import { isCurrent, openLinkBox } from './nav';

const MEMBER = [
  { to: '/dashboard', label: 'Ví', icon: 'wallet' },
  { to: '/orders', label: 'Đơn hàng', icon: 'orders' },
  null,
  { to: '/missions', label: 'Nhiệm vụ', icon: 'target', counts: true },
];
const GUEST = [
  { to: '/', label: 'Trang chủ', icon: 'home' },
  { to: '/vouchers', label: 'Mã giảm', icon: 'tag' },
  null,
  { to: '/deals', label: 'Deal', icon: 'flame' },
];

const look = 'relative flex min-h-[3.25rem] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 !p-0 text-xs font-semibold no-underline max-[359px]:text-[0.6875rem] max-[359px]:tracking-tight';

export default function MobileBottomNav({ unclaimed = 0, canInstall }) {
  const { user } = useAuth();
  const location = useLocation();
  const [more, setMore] = useState(false);
  const { isKeyboardOpen } = useVisualViewport();

  useEffect(() => setMore(false), [location.pathname]);

  return (
    <>
      <nav
        aria-label="Mục nhanh"
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-[var(--ground)] px-1 dark:border-slate-800 lg:hidden ${isKeyboardOpen ? 'hidden' : ''}`}
        style={{ paddingBottom: 'var(--safe-bottom)' }}
      >
        <div className="mx-auto flex max-w-lg items-stretch">
          {(user ? MEMBER : GUEST).map((item) =>
            item ? (
              <Link
                key={item.to}
                to={item.to}
                aria-current={(item.to === '/' ? location.pathname === '/' : isCurrent(item, location)) ? 'page' : undefined}
                className={`${look} text-slate-600 aria-[current]:text-brand-700 dark:text-slate-300 dark:aria-[current]:text-brand-300`}
              >
                <span className="grid h-7 place-items-center">
                  <Icon name={item.icon} size={22} />
                </span>
                <span data-cut className="max-w-full">{item.label}</span>
                {item.counts && unclaimed > 0 && (
                  <span className="absolute left-1/2 top-0.5 ml-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-2xs font-bold text-white">{unclaimed}</span>
                )}
              </Link>
            ) : (
              <button key="link" type="button" onClick={openLinkBox} className={`${look} leaf`}>
                <span className="grid h-7 w-12 place-items-center rounded-full bg-brand-600 text-white">
                  <Icon name="link" size={18} strokeWidth={2.2} />
                </span>
                Tạo link
              </button>
            )
          )}
          <button type="button" onClick={() => setMore(true)} className={`${look} soft`}>
            <span className="grid h-7 place-items-center">
              <Icon name="menu" size={22} />
            </span>
            Tất cả
          </button>
        </div>
      </nav>
      <MobileDrawer isOpen={more} onClose={() => setMore(false)} canInstall={canInstall} />
    </>
  );
}
