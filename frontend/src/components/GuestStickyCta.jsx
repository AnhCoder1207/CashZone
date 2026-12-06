import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

export default function GuestStickyCta() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 450) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // If user is already logged in or dismissed, don't show
  if (user || dismissed) return null;

  return (
    <aside
      aria-label="Khuyến nghị tạo tài khoản hoàn tiền"
      className={`fixed top-16 inset-x-0 z-30 transition-all duration-300 px-3 sm:px-6 pointer-events-none ${
        scrolled ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
      }`}
    >
      <div className="mx-auto max-w-xl rounded-2xl bg-white/95 dark:bg-slate-900/95 p-2.5 sm:p-3 text-slate-800 dark:text-slate-100 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.15)] border border-slate-200/80 dark:border-slate-800 backdrop-blur-xl pointer-events-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/35 dark:text-brand-300">
            <Icon name="wallet" size={16} />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
              Bắt đầu nhận hoàn tiền Sộp Pe & Tóp Tóp
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Miễn phí 100% · Rút về tài khoản ngân hàng hoặc MoMo
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/register"
            className="rounded-xl bg-brand-700 hover:bg-brand-800 text-white px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-bold transition shadow-xs active:scale-95"
          >
            Tạo tài khoản
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Đóng"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      </div>
    </aside>
  );
}
