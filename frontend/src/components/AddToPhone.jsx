import { useEffect, useState } from 'react';

const WAYS = {
  iphone: {
    title: 'iPhone và iPad',
    steps: ['Mở trang này bằng Safari.', 'Bấm nút Chia sẻ (hình vuông có mũi tên lên).', 'Kéo xuống và chọn Thêm vào MH chính.', 'Bấm Thêm. Biểu tượng CashZone nằm trên màn hình chính.'],
  },
  android: {
    title: 'Android',
    steps: ['Mở trang này bằng Chrome.', 'Bấm nút ba chấm ở góc trên.', 'Chọn Thêm vào màn hình chính hoặc Cài đặt ứng dụng.', 'Bấm Cài đặt rồi mở CashZone từ màn hình chính.'],
  },
};

export const thisPhone = () => {
  const agent = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/i.test(agent) ? 'android' : '';
};

export function PhoneSteps({ way, title = true }) {
  const { title: name, steps } = WAYS[way];
  return (
    <section>
      {title && <h2 className="text-lg font-bold">{name}</h2>}
      <ol className={title ? 'mt-2' : ''}>
        {steps.map((text, index) => (
          <li key={text} className="flex items-center gap-4 border-b border-slate-200 py-3.5 last:border-0 dark:border-slate-800">
            <span className="w-5 shrink-0 text-lg font-bold tabular-nums leaf">{index + 1}</span>
            {text}
          </li>
        ))}
      </ol>
    </section>
  );
}

// Chrome chỉ báo một lần là trang cài được: giữ lại để nút Thêm dùng lúc nào cũng được.
let waiting = null;
const listeners = new Set();
const tell = () => listeners.forEach((run) => run(waiting));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    waiting = event;
    tell();
  });
  window.addEventListener('appinstalled', () => {
    waiting = null;
    try {
      localStorage.setItem('cz_app_installed', '1');
    } catch {
      /* trình duyệt chặn lưu trữ */
    }
    tell();
  });
}

/** Trả về hàm hỏi cài đặt của trình duyệt, hoặc null khi máy này phải làm bằng tay. */
export function useBrowserInstall() {
  const [event, setEvent] = useState(waiting);
  useEffect(() => {
    listeners.add(setEvent);
    setEvent(waiting);
    return () => listeners.delete(setEvent);
  }, []);
  if (!event) return null;
  return async () => {
    event.prompt();
    const { outcome } = await event.userChoice;
    waiting = null;
    tell();
    return outcome === 'accepted';
  };
}
