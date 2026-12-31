import { useEffect, useState } from 'react';
import { Modal } from './ui';

const TIPS = [
  ['Bỏ món đó khỏi giỏ trước', 'Nếu đã có sẵn trong giỏ, hãy xóa đi, mở link hoàn tiền rồi thêm lại.'],
  ['Mua đúng từ link vừa tạo', 'Đừng chuyển sang link sản phẩm gốc hoặc link của người khác trước khi thanh toán.'],
  ['Không xem live hay video giữa chừng', 'Sàn có thể tính đơn cho người bán trong live. Mua xong rồi xem.'],
  ['Không dùng mã giảm của người khác', 'Mã của KOL thường gắn đơn sang tài khoản của họ. Mã của sàn và của shop vẫn dùng được.'],
  ['Thanh toán trong 20 phút, tắt chặn quảng cáo', 'Để lâu hoặc bật chặn quảng cáo, sàn có thể không ghi nhận đơn.'],
];

const EVENT = 'cashzone_open_tips';

export function openTipsAgain() {
  window.dispatchEvent(new Event(EVENT));
}

export default function TipsModal() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Cách để không mất tiền hoàn">
      <ol className="grid gap-4">
        {TIPS.map(([title, text], index) => (
          <li key={title} className="flex gap-3">
            <span className="w-5 shrink-0 font-bold tabular-nums leaf">{index + 1}</span>
            <div>
              <h3 className="font-semibold">{title}</h3>
              <p className="soft">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  );
}
