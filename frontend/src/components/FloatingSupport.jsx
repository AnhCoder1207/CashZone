import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useVisualViewport from '../hooks/useVisualViewport';
import { aiAssistantApi, formatVnd } from '../lib/api';
import { safeCopyText } from '../lib/clipboard';
import { plain } from '../lib/format';
import useConfig, { supportChannels } from '../lib/useConfig';
import CashiAvatar from './CashiAvatar';
import Icon from './Icon';
import { inWorkspace } from './nav';
import { CopyButton, Spinner, Tabs, say } from './ui';

// Gợi ý mở thẳng một trang thay vì hỏi
const PAGES = {
  'Xem trang Mã Giảm Giá Sộp Pe': '/vouchers',
  'Mở trang Giới thiệu bạn bè': '/referrals',
  'Mở trang Báo đơn thiếu / Khiếu nại': '/claim',
  'Mở trang Tài khoản để lấy mã liên kết': '/profile',
  'Tạo link mua ngay nhận hoàn tiền': '/links',
};
const TO_PEOPLE = 'Liên hệ Admin hỗ trợ trực tiếp';

const HELLO = {
  id: 'hello',
  role: 'assistant',
  text: 'Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi về đơn và ví của bạn.',
  suggestions: ['Kiểm tra số dư và đơn hàng của tôi', 'Làm sao để không mất đơn hoàn tiền?', 'Mã giảm giá hôm nay'],
};

/** Chữ của trợ lý: **đậm**, [link](đường dẫn) và `mã` bấm để chép */
function Rich({ text, onGo }) {
  // Có câu bọc cả link trong dấu đậm: bỏ dấu đậm quanh link trước khi tách
  const inline = (line) =>
    line.replace(/\*\*(\[[^\]]+\]\([^)]+\))\*\*/g, '$1').split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        const [, label, href] = link;
        const look = 'font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300';
        return href.startsWith('/') ? (
          <button key={index} type="button" className={`!p-0 ${look}`} onClick={() => onGo(href)}>
            {label}
          </button>
        ) : (
          <a key={index} href={/^https?:|^mailto:/.test(href) ? href : undefined} target="_blank" rel="noreferrer" className={look}>
            {label}
          </a>
        );
      }
      if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
      if (/^`[^`]+`$/.test(part)) {
        const code = part.slice(1, -1);
        return (
          <button key={index} type="button" className="!inline rounded-md bg-amber-100 !px-1.5 !py-0.5 font-semibold text-amber-900 dark:bg-amber-900/50 dark:text-amber-100" aria-label={`Chép mã ${code}`} onClick={async () => (await safeCopyText(code)) && say(`Đã chép ${code}`)}>
            {code}
          </button>
        );
      }
      return part;
    });
  return plain(text)
    .split('\n')
    .map((line, index) =>
      line.trim() ? (
        <p key={index} className="mt-1.5 first:mt-0">
          {inline(line)}
        </p>
      ) : null
    );
}

function Product({ item, onGo }) {
  const lowest = Number(item.priceBenchmark?.minPrice || 0);
  const recorded = lowest > 0 && item.priceBenchmark?.times >= 2;
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-[var(--ground)] p-3 dark:border-slate-700">
      <div className="flex items-center gap-3">
        {item.image && <img src={item.image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />}
        <div className="min-w-0">
          <p data-cut="2" className="font-semibold">{item.name}</p>
          {item.cashback > 0 && (
            <p>
              hoàn <span className="money leaf">{formatVnd(item.cashback)}</span>
            </p>
          )}
        </div>
      </div>
      {(item.netBestPrice > 0 || recorded) && (
        <p className="mt-2 text-sm soft">
          {item.netBestPrice > 0 && <>Giá sau hoàn {formatVnd(item.netBestPrice)}. </>}
          {recorded && <>Thấp nhất đã ghi nhận {formatVnd(lowest)}.</>}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        {item.shortUrl ? (
          <>
            <a href={item.shortUrl} target="_blank" rel="noreferrer" className="btn-primary flex-1 no-underline">
              Mở để mua
            </a>
            <CopyButton text={item.shortUrl} label="Chép link" />
          </>
        ) : (
          <button type="button" className="btn-primary flex-1" onClick={() => onGo(`/links?url=${encodeURIComponent(item.sourceUrl || '')}`)}>
            Tạo link hoàn tiền
          </button>
        )}
      </div>
    </div>
  );
}

function People() {
  const config = useConfig();
  const channels = supportChannels(config?.support);
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto p-3">
      {channels.map((channel) => (
        <li key={channel.id}>
          <a href={channel.href} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl p-3 no-underline hover:bg-slate-100 dark:hover:bg-slate-800">
            <Icon name={channel.icon} size={22} className="shrink-0 leaf" />
            <span className="min-w-0">
              <span className="block font-semibold">{channel.label}</span>
              <span data-cut className="text-sm soft">{channel.note}</span>
            </span>
          </a>
        </li>
      ))}
      {!channels.length && <li className="p-4 soft">Chưa có kênh hỗ trợ nào được khai.</li>}
    </ul>
  );
}

export default function FloatingSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const view = useVisualViewport();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('ai');
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('cz_hide_cashi_bot') === '1');
  const [place, setPlace] = useState(null);
  const [messages, setMessages] = useState([HELLO]);
  const [input, setInput] = useState('');
  const [hint, setHint] = useState('');
  const [sending, setSending] = useState(false);
  const drag = useRef(null);
  const field = useRef(null);
  const end = useRef(null);
  const opener = useRef(null);
  const phone = view.width < 640;

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const show = (event) => {
      setTab(event.detail?.tab === 'channels' ? 'channels' : 'ai');
      setOpen(true);
    };
    window.addEventListener('open-support', show);
    return () => window.removeEventListener('open-support', show);
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    const key = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      opener.current?.focus();
    };
    document.addEventListener('keydown', key);
    if (tab === 'ai' && !phone) field.current?.focus();
    return () => document.removeEventListener('keydown', key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab]);
  useEffect(() => {
    if (open && tab === 'ai') end.current?.scrollIntoView({ block: 'end' });
  }, [messages, sending, open, tab, view.height]);

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  async function send(raw) {
    const text = String(raw || '').trim();
    if (!text || sending) return;
    if (PAGES[plain(text)]) return go(PAGES[plain(text)]);
    if (plain(text) === TO_PEOPLE) return setTab('channels');
    const history = messages.slice(-6).map((message) => ({ role: message.role, text: message.text }));
    setMessages((now) => [...now, { id: `u${Date.now()}`, role: 'user', text }]);
    setInput('');
    setSending(true);
    let answer;
    try {
      const res = await aiAssistantApi.chat(text, history);
      answer = { text: res.reply || 'Mình chưa có câu trả lời cho việc này.', productCard: res.productCard, suggestions: res.suggestions };
    } catch (err) {
      answer = { text: err.message || 'Mình chưa trả lời được. Bạn thử lại hoặc nhắn người hỗ trợ nhé.', suggestions: [TO_PEOPLE] };
    }
    setMessages((now) => [...now, { id: `a${Date.now()}`, role: 'assistant', ...answer }]);
    return setSending(false);
  }

  async function paste() {
    setHint('');
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) setInput(text);
      else setHint('Chưa có gì để dán.');
    } catch {
      setHint('Chạm giữ vào ô nhập rồi chọn Dán.');
    }
    field.current?.focus();
  }

  // Kéo nút sang chỗ khác, thả ra thì hít về mép gần nhất
  const down = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    drag.current = { x: event.clientX - box.left, y: event.clientY - box.top, fromX: event.clientX, fromY: event.clientY, width: box.width, height: box.height, moved: false };
  };
  const move = (event) => {
    const now = drag.current;
    if (!now || !event.buttons) return;
    if (!now.moved && Math.hypot(event.clientX - now.fromX, event.clientY - now.fromY) < 7) return;
    if (!now.moved) event.currentTarget.setPointerCapture(event.pointerId);
    now.moved = true;
    setPlace({
      left: Math.min(window.innerWidth - now.width - 8, Math.max(8, event.clientX - now.x)),
      top: Math.min(window.innerHeight - now.height - 8, Math.max(72, event.clientY - now.y)),
    });
  };
  const up = () => {
    const now = drag.current;
    if (now?.moved) setPlace((at) => at && { ...at, left: at.left + now.width / 2 < window.innerWidth / 2 ? 16 : window.innerWidth - now.width - 16 });
  };

  if (location.pathname.startsWith('/admin')) return null;
  // Trong tài khoản, menu bên trái đã có mục hỗ trợ nên không cần nút nổi
  const inMenu = Boolean(user) && inWorkspace(location.pathname);

  const height = view.isKeyboardOpen ? view.height - 12 : Math.min(view.height - 16, Math.max(380, view.height * 0.86));
  const sheet = phone ? { left: 8, right: 8, height, top: view.offsetTop + view.height - height - 8 } : { right: 24, bottom: 24, width: 400, height: Math.min(640, view.height - 48) };

  return (
    <>
      {open && phone && <div className="fixed inset-0 z-[65] bg-slate-950/50" aria-hidden="true" onClick={() => setOpen(false)} />}
      {open && (
        <section role="dialog" aria-label="Hỗ trợ" style={sheet} className="fixed z-[70] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[var(--ground)] shadow-float animate-rise dark:border-slate-700">
          <header className="flex shrink-0 items-center gap-3 pl-4 pr-2 pt-2.5">
            <CashiAvatar size={36} />
            <h2 className="min-w-0 flex-1 text-lg font-bold">Hỗ trợ</h2>
            <button type="button" className="icon-button" aria-label="Đóng hỗ trợ" onClick={() => setOpen(false)}>
              <Icon name="x" size={20} />
            </button>
          </header>
          <div className="shrink-0 px-4">
            <Tabs
              label="Cách hỏi"
              value={tab}
              onChange={setTab}
              items={[
                { id: 'ai', label: 'Hỏi Cashi' },
                { id: 'channels', label: 'Nhắn người hỗ trợ' },
              ]}
            />
          </div>
          {tab === 'channels' ? (
            <People />
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto p-4" aria-live="polite">
                {messages.map((message) => (
                  <div key={message.id} className={`mb-4 flex flex-col ${message.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] break-words rounded-2xl px-3.5 py-2.5 ${
                        message.role === 'user' ? 'rounded-br-md bg-brand-700 text-white' : 'rounded-bl-md bg-slate-100 dark:bg-slate-800'
                      }`}
                    >
                      {message.role === 'user' ? message.text : <Rich text={message.text} onGo={go} />}
                      {message.productCard && <Product item={message.productCard} onGo={go} />}
                    </div>
                    {message.suggestions?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {message.suggestions.map((text) => (
                          <button key={text} type="button" className="chip !whitespace-normal text-left" onClick={() => send(text)}>
                            {plain(text)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <p className="flex items-center gap-2 soft">
                    <Spinner /> Cashi đang xem
                  </p>
                )}
                <div ref={end} />
              </div>
              <form
                className="shrink-0 border-t border-slate-200 p-3 dark:border-slate-700"
                onSubmit={(event) => {
                  event.preventDefault();
                  send(input);
                }}
              >
                {hint && (
                  <p role="status" className="pb-2 text-sm soft">
                    {hint}
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                  <button type="button" className="icon-button" aria-label="Dán link đã chép" onClick={paste}>
                    <Icon name="clipboard" size={20} />
                  </button>
                  <input
                    ref={field}
                    className="input"
                    aria-label="Câu hỏi hoặc link món hàng"
                    placeholder="Dán link hoặc hỏi"
                    enterKeyHint="send"
                    autoComplete="off"
                    value={input}
                    onChange={(event) => {
                      setInput(event.target.value);
                      setHint('');
                    }}
                  />
                  <button type="submit" className="btn-primary !px-3" style={{ minHeight: '2.75rem' }} aria-label="Gửi" disabled={sending || !input.trim()}>
                    <Icon name="send" size={19} />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {/* Trên điện thoại, hỗ trợ mở từ menu để không đè lên nội dung */}
      {!open && !hidden && !inMenu && (
        <div
          className="group fixed bottom-5 right-5 z-40 hidden touch-none select-none lg:block"
          style={place ? { left: place.left, top: place.top, right: 'auto', bottom: 'auto' } : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
        >
          <button
            ref={opener}
            type="button"
            aria-label="Mở hỗ trợ"
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-[var(--ground)] py-1.5 pl-1.5 pr-4 font-semibold shadow-float hover:border-brand-500 dark:border-slate-700"
            onClick={() => {
              if (drag.current?.moved) drag.current = null;
              else setOpen(true);
            }}
          >
            <CashiAvatar size={34} />
            Hỗ trợ
          </button>
          <button
            type="button"
            aria-label="Ẩn nút hỗ trợ, vẫn mở được từ menu"
            className="absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full border border-slate-200 bg-[var(--ground)] opacity-0 shadow focus-visible:opacity-100 group-hover:opacity-100 dark:border-slate-700"
            style={{ minHeight: 0 }}
            onClick={() => {
              sessionStorage.setItem('cz_hide_cashi_bot', '1');
              setHidden(true);
            }}
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </>
  );
}
