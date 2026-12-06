import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { detectAppInstalled, isRunningInAppMode } from './AppWelcomeGate';

export default function WelcomeModal() {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const inApp = isRunningInAppMode();

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    const handleAppInstalled = () => {
      try {
        localStorage.setItem('cz_app_installed', '1');
      } catch {
        /* ignore */
      }
      setIsOpen(false);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    (async () => {
      // Nếu máy đã cài đặt ứng dụng (PWA / Android / iOS App) rồi thì không hiện thông báo hướng dẫn cài app nữa
      const installed = await detectAppInstalled();
      if (cancelled || installed) return;

      // Check if we should show the modal (once every 24 hours)
      const lastSeen = localStorage.getItem('welcomeModalSeen');
      const now = Date.now();

      // 24 hours = 86400000 ms
      if (!lastSeen || now - parseInt(lastSeen, 10) > 86400000) {
        // Delay slightly for better UX (let the dashboard load first)
        timer = setTimeout(() => {
          if (!cancelled) setIsOpen(true);
        }, 1500);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleClose = () => {
    localStorage.setItem('welcomeModalSeen', Date.now().toString());
    setIsOpen(false);
  };

  const handleInstallApp = () => {
    localStorage.setItem('welcomeModalSeen', Date.now().toString());
    setIsOpen(false);
    navigate('/guide'); // Điều hướng thẳng đến trang hướng dẫn cài App
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
        onClick={handleClose}
      ></div>
      
      {/* Modal Container */}
      <div className="relative bg-white dark:bg-slate-900 rounded-[2rem] w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        
        {/* Header / Banner */}
        <div className="bg-gradient-to-br from-brand-500 via-brand-600 to-indigo-600 p-6 sm:p-8 text-center relative shrink-0">
          <div className="absolute top-0 right-0 p-4 opacity-20 pointer-events-none">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-32 w-32 transform translate-x-8 -translate-y-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
            </svg>
          </div>
          
          <div className="relative z-10">
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2 leading-tight tracking-tight">
              Chào mừng đến với<br />
              <span className="text-brand-100 drop-shadow-md">CashZone! 🎉</span>
            </h2>
            <p className="text-brand-100/90 text-sm sm:text-base font-medium px-4">Khám phá các đặc quyền siêu hời dành riêng cho bạn</p>
          </div>
        </div>

        {/* Content (Scrollable on small screens) */}
        <div className="p-5 sm:p-8 space-y-3 sm:space-y-4 overflow-y-auto custom-scrollbar">
          
          {/* Card 1: 95% Cashback */}
          <div className="flex gap-4 p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 hover:border-amber-200 transition-colors">
            <div className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 sm:h-7 sm:w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 leading-tight">Hoàn tiền 95% (3 đơn đầu)</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 sm:mt-1.5 leading-snug">Độc quyền Tân thủ! Mua hàng Sộp Pe qua CashZone để nhận hoàn gần như toàn bộ tiền.</p>
            </div>
          </div>

          {/* Card 2: App Install (Primary Mission - ẩn khi đang dùng App) */}
          {!inApp && (
            <div className="flex gap-4 p-4 sm:p-5 rounded-2xl bg-brand-50 dark:bg-brand-500/10 border-2 border-brand-200 dark:border-brand-500/30 relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
              <div className="absolute top-0 right-0 w-24 h-24 bg-brand-500/10 rounded-full blur-2xl transform translate-x-1/2 -translate-y-1/2"></div>
              <div className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center text-brand-600 dark:text-brand-400 relative z-10">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 sm:h-7 sm:w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </div>
              <div className="relative z-10">
                <h3 className="text-base sm:text-lg font-bold text-brand-700 dark:text-brand-400 leading-tight">Cài đặt App CashZone</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 sm:mt-1.5 leading-snug">Làm nhiệm vụ nhanh chóng, duyệt hoàn tiền siêu tốc và không lo trôi mất ưu đãi!</p>
              </div>
            </div>
          )}

          {/* Card 3: Check-in */}
          <div className="flex gap-4 p-4 sm:p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 hover:border-emerald-200 transition-colors">
            <div className="flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 sm:h-7 sm:w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-800 dark:text-slate-200 leading-tight">Điểm danh nhận thưởng</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 sm:mt-1.5 leading-snug">Chỉ 1 chạm mỗi ngày - Tích luỹ tiền mặt miễn phí rút thẳng về ngân hàng.</p>
            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="px-5 pb-5 sm:px-8 sm:pb-8 pt-2 shrink-0 flex flex-col gap-3">
          {inApp ? (
            <button
              onClick={handleClose}
              className="w-full relative overflow-hidden group bg-brand-600 hover:bg-brand-500 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-brand-500/30 transition-all active:scale-[0.98]"
            >
              <span className="relative z-10 flex items-center justify-center gap-2 text-base sm:text-lg">
                BẮT ĐẦU SĂN HOÀN TIỀN NGAY
              </span>
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out"></div>
            </button>
          ) : (
            <>
              <button 
                onClick={handleInstallApp}
                className="w-full relative overflow-hidden group bg-brand-600 hover:bg-brand-500 text-white font-bold py-4 rounded-xl shadow-lg hover:shadow-brand-500/30 transition-all active:scale-[0.98]"
              >
                <span className="relative z-10 flex items-center justify-center gap-2 text-base sm:text-lg">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-6 sm:w-6" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                  XEM HƯỚNG DẪN CÀI APP
                </span>
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 ease-in-out"></div>
              </button>
              
              <button 
                onClick={handleClose}
                className="w-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-medium py-2 rounded-xl text-sm transition-colors"
              >
                Tôi đã hiểu, bắt đầu khám phá!
              </button>
            </>
          )}
        </div>
        
      </div>
    </div>
  );
}
