import { useState, useRef, useEffect } from 'react';
import { adminApi } from '../lib/api';
import Icon from './Icon';

function renderAdminMarkdown(text) {
  if (!text) return null;
  const lines = String(text).split('\n');
  const formatLine = (line, lIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={`${lIdx}_${idx}`} className="font-extrabold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={`${lIdx}_${idx}`}
            className="rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <span key={`${lIdx}_${idx}`}>{part}</span>;
    });
  };

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        return (
          <div key={i} className="leading-relaxed">
            {formatLine(line, i)}
          </div>
        );
      })}
    </div>
  );
}

export default function AdminAiCopilot({ onSelectTab, onSyncShopee, onSyncTikTok }) {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      id: 'ops_welcome',
      role: 'assistant',
      text:
        '⚡ **Chào Quản trị viên! Tôi là CashZone Ops AI — Trợ lý Điều hành & Đối soát Chuyên sâu.**\n\n' +
        'Tôi được kết nối trực tiếp với Database đơn hàng Sộp Pe (Cookie Trực Tiếp), Tóp Tóp Sốp (RioHub), Ví thành viên và Hệ thống chống gian lận. Bạn cần kiểm tra tác vụ nào ngay lúc này?',
      actions: [
        { id: 'sync_shopee', label: '🛍️ Kéo đơn Sộp Pe (Cookie)' },
        { id: 'sync_tiktok', label: '🎵 Kéo đơn Tóp Tóp (RioHub)' },
        { id: 'goto_blog', label: '🧠 Mở Blog AI & Nuôi Bot' },
        { id: 'goto_withdraw', label: '🏦 Mở Quản lý rút tiền' },
      ],
      suggestions: [
        'Viết bài blog so sánh thẻ ngân hàng gắn link kết hợp',
        'Xem bộ nhớ tự học của Bot',
        'Báo cáo doanh thu & lãi ròng hôm nay',
        'Kiểm tra các đơn đang chờ duyệt & đối soát',
      ],
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  async function sendQuery(rawText) {
    const q = String(rawText || input || '').trim();
    if (!q || sending) return;

    const historyPayload = messages
      .filter((m) => m.id !== 'ops_welcome' && m.text)
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text: q }]);
    setInput('');
    setSending(true);

    try {
      const res = await adminApi.aiCopilot(q, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply || '⚡ Đã hoàn tất phân tích dữ liệu hệ thống.',
          actions: res.actions || [],
          suggestions: res.suggestions || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: `⚠️ Lỗi truy vấn Ops AI: ${err.message || 'Vui lòng thử lại.'}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleActionClick(actId) {
    if (actId === 'sync_shopee') {
      onSyncShopee?.();
    } else if (actId === 'sync_tiktok') {
      onSyncTikTok?.();
    } else if (actId === 'goto_orders') {
      onSelectTab?.('orders');
      setOpen(false);
    } else if (actId === 'goto_withdraw') {
      onSelectTab?.('withdraw');
      setOpen(false);
    } else if (actId === 'goto_blog') {
      onSelectTab?.('blog');
      setOpen(false);
    }
  }

  return (
    <div className="fixed bottom-24 sm:bottom-6 right-4 sm:right-5 z-40">
      {open && (
        <div className="mb-3 w-[min(27rem,calc(100vw-1.5rem))] overflow-hidden rounded-3xl border border-indigo-500/30 bg-white/95 backdrop-blur-xl shadow-2xl dark:border-indigo-500/40 dark:bg-slate-900/95 flex flex-col max-h-[82vh] animate-fadeIn">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/25 border border-indigo-400/40 text-lg">
                ⚡
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black text-white truncate flex items-center gap-1.5">
                  <span>CashZone Ops AI · Quản Trị Viên</span>
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 border border-emerald-400/30">
                    LIVE DB
                  </span>
                </div>
                <p className="text-[11px] text-indigo-200 truncate">
                  Đối soát đơn · Kiểm tra User &amp; Fraud · Thực thi lệnh nhanh
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 max-h-[54vh]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white font-semibold rounded-br-xs'
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/80 rounded-bl-xs'
                  }`}
                >
                  {m.role === 'user' ? m.text : renderAdminMarkdown(m.text)}

                  {m.actions && m.actions.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap gap-1.5">
                      {m.actions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleActionClick(act.id)}
                          className="rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 text-[11px] font-extrabold shadow-xs transition cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => sendQuery(sug)}
                        className="rounded-full border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 transition text-left cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="text-xs text-indigo-500 font-semibold italic px-2 flex items-center gap-1.5">
                <span className="animate-spin">⚡</span>
                <span>CashZone Ops AI đang truy vấn dữ liệu hệ thống...</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="flex items-center gap-2 border-t border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-900"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi doanh thu, đơn chờ, hoặc nhập #ID thành viên..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="shrink-0 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-black transition cursor-pointer"
            >
              Gửi
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 hover:from-indigo-500 hover:to-violet-600 text-white px-4 text-xs sm:text-sm font-black border border-white/25 shadow-[0_8px_25px_rgba(79,70,229,0.45)] transition-all active:scale-95 cursor-pointer"
      >
        <span>{open ? '✕' : '⚡'}</span>
        <span>{open ? 'Đóng Ops AI' : 'Trợ Lý Admin Ops AI'}</span>
      </button>
    </div>
  );
}
