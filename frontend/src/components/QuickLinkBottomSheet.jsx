import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import LinkConverter from './LinkConverter';
import { Modal } from './ui';

/** Ô dán link mở được từ mọi trang. Ở trang đã có ô dán link thì đưa khách tới đúng ô đó. */
export default function QuickLinkBottomSheet() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const show = () => {
      const box = document.getElementById('tao-link');
      if (box) {
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        box.querySelector('input')?.focus({ preventScroll: true });
      } else {
        setOpen(true);
      }
    };
    window.addEventListener('open-quick-link-sheet', show);
    return () => window.removeEventListener('open-quick-link-sheet', show);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Tạo link hoàn tiền" wide>
      <LinkConverter autoFocus />
    </Modal>
  );
}
