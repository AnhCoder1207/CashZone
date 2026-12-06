import React, { useEffect, useState } from 'react';
import Icon from './Icon';

export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 360) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Quay lại đầu trang"
      className={`fixed z-40 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-slate-900/85 hover:bg-slate-900 text-white dark:bg-white/90 dark:hover:bg-white dark:text-slate-900 backdrop-blur-md border border-white/20 dark:border-slate-800 shadow-[0_8px_25px_rgba(0,0,0,0.2)] transition-all duration-300 cursor-pointer active:scale-90 ${
        visible
          ? 'bottom-20 right-4 sm:bottom-8 sm:right-6 opacity-100 scale-100 translate-y-0'
          : 'bottom-20 right-4 sm:bottom-8 sm:right-6 opacity-0 scale-75 translate-y-4 pointer-events-none'
      }`}
    >
      <div className="-rotate-90 flex items-center justify-center">
        <Icon name="arrow" size={16} strokeWidth={2.5} />
      </div>
    </button>
  );
}
