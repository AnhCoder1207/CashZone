import { useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatVnd } from '../lib/api';
import { plain } from '../lib/format';
import useNotifications, { notificationTarget } from '../lib/useNotifications';
import useVisualViewport from '../hooks/useVisualViewport';
import Icon from './Icon';
import Logo from './Logo';
import Sidebar from './Sidebar';
import SiteHeader from './SiteHeader';
import SiteFooter from './SiteFooter';
import NotificationBell from './NotificationBell';
import ThemeSelector from './ThemeSelector';
import MobileBottomNav from './MobileBottomNav';
import QuickLinkBottomSheet from './QuickLinkBottomSheet';
import TipsModal from './TipsModal';
import PwaInstallModal from './PwaInstallModal';
import AppUpdateDialog from './AppUpdateDialog';
import NoelAtmosphere from './NoelAtmosphere';
import BackToTop from './BackToTop';
import { isRunningInAppMode } from '../lib/appMode';
import { inWorkspace } from './nav';

// Ứng dụng Android vẽ dưới thanh trạng thái trên một số máy: chừa chỗ phía trên.
function useAndroidEdge() {
  useEffect(() => {
    const check = () => {
      const android = (navigator.userAgent || '').includes('CashZoneAndroid') || window.Capacitor?.getPlatform?.() === 'android';
      const overlaps = android && window.screen?.height && window.innerHeight >= window.screen.height - 16;
      document.documentElement.classList.toggle('android-edge-overlap', Boolean(overlaps));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
}

function Banner({ notifications }) {
  const { banner, hideBanner, readOne } = notifications;
  const navigate = useNavigate();
  if (!banner) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(4.75rem+var(--safe-bottom))] z-[60] mx-auto flex max-w-md items-start lg:inset-x-auto lg:bottom-5 lg:right-5 lg:w-[24rem] gap-3 rounded-xl border border-slate-200 bg-[var(--ground)] p-3.5 shadow-float animate-rise dark:border-slate-700">
      <Icon name="bell" size={20} className="mt-0.5 shrink-0 leaf" />
      <button
        type="button"
        className="min-w-0 flex-1 whitespace-normal !p-0 text-left"
        onClick={() => {
          const target = notificationTarget(banner);
          readOne(banner);
          if (target) navigate(target);
        }}
      >
        <span data-cut className="font-semibold">{plain(banner.title)}</span>
        <span data-cut="2" className="mt-0.5 text-sm soft">{plain(banner.body)}</span>
      </button>
      <button type="button" className="icon-button -mr-1 -mt-1" aria-label="Đóng thông báo" onClick={hideBanner}>
        <Icon name="x" size={18} />
      </button>
    </div>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const { isKeyboardOpen } = useVisualViewport();
  const notifications = useNotifications(user);
  const canInstall = !isRunningInAppMode();
  const admin = pathname === '/admin' || pathname.startsWith('/admin/');
  const workspace = Boolean(user) && inWorkspace(pathname);
  useAndroidEdge();

  const shared = (
    <>
      <Banner notifications={notifications} />
      <NoelAtmosphere />
      {canInstall && <PwaInstallModal />}
      <QuickLinkBottomSheet />
      <TipsModal />
      <AppUpdateDialog />
    </>
  );

  if (!workspace) {
    return (
      <div className="flex min-h-dvh flex-col bg-[var(--ground)]">
        {shared}
        <SiteHeader notifications={notifications} />
        <main className="flex-1">
          <Outlet />
        </main>
        <SiteFooter />
        <div className="h-[calc(3.5rem+var(--safe-bottom))] bg-brand-950 lg:hidden" />
        <BackToTop />
        <MobileBottomNav unclaimed={notifications.unclaimed} canInstall={canInstall} />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--ground)]">
      {shared}
      {!admin && <Sidebar notifications={notifications} canInstall={canInstall} />}
      <div className={admin ? '' : 'lg:pl-[var(--sidebar)]'}>
        <header className={`safe-top-header sticky top-0 z-40 border-b border-slate-200 bg-[var(--ground)] dark:border-slate-800 ${admin ? '' : 'lg:hidden'}`}>
          <div className="flex h-14 items-center gap-1 px-4 lg:px-6">
            <Link to="/dashboard" className="reach shrink-0" aria-label="CashZone, về ví của tôi">
              <Logo size={admin ? 'md' : 'sm'} />
            </Link>
            <div className="ml-auto flex items-center gap-1">
              {admin ? (
                <Link to="/dashboard" className="btn-quiet no-underline" aria-label="Về trang khách">
                  <Icon name="home" size={20} className="sm:hidden" />
                  <span className="max-sm:hidden">Về trang khách</span>
                </Link>
              ) : (
                <Link to="/withdraw" className="money reach px-2 py-2 leaf no-underline" aria-label={`Số dư ${formatVnd(user.balance)}, mở trang rút tiền`}>
                  {formatVnd(user.balance)}
                </Link>
              )}
              {admin && <ThemeSelector />}
              <NotificationBell notifications={notifications} />
            </div>
          </div>
        </header>
        <main className={`min-h-[calc(100dvh-3.5rem)] ${isKeyboardOpen ? 'pb-6' : 'pb-[calc(5.5rem+var(--safe-bottom))]'} ${admin ? 'lg:pb-24' : 'lg:pb-12'}`}>
          <Outlet />
        </main>
      </div>
      <MobileBottomNav unclaimed={notifications.unclaimed} canInstall={canInstall} />
    </div>
  );
}
