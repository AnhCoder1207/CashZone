import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import VoucherHunter from '../components/VoucherHunter';
import { useAuth } from '../context/AuthContext';
import { formatVnd, vouchersApi, linksApi } from '../lib/api';
import { setPageSeo } from '../utils/seo';

const FILTERS = [
  { id: 'available', label: 'Tất cả còn lượt' },
  { id: 'global', label: '🔥 Mã Toàn Sàn' },
  { id: 'brand', label: '🏷️ Mã Thương Hiệu' },
  { id: 'almost_gone', label: '⚡ Sắp hết' },
];

const GOLDEN_SLOTS = [0, 9, 12, 15, 20, 21];

function getLocalCountdownState() {
  const vnMs = Date.now() + 7 * 3600 * 1000;
  const vn = new Date(vnMs);
  const h = vn.getUTCHours();
  const m = vn.getUTCMinutes();
  const s = vn.getUTCSeconds();
  const secOfDay = h * 3600 + m * 60 + s;

  let activeSlot = null;
  for (const sh of GOLDEN_SLOTS) {
    if (h === sh && m < 25) {
      activeSlot = `${String(sh).padStart(2, '0')}:00`;
      break;
    }
  }

  let nextHour = GOLDEN_SLOTS.find((sh) => sh * 3600 > secOfDay);
  let remain = 0;
  if (nextHour !== undefined) {
    remain = nextHour * 3600 - secOfDay;
  } else {
    nextHour = 0;
    remain = 24 * 3600 - secOfDay;
  }

  const hh = String(Math.floor(remain / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remain % 3600) / 60)).padStart(2, '0');
  const ss = String(remain % 60).padStart(2, '0');

  return {
    activeSlot,
    nextSlotLabel: `${String(nextHour).padStart(2, '0')}:00`,
    countdownText: `${hh}:${mm}:${ss}`,
  };
}

function isAvailable(voucher) {
  return voucher.available === true || ['available', 'almost_gone'].includes(voucher.status);
}

function statusInfo(status) {
  if (status === 'almost_gone') return { label: 'Sắp hết lượt', className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200' };
  if (status === 'fully_used') return { label: 'Đã hết lượt', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  if (status === 'expired') return { label: 'Đã hết hạn', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  if (status === 'upcoming') return { label: 'Sắp mở', className: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-200' };
  return { label: 'Còn lượt', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200' };
}

function formatUpdatedAt(value) {
  const date = new Date(value || '');
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Không thể sao chép');
}

function getVoucherBadge(voucher) {
  const upper = String(voucher?.code || '').toUpperCase();
  if (upper.startsWith('META')) {
    return { label: 'Meta Partner (FB)', className: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200' };
  }
  if (upper.startsWith('YOUTUBE')) {
    return { label: 'YouTube Partner', className: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200' };
  }
  if (voucher?.voucherScope === 'brand' && voucher?.brandName) {
    return { label: voucher.brandName, className: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200' };
  }
  return { label: 'Toàn Sàn HOT', className: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' };
}

const CAMPAIGN_PALETTES = {
  flame: {
    bgStyle: 'linear-gradient(135deg, #be123c 0%, #ea580c 55%, #d97706 100%)',
    ctaColor: 'text-amber-200',
  },
  emerald: {
    bgStyle: 'linear-gradient(135deg, #065f46 0%, #0d9488 55%, #0284c7 100%)',
    ctaColor: 'text-emerald-100',
  },
  ocean: {
    bgStyle: 'linear-gradient(135deg, #0369a1 0%, #1d4ed8 55%, #3730a3 100%)',
    ctaColor: 'text-sky-100',
  },
  crimson: {
    bgStyle: 'linear-gradient(135deg, #991b1b 0%, #dc2626 55%, #c2410c 100%)',
    ctaColor: 'text-amber-200',
  },
  violet: {
    bgStyle: 'linear-gradient(135deg, #6b21a8 0%, #a21caf 55%, #be185d 100%)',
    ctaColor: 'text-pink-100',
  },
  amber: {
    bgStyle: 'linear-gradient(135deg, #9a3412 0%, #c2410c 55%, #b45309 100%)',
    ctaColor: 'text-amber-100',
  },
};
const PALETTE_KEYS = Object.keys(CAMPAIGN_PALETTES);

function wrapPartnerRedirect(url, code = '') {
  const upper = String(code || '').toUpperCase();
  if (upper.startsWith('META')) {
    return `https://m.facebook.com/flx/warn/?u=${encodeURIComponent(url)}`;
  }
  if (upper.startsWith('YOUTUBE')) {
    return `https://www.youtube.com/redirect?q=${encodeURIComponent(url)}`;
  }
  return url;
}

export default function Vouchers() {
  const { user } = useAuth();
  const [vouchers, setVouchers] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [hotDeals, setHotDeals] = useState([]);
  const [meta, setMeta] = useState(null);
  const [filter, setFilter] = useState('available');
  const [search, setSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [openingCampaignId, setOpeningCampaignId] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [clock, setClock] = useState(getLocalCountdownState);

  useEffect(() => {
    const t = window.setInterval(() => setClock(getLocalCountdownState()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const [voucherData, campaignData] = await Promise.all([
        vouchersApi.list(),
        vouchersApi.campaigns().catch(() => null),
      ]);
      setVouchers(Array.isArray(voucherData.vouchers) ? voucherData.vouchers : []);
      setMeta(voucherData.meta || null);
      if (campaignData?.campaigns) setCampaigns(campaignData.campaigns);
      if (campaignData?.hotDeals) setHotDeals(campaignData.hotDeals);
      setError('');
    } catch (requestError) {
      setError(requestError?.message || 'Không thể tải chương trình khuyến mãi & voucher');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setPageSeo({
      title: 'Chương Trình Khuyến Mãi & Kho Mã Giảm Giá Sộp Pe 12.12 Mới Nhất',
      description: 'Tổng hợp sự kiện khuyến mãi Sộp Pe 12.12, khung giờ vàng săn mã 0h-9h-12h-20h, mã Freeship 0đ và voucher thương hiệu chính hãng kèm hoàn tiền tự động tại CashZone.vn.',
      canonicalUrl: 'https://cashzone.vn/vouchers',
    });
    load();
    const interval = window.setInterval(() => load({ quiet: true }), 90_000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') load({ quiet: true });
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [load]);

  const counts = useMemo(
    () => ({
      available: vouchers.filter(isAvailable).length,
      global: vouchers.filter((v) => isAvailable(v) && v.voucherScope !== 'brand').length,
      brand: vouchers.filter((v) => isAvailable(v) && v.voucherScope === 'brand').length,
      almost_gone: vouchers.filter((v) => v.status === 'almost_gone').length,
    }),
    [vouchers]
  );

  const visibleVouchers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi-VN');
    return vouchers.filter((voucher) => {
      let matchesFilter = true;
      if (filter === 'available') matchesFilter = isAvailable(voucher);
      else if (filter === 'global') matchesFilter = isAvailable(voucher) && voucher.voucherScope !== 'brand';
      else if (filter === 'brand') matchesFilter = isAvailable(voucher) && voucher.voucherScope === 'brand';
      else if (filter === 'almost_gone') matchesFilter = voucher.status === 'almost_gone';

      if (!matchesFilter) return false;
      if (!query) return true;
      return [voucher.code, voucher.title, voucher.description, voucher.brandName, ...(voucher.additionalInfo || [])]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('vi-VN')
        .includes(query);
    });
  }, [filter, search, vouchers]);

  async function openAffiliateTarget(rawTargetUrl, code = '') {
    const targetUrl = rawTargetUrl || 'https://shopee.vn/';
    if (user) {
      try {
        const res = await linksApi.convert(targetUrl);
        const destination = res?.outboundUrl || res?.finalUrl || res?.shortUrl || res?.affiliateUrl || targetUrl;
        const finalUrl = wrapPartnerRedirect(destination, code);
        window.open(finalUrl, '_blank', 'noopener,noreferrer');
        return;
      } catch {
        // fallback open direct
      }
    }
    const fallbackUrl = wrapPartnerRedirect(targetUrl, code);
    window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
  }

  async function handleOpenCampaign(camp) {
    setOpeningCampaignId(camp.id);
    try {
      await openAffiliateTarget(camp.targetUrl);
    } finally {
      window.setTimeout(() => setOpeningCampaignId(''), 1200);
    }
  }

  async function handleCopy(voucher) {
    try {
      await copyText(voucher.code);
      setCopiedCode(voucher.code);
      window.setTimeout(() => setCopiedCode(''), 1_800);
      await openAffiliateTarget(voucher.targetUrl || voucher.deepLink || 'https://shopee.vn/', voucher.code);
    } catch {
      setError('Trình duyệt không cho phép sao chép tự động. Hãy nhấn giữ vào mã để sao chép.');
    }
  }

  return (
    <main className="min-h-[70vh] bg-[#fffdf9] pb-28 lg:pb-12 dark:bg-slate-950 overflow-x-clip">
      {/* HERO + ĐẾM NGƯỢC KHUNG GIỜ VÀNG SĂN MÃ */}
      <section className="border-b border-[#eadfd0] bg-gradient-to-br from-[#fff5eb] via-white to-[#eefaf2] dark:border-slate-800 dark:from-[#10211a] dark:via-[#0a1510] dark:to-slate-950">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 space-y-6">
          <div className="grid items-center gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-shopee/10 px-3 py-1 text-xs font-black uppercase tracking-[0.12em] text-shopee dark:bg-shopee/20">
                <Icon name="gift" size={14} /> Trung Tâm Sự Kiện Sale 12.12 &amp; Kho Voucher Đa Sàn
              </div>
              <h1 className="mt-3 text-3xl font-black tracking-[-0.04em] text-ink dark:text-white sm:text-4xl lg:text-5xl">
                Chương Trình Khuyến Mãi &amp; Mã Giảm Giá Sộp Pe
              </h1>
              <p className="mt-3 max-w-2xl text-xs sm:text-sm leading-6 text-slate-600 dark:text-slate-300">
                Tự động tổng hợp sự kiện khuyến mãi đang chạy, mã toàn sàn, Freeship 0Đ và hơn 60+ mã thương hiệu chính hãng. Bấm mở là tự gắn link hoàn tiền CashZone!
              </p>
            </div>

            {/* Khung Giờ Vàng Live Countdown Card */}
            <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 p-4 sm:p-5 text-white shadow-xl border border-emerald-500/30">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
                  {clock.activeSlot ? `ĐANG NỔ MÃ ${clock.activeSlot}!` : 'KHUNG GIỜ VÀNG TUNG MÃ'}
                </span>
                <span className="text-[11px] font-bold text-emerald-300">0h · 9h · 12h · 15h · 20h · 21h</span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-300 font-semibold">
                    {clock.activeSlot ? 'Đợt mã đang mở — Vào lưu ngay!' : `Đếm ngược đợt thêm lượt ${clock.nextSlotLabel}:`}
                  </div>
                  <div className="mt-0.5 font-mono text-2xl sm:text-3xl font-black tracking-wider text-amber-300 tabular-nums">
                    {clock.countdownText}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center shrink-0">
                  <div className="rounded-xl bg-white/10 px-3 py-1.5">
                    <div className="text-base sm:text-lg font-black text-emerald-300">{counts.available}</div>
                    <div className="text-[10px] text-slate-300 font-bold">Mã Live</div>
                  </div>
                  <div className="rounded-xl bg-white/10 px-3 py-1.5">
                    <div className="text-base sm:text-lg font-black text-amber-300">{campaigns.length || 6}</div>
                    <div className="text-[10px] text-slate-300 font-bold">Sự kiện</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
        {/* 1. CHƯƠNG TRÌNH KHUYẾN MÃI & SỰ KIỆN SỘP PE ĐANG DIỄN RA */}
        {campaigns.length > 0 && (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-ink dark:text-white flex items-center gap-2">
                  <span>🔥 Sự Kiện &amp; Chương Trình Khuyến Mãi Sộp Pe Đang Chạy</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Bấm vào sự kiện bất kỳ để mở thẳng trang khuyến mãi đã gắn sẵn mã theo dõi hoàn tiền của bạn.
                </p>
              </div>
              <Link
                to="/deals"
                className="inline-flex items-center gap-1 rounded-xl bg-orange-500/10 border border-orange-500/25 px-3 py-1.5 text-xs font-black text-orange-700 dark:text-orange-300 hover:bg-orange-500/20"
              >
                <span>⚡ Xem 40+ Deal 1K Hôm Nay</span>
                <Icon name="arrow" size={14} />
              </Link>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {campaigns.map((camp, idx) => {
                const isBusy = openingCampaignId === camp.id;
                const palette =
                  CAMPAIGN_PALETTES[camp.themeKey] ||
                  CAMPAIGN_PALETTES[PALETTE_KEYS[idx % PALETTE_KEYS.length]];
                return (
                  <button
                    key={camp.id}
                    type="button"
                    onClick={() => handleOpenCampaign(camp)}
                    style={{ backgroundImage: palette.bgStyle }}
                    className="group relative overflow-hidden rounded-2xl p-4 text-left text-white shadow-md ring-1 ring-black/10 dark:ring-white/10 transition hover:-translate-y-0.5 hover:shadow-xl cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/30 backdrop-blur-xs px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-200 border border-white/20">
                        {camp.badge || 'SỰ KIỆN HOT'}
                      </span>
                      <span className="rounded-lg bg-black/25 backdrop-blur-xs px-2 py-0.5 text-[10px] font-black text-white border border-white/15">
                        💰 {camp.commissionLabel || 'Hoàn tiền tự động'}
                      </span>
                    </div>

                    <div className="mt-3 flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-2xl shadow-inner border border-white/15">
                        {camp.icon || '🎁'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-black leading-snug text-white drop-shadow-2xs line-clamp-2">
                          {camp.title}
                        </h3>
                        <p className="mt-1 text-[11px] leading-relaxed text-white/90 line-clamp-2">
                          {camp.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3.5 pt-2.5 border-t border-white/20 flex items-center justify-between text-xs font-black">
                      <span className={palette.ctaColor}>
                        {isBusy ? '⏳ Đang gắn hoàn tiền...' : '⚡ Mở sự kiện & Nhận hoàn tiền'}
                      </span>
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-900 shadow-xs group-hover:translate-x-0.5 transition-transform">
                        →
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. TOP DEAL FLASH SALE 1K / GIẢM SÂU */}
        {hotDeals.length > 0 && (
          <div className="rounded-3xl border border-orange-200/80 bg-gradient-to-r from-orange-50/70 via-white to-amber-50/60 p-4 sm:p-5 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-black uppercase text-white">
                  FLASH DEAL
                </span>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Deal Chớp Nhoáng Đang Mở Bán
                </h3>
              </div>
              <Link to="/deals" className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline">
                Tất cả deal →
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {hotDeals.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => openAffiliateTarget(d.targetUrl)}
                  className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-2 text-left transition hover:border-orange-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-950 cursor-pointer"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                    {d.imageUrl ? (
                      <img src={d.imageUrl} alt={d.title} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl">🛍️</div>
                    )}
                  </div>
                  <div className="mt-2 line-clamp-2 text-[11px] font-bold text-slate-800 dark:text-slate-100 leading-snug">
                    {d.title}
                  </div>
                  <div className="mt-auto pt-1.5 flex items-baseline justify-between gap-1">
                    <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                      {formatVnd(d.dealPrice)}
                    </span>
                    {d.originalPrice > d.dealPrice && (
                      <span className="text-[10px] text-slate-400 line-through truncate">
                        {formatVnd(d.originalPrice)}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 3. CÔNG CỤ DÁN LINK SĂN VOUCHER SẢN PHẨM */}
        <VoucherHunter />

        {/* 4. KHO MÃ GIẢM GIÁ SỘP PE & THƯƠNG HIỆU CHÍNH HÃNG */}
        <div className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1">
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`whitespace-nowrap shrink-0 rounded-full px-3.5 py-2 text-xs sm:text-sm font-black transition cursor-pointer ${
                    filter === item.id
                      ? 'bg-[#10211a] text-white dark:bg-brand-600 shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {item.label} <span className="ml-1 opacity-75">({counts[item.id] ?? 0})</span>
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900 lg:w-72">
                <span className="sr-only">Tìm voucher</span>
                <Icon name="activity" size={16} className="text-slate-400 shrink-0" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm mã, tên Shop hoặc mức giảm..."
                  className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-slate-400"
                />
              </label>
              <button
                type="button"
                onClick={() => load({ quiet: true })}
                disabled={refreshing}
                className="shrink-0 rounded-xl border border-slate-200 bg-white px-3.5 text-xs sm:text-sm font-black text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                {refreshing ? 'Đang tải...' : 'Làm mới'}
              </button>
            </div>
          </div>

          {meta?.fetchedAt && (
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <Icon name="clock" size={14} /> Cập nhật lúc {formatUpdatedAt(meta.fetchedAt)} · Tổng cộng{' '}
              <strong className="text-slate-800 dark:text-slate-200">{counts.available}</strong> mã đang hoạt động
            </p>
          )}

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="h-64 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-900" />
              ))}
            </div>
          ) : error && vouchers.length === 0 ? (
            <div className="rounded-3xl border border-rose-200 bg-rose-50 px-6 py-10 text-center dark:border-rose-900 dark:bg-rose-950/20">
              <p className="font-bold text-rose-700 dark:text-rose-200">{error}</p>
              <button
                type="button"
                onClick={() => load()}
                className="mt-4 rounded-xl bg-rose-700 px-4 py-2 text-sm font-black text-white"
              >
                Thử lại
              </button>
            </div>
          ) : visibleVouchers.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
              <Icon name="gift" size={30} className="mx-auto text-slate-400" />
              <h2 className="mt-3 text-lg font-black text-ink dark:text-white">Chưa có voucher phù hợp bộ lọc</h2>
              <p className="mt-2 text-sm text-slate-500">
                Hãy bấm qua tab &ldquo;Tất cả còn lượt&rdquo; hoặc quay lại vào khung giờ vàng tiếp theo ({clock.nextSlotLabel}).
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleVouchers.map((voucher) => {
                const status = statusInfo(voucher.status);
                const partnerBadge = getVoucherBadge(voucher);
                const canCopy = isAvailable(voucher);
                const usedPercent = Math.min(100, Math.max(0, Number(voucher.usedPercent) || 0));
                return (
                  <article
                    key={voucher.id || voucher.code}
                    className={`flex flex-col overflow-hidden rounded-3xl border bg-white shadow-soft dark:bg-slate-900 ${
                      canCopy ? 'border-[#eadfd0] dark:border-slate-800' : 'border-slate-200 opacity-75 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-200 p-4 sm:p-5 dark:border-slate-700">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-shopee px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                            Sộp Pe
                          </span>
                          {partnerBadge && (
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black truncate max-w-[160px] ${partnerBadge.className}`}>
                              {partnerBadge.label}
                            </span>
                          )}
                          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${status.className}`}>
                            {status.label}
                          </span>
                        </div>
                        <h2 className="mt-2.5 text-base sm:text-lg font-black leading-snug text-ink dark:text-white line-clamp-2">
                          {voucher.title || voucher.discountLabel || voucher.code}
                        </h2>
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#fff0e8] text-shopee dark:bg-shopee/15">
                        <Icon name="gift" size={19} />
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      {voucher.description && (
                        <p className="line-clamp-2 text-xs sm:text-sm leading-5 text-slate-600 dark:text-slate-300">
                          {voucher.description}
                        </p>
                      )}
                      <dl className="mt-3.5 grid grid-cols-2 gap-2.5 text-xs sm:text-sm">
                        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                          <dt className="text-[11px] text-slate-500">Đơn tối thiểu</dt>
                          <dd className="mt-0.5 font-black text-ink dark:text-white">
                            {voucher.minOrder ? formatVnd(voucher.minOrder) : 'Từ 0đ'}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                          <dt className="text-[11px] text-slate-500">Mức ưu đãi</dt>
                          <dd className="mt-0.5 font-black text-shopee">
                            {voucher.maxDiscount ? formatVnd(voucher.maxDiscount) : voucher.discountLabel || 'Theo mã'}
                          </dd>
                        </div>
                      </dl>

                      {(voucher.additionalInfo || []).length > 0 && (
                        <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800 dark:bg-amber-950/25 dark:text-amber-200">
                          {(voucher.additionalInfo || []).map((info) => (
                            <div key={info} className="truncate">• {info}</div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3.5">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-500">
                          <span>Đã dùng</span>
                          <span>{usedPercent}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${usedPercent >= 90 ? 'bg-amber-500' : 'bg-brand-500'}`}
                            style={{ width: `${usedPercent}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canCopy}
                        onClick={() => handleCopy(voucher)}
                        className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-black transition cursor-pointer ${
                          canCopy
                            ? 'bg-[#10211a] text-white hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-500'
                            : 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800'
                        }`}
                      >
                        <Icon name={copiedCode === voucher.code ? 'check' : 'gift'} size={15} />
                        {copiedCode === voucher.code
                          ? 'Đã chép mã & Đang mở Sộp Pe...'
                          : canCopy
                            ? `Chép mã ${voucher.code} & Mở áp dụng`
                            : 'Mã hiện đã hết lượt'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Voucher do sàn và thương hiệu phát hành theo thời gian thực. Hoàn tiền CashZone được cộng thêm tự động khi bạn mở qua nút trên trang này hoặc dán link sản phẩm trước khi thanh toán.
        </p>
      </section>
    </main>
  );
}
