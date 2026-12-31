import { useEffect, useState } from 'react';
import Icon from './Icon';

export default function BackToTop() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const check = () => setShown(window.scrollY > window.innerHeight * 1.5);
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);
  if (!shown) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Lên đầu trang"
      className="icon-button !fixed bottom-[calc(4.5rem+var(--safe-bottom))] left-4 z-30 !h-11 !w-11 border border-slate-300 !bg-[var(--ground)] shadow-soft animate-fadeIn dark:border-slate-700 lg:bottom-6 lg:left-6"
    >
      <Icon name="arrow-up" size={20} />
    </button>
  );
}
