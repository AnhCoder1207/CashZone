import { useEffect, useState } from 'react';
import Icon from './Icon';
import LinkConverter from './LinkConverter';
import useVisualViewport from '../hooks/useVisualViewport';

export default function QuickLinkBottomSheet() {
  const [isOpen, setIsOpen] = useState(false);
  const vp = useVisualViewport();

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener('open-quick-link-sheet', handleOpen);
    return () => window.removeEventListener('open-quick-link-sheet', handleOpen);
  }, []);

  const overlayStyle = {
    top: `${vp.offsetTop}px`,
    height: `${vp.height}px`,
    bottom: 'auto',
  };

  const sheetMaxHeight = Math.max(240, vp.height - 16);

  return (
    <>
      {/* Mobile Bottom Sheet Drawer (Activated via Bottom Nav Center Button) */}
      {isOpen && (
        <div
          style={overlayStyle}
          className="fixed inset-x-0 z-[70] flex items-end justify-center bg-slate-950/75 backdrop-blur-sm animate-fadeIn lg:hidden"
        >
          <div
            className="absolute inset-0"
            onClick={() => setIsOpen(false)}
          />

          <div
            style={{ maxHeight: `${sheetMaxHeight}px` }}
            className={`relative z-10 w-full max-w-lg overflow-y-auto rounded-t-[28px] border-t border-slate-200 bg-white px-4 pt-4 shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-900 ${
              vp.isKeyboardOpen ? 'pb-4' : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'
            }`}
          >
            {/* Sheet Handle */}
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300 dark:bg-slate-700" />

            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xl">⚡</span>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Dán Link Hoàn Tiền 2s (Đa Sàn)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {/* Embedded LinkConverter Component — 100% Mobile Responsive */}
            <LinkConverter compact={true} autoFocus={true} />
          </div>
        </div>
      )}
    </>
  );
}
