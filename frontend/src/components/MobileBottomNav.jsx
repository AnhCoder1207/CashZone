import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { gamificationApi } from '../lib/api';
import Icon from './Icon';
import MobileDrawer from './MobileDrawer';
import useVisualViewport from '../hooks/useVisualViewport';

export default function MobileBottomNav() {
  const { user } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unclaimedMissions, setUnclaimedMissions] = useState(0);
  const vp = useVisualViewport();

  useEffect(() => {
    if (!user) {
      setUnclaimedMissions(0);
      return;
    }
    const fetchUnclaimed = () => {
      gamificationApi
        .missions()
        .then((res) => {
          const count =
            typeof res?.unclaimedCount === 'number'
              ? res.unclaimedCount
              : Array.isArray(res?.missions)
                ? res.missions.filter(
                    (m) =>
                      (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) &&
                      m.approvalStatus !== 'pending_admin'
                  ).length
                : 0;
          setUnclaimedMissions(count);
        })
        .catch(() => {});
    };
    fetchUnclaimed();
    const timer = setInterval(fetchUnclaimed, 12000);
    window.addEventListener('missions-updated', fetchUnclaimed);
    window.addEventListener('notifications-updated', fetchUnclaimed);
    return () => {
      clearInterval(timer);
      window.removeEventListener('missions-updated', fetchUnclaimed);
      window.removeEventListener('notifications-updated', fetchUnclaimed);
    };
  }, [user, location.pathname]);

  const items = user
    ? [
        { to: '/wallet', label: 'Ví', icon: 'wallet', paths: ['/wallet'] },
        {
          to: '/missions',
          label: 'Nhiệm vụ',
          icon: 'gift',
          paths: ['/missions'],
          badge: unclaimedMissions > 0 ? String(unclaimedMissions) : 'HOT',
          hasRedDot: unclaimedMissions > 0,
        },
        { to: '/links', label: 'Tạo link', icon: 'link', paths: ['/links'], primary: true },
        { to: '/orders', label: 'Đơn hàng', icon: 'orders', paths: ['/orders', '/claim'] },
        { action: 'more', label: 'Thêm', icon: 'menu', paths: [] },
      ]
    : [
        { to: '/', label: 'Trang chủ', icon: 'home', paths: ['/'] },
        { to: '/missions', label: 'Nhiệm vụ', icon: 'gift', paths: ['/missions'], badge: 'HOT' },
        { to: '/links', label: 'Tạo link', icon: 'link', paths: ['/links'], primary: true },
        { to: '/vouchers', label: 'Vouchers', icon: 'tag', paths: ['/vouchers'] },
        { action: 'more', label: 'Thêm', icon: 'menu', paths: [] },
      ];

  const handleTabClick = (item, e) => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(25);
    }
    if (item.action === 'more') {
      if (e) e.preventDefault();
      setDrawerOpen(true);
      return;
    }
    if (item.primary) {
      if (e) e.preventDefault();
      if (location.pathname === '/') {
        const target = document.getElementById('tao-link') || document.getElementById('urlInput');
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => {
            const inputEl = target.querySelector('input') || document.querySelector('input[type="text"]');
            if (inputEl) inputEl.focus();
          }, 350);
        }
        return;
      }
      // On other pages: open fast bottom sheet modal
      window.dispatchEvent(new Event('open-quick-link-sheet'));
    }
  };

  return (
    <>
      <nav
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-1 pb-[max(env(safe-area-inset-bottom),0.35rem)] pt-1.5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95 lg:hidden transition-transform duration-150 ${
          vp.isKeyboardOpen ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
      >
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {items.map((item, idx) => {
            if (item.action === 'more') {
              return (
                <button
                  key="more"
                  type="button"
                  onClick={(e) => handleTabClick(item, e)}
                  className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <span className="inline-flex h-7 w-9 items-center justify-center rounded-2xl">
                    <Icon name="menu" size={19} />
                  </span>
                  <span className="truncate leading-none">{item.label}</span>
                </button>
              );
            }

            const isActive = item.paths.some(
              (path) =>
                path === '/'
                  ? location.pathname === '/'
                  : location.pathname === path || location.pathname.startsWith(`${path}/`)
            );

            return (
              <Link
                key={item.to || idx}
                to={item.to}
                onClick={(e) => handleTabClick(item, e)}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-[10px] font-bold transition ${
                  isActive
                    ? 'text-brand-700 dark:text-brand-300'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <span
                  className={`relative inline-flex items-center justify-center rounded-2xl transition ${
                    item.primary
                      ? '-mt-5 h-12 w-12 bg-gradient-to-tr from-brand-700 to-brand-500 text-white shadow-[0_8px_20px_-4px_rgba(16,185,129,0.7)] ring-4 ring-white dark:ring-slate-950 animate-pulse'
                      : `h-7 w-9 ${isActive ? 'bg-brand-100 dark:bg-brand-900/35' : ''}`
                  }`}
                >
                  <Icon
                    name={item.icon}
                    size={item.primary ? 22 : 19}
                    strokeWidth={isActive || item.primary ? 2.2 : 1.8}
                  />
                  {item.hasRedDot ? (
                    <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center">
                      <span className="animate-ping absolute inline-flex h-4 w-4 rounded-full bg-rose-500 opacity-80"></span>
                      <span className="relative inline-flex min-w-[16px] h-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white shadow-sm ring-2 ring-white dark:ring-slate-950">
                        {item.badge}
                      </span>
                    </span>
                  ) : (
                    item.badge && (
                      <span className="absolute -top-1 -right-2.5 rounded-full bg-amber-400 px-1 py-0.2 text-[8px] font-black text-slate-950 shadow-xs animate-pulse">
                        {item.badge}
                      </span>
                    )
                  )}
                </span>
                <span className="truncate leading-none flex items-center gap-0.5">
                  <span>{item.label}</span>
                  {item.hasRedDot && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-600 shrink-0" />
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Slide-out Menu Drawer */}
      <MobileDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  );
}
