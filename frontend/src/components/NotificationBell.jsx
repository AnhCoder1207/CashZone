import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { Menu, Empty } from './ui';
import { plain } from '../lib/format';
import { notificationTarget } from '../lib/useNotifications';

export default function NotificationBell({ notifications }) {
  const { list, unread, permission, refresh, readAll, readOne, enablePhone } = notifications;
  const navigate = useNavigate();
  const [answer, setAnswer] = useState('');

  useEffect(() => {
    if (!answer) return undefined;
    const timer = setTimeout(() => setAnswer(''), 9000);
    return () => clearTimeout(timer);
  }, [answer]);

  function open(notification, shut) {
    shut();
    readOne(notification);
    const target = notificationTarget(notification);
    if (target) navigate(target);
  }

  return (
    <Menu
      label={unread ? `Thông báo, ${unread} tin chưa đọc` : 'Thông báo'}
      width={380}
      className="icon-button relative"
      onOpen={refresh}
      items={(shut) => (
        <div className="p-1.5">
          <div className="flex items-center justify-between gap-3 px-2 pb-2">
            <strong>Thông báo</strong>
            {unread > 0 && (
              <button type="button" className="btn-quiet !min-h-9" onClick={readAll}>
                Đánh dấu đã đọc
              </button>
            )}
          </div>
          {list.length === 0 ? (
            <Empty icon="bell" title="Chưa có thông báo" text="Khi đơn được ghi nhận hoặc tiền về ví, tin sẽ nằm ở đây." />
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto">
              {list.slice(0, 20).map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => open(item, shut)} className="flex w-full items-start gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800">
                    <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.isRead ? 'bg-transparent' : 'bg-orange-500'}`} />
                    <span className="min-w-0 flex-1 whitespace-normal">
                      <span className={`block text-sm ${item.isRead ? '' : 'font-semibold'}`}>{plain(item.title)}</span>
                      <span data-cut="2" className="mt-0.5 text-sm soft">{plain(item.body)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1 border-t border-slate-200 px-2 pt-2 dark:border-slate-700">
            <button type="button" className="btn-quiet !px-0 hover:!bg-transparent hover:text-brand-700" onClick={async () => setAnswer(await enablePhone())}>
              <Icon name="smartphone" size={18} />
              {permission === 'granted' ? 'Gửi thử tới thiết bị này' : 'Nhận thông báo trên thiết bị này'}
            </button>
            {answer && <p role="status" className="pb-1 text-sm soft">{answer}</p>}
          </div>
        </div>
      )}
    >
      <Icon name="bell" size={20} />
      {unread > 0 && (
        <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-2xs font-bold tabular-nums text-white">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Menu>
  );
}
