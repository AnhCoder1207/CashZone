import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { gamificationApi } from '../lib/api';
import { PhoneSteps, thisPhone, useBrowserInstall } from './AddToPhone';
import { Modal, say, Tabs } from './ui';

/** Hướng dẫn thêm CashZone vào màn hình chính. Chỉ mở khi bạn đọc bấm, không tự bật lên. */
export default function PwaInstallModal() {
  const { user, refresh } = useAuth();
  const install = useBrowserInstall();
  const [open, setOpen] = useState(false);
  const [way, setWay] = useState(() => thisPhone() || 'iphone');

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('open-pwa-modal', show);
    return () => window.removeEventListener('open-pwa-modal', show);
  }, []);

  async function add() {
    if (!(await install())) return;
    setOpen(false);
    if (!user) return say('Đã thêm CashZone vào máy.');
    try {
      const done = await gamificationApi.claimPwaInstall();
      if (done?.success) localStorage.setItem('pwa_bonus_claimed', 'true');
      say(done?.message || 'Đã thêm CashZone vào máy.');
      refresh?.();
      window.dispatchEvent(new Event('missions-updated'));
    } catch {
      say('Đã thêm CashZone vào máy.');
    }
    return undefined;
  }

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Thêm vào màn hình chính">
      {install ? (
        <>
          <p>Máy này thêm được ngay. CashZone sẽ có biểu tượng riêng và mở toàn màn hình.</p>
          <button type="button" className="btn-primary btn-tall mt-5 w-full" onClick={add}>
            Thêm CashZone vào máy
          </button>
        </>
      ) : (
        <>
          <Tabs
            label="Loại điện thoại"
            value={way}
            onChange={setWay}
            items={[
              { id: 'iphone', label: 'iPhone' },
              { id: 'android', label: 'Android' },
            ]}
          />
          <div className="mt-2">
            <PhoneSteps way={way} title={false} />
          </div>
        </>
      )}
    </Modal>
  );
}
