import { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { publicApi, aiAssistantApi, formatVnd } from '../lib/api';
import { zaloGroupHref } from './CommunityLinks';
import Icon from './Icon';
import useVisualViewport from '../hooks/useVisualViewport';

/**
 * Bespoke 3D Cyber-Emerald Mascot Avatar for Cashi AI
 */
function CashiAvatar({ size = 36, showStatus = false, pulse = false, className = '' }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-2xl select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`w-full h-full drop-shadow-[0_3px_8px_rgba(16,185,129,0.38)] ${pulse ? 'animate-pulse' : ''}`}
      >
        <defs>
          <linearGradient id="cashiBgGrad" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="50%" stopColor="#059669" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id="cashiHeadGrad" x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="65%" stopColor="#ECFDF5" />
            <stop offset="100%" stopColor="#A7F3D0" />
          </linearGradient>
          <linearGradient id="cashiVisorGrad" x1="18" y1="24" x2="46" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#064E3B" />
          </linearGradient>
          <linearGradient id="cashiGoldGrad" x1="24" y1="4" x2="40" y2="16" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Outer Squircle Badge */}
        <rect x="3" y="3" width="58" height="58" rx="18" fill="url(#cashiBgGrad)" />
        <rect
          x="3.75"
          y="3.75"
          width="56.5"
          height="56.5"
          rx="17.25"
          stroke="#6EE7B7"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />

        {/* Festive Santa Hat on Cashi AI */}
        <path
          d="M17 17C19 9 28 5 39 6C45 6.5 49 10 51 14L44 17H17Z"
          fill="#DC2626"
        />
        <rect x="15" y="14.5" width="32" height="4.5" rx="2.25" fill="#FFFFFF" />
        <circle cx="51" cy="13.5" r="3.6" fill="#FFFFFF" />

        {/* Left & Right Cyber Headphones */}
        <rect x="8" y="25" width="5" height="14" rx="2.5" fill="url(#cashiGoldGrad)" />
        <rect x="51" y="25" width="5" height="14" rx="2.5" fill="url(#cashiGoldGrad)" />

        {/* 3D Robot Head */}
        <rect
          x="13"
          y="15"
          width="38"
          height="33"
          rx="13"
          fill="url(#cashiHeadGrad)"
          stroke="#34D399"
          strokeWidth="1.2"
        />

        {/* Forehead Golden Cash Symbol Emblem */}
        <rect x="27" y="17.5" width="10" height="3" rx="1.5" fill="url(#cashiGoldGrad)" />

        {/* Glowing Cyber Visor */}
        <rect
          x="17.5"
          y="23"
          width="29"
          height="16.5"
          rx="7.5"
          fill="url(#cashiVisorGrad)"
          stroke="#10B981"
          strokeWidth="1"
        />

        {/* Happy Glowing Cyan-Emerald Eyes */}
        <circle cx="25.5" cy="30.5" r="3.1" fill="#34D399" />
        <circle cx="24.5" cy="29.4" r="1.1" fill="#FFFFFF" />
        <circle cx="38.5" cy="30.5" r="3.1" fill="#34D399" />
        <circle cx="37.5" cy="29.4" r="1.1" fill="#FFFFFF" />

        {/* Cheek Blush */}
        <ellipse cx="21" cy="34.5" rx="2" ry="1" fill="#F43F5E" fillOpacity="0.55" />
        <ellipse cx="43" cy="34.5" rx="2" ry="1" fill="#F43F5E" fillOpacity="0.55" />

        {/* Friendly Digital Smile */}
        <path
          d="M28.5 34.2C29.6 35.8 34.4 35.8 35.5 34.2"
          stroke="#6EE7B7"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Collar / Chest Gold Coin Badge */}
        <path
          d="M22 48C22 45.8 26.5 44.5 32 44.5C37.5 44.5 42 45.8 42 48V53C42 54.7 40.7 56 39 56H25C23.3 56 22 54.7 22 53V48Z"
          fill="#065F46"
        />
        <circle cx="32" cy="50.5" r="4.2" fill="url(#cashiGoldGrad)" />
        <path
          d="M32 48.2V52.8M30.4 49.5H33.2C33.8 49.5 33.8 50.5 33.2 50.5H30.8C30.2 50.5 30.2 51.5 30.8 51.5H33.6"
          stroke="#78350F"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      {showStatus && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-slate-900" />
        </span>
      )}
    </span>
  );
}

function renderFormattedMessage(text, onNavigate) {
  if (!text) return null;
  const lines = String(text).split('\n');

  const formatInline = (line, lineIdx) => {
    // Tách theo markdown link [label](url), **bold**, hoặc `code`
    const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g;
    const parts = line.split(tokenRegex);

    return parts.map((part, idx) => {
      if (!part) return null;
      const key = `${lineIdx}_${idx}`;

      if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
        const m = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (m) {
          const [, label, href] = m;
          const isInternal = href.startsWith('/');
          if (isInternal) {
            return (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate?.(href)}
                className="inline-flex items-center gap-1 font-extrabold text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-500 cursor-pointer"
              >
                {label}
              </button>
            );
          }
          return (
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-extrabold text-emerald-600 dark:text-emerald-400 underline underline-offset-2 hover:text-emerald-500"
            >
              {label}
            </a>
          );
        }
      }

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={key} className="font-extrabold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }

      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const codeVal = part.slice(1, -1);
        return (
          <button
            key={key}
            type="button"
            title="Bấm để sao chép mã"
            onClick={() => navigator.clipboard?.writeText(codeVal)?.catch?.(() => {})}
            className="mx-0.5 inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 font-mono text-[11px] font-black text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer"
          >
            {codeVal} 📋
          </button>
        );
      }

      return <span key={key}>{part}</span>;
    });
  };

  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        return (
          <div key={i} className="leading-relaxed">
            {formatInline(line, i)}
          </div>
        );
      })}
    </div>
  );
}

export default function FloatingSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('cz_hide_cashi_bot') === '1');
  const [pos, setPos] = useState({ x: null, y: null });
  const dragRef = useRef({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [activeTab, setActiveTab] = useState('ai'); // 'ai' | 'channels'
  const [support, setSupport] = useState({
    zalo: 'https://zalo.me/0901234567',
    zaloGroup: '',
    telegram: 'https://t.me/your_admin',
    telegramBot: 'YourCashback_bot',
    phone: '',
    messenger: '',
    facebook: 'https://fb.com/your.fanpage',
  });

  // Cashi AI Copilot state
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Xin chào! Mình là **🤖 Cashi AI — Trợ Lý Săn Hoàn Tiền Thông Minh 24/7 của CashZone.vn**.\n\nBạn có thể **dán link Sộp Pe / Tóp Tóp Sốp** trực tiếp vào đây để **Tạo Link Hoàn Tiền 1-Chạm + Soi Giá Đáy 90 Ngày**, hoặc bấm nhanh các chủ đề bên dưới nhé!',
      suggestions: [
        'Kiểm tra số dư & đơn hàng của tôi',
        'Lịch săn sale & Khung giờ vàng',
        '4 quy tắc vàng chống mất đơn hoàn tiền',
        'Mã giảm giá Sộp Pe hôm nay',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [pasteHint, setPasteHint] = useState('');
  const chatEndRef = useRef(null);
  const chatInputRef = useRef(null);
  const vp = useVisualViewport();

  useEffect(() => {
    publicApi
      .config()
      .then((config) =>
        setSupport({
          zalo: config.support?.zalo || 'https://zalo.me/0901234567',
          zaloGroup: config.support?.zaloGroup || '',
          telegram: config.support?.telegram || 'https://t.me/your_admin',
          telegramBot: config.support?.telegramBot || 'YourCashback_bot',
          phone: '',
          messenger: config.support?.messenger || '',
          facebook: config.support?.facebook || 'https://fb.com/your.fanpage',
        })
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (open && activeTab === 'ai') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, activeTab]);

  async function sendCopilotMessage(rawText) {
    const text = String(rawText || input || '').trim();
    if (!text || sending) return;

    if (text === 'Xem trang Mã Giảm Giá Sộp Pe') {
      setOpen(false);
      navigate('/vouchers');
      return;
    }
    if (text === 'Mở trang Giới thiệu bạn bè') {
      setOpen(false);
      navigate('/referrals');
      return;
    }
    if (text === 'Mở trang Báo đơn thiếu / Khiếu nại') {
      setOpen(false);
      navigate('/claim');
      return;
    }
    if (text === 'Mở trang Tài khoản để lấy mã liên kết') {
      setOpen(false);
      navigate('/profile');
      return;
    }
    if (text === 'Tạo link mua ngay nhận hoàn tiền') {
      setOpen(false);
      navigate('/links');
      return;
    }

    const userMsg = { id: `u_${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const historyPayload = messages
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));
      const res = await aiAssistantApi.chat(text, historyPayload);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply || '🤖 **Cashi AI** đã ghi nhận yêu cầu của bạn!',
          productCard: res.productCard || null,
          suggestions: res.suggestions || [],
          handoff: res.handoff || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: err.message || '🤖 **Cashi AI** đang bận xử lý dữ liệu, bạn thử lại hoặc chuyển qua tab Chat Admin nhé!',
          suggestions: ['Liên hệ Admin hỗ trợ trực tiếp'],
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  const items = [
    {
      href: support.telegram || 'https://t.me/your_admin',
      label: 'Telegram Admin',
      note: '@your_admin · Hỗ trợ trực tiếp 24/7',
      icon: 'send',
    },
    {
      href:
        zaloGroupHref(support) ||
        (support.zalo?.startsWith('http')
          ? support.zalo
          : 'https://zalo.me/0901234567'),
      label: 'Zalo Hỗ Trợ Nhanh',
      note: 'Nhắn Zalo Admin · Hỏi đáp & đơn hàng',
      icon: 'chat',
    },
    {
      href: support.facebook || 'https://fb.com/your.fanpage',
      label: 'Facebook Admin',
      note: '@your.fanpage · Liên hệ qua Facebook',
      icon: 'chat',
    },
    {
      href: `https://t.me/${String(support.telegramBot || 'YourCashback_bot').replace(/^@/, '')}`,
      label: 'Bot Telegram Tạo Link',
      note: 'Tạo link hoàn tiền nhanh 1-chạm',
      icon: 'bot',
    },
    {
      href: 'mailto:hotro@cashzone.vn',
      label: 'Email Hỗ Trợ',
      note: 'hotro@cashzone.vn',
      icon: 'mail',
    },
  ];

  const inAdmin = location.pathname.startsWith('/admin');
  if (inAdmin || hidden) return null;

  const handlePointerDown = (e) => {
    if (open) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      dragging: true,
      moved: false,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x !== null ? pos.x : rect.left,
      origY: pos.y !== null ? pos.y : rect.top,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (!dragRef.current.moved && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
      dragRef.current.moved = true;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {}
    }
    if (!dragRef.current.moved) return;
    const maxX = Math.max(10, window.innerWidth - 58);
    const maxY = Math.max(60, window.innerHeight - 90);
    const nextX = Math.min(maxX, Math.max(8, dragRef.current.origX + dx));
    const nextY = Math.min(maxY, Math.max(56, dragRef.current.origY + dy));
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = (e) => {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
    } catch {}
    if (dragRef.current.moved && pos.x !== null) {
      // Hít nhẹ vào mép trái hoặc phải giống nút AssistiveTouch iPhone
      const snapX = pos.x + 26 < window.innerWidth / 2 ? 12 : Math.max(12, window.innerWidth - 56);
      setPos((prev) => ({ ...prev, x: snapX }));
    }
  };

  const handleChatPaste = async () => {
    setPasteHint('');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setInput(text.trim());
          chatInputRef.current?.focus();
          return;
        }
      }
    } catch {
      // iOS Safari / WebView có thể chặn readText -> fallback focus ô nhập
    }
    chatInputRef.current?.focus();
    setPasteHint('Chạm giữ vào ô nhập rồi chọn "Dán" (Paste) nhé!');
    setTimeout(() => setPasteHint(''), 3500);
  };

  const isMobileViewport = vp.width < 640;
  const mobileSheetHeight = vp.isKeyboardOpen
    ? Math.max(220, vp.height - 12)
    : Math.min(Math.max(360, Math.round(vp.height * 0.82)), vp.height - 16);
  const mobileSheetTop = Math.max(
    6,
    vp.offsetTop + (vp.isKeyboardOpen ? 6 : Math.max(8, vp.height - mobileSheetHeight - 8))
  );
  const mobileSheetStyle = isMobileViewport
    ? {
        top: `${mobileSheetTop}px`,
        height: `${mobileSheetHeight}px`,
        bottom: 'auto',
      }
    : undefined;

  const floatingStyle =
    !open && pos.x !== null && pos.y !== null
      ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto', bottom: 'auto' }
      : undefined;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-[65] bg-slate-950/45 backdrop-blur-[2px] sm:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {open && (
        <div
          style={mobileSheetStyle}
          className="fixed inset-x-2 bottom-2 z-[70] h-[min(82dvh,calc(100dvh-1rem))] sm:inset-x-auto sm:top-auto sm:bottom-24 sm:right-6 sm:w-[24.5rem] sm:h-auto sm:max-h-[78vh] overflow-hidden rounded-3xl border border-slate-200 bg-white/95 backdrop-blur-xl shadow-2xl dark:border-slate-800 dark:bg-slate-900/95 animate-fadeIn flex flex-col"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <CashiAvatar size={38} showStatus />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-white truncate flex items-center gap-1.5">
                  <span>Cashi AI — Trợ Lý CashZone</span>
                  <span className="rounded-md bg-emerald-500/20 border border-emerald-400/30 px-1.5 py-0.5 text-[9px] font-black text-emerald-300 uppercase tracking-wider">
                    PRO
                  </span>
                </p>
                <p className="text-[11px] text-emerald-300 truncate">
                  Tạo link 1-chạm · Soi giá đáy · Tra đơn &amp; săn sale
                </p>
              </div>
            </div>
            <button
              type="button"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Đóng hỗ trợ"
              onClick={() => setOpen(false)}
            >
              <Icon name="close" size={16} />
            </button>
          </div>

          {/* Mode Switch Tabs */}
          <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800/80 p-1.5 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('ai')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'ai'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <CashiAvatar size={18} />
              <span>Trợ lý Cashi AI</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('channels')}
              className={`rounded-xl py-1.5 text-xs font-extrabold transition cursor-pointer ${
                activeTab === 'channels'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              👨‍💻 Chat Admin 24/7
            </button>
          </div>

          {activeTab === 'ai' ? (
            <>
              {/* Messages Scroll Container */}
              <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3 sm:max-h-[52vh]">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="flex items-start gap-2 max-w-[95%]">
                      {m.role !== 'user' && (
                        <CashiAvatar size={26} className="mt-0.5 shrink-0" />
                      )}
                      <div
                        className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          m.role === 'user'
                            ? 'bg-emerald-600 text-white font-medium rounded-br-xs whitespace-pre-line'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70 rounded-tl-xs'
                        }`}
                      >
                        {m.role === 'user'
                          ? m.text
                          : renderFormattedMessage(m.text, (path) => {
                              setOpen(false);
                              navigate(path);
                            })}

                        {/* Inline Product Benchmark & 1-Click Cashback Card */}
                        {m.productCard && (
                          <div className="mt-2.5 rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-emerald-500/30 space-y-2 shadow-xs">
                            <div className="flex items-center gap-2.5">
                              {m.productCard.image && (
                                <img
                                  src={m.productCard.image}
                                  alt={m.productCard.name}
                                  className="h-12 w-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="text-[11px] font-bold text-slate-800 dark:text-white line-clamp-1">
                                  {m.productCard.name}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {m.productCard.isXtra && (
                                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.2 text-[9px] font-black text-amber-600 dark:text-amber-300">
                                      🔥 Hoa hồng Xtra
                                    </span>
                                  )}
                                  {m.productCard.cashback > 0 && (
                                    <span className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                                      Hoàn +{formatVnd(m.productCard.cashback)}
                                    </span>
                                  )}
                                </div>
                                {m.productCard.netBestPrice > 0 && (
                                  <div className="text-[10.5px] font-bold text-slate-600 dark:text-slate-300">
                                    🎯 Giá sau hoàn: <span className="text-emerald-600 dark:text-emerald-400 font-black">{formatVnd(m.productCard.netBestPrice)}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {m.productCard.priceBenchmark && m.productCard.priceBenchmark.minPrice > 0 && (
                              <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/70 px-2 py-1 text-[10px] text-slate-500 dark:text-slate-400">
                                <span>📉 Đáy 90 ngày: <strong className="text-emerald-600 dark:text-emerald-400">{formatVnd(m.productCard.priceBenchmark.minPrice)}</strong></span>
                                <span>📈 Đỉnh: {formatVnd(m.productCard.priceBenchmark.maxPrice)}</span>
                              </div>
                            )}

                            {m.productCard.shortUrl ? (
                              <div className="grid grid-cols-3 gap-1.5">
                                <a
                                  href={m.productCard.shortUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 py-1.5 text-[11px] font-extrabold text-white transition"
                                >
                                  🛒 Mở Mua Nhận Hoàn Tiền
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(m.productCard.shortUrl)?.catch?.(() => {});
                                    setCopiedId(m.id);
                                    setTimeout(() => setCopiedId(null), 2000);
                                  }}
                                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 py-1.5 text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
                                >
                                  {copiedId === m.id ? '✅ Đã chép' : '📋 Copy Link'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpen(false);
                                  navigate(`/links?url=${encodeURIComponent(m.productCard.sourceUrl || '')}`);
                                }}
                                className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-700 py-1.5 text-[11px] font-extrabold text-white transition cursor-pointer"
                              >
                                ⚡ Tạo Link Hoàn Tiền Ngay
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quick Suggestion Chips */}
                    {m.suggestions && m.suggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-8">
                        {m.suggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => {
                              if (sug === 'Liên hệ Admin hỗ trợ trực tiếp') {
                                setActiveTab('channels');
                              } else {
                                sendCopilotMessage(sug);
                              }
                            }}
                            className="rounded-full border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 transition text-left cursor-pointer"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <div className="text-xs text-slate-400 italic px-2 flex items-center gap-2">
                    <CashiAvatar size={22} pulse />
                    <span>Cashi AI đang phân tích dữ liệu...</span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input Box */}
              <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                {pasteHint && (
                  <div className="px-3 pt-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    💡 {pasteHint}
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendCopilotMessage(input);
                  }}
                  className={`flex items-center gap-1.5 p-2.5 ${
                    vp.isKeyboardOpen ? 'pb-2.5' : 'pb-[max(0.625rem,env(safe-area-inset-bottom))]'
                  } sm:pb-2.5`}
                >
                  <button
                    type="button"
                    onClick={handleChatPaste}
                    title="Dán link từ bộ nhớ tạm"
                    className="shrink-0 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2.5 sm:py-2 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Dán
                  </button>
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (pasteHint) setPasteHint('');
                    }}
                    onFocus={() => {
                      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 120);
                      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 350);
                    }}
                    enterKeyHint="send"
                    placeholder="Dán link Sộp Pe/Tóp Tóp hoặc hỏi Cashi AI..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[16px] sm:text-xs text-slate-800 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3.5 py-2.5 sm:py-2 text-xs font-black transition cursor-pointer"
                  >
                    Gửi
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="p-2 space-y-1 overflow-y-auto">
              {items.map((item) => {
                const isPhone = item.href.startsWith('tel:') || item.href.startsWith('mailto:');
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    target={isPhone ? undefined : '_blank'}
                    rel={isPhone ? undefined : 'noreferrer'}
                    className="flex items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/35 dark:text-brand-200 shadow-2xs">
                      <Icon name={item.icon} size={19} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                        {item.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                        {item.note}
                      </span>
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div
        style={floatingStyle}
        className={`fixed bottom-[82px] right-2.5 z-40 sm:bottom-4 sm:right-4 select-none ${
          open || (isMobileViewport && vp.isKeyboardOpen) ? 'hidden sm:block' : 'block'
        }`}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={{ touchAction: 'none' }}
          className="relative inline-flex items-center"
        >
          {!open && (
            <button
              type="button"
              title="Ẩn nút trợ lý"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                sessionStorage.setItem('cz_hide_cashi_bot', '1');
                setHidden(true);
              }}
              className="absolute -top-1 -right-1 z-10 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-slate-800 hover:bg-rose-600 text-white border border-white/40 text-[9px] font-black shadow-md cursor-pointer transition"
            >
              ✕
            </button>
          )}
          <button
            type="button"
            className="group flex h-10 w-10 sm:w-auto sm:h-10 items-center justify-center sm:gap-1.5 rounded-full bg-slate-900/90 hover:bg-slate-900 text-white dark:bg-slate-900/95 backdrop-blur-md sm:pl-1.5 sm:pr-3 text-xs font-black border border-emerald-500/40 shadow-[0_6px_20px_rgba(16,185,129,0.25)] transition-transform duration-150 active:scale-95 cursor-grab active:cursor-grabbing"
            aria-expanded={open}
            aria-label={open ? 'Đóng hỗ trợ' : 'Mở Cashi AI & hỗ trợ'}
            onClick={() => {
              if (dragRef.current.moved) {
                dragRef.current.moved = false;
                return;
              }
              setOpen((value) => !value);
            }}
          >
            {open ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-xs">
                ✕
              </span>
            ) : (
              <CashiAvatar size={28} showStatus />
            )}
            <span className="hidden sm:inline text-xs">
              {open ? 'Đóng' : 'Cashi AI'}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}
