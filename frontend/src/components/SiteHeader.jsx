import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import Logo from './Logo';
import NotificationBell from './NotificationBell';
import ThemeSelector from './ThemeSelector';
import { Menu } from './ui';
import { isStaff } from './nav';

const LINKS = [
  { to: '/', label: 'Trang chủ' },
  { to: '/vouchers', label: 'Mã giảm giá' },
  { to: '/deals', label: 'Deal giá thấp' },
  { to: '/guide', label: 'Hướng dẫn' },
];

export default function SiteHeader({ notifications }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="safe-top-header sticky top-0 z-40 border-b border-slate-200 bg-[var(--ground)] dark:border-slate-800">
      <div data-frame className="flex h-16 items-center gap-2 lg:h-[4.75rem] xl:gap-5">
        <Link to="/" className="reach shrink-0" aria-label="CashZone, trang chủ">
          <Logo size="fit" />
        </Link>
        <nav aria-label="Mục chính" className="hidden min-w-0 flex-1 items-center justify-center lg:flex xl:gap-1">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={`site-link ${link.to === '/' ? 'max-xl:hidden' : ''}`}
            >
              {link.label}
            </NavLink>
          ))}
          <Menu
            label="Xem thêm"
            className="btn-quiet !px-2 !text-[.94rem] xl:!px-3"
            items={[
              { label: 'Voucher Highlands', icon: 'coffee', onClick: () => navigate('/highlands') },
              { label: 'Điểm danh nhận thưởng', icon: 'calendar', onClick: () => navigate('/rewards') },
              { label: 'Nhiệm vụ', icon: 'target', onClick: () => navigate('/missions') },
              { label: 'Hạng thành viên', icon: 'award', onClick: () => navigate('/membership') },
              { label: 'Mẹo mua sắm', icon: 'file', onClick: () => navigate('/blog') },
            ]}
          >
            Xem thêm
            <Icon name="chevron-down" size={16} />
          </Menu>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <span className={user ? '' : 'max-sm:hidden'}>
            <ThemeSelector />
          </span>
          {user ? (
            <>
              <NotificationBell notifications={notifications} />
              {isStaff(user) && (
                <Link to="/admin" className="btn-quiet hidden no-underline md:inline-flex">
                  Quản trị
                </Link>
              )}
              <Link to="/dashboard" className="btn-primary !rounded-full no-underline">
                Ví của tôi
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-quiet hidden no-underline sm:inline-flex">
                Đăng nhập
              </Link>
              <Link to="/register" className="btn-primary !rounded-full no-underline">
                Tạo tài khoản
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
