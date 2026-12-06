import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import Icon from './Icon';
import { CashZoneAppIcon, GooglePlayIcon, AppleLogoIcon } from './Logo';
import { buildPlayStoreUrl, trackPlayStoreClick } from '../lib/adsTracking';
import { gamificationApi } from '../lib/api';
import { detectAppInstalled, isRunningInAppMode } from './AppWelcomeGate';

export default function PwaInstallModal() {
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState('android'); // 'ios' | 'android' | 'ipa'
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    const isNative = Capacitor.isNativePlatform() || isRunningInAppMode();
    const hasProfileParam =
      typeof window !== 'undefined' &&
      (window.location.search.includes('utm_source=ios_app_profile') ||
        window.location.search.includes('utm_source=pwa'));
    if (isNative || hasProfileParam) {
      try {
        localStorage.setItem('cz_app_installed', '1');
      } catch {}
    }

    const inStandalone =
      isNative ||
      hasProfileParam ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      localStorage.getItem('cz_app_installed') === '1';

    setIsStandalone(inStandalone);

    const ua = window.navigator.userAgent || '';
    const iosDevice = /iPhone|iPad|iPod/i.test(ua) && !window.MSStream;
    setActiveTab(iosDevice ? 'ios' : 'android');

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      try {
        localStorage.setItem('cz_app_installed', '1');
      } catch {}
      setIsStandalone(true);
      setShowModal(false);
    };

    const handleOpenPwaModal = (ev) => {
      if (ev?.detail?.tab) {
        setActiveTab(ev.detail.tab);
      }
      setShowModal(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('open-pwa-modal', handleOpenPwaModal);

    if (!inStandalone) {
      const dismissedAt = localStorage.getItem('pwa_modal_dismissed_at');
      const isRecentlyDismissed =
        dismissedAt && Date.now() - Number(dismissedAt) < 7 * 86400 * 1000;

      if (!isRecentlyDismissed) {
        detectAppInstalled().then((installed) => {
          if (cancelled || installed) {
            if (installed) setIsStandalone(true);
            return;
          }
          timer = setTimeout(() => {
            if (!cancelled && window.innerWidth <= 768) {
              setShowModal(true);
            }
          }, 2500);
        });
      }
    }

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('open-pwa-modal', handleOpenPwaModal);
    };
  }, []);

  function handleDismiss() {
    localStorage.setItem('pwa_modal_dismissed_at', String(Date.now()));
    setShowModal(false);
  }

  function markInstallStarted() {
    try {
      localStorage.setItem('cz_app_installed', '1');
    } catch {}
  }

  async function handleAndroidInstall() {
    markInstallStarted();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        handleDismiss();
        gamificationApi
          .claimPwaInstall()
          .then((res) => {
            if (res?.success) {
              localStorage.setItem('pwa_bonus_claimed', 'true');
              import('canvas-confetti')
                .then((m) => {
                  m.default({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
                })
                .catch(() => {});
            }
          })
          .catch(() => {});
      }
      setDeferredPrompt(null);
    }
  }

  if (!showModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-md transition-all animate-fadeIn sm:items-center">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-slate-900 p-5 sm:p-6 text-white shadow-2xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/20 hover:text-white cursor-pointer"
          title="Đóng"
        >
          <Icon name="x" size={18} />
        </button>

        {/* Header Title */}
        <div className="flex items-center gap-3 pr-8">
          <CashZoneAppIcon className="h-12 w-12 rounded-2xl shadow-lg ring-2 ring-emerald-400/50" />
          <div>
            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                📲 Bản v2.5.4
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                🕒 Cập nhật: 14/11/2026
              </span>
            </div>
            <h3 className="text-base font-black tracking-tight text-white sm:text-lg leading-snug">
              Cài Đặt Ứng Dụng CashZone
            </h3>
            <p className="text-[11px] font-medium text-slate-300">
              Nhận ngay <strong className="text-amber-300 font-black">+5.000đ</strong>, đăng nhập Google 1-chạm &amp; mở thẳng App Sộp Pe!
            </p>
          </div>
        </div>

        {/* Selector Tabs cho từng trường hợp thiết bị */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-800/90 p-1 text-[11px] font-black">
          <button
            type="button"
            onClick={() => setActiveTab('android')}
            className={`rounded-xl py-2 px-2 transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'android'
                ? 'bg-white text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <GooglePlayIcon className="w-3.5 h-3.5" />
            <span>Android (CH Play)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ios')}
            className={`rounded-xl py-2 px-2 transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'ios'
                ? 'bg-white text-slate-950 shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <AppleLogoIcon className="w-3.5 h-3.5" />
            <span>iPhone (1-Click)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ipa')}
            className={`rounded-xl py-2 px-2 transition cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'ipa'
                ? 'bg-indigo-500 text-white shadow'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <AppleLogoIcon className="w-3.5 h-3.5" />
            <span>iOS (.IPA)</span>
          </button>
        </div>

        {/* NỘI DUNG TỪNG TRƯỜNG HỢP CÀI ĐẶT */}
        {activeTab === 'android' && (
          <div className="mt-4 space-y-3.5">
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-300">
                  Cách 1: Cài Chính Thức Trên Google Play (Khuyên dùng)
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  CH Play Chính Thức
                </span>
              </div>
              <ol className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-decimal list-inside">
                <li>
                  Bấm nút <strong className="text-emerald-300">Cài Đặt Trên Google Play (CH Play)</strong> bên dưới.
                </li>
                <li>
                  Bấm <strong className="text-white">Cài đặt (Install)</strong> ngay trên cửa hàng Google Play.
                </li>
                <li>
                  Mở ứng dụng <strong className="text-white">CashZone</strong>, chọn <strong className="text-emerald-300">Tiếp tục bằng Google</strong> để đăng nhập 1 chạm và nhận ngay +5.000đ chào mừng!
                </li>
              </ol>
              <a
                href={buildPlayStoreUrl('pwa_install_modal')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackPlayStoreClick('pwa_install_modal');
                  markInstallStarted();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3 text-xs font-black text-slate-950 shadow-lg transition hover:brightness-110"
              >
                <Icon name="download" size={16} />
                <span>▶️ Cài Đặt Trên Google Play (CH Play)</span>
              </a>
              <div className="pt-1 text-center">
                <a
                  href="/app-releases/CashZone-v2.5.4.apk"
                  download="CashZone-v2.5.4.apk"
                  onClick={markInstallStarted}
                  className="text-[11px] font-bold text-slate-300 underline hover:text-emerald-300"
                >
                  Hoặc tải trực tiếp file .APK dự phòng (v2.5.4)
                </a>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-2">
              <div className="text-xs font-black text-slate-200">
                Cách 2: Thêm Nhanh Vào Màn Hình Chính (Không cần cài APK)
              </div>
              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleAndroidInstall}
                  className="w-full rounded-xl bg-white/15 hover:bg-white/25 py-2.5 text-xs font-black text-white transition cursor-pointer"
                >
                  ⚡ Bấm Cài Nhanh Ra Màn Hình Chính (1-Chạm)
                </button>
              ) : (
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Bấm biểu tượng <strong className="text-amber-300">3 chấm (⋮)</strong> ở góc trên bên phải trình duyệt Chrome &rarr; chọn <strong className="text-white">&quot;Cài đặt ứng dụng&quot;</strong> hoặc <strong className="text-white">&quot;Thêm vào Màn hình chính&quot;</strong>.
                </p>
              )}
            </div>
          </div>
        )}

        {activeTab === 'ios' && (
          <div className="mt-4 space-y-3.5">
            {/* Cách 1: Apple Profile .mobileconfig */}
            <div className="rounded-2xl border border-sky-500/35 bg-sky-950/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-sky-300">
                  Cách 1: Cài Đặt 1-Click Bằng Hồ Sơ Apple Profile
                </span>
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                  Mọi máy iPhone/iPad
                </span>
              </div>
              <ol className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-decimal list-inside">
                <li>
                  Mở trên trình duyệt <strong className="text-white">Safari</strong>, bấm nút <strong className="text-sky-300">Tải Hồ Sơ Cài Đặt iPhone</strong> bên dưới và chọn <strong className="text-white">Cho phép (Allow)</strong>.
                </li>
                <li>
                  Mở ứng dụng <strong className="text-amber-300">Cài đặt (Settings)</strong> của iPhone &rarr; bấm vào mục <strong className="text-amber-300">&quot;Đã tải về hồ sơ&quot; (Profile Downloaded)</strong> ngay phía trên cùng.
                </li>
                <li>
                  Bấm <strong className="text-emerald-300">Cài đặt (Install)</strong> ở góc trên bên phải là biểu tượng App CashZone Fullscreen sẽ hiện ngay ngoài màn hình chính!
                </li>
              </ol>
              <a
                href="/app-releases/CashZone-iOS.mobileconfig"
                onClick={markInstallStarted}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-600 py-3 text-xs font-black text-white shadow-lg transition hover:brightness-110"
              >
                <Icon name="download" size={16} />
                <span>🍎 Cài Đặt Tự Động Cho iPhone (.mobileconfig)</span>
              </a>
            </div>

            {/* Cách 2: Safari Share -> Add to Home Screen */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-2">
              <div className="text-xs font-black text-slate-200">
                Cách 2: Thêm Trực Tiếp Từ Thanh Công Cụ Safari (Không cần vào Cài đặt)
              </div>
              <ol className="space-y-1 text-[11px] text-slate-300 leading-relaxed list-decimal list-inside">
                <li>
                  Tại trình duyệt <strong className="text-white">Safari</strong>, bấm nút <strong className="text-amber-300">Chia sẻ (Share ⇡)</strong> ở chính giữa thanh công cụ dưới cùng.
                </li>
                <li>
                  Cuộn xuống chọn <strong className="text-amber-300">Thêm vào MH chính (Add to Home Screen ➕)</strong> &rarr; bấm <strong className="text-white">Thêm (Add)</strong>.
                </li>
              </ol>
            </div>
          </div>
        )}

        {activeTab === 'ipa' && (
          <div className="mt-4 space-y-3.5">
            <div className="rounded-2xl border border-indigo-500/35 bg-indigo-950/30 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-300">
                  Gói .IPA Native (ESign / TrollStore / Sideloadly)
                </span>
                <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                  ARM64 · 7.64 MB
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Dành cho iPhone/iPad đã cài sẵn chứng chỉ <strong className="text-white">ESign, Scarlet, Feather, TrollStore</strong> hoặc cài qua máy tính bằng <strong className="text-white">Sideloadly / AltStore</strong>:
              </p>
              <ol className="space-y-1.5 text-xs text-slate-200 leading-relaxed list-decimal list-inside">
                <li>
                  Tải gói <code className="text-amber-300 font-bold">CashZone-iOS-v2.5.4.ipa</code> (cập nhật 14/11/2026) về thiết bị.
                </li>
                <li>
                  Mở <strong className="text-white">ESign / TrollStore / Sideloadly</strong>, nhập file <code className="text-amber-300">.ipa</code> để ký (Sign) và bấm <strong className="text-emerald-300">Cài đặt (Install)</strong>.
                </li>
                <li>
                  <strong className="text-emerald-300">Đặc quyền bản .IPA:</strong> Khi bấm đăng nhập Google, iOS sẽ bật hộp thoại hệ thống <em>&quot;CashZone muốn sử dụng google.com để đăng nhập&quot;</em>, liệt kê sẵn toàn bộ tài khoản Google có trên máy và mở thẳng App Sộp Pe khi bấm mua!
                </li>
              </ol>
              <a
                href="/app-releases/CashZone-iOS-v1.0.ipa"
                download="CashZone-iOS-v2.5.4.ipa"
                onClick={markInstallStarted}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-3 text-xs font-black text-white shadow-lg transition hover:brightness-110"
              >
                <Icon name="download" size={16} />
                <span>📦 Tải Gói CashZone-iOS-v2.5.4.ipa (Native)</span>
              </a>
            </div>
          </div>
        )}

        {/* Ghi chú nhận thưởng +5.000đ */}
        <div className="mt-4 rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3 text-[11px] text-amber-200 leading-relaxed">
          🎁 <strong>Cách nhận +5.000đ:</strong> Sau khi cài đặt bằng bất kỳ cách nào ở trên, hãy mở ứng dụng <strong>CashZone</strong> và vào mục <strong>Nhiệm Vụ (/missions)</strong> hoặc <strong>Săn Thưởng (/earn)</strong> để bấm nhận nóng <strong>+5.000đ</strong> về ví!
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={handleDismiss}
            className="w-full rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 text-xs font-black text-slate-200 transition cursor-pointer"
          >
            Đóng hướng dẫn
          </button>
        </div>
      </div>
    </div>
  );
}

