import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';

const SAMPLE_EVENTS = [
  {
    id: 1,
    user: 'Ngọc Ánh',
    city: 'Hà Nội',
    avatar: '/avatars/avatar-1.jpg',
    action: 'vừa mua Kem chống nắng Anessa',
    amount: 'Hoàn +38.500đ',
    platform: 'Sộp Pe',
    badge: '🛍️',
    badgeBg: 'bg-orange-500',
    link: '/deals',
    time: 'vài giây trước',
  },
  {
    id: 2,
    user: 'Minh Khang',
    city: 'TP.HCM',
    avatar: '/avatars/avatar-2.jpg',
    action: 'vừa rút tiền về Vietcombank',
    amount: 'Đã nhận 150.000đ',
    platform: 'Vietcombank',
    badge: '💳',
    badgeBg: 'bg-emerald-600',
    link: '/withdraw',
    time: '1 phút trước',
  },
  {
    id: 3,
    user: 'Thuỳ Dung',
    city: 'Đà Nẵng',
    avatar: '/avatars/avatar-3.jpg',
    action: 'vừa mua Son Romand Juicy Tint',
    amount: 'Hoàn +24.800đ',
    platform: 'Tóp Tóp Sốp',
    badge: '🎵',
    badgeBg: 'bg-slate-900',
    link: '/deals',
    time: '2 phút trước',
  },
  {
    id: 4,
    user: 'Hoàng Nam',
    city: 'Hải Phòng',
    avatar: '/avatars/avatar-4.jpg',
    action: 'vừa nhận thưởng tải app CashZone',
    amount: 'Thưởng +5.000đ',
    platform: 'CashZone App',
    badge: '📲',
    badgeBg: 'bg-emerald-600',
    link: '/app',
    time: '2 phút trước',
  },
  {
    id: 5,
    user: 'Khánh Vy',
    city: 'Cần Thơ',
    avatar: '/avatars/avatar-5.jpg',
    action: 'vừa mua Nồi chiên không dầu Lock&Lock',
    amount: 'Hoàn +142.000đ',
    platform: 'Sộp Pe Mall',
    badge: '🛍️',
    badgeBg: 'bg-orange-600',
    link: '/deals',
    time: '3 phút trước',
  },
  {
    id: 6,
    user: 'Thanh Phong',
    city: 'Bình Dương',
    avatar: '/avatars/avatar-6.jpg',
    action: 'vừa rút nhanh 24/7 về MBBank',
    amount: 'Đã nhận 280.000đ',
    platform: 'MBBank',
    badge: '⚡',
    badgeBg: 'bg-blue-600',
    link: '/withdraw',
    time: '4 phút trước',
  },
  {
    id: 7,
    user: 'Phương Thảo',
    city: 'Hà Nội',
    avatar: '/avatars/avatar-7.jpg',
    action: 'vừa mua Áo thun Teelab Oversize',
    amount: 'Hoàn +19.500đ',
    platform: 'Tóp Tóp Sốp',
    badge: '🎵',
    badgeBg: 'bg-slate-900',
    link: '/deals',
    time: '4 phút trước',
  },
  {
    id: 8,
    user: 'Tuấn Anh',
    city: 'TP.HCM',
    avatar: '/avatars/avatar-8.jpg',
    action: 'vừa cài App CashZone',
    amount: 'Nhận ngay +5.000đ',
    platform: 'CashZone App',
    badge: '📲',
    badgeBg: 'bg-emerald-500',
    link: '/earn',
    time: '5 phút trước',
  },
  {
    id: 9,
    user: 'Hải Yến',
    city: 'Vũng Tàu',
    avatar: '/avatars/avatar-9.jpg',
    action: 'vừa mua Serum La Roche-Posay B5',
    amount: 'Hoàn +58.000đ',
    platform: 'Sộp Pe',
    badge: '🛍️',
    badgeBg: 'bg-orange-500',
    link: '/deals',
    time: '6 phút trước',
  },
  {
    id: 10,
    user: 'Đức Huy',
    city: 'Bắc Ninh',
    avatar: '/avatars/avatar-10.jpg',
    action: 'vừa quay Vòng Quay May Mắn',
    amount: 'Trúng +20.000đ tiền mặt',
    platform: 'Vòng Quay',
    badge: '🎁',
    badgeBg: 'bg-amber-500',
    link: '/rewards',
    time: '7 phút trước',
  },
  {
    id: 11,
    user: 'Bảo Châu',
    city: 'Nha Trang',
    avatar: '/avatars/avatar-11.jpg',
    action: 'vừa cài App CashZone trên CH Play',
    amount: 'Thưởng +5.000đ',
    platform: 'Google Play',
    badge: '📲',
    badgeBg: 'bg-emerald-600',
    link: '/tai-app',
    time: '8 phút trước',
  },
  {
    id: 12,
    user: 'Thanh Vân',
    city: 'Quảng Ninh',
    avatar: '/avatars/avatar-12.jpg',
    action: 'vừa giới thiệu 1 bạn mua hàng',
    amount: 'Nhận hoa hồng +18.400đ F1',
    platform: 'Giới Thiệu',
    badge: '👥',
    badgeBg: 'bg-teal-600',
    link: '/referrals',
    time: '9 phút trước',
  },
];

export default function SocialProofToast() {
  const [currentEvent, setCurrentEvent] = useState(null);
  const [visible, setVisible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const isHoveredRef = useRef(false);

  useEffect(() => {
    let currentIndex = Math.floor(Math.random() * SAMPLE_EVENTS.length);

    function showNext() {
      if (isDismissed || isHoveredRef.current) return;
      const ev = SAMPLE_EVENTS[currentIndex % SAMPLE_EVENTS.length];
      currentIndex++;
      setCurrentEvent(ev);
      setVisible(true);

      // Tự động ẩn sau 5.5 giây
      setTimeout(() => {
        if (!isHoveredRef.current) {
          setVisible(false);
        }
      }, 5500);
    }

    // Lần đầu hiển thị sau 3.5 giây khi vào trang
    const initialTimer = setTimeout(() => {
      showNext();
    }, 3500);

    // Chu kỳ lặp lại sau mỗi 12-16 giây
    const interval = setInterval(() => {
      showNext();
    }, 13500);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isDismissed]);

  if (!currentEvent || isDismissed) return null;

  return (
    <aside
      aria-label="Thông báo giao dịch mua sắm & hoàn tiền gần đây"
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
      className={`fixed z-30 transition-all duration-500 ease-out ${
        visible
          ? 'bottom-20 left-3 sm:bottom-6 sm:left-6 opacity-100 translate-y-0 scale-100 pointer-events-auto'
          : 'bottom-20 left-3 sm:bottom-6 sm:left-6 opacity-0 translate-y-4 scale-95 pointer-events-none'
      }`}
    >
      <div className="relative flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 sm:py-3 sm:px-3.5 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.18)] backdrop-blur-md dark:border-slate-800/90 dark:bg-slate-900/95 max-w-[340px] group transition-all hover:shadow-[0_16px_40px_-6px_rgba(0,0,0,0.22)]">
        {/* Nút tắt thông báo */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setVisible(false);
            setIsDismissed(true);
          }}
          title="Đóng thông báo"
          className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 shadow transition opacity-0 group-hover:opacity-100 cursor-pointer"
        >
          ✕
        </button>

        {/* Avatar Pinterest thẩm mỹ cao + Huy hiệu nền tảng */}
        <div className="relative shrink-0">
          <img
            src={currentEvent.avatar}
            alt={currentEvent.user}
            loading="lazy"
            onError={(e) => {
              // Fallback nếu ảnh tải lỗi
              e.target.onerror = null;
              e.target.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&h=160&crop=face&q=80';
            }}
            className="h-11 w-11 rounded-full object-cover ring-2 ring-emerald-500/25 shadow-sm"
          />
          {/* Badge nhỏ ở góc avatar */}
          <span
            className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full ${currentEvent.badgeBg} text-[9px] text-white shadow-xs ring-1.5 ring-white dark:ring-slate-900`}
            title={currentEvent.platform}
          >
            {currentEvent.badge}
          </span>
        </div>

        {/* Nội dung thông báo */}
        <Link
          to={currentEvent.link || '/deals'}
          className="min-w-0 flex-1 block hover:no-underline cursor-pointer"
        >
          <div className="flex items-center gap-1.5 leading-tight">
            <span className="font-extrabold text-xs text-slate-900 dark:text-white truncate max-w-[110px]">
              {currentEvent.user}
            </span>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
              {currentEvent.city}
            </span>
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse ml-auto shrink-0" />
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
            {currentEvent.action}
          </p>

          <div className="flex items-center justify-between gap-1 mt-0.5">
            <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
              {currentEvent.amount}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
              {currentEvent.time}
            </span>
          </div>
        </Link>
      </div>
    </aside>
  );
}
