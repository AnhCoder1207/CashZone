import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { CashZoneAppIcon } from './Logo';
import { detectAppInstalled, isRunningInAppMode } from './AppWelcomeGate';

export default function PwaInstall() {
  const location = useLocation();
  const [deferred, setDeferred] = useState(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const isNative = Capacitor.isNativePlatform() || isRunningInAppMode();
    const isStandalone =
      isNative ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      window.location.search.includes('utm_source=ios_app_profile') ||
      localStorage.getItem('cz_app_installed') === '1';

    if (isStandalone) {
      setShow(false);
      return;
    }

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIos(isIos);

    const handler = (e) => {
      e.preventDefault();
      setDeferred(e);
      detectAppInstalled().then((installed) => {
        if (!cancelled && !installed && !localStorage.getItem('pwa_banner_dismiss')) {
          setShow(true);
        }
      });
    };
    const handleAppInstalled = () => {
      try {
        localStorage.setItem('cz_app_installed', '1');
      } catch {}
      setShow(false);
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (isIos) {
      detectAppInstalled().then((installed) => {
        if (cancelled || installed) return;
        try {
          if (!localStorage.getItem('pwa_banner_dismiss')) setShow(true);
        } catch {
          setShow(true);
        }
      });
    }
    return () => {
      cancelled = true;
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  async function install() {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      setDeferred(null);
      setShow(false);
    } else {
      window.dispatchEvent(
        new CustomEvent('open-pwa-modal', { detail: { tab: ios ? 'ios' : 'android' } })
      );
      setShow(false);
    }
  }

  function dismiss() {
    setShow(false);
    try {
      localStorage.setItem('pwa_banner_dismiss', '1');
    } catch {
      /* ignore */
    }
  }

  const inWorkspace = [
    '/dashboard',
    '/links',
    '/orders',
    '/wallet',
    '/withdraw',
    '/referrals',
    '/claim',
    '/profile',
    '/admin',
  ].some((path) => location.pathname.startsWith(path));

  if (!show || inWorkspace) return null;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-sm animate-slide-up rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xl dark:border-emerald-900/50 dark:bg-slate-900 md:bottom-6 md:left-auto md:right-6">
      <div className="flex items-center gap-3">
        <CashZoneAppIcon className="h-12 w-12 rounded-2xl shadow-md ring-1 ring-emerald-500/30" />
        <div className="flex-1 min-w-0">
          <div className="font-black text-slate-900 dark:text-white text-sm">
            Tải App CashZone (+5K)
          </div>
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
            Hoàn tiền Sộp Pe &amp; Tóp Tóp · Đăng nhập 1-Chạm
          </div>
          {ios ? (
            <p className="mt-1 text-[11px] text-slate-500 leading-snug">
              Cài đặt 1-Click cho iPhone/iPad hoặc chọn <b>Chia sẻ ⇡ &rarr; Thêm vào MH chính</b>.
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500 leading-snug">
              Tải bộ cài <b>.APK chính thức</b> hoặc thêm nhanh ra màn hình chính.
            </p>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="flex-1 rounded-xl bg-emerald-600 py-2 px-3 text-xs font-black text-white hover:bg-emerald-700 transition cursor-pointer"
          onClick={install}
        >
          {ios ? '🍎 Cài Cho iPhone Ngay' : '📲 Cài App Ngay (+5K)'}
        </button>
        <button
          type="button"
          className="rounded-xl border border-slate-200 bg-white py-2 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
          onClick={dismiss}
        >
          Để sau
        </button>
      </div>
    </div>
  );
}

