import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PhoneSteps, thisPhone, useBrowserInstall } from '../components/AddToPhone';
import BankCampaigns from '../components/BankCampaigns';
import Icon from '../components/Icon';
import { Fold, Notice, Page, PageHead, Spinner } from '../components/ui';
import { openInstall } from '../components/nav';
import { useAuth } from '../context/AuthContext';
import { gamificationApi } from '../lib/api';
import { isAppInstalledSync } from '../lib/appMode';

// Chiến dịch ngân hàng đang tắt, chờ mã giới thiệu mới. Đổi thành true để hiện lại.
const SHOW_BANKS = false;

export function PhoneGuide() {
  const install = useBrowserInstall();
  const phone = thisPhone();
  const order = phone === 'android' ? ['android', 'iphone'] : ['iphone', 'android'];
  return (
    <>
      {install && (
        <div>
          <button type="button" className="btn-primary btn-tall" onClick={openInstall}>
            <Icon name="smartphone" size={20} />
            Thêm vào máy này
          </button>
        </div>
      )}
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        {order.map((way) => (
          <PhoneSteps key={way} way={way} />
        ))}
      </div>
    </>
  );
}

export const PHONE_QUESTIONS = [
  ['Có tốn dung lượng máy không?', 'Gần như không. Biểu tượng mở thẳng trang CashZone ở chế độ toàn màn hình, không tải tệp cài đặt nào.'],
  ['Mở trong Zalo hay Messenger không thấy nút Thêm?', 'Trình duyệt bên trong các ứng dụng đó không cho thêm. Bạn mở lại trang bằng Safari hoặc Chrome.'],
  ['Tài khoản và ví có giữ nguyên không?', 'Có. Bạn đăng nhập đúng tài khoản cũ là thấy lại ví và đơn hàng.'],
];

function Bonus() {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function claim() {
    setBusy(true);
    try {
      const done = await gamificationApi.claimPwaInstall();
      setMessage({ tone: done?.success ? 'good' : 'info', text: done?.message || 'Thưởng đã vào ví.' });
      if (done?.success) localStorage.setItem('pwa_bonus_claimed', 'true');
      refresh?.();
      window.dispatchEvent(new Event('missions-updated'));
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message || 'Chưa nhận được thưởng. Bạn thử lại nhé.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2 className="text-lg font-bold">Nhận thưởng sau khi thêm</h2>
      <p className="mt-0.5 soft">Mở CashZone từ biểu tượng trên màn hình chính, đăng nhập rồi nhận thưởng. Mỗi người và mỗi máy nhận một lần.</p>
      {message && <Notice tone={message.tone} className="mt-4 max-w-xl">{message.text}</Notice>}
      <div className="mt-4">
        {!user ? (
          <Link to="/login" state={{ from: '/earn' }} className="btn-secondary no-underline">
            Đăng nhập
          </Link>
        ) : isAppInstalledSync() ? (
          <button type="button" className="btn-primary" onClick={claim} disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang nhận' : 'Nhận thưởng'}
          </button>
        ) : (
          <Link to="/missions" className="btn-secondary no-underline">
            Xem trong Nhiệm vụ
          </Link>
        )}
      </div>
    </section>
  );
}

export default function EarnCampaigns() {
  return (
    <Page>
      <PageHead title="Thêm CashZone vào màn hình chính" text="Mở bằng một lần chạm như một ứng dụng, không cần tải từ kho ứng dụng." />
      <PhoneGuide />
      <Bonus />
      {SHOW_BANKS && <BankCampaigns />}
      <section>
        <h2 className="text-lg font-bold">Câu hỏi hay gặp</h2>
        <div className="mt-2">
          {PHONE_QUESTIONS.map(([question, answer]) => (
            <Fold key={question} title={question}>
              {answer}
            </Fold>
          ))}
        </div>
      </section>
    </Page>
  );
}
