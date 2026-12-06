import { useEffect, useState } from 'react';

const TIPS = [
  {
    t: 'Xóa sản phẩm đó khỏi giỏ (nếu có)',
    d: 'Nếu món đã có trong giỏ, hãy xóa trước. Sau đó mở link hoàn tiền rồi thêm lại hoặc mua ngay.',
  },
  {
    t: 'Chỉ dùng link hoàn tiền vừa tạo',
    d: 'Mở đúng link hoàn tiền gửi cho bạn. Đừng chuyển sang link sản phẩm gốc hoặc link của người khác trước khi mua.',
  },
  {
    t: 'Không xem live / video khi mua',
    d: 'Xem live hoặc video giữa chừng dễ mất hoa hồng — mua xong rồi xem cũng được.',
  },
  {
    t: 'Không áp mã giảm của người khác',
    d: 'Sau khi bấm link mình: đừng dùng voucher/mã của KOL hay người khác (cookie bị ghi đè).',
  },
  {
    t: 'Mua trong 20–30 phút + tắt Adblock',
    d: 'Nên thanh toán sớm sau khi mở link hoàn tiền. Trình chặn quảng cáo có thể làm đơn không được ghi nhận.',
  },
];

const KEY = 'cashzone_tips_seen_v1';
const EVT = 'cashzone_open_tips';

export default function TipsModal({ forceOpen = false, autoOpen = true, onClose }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (forceOpen) {
      setOpen(true);
      return;
    }
    if (!autoOpen) return;
    try {
      if (!localStorage.getItem(KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, [forceOpen, autoOpen]);

  useEffect(() => {
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener(EVT, onOpen);
    return () => window.removeEventListener(EVT, onOpen);
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignore */
    }
    setOpen(false);
    onClose?.();
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tips-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl dark:bg-slate-900 sm:rounded-[28px] sm:p-6">
        <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-lg font-black text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
          H
        </div>
        <h2 id="tips-title" className="text-xl font-black tracking-[-0.03em]">
          Lưu ý để được hoàn tiền
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Checklist mua đúng — chỉ hiện lần đầu (xem lại ở « Lưu ý quan trọng »).
        </p>
        <ol className="mt-5 space-y-4">
          {TIPS.map((tip, i) => (
            <li key={tip.t} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-sm font-bold text-white">
                {i + 1}
              </span>
              <div>
                <div className="font-semibold text-sm">{tip.t}</div>
                <p className="mt-0.5 text-sm text-slate-500">{tip.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-primary mt-6 w-full" onClick={dismiss}>
          Đã hiểu — bắt đầu mua
        </button>
      </div>
    </div>
  );
}

export function openTipsAgain() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(EVT));
}
