import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { linksApi } from '../lib/api';
import { Modal, say } from './ui';

/**
 * Mở một trang của sàn từ mã giảm giá, deal, sự kiện. Khách đã đăng nhập thì gắn hoàn tiền trước khi mở.
 * const shop = useShop(); shop.open(url, { id, wrap, ask }); shop.busy === id; {shop.dialog}
 */
export default function useShop() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const [waiting, setWaiting] = useState(null);

  function leave(tab, url) {
    if (window.webkit?.messageHandlers?.cashzoneOpenExternal) {
      window.webkit.messageHandlers.cashzoneOpenExternal.postMessage({ url });
    } else if (tab) {
      tab.location.replace(url);
    } else {
      window.location.assign(url);
    }
  }

  async function open(raw, { id = raw, wrap = (to) => to, ask = false } = {}) {
    const url = /^https?:/i.test(raw || '') ? raw : 'https://shopee.vn/';
    if (!user && ask) return setWaiting({ url, wrap });
    // Mở thẻ mới ngay lúc bấm, nếu không trình duyệt sẽ chặn
    const native = window.webkit?.messageHandlers?.cashzoneOpenExternal;
    const tab = native ? null : window.open('', '_blank');
    if (tab) tab.opener = null;
    if (!user) return leave(tab, wrap(url));
    setBusy(id);
    const made = await linksApi.convert(url).catch(() => null);
    setBusy('');
    const target = made?.outboundUrl || made?.finalUrl || made?.shortUrl || made?.affiliateUrl;
    if (!target) say('Chưa gắn được hoàn tiền cho trang này, đang mở thẳng sàn');
    return leave(tab, wrap(target || url));
  }

  const dialog = (
    <Modal
      open={Boolean(waiting)}
      onClose={() => setWaiting(null)}
      title="Nhận hoàn tiền cho món này?"
      foot={
        <>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const { url, wrap } = waiting;
              setWaiting(null);
              open(url, { wrap });
            }}
          >
            Mở không hoàn tiền
          </button>
          <button type="button" className="btn-primary" onClick={() => navigate(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`)}>
            Đăng nhập
          </button>
        </>
      }
    >
      <p>Đăng nhập trước khi mua thì đơn này được ghi vào ví của bạn. Mua trước rồi mới đăng nhập thì không ghi được nữa.</p>
    </Modal>
  );

  return { open, busy, dialog };
}
