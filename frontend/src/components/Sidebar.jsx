import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatVnd } from '../lib/api';
import Icon from './Icon';
import Logo from './Logo';
import UserAvatar from './UserAvatar';
import NotificationBell from './NotificationBell';
import { ThemeDialog } from './ThemeSelector';
import { Menu } from './ui';
import { GROUPS, isCurrent, isStaff, openInstall, openLinkBox, openSupport } from './nav';

export default function Sidebar({ notifications, canInstall }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(false);
  const current = GROUPS.find((group) => group.items.some((item) => isCurrent(item, location)))?.id;
  const [open, setOpen] = useState(() => new Set(['cashback', 'offers', 'rewards', current].filter(Boolean)));

  useEffect(() => {
    if (current) setOpen((groups) => (groups.has(current) ? groups : new Set([...groups, current])));
  }, [current]);

  const flip = (id) =>
    setOpen((groups) => {
      const next = new Set(groups);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--sidebar)] flex-col border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900 lg:flex">
      <div className="flex items-center justify-between py-3 pl-5 pr-3">
        <Link to="/dashboard" aria-label="CashZone, về tổng quan">
          <Logo size="md" />
        </Link>
        <NotificationBell notifications={notifications} />
      </div>
      <div className="px-4 pb-3">
        <button type="button" className="btn-primary w-full" onClick={openLinkBox}>
          <Icon name="link" size={18} />
          Tạo link hoàn tiền
        </button>
      </div>

      <nav aria-label="Mục chính" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {GROUPS.map((group) => {
          const shown = open.has(group.id);
          return (
            <div key={group.id} className="mt-1">
              <button
                type="button"
                aria-expanded={shown}
                onClick={() => flip(group.id)}
                className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {group.label}
                <Icon name="chevron-down" size={16} className={`transition-transform ${shown ? 'rotate-180' : ''}`} />
              </button>
              {shown && (
                <ul>
                  {group.items.map((item) => {
                    const here = isCurrent(item, location);
                    return (
                      <li key={item.to}>
                        <Link
                          to={item.to}
                          aria-current={here ? 'page' : undefined}
                          className={`flex items-center gap-3 rounded-lg px-3 py-2 no-underline ${
                            here
                              ? 'bg-brand-100 font-semibold text-brand-900 dark:bg-brand-900/60 dark:text-brand-100'
                              : 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon name={item.icon} size={19} className={here ? '' : 'soft'} />
                          <span data-cut className="min-w-0 flex-1">{item.label}</span>
                          {item.counts && notifications.unclaimed > 0 && (
                            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-orange-600 px-1.5 text-2xs font-bold tabular-nums text-white">
                              {notifications.unclaimed}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <div className="flex items-center gap-1">
          <Link to="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 no-underline hover:bg-slate-100 dark:hover:bg-slate-800">
            <UserAvatar user={user} size="md" showBadge={false} />
            <span className="min-w-0">
              <span data-cut className="block font-semibold">{user?.name || 'Thành viên'}</span>
              <span className="money block text-sm leaf">{formatVnd(user?.balance)}</span>
            </span>
          </Link>
          <Menu
            label="Tài khoản và cài đặt"
            items={[
              { label: 'Hồ sơ và bảo mật', icon: 'user', onClick: () => navigate('/profile') },
              isStaff(user) && { label: 'Trang quản trị', icon: 'admin', onClick: () => navigate('/admin') },
              { label: 'Hỏi Cashi, liên hệ hỗ trợ', icon: 'chat', onClick: () => openSupport() },
              { label: 'Giao diện', icon: 'palette', onClick: () => setTheme(true) },
              canInstall && { label: 'Thêm vào màn hình chính', icon: 'smartphone', onClick: openInstall },
              { label: 'Đăng xuất', icon: 'logout', danger: true, onClick: logout },
            ]}
          />
        </div>
      </div>
      <ThemeDialog open={theme} onClose={() => setTheme(false)} />
    </aside>
  );
}
