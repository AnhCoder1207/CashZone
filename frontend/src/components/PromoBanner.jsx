import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatVnd } from '../lib/api';

/**
 * Banner carousel đầu trang — 3 chương trình growth + ảnh promo.
 * Mobile: vừa (min ~150–170px). Desktop: gọn hơn (~180–200px).
 */
export default function PromoBanner({ growth, minWithdraw = 20000 }) {
  const slides = useMemo(() => {
    const list = [];
    if (!growth || growth.newUser?.enabled !== false) {
      const orders = growth?.newUser?.orders ?? 3;
      const days = growth?.newUser?.days ?? 14;
      const share = Math.round((growth?.newUser?.share ?? 0.85) * 100);
      list.push({
        id: 'boost',
        img: '/banners/boost.jpg',
        badge: 'Thành viên mới',
        title: `Hoàn cao hơn ${share}%`,
        desc: `${orders} đơn đầu trong ${days} ngày sau đăng ký — nhận hoàn tiền nhiều hơn bình thường.`,
        cta: 'Đăng ký ngay',
        to: '/register',
        accent: 'from-emerald-600/90 via-emerald-700/70 to-transparent',
      });
    }
    if (!growth || growth.f1?.enabled !== false) {
      const refB = growth?.f1?.referrerBonus ?? 15000;
      const newB = growth?.f1?.newuserBonus ?? 10000;
      list.push({
        id: 'invite',
        img: '/banners/f1.jpg',
        badge: 'Mời bạn bè',
        title: 'Cả hai cùng có thưởng',
        desc: `Bạn mời +${formatVnd(refB)}, bạn mới +${formatVnd(newB)} khi đơn đầu được duyệt.`,
        cta: 'Lấy link mời',
        to: '/referrals',
        accent: 'from-orange-600/90 via-orange-700/70 to-transparent',
      });
    }
    if (!growth || growth.leaderboard?.enabled !== false) {
      list.push({
        id: 'lb',
        img: '/banners/leaderboard.jpg',
        badge: 'Top tuần',
        title: 'Đua top mua sắm',
        desc: `Leo bảng xếp hạng · Rút từ ${formatVnd(minWithdraw)}.`,
        cta: 'Xem bảng xếp hạng',
        to: '#leaderboard',
        accent: 'from-violet-700/90 via-violet-800/70 to-transparent',
      });
    }
    return list;
  }, [growth, minWithdraw]);

  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (slides.length <= 1 || paused) return undefined;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % slides.length);
    }, 4500);
    return () => clearInterval(t);
  }, [slides.length, paused]);

  if (slides.length === 0) return null;

  const slide = slides[idx];

  function go(n) {
    setIdx(((n % slides.length) + slides.length) % slides.length);
  }

  const Cta =
    slide.to.startsWith('#')
      ? ({ children, className }) => (
          <a href={slide.to} className={className}>
            {children}
          </a>
        )
      : ({ children, className }) => (
          <Link to={slide.to} className={className}>
            {children}
          </Link>
        );

  return (
    <section
      className="relative w-full overflow-hidden border-b border-orange-100/40"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Chương trình ưu đãi"
    >
      {/* Full-bleed: ảnh tràn 100% viewport, không viền đen 2 bên */}
      <div className="relative h-[158px] w-full sm:h-[168px] md:h-[176px] lg:h-[188px]">
        {slides.map((s, i) => (
          <div
            key={s.id}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${
              i === idx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={i !== idx}
          >
            <img
              src={s.img}
              alt=""
              className="h-full w-full object-cover object-center sm:object-right"
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
            <div
              className={`absolute inset-0 bg-gradient-to-r ${s.accent} md:via-35%`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
          </div>
        ))}

        {/* Text + controls căn theo max-w nội dung site */}
        <div className="absolute inset-0 z-20 flex items-center">
          <div className="mx-auto w-full max-w-6xl px-3 sm:px-6 md:px-8">
            <div className="max-w-md sm:max-w-lg">
              <span className="inline-flex rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white backdrop-blur-sm ring-1 ring-white/30 sm:text-[11px]">
                {slide.badge}
              </span>
              <h2 className="mt-1 text-lg font-black leading-tight tracking-tight text-white drop-shadow sm:mt-1.5 sm:text-xl md:text-2xl">
                {slide.title}
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-snug text-white/90 sm:mt-1.5 sm:text-sm sm:leading-relaxed line-clamp-2">
                {slide.desc}
              </p>
              <Cta className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md transition hover:bg-orange-50 hover:text-shopee sm:mt-3 sm:px-3.5 sm:py-1.5 sm:text-sm">
                {slide.cta}
                <span aria-hidden>→</span>
              </Cta>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-0 right-0 z-30 sm:bottom-2.5">
          <div className="pointer-events-auto mx-auto flex max-w-6xl items-center justify-center gap-2 px-3 sm:justify-between sm:px-6 md:px-8">
            <button
              type="button"
              className="hidden h-7 w-7 items-center justify-center rounded-full bg-black/35 text-sm text-white backdrop-blur-sm hover:bg-black/50 sm:flex"
              onClick={() => go(idx - 1)}
              aria-label="Slide trước"
            >
              ‹
            </button>
            <div className="flex items-center gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  aria-current={i === idx}
                  onClick={() => go(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === idx
                      ? 'w-5 bg-white'
                      : 'w-1.5 bg-white/45 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              className="hidden h-7 w-7 items-center justify-center rounded-full bg-black/35 text-sm text-white backdrop-blur-sm hover:bg-black/50 sm:flex"
              onClick={() => go(idx + 1)}
              aria-label="Slide sau"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
