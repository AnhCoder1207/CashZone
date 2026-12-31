import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatVnd } from '../lib/api';
import Icon from './Icon';
import UserAvatar from './UserAvatar';
import { ThemeDialog } from './ThemeSelector';
import { CopyButton, Modal } from './ui';
import { GROUPS, isCurrent, isStaff, openInstall, openSupport } from './nav';

export default function MobileDrawer({ isOpen, onClose, canInstall }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(false);

  const then = (run) => () => {
    onClose();
    run();
  };
  const last = [
    { label: 'Hỏi Cashi, liên hệ hỗ trợ', icon: 'chat', run: () => openSupport() },
    user && { label: 'Hồ sơ và bảo mật', icon: 'user', run: () => navigate('/profile') },
    isStaff(user) && { label: 'Trang quản trị', icon: 'admin', run: () => navigate('/admin') },
    { label: 'Giao diện', icon: 'palette', run: () => setTheme(true) },
    canInstall && { label: 'Thêm vào màn hình chính', icon: 'smartphone', run: openInstall },
    user && { label: 'Đăng xuất', icon: 'logout', run: logout, danger: true },
  ].filter(Boolean);

  return (
    <>
      <Modal open={isOpen} onClose={onClose} title="Tất cả mục">
        {user ? (
          <div className="flex items-center gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <UserAvatar user={user} size="md" showBadge={false} />
            <div className="min-w-0 flex-1">
              <div data-cut className="font-semibold">{user.name}</div>
              <div className="money leaf">{formatVnd(user.balance)}</div>
            </div>
            {user.referralCode && <CopyButton text={user.referralCode} label={`Mã mời ${user.referralCode}`} />}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
            <Link to="/login" onClick={onClose} className="btn-secondary no-underline">
              Đăng nhập
            </Link>
            <Link to="/register" onClick={onClose} className="btn-primary no-underline">
              Tạo tài khoản
            </Link>
          </div>
        )}
        {GROUPS.map((group) => {
          const items = group.items.filter((item) => user || !item.member);
          return (
            <nav key={group.id} aria-label={group.label} className="mt-4">
              <h3 className="text-sm font-semibold soft">{group.label}</h3>
              <ul className="mt-1 grid grid-cols-2 gap-x-3">
                {items.map((item) => {
                  const here = isCurrent(item, location);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={onClose}
                        aria-current={here ? 'page' : undefined}
                        className={`flex min-h-11 items-center gap-2.5 no-underline ${here ? 'font-semibold leaf' : ''}`}
                      >
                        <Icon name={item.icon} size={19} className="shrink-0 leaf" />
                        <span data-cut>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          );
        })}
        <ul className="mt-4 border-t border-slate-200 pt-2 dark:border-slate-800">
          {last.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onClick={then(item.run)}
                className={`flex min-h-11 w-full items-center gap-2.5 text-left ${item.danger ? 'text-rose-700 dark:text-rose-300' : ''}`}
              >
                <Icon name={item.icon} size={19} className="shrink-0" />
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
      <ThemeDialog open={theme} onClose={() => setTheme(false)} />
    </>
  );
}
