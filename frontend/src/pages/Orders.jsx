import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import DateRangePicker from '../components/DateRangePicker';
import { useAuth } from '../context/AuthContext';
import { formatVnd, publicApi, walletApi } from '../lib/api';

const PLATFORM_TABS = [
  { id: 'all', label: 'Tất cả', logoUrl: null },
  { id: 'shopee', label: 'Sộp Pe', logoUrl: '/brands/soppe-logo.svg' },
  { id: 'tiktok', label: 'Tóp Tóp', logoUrl: '/brands/tiktok.png' },
  { id: 'partner', label: 'Khác', logoUrl: null },
];

const PARTNER_CHIPS = [
  { id: 'all', label: 'Tất cả', logoUrl: null },
  { id: 'lazada', label: 'Là Zá Đà', logoUrl: '/brands/lazada.png' },
  { id: 'tiki', label: 'Tiki', logoUrl: '/brands/tiki.png' },
  { id: 'vexere', label: 'VeXeRe', logoUrl: '/brands/vexere.png' },
  { id: 'cellphones', label: 'CellphoneS', logoUrl: '/brands/cellphones.png' },
  { id: 'highlands', label: 'Highlands', logoUrl: '/brands/highlands.png' },
  { id: 'traveloka', label: 'Traveloka', logoUrl: '/brands/traveloka.png' },
  { id: 'agoda', label: 'Agoda', logoUrl: '/brands/agoda.png' },
  { id: 'klook', label: 'Klook', logoUrl: '/brands/klook.png' },
];

const STATUS_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'pending', label: 'Chờ duyệt' },
  { id: 'paid', label: 'Đã duyệt' },
  { id: 'issue', label: 'Từ chối' },
];

function groupOf(status) {
  if (status === 'tracking') return 'tracking';
  if (['pending_review', 'pending', 'completed', 'held'].includes(status)) return 'pending';
  if (status === 'paid' || status === 'approved') return 'paid';
  if (status === 'rejected' || status === 'cancelled') return 'issue';
  return 'pending';
}

function resolvePlatformGroup(order) {
  if (order.platformGroup) return order.platformGroup;
  const p = String(order.platform || '').toLowerCase();
  const prov = String(order.provider || '').toLowerCase();
  const src = String(order.source || '').toLowerCase();
  if (p === 'tiktok' || prov === 'riohub' || src.includes('riohub') || src.includes('tiktok')) {
    return 'tiktok';
  }
  if (!p || p === 'shopee' || prov === 'camlink' || prov === 'shopee_direct' || prov === 'addlivetag') {
    return 'shopee';
  }
  return 'partner';
}

function platformName(order) {
  const p = String(order?.platform || '').toLowerCase();
  const map = {
    shopee: 'Sộp Pe',
    tiktok: 'Tóp Tóp Sốp',
    dienmayxanh: 'Điện Máy Xanh',
    thegioididong: 'Thế Giới Di Động',
    fptshop: 'FPT Shop',
    vexere: 'VeXeRe',
    lazada: 'Là Zá Đà',
    tiki: 'Tiki',
    cellphones: 'CellphoneS',
    highlands: 'Highlands',
    thecoffeehouse: 'The Coffee House',
    traveloka: 'Traveloka',
    agoda: 'Agoda',
    klook: 'Klook',
  };
  if (map[p]) return map[p];
  if (order?.platformLabel) {
    return String(order.platformLabel)
      .replace(/TikTok Shop/gi, 'Tóp Tóp Sốp')
      .replace(/Shopee/gi, 'Sộp Pe')
      .replace(/Lazada/gi, 'Là Zá Đà');
  }
  const g = resolvePlatformGroup(order || {});
  if (g === 'tiktok') return 'Tóp Tóp Sốp';
  if (g === 'shopee') return 'Sộp Pe';
  return order?.platform ? String(order.platform).toUpperCase() : 'Đối Tác';
}

function partnerLogoUrl(order) {
  const p = String(order?.platform || '').toLowerCase();
  const logos = {
    shopee: '/brands/soppe-logo.svg',
    tiktok: '/brands/tiktok.png',
    vexere: '/brands/vexere.png',
    lazada: '/brands/lazada.png',
    tiki: '/brands/tiki.png',
    cellphones: '/brands/cellphones.png',
    highlands: '/brands/highlands.png',
    thecoffeehouse: '/brands/thecoffeehouse.png',
    traveloka: '/brands/traveloka.png',
    agoda: '/brands/agoda.png',
    klook: '/brands/klook.png',
  };
  if (logos[p]) return logos[p];
  const g = resolvePlatformGroup(order || {});
  if (g === 'shopee') return '/brands/soppe-logo.svg';
  if (g === 'tiktok') return '/brands/tiktok.png';
  return null;
}

function formatShortDate(raw) {
  if (!raw) return '—';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return '—';
  const d = String(dt.getDate()).padStart(2, '0');
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const y = dt.getFullYear();
  return `${d}/${m}/${y}`;
}

function canDemoComplete(order, demoMode) {
  return (
    demoMode &&
    !order.isVirtualTracking &&
    ['pending', 'pending_review', 'held'].includes(order.status)
  );
}

export default function Orders() {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [platformFilter, setPlatformFilter] = useState('all');
  const [partnerSubFilter, setPartnerSubFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [visibleCount, setVisibleCount] = useState(10);
  const [copiedId, setCopiedId] = useState(null);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [orderData, config] = await Promise.all([
        walletApi.orders(),
        publicApi.config().catch(() => ({ demoMode: false })),
      ]);
      setOrders(orderData.orders || []);
      setDemoMode(Boolean(config.demoMode));
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách đơn hàng.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setVisibleCount(10);
  }, [platformFilter, partnerSubFilter, statusFilter, searchQuery, startDate, endDate]);

  async function complete(id) {
    if (!demoMode) return;
    setBusyId(id);
    setMessage('');
    setError('');
    try {
      const result = await walletApi.completeOrder(id);
      setMessage(`${formatVnd(result.order.cashbackAmount)} đã được cộng vào số dư của bạn.`);
      await load();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function handleBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  }

  function handleCopyCode(code, id) {
    if (!code) return;
    navigator.clipboard?.writeText(String(code)).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  }

  const searchAndDateOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (q) {
        const matchId = String(order.orderId || '').toLowerCase().includes(q);
        const matchName = String(order.productName || '').toLowerCase().includes(q);
        const matchPlatform = platformName(order).toLowerCase().includes(q);
        if (!matchId && !matchName && !matchPlatform) return false;
      }
      if (startDate || endDate) {
        const rawTime = order.purchaseTime || order.createdAt;
        if (!rawTime) return false;
        const dt = new Date(rawTime);
        if (Number.isNaN(dt.getTime())) return false;
        const ymd = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        if (startDate && ymd < startDate) return false;
        if (endDate && ymd > endDate) return false;
      }
      return true;
    });
  }, [orders, searchQuery, startDate, endDate]);

  const platformOrders = useMemo(() => {
    if (platformFilter === 'all') return searchAndDateOrders;
    return searchAndDateOrders.filter((order) => {
      if (resolvePlatformGroup(order) !== platformFilter) return false;
      if (platformFilter === 'partner' && partnerSubFilter !== 'all') {
        return String(order.platform || '').toLowerCase() === partnerSubFilter;
      }
      return true;
    });
  }, [searchAndDateOrders, platformFilter, partnerSubFilter]);

  const stats = useMemo(() => {
    const s = {
      all: platformOrders.length,
      tracking: 0,
      pending: 0,
      paid: 0,
      issue: 0,
      paidCashback: 0,
    };
    for (const o of platformOrders) {
      const g = groupOf(o.status);
      const cb = Number(o.cashbackAmount || 0);
      if (g === 'tracking') {
        s.tracking++;
      } else if (g === 'pending') {
        s.pending++;
      } else if (g === 'paid') {
        s.paid++;
        s.paidCashback += cb;
      } else if (g === 'issue') {
        s.issue++;
      }
    }
    return s;
  }, [platformOrders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return platformOrders;
    return platformOrders.filter((order) => groupOf(order.status) === statusFilter);
  }, [platformOrders, statusFilter]);

  const visibleOrders = useMemo(
    () => filteredOrders.slice(0, visibleCount),
    [filteredOrders, visibleCount]
  );

  const hasExtraFilters = Boolean(startDate || endDate || platformFilter !== 'all');

  return (
    <div className="mx-auto w-full max-w-xl overflow-x-hidden px-4 pt-3.5 pb-16 sm:px-6 space-y-3.5">
      {/* HEADER ĐƠN HÀNG HIỆN ĐẠI — CĂN TRÁI SANG TRỌNG KÈM NÚT QUAY LẠI */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-700 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
            aria-label="Quay lại"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-400 leading-none">
              Theo dõi đối soát
            </div>
            <h1 className="mt-1 truncate text-[17px] sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
              Đơn hàng của bạn
            </h1>
          </div>
        </div>

        <Link
          to="/claim"
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-200/90 bg-emerald-50/90 px-3 py-2 text-xs font-extrabold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 active:scale-95 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          <Icon name="plus" size={13} />
          <span>Báo thiếu đơn</span>
        </Link>
      </header>

      {/* HERO BANNER GỌN GÀNG — CÓ LỀ 2 BÊN, 4 Ô THANH THOÁT */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-800 p-3.5 sm:p-4 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/90">
              TIỀN HOÀN ĐÃ NHẬN
            </div>
            <div className="mt-0.5 text-xl sm:text-2xl font-black tracking-tight tabular-nums truncate">
              {formatVnd(stats.paidCashback)}
            </div>
          </div>

          <Link
            to="/links"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-300 hover:bg-amber-200 px-3 py-2 text-xs font-black text-slate-950 shadow-sm transition active:scale-95"
          >
            <Icon name="link" size={13} />
            <span>Lấy link hoàn tiền</span>
          </Link>
        </div>

        {/* 5 Ô THỐNG KÊ KHỚP 100% TỔNG SỐ */}
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {[
            { id: 'all', label: 'Tất cả', value: stats.all },
            { id: 'tracking', label: 'Chờ lên đơn', value: stats.tracking },
            { id: 'pending', label: 'Chờ duyệt', value: stats.pending },
            { id: 'paid', label: 'Đã duyệt', value: stats.paid },
            { id: 'issue', label: 'Từ chối', value: stats.issue },
          ].map((tile) => {
            const active = statusFilter === tile.id;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => setStatusFilter(tile.id)}
                className={`flex min-w-0 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center transition cursor-pointer border ${
                  active
                    ? 'bg-white/25 border-white/60 text-white shadow-2xs'
                    : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                }`}
              >
                <span className="text-[15px] sm:text-base font-black tabular-nums leading-none">
                  {tile.value}
                </span>
                <span className="mt-1 w-full truncate text-[10px] font-medium text-emerald-50/95">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✅ {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
          ⚠️ {error}
        </div>
      )}

      {/* TÌM KIẾM + LỌC GỌN VỪA KHÍT 100% KHUNG MÀN HÌNH */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" size={16} />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên sản phẩm, mã đơn..."
              className="h-10 w-full rounded-xl border border-slate-200/90 bg-white pl-9 pr-8 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Xóa"
              >
                <Icon name="x" size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilterDrawer((v) => !v)}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
              showFilterDrawer || hasExtraFilters
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200/90 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
            title="Bộ lọc sàn & ngày"
          >
            <Icon name="sliders" size={16} />
          </button>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition disabled:opacity-50 cursor-pointer"
            title="Tìm kiếm / Làm mới"
          >
            <Icon name={loading ? 'refresh' : 'search'} size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* PILLS TRẠNG THÁI ÔM VỪA KHÍT CHỮ (W-FIT), KHÔNG BỊ KÉO PHÌ NGANG */}
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            const count = stats[tab.id] ?? 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex w-fit shrink-0 items-center gap-1 sm:gap-1.5 rounded-full px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold transition cursor-pointer border ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-white text-slate-600 border-slate-200/90 hover:border-emerald-300 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-extrabold tabular-nums ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Khay lọc sàn & ngày (chỉ hiện khi bấm icon sliders) */}
        {showFilterDrawer && (
          <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-2.5">
            <div className="grid grid-cols-4 gap-1.5">
              {PLATFORM_TABS.map((p) => {
                const active = platformFilter === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPlatformFilter(p.id);
                      if (p.id !== 'partner') setPartnerSubFilter('all');
                    }}
                    className={`inline-flex min-w-0 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition cursor-pointer border ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {p.logoUrl && (
                      <img src={p.logoUrl} alt={p.label} className="h-3.5 w-3.5 shrink-0 rounded-xs object-contain" />
                    )}
                    <span className="truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>

            {platformFilter === 'partner' && (
              <div className="flex flex-wrap gap-1.5">
                {PARTNER_CHIPS.map((c) => {
                  const active = partnerSubFilter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setPartnerSubFilter(c.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-bold transition cursor-pointer border ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {c.logoUrl && (
                        <img src={c.logoUrl} alt={c.label} className="h-3 w-3 rounded-xs object-contain" />
                      )}
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
              <DateRangePicker
                startDate={startDate}
                endDate={endDate}
                onChange={({ startDate: s, endDate: e }) => {
                  setStartDate(s);
                  setEndDate(e);
                }}
              />
            </div>
          </div>
        )}
      </section>

      {/* DÒNG ĐẾM ĐƠN GỌN */}
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 px-0.5">
        <span>
          Hiển thị <strong className="text-slate-800 dark:text-slate-100">{visibleOrders.length}</strong> /{' '}
          {filteredOrders.length} đơn
        </span>
        {(searchQuery || hasExtraFilters || statusFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStartDate('');
              setEndDate('');
              setPlatformFilter('all');
              setPartnerSubFilter('all');
              setStatusFilter('all');
            }}
            className="font-bold text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
          >
            Bỏ lọc
          </button>
        )}
      </div>

      {/* DANH SÁCH THẺ ĐƠN HÀNG GỌN GÀNG, VỪA KHÍT, KHÔNG PHÌ */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 animate-pulse"
            >
              <div className="flex gap-3">
                <div className="h-14 w-14 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2.5 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-1 w-full rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-lg dark:bg-emerald-950/50">
            🛍️
          </div>
          <div className="mt-2 text-sm font-black text-slate-900 dark:text-white">
            Chưa có đơn hàng nào ở mục này
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Dán link sản phẩm trước khi mua để tự động theo dõi đơn và nhận hoàn tiền.
          </p>
          <div className="mt-3">
            <Link
              to="/links"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-black text-white shadow-2xs transition"
            >
              <Icon name="link" size={13} />
              <span>Tạo link hoàn tiền</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {visibleOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                demoMode={demoMode}
                busy={busyId === order.id}
                copied={copiedId === order.id}
                onCopy={() => handleCopyCode(order.orderId, order.id)}
                onComplete={complete}
              />
            ))}
          </div>

          {visibleOrders.length < filteredOrders.length && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + 10)}
                className="rounded-xl border border-slate-200 bg-white hover:border-emerald-500 hover:text-emerald-700 px-5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
              >
                Xem thêm ({filteredOrders.length - visibleOrders.length} đơn)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function OrderCard({ order, demoMode, busy, copied, onCopy, onComplete }) {
  const [imgError, setImgError] = useState(false);
  const group = groupOf(order.status);
  const logo = partnerLogoUrl(order);
  const pName = platformName(order);
  const recordedDateLabel = formatShortDate(order.createdAt || order.purchaseTime);
  const purchaseDateLabel = order.purchaseTime ? formatShortDate(order.purchaseTime) : '';
  const dateLabel =
    purchaseDateLabel && purchaseDateLabel !== recordedDateLabel
      ? `Lên: ${recordedDateLabel} · Đặt: ${purchaseDateLabel}`
      : purchaseDateLabel
        ? `Ngày đặt: ${purchaseDateLabel}`
        : recordedDateLabel;

  const progressMeta = (() => {
    if (group === 'tracking') {
      return {
        step: 1,
        barColor: 'bg-orange-500',
        caption: 'Đang chờ sàn ghi nhận đơn',
        pillClass: 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
        dotClass: 'bg-orange-600',
        pillLabel: 'Chưa ghi nhận đơn',
        amountLabel: 'Hoàn dự kiến',
        amountClass: 'text-orange-600 dark:text-orange-400',
      };
    }
    if (group === 'pending') {
      const holdText =
        order.status === 'held' && order.holdUntil
          ? `Đang đối soát · Dự kiến cộng ví ${formatShortDate(order.holdUntil)}`
          : 'Sàn đã ghi nhận · Đang chờ đối soát';
      return {
        step: 2,
        barColor: 'bg-sky-500',
        caption: holdText,
        pillClass: 'bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/50',
        dotClass: 'bg-sky-500',
        pillLabel: order.status === 'held' ? 'Chờ đối soát' : 'Chờ duyệt',
        amountLabel: 'Hoàn dự kiến',
        amountClass: 'text-sky-600 dark:text-sky-400',
      };
    }
    if (group === 'paid') {
      return {
        step: 3,
        barColor: 'bg-emerald-500',
        caption: 'Đã duyệt · Tiền hoàn đã cộng vào ví',
        pillClass: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
        dotClass: 'bg-emerald-600',
        pillLabel: 'Đã duyệt',
        amountLabel: 'Đã nhận',
        amountClass: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    return {
      step: 1,
      barColor: 'bg-rose-500',
      caption: order.adminNote || 'Đơn đã hủy hoặc không đủ điều kiện hoàn tiền',
      pillClass: 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300',
      dotClass: 'bg-rose-600',
      pillLabel: 'Từ chối / Hủy',
      amountLabel: 'Không hoàn',
      amountClass: 'text-slate-400 line-through',
    };
  })();

  const hasValidImage = Boolean(order.productImage && !imgError);

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200/85 bg-white p-3 shadow-2xs transition hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start gap-3">
        {/* THUMBNAIL 56x56 GỌN + BADGE SÀN */}
        <div className="relative h-14 w-14 shrink-0">
          {hasValidImage ? (
            <a
              href={order.productUrl || '#'}
              target={order.productUrl ? '_blank' : undefined}
              rel="noreferrer"
              className="block h-full w-full overflow-hidden rounded-lg border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800"
            >
              <img
                src={order.productImage}
                alt={order.productName || order.orderId}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </a>
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-lg border border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-800">
              {logo ? (
                <img src={logo} alt={pName} className="h-7 w-7 rounded-md object-contain opacity-90" />
              ) : (
                <span className="text-xl">🛍️</span>
              )}
            </div>
          )}

          {logo && (
            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-md bg-white p-0.5 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700">
              <img src={logo} alt={pName} className="h-full w-full rounded-xs object-contain" />
            </span>
          )}
        </div>

        {/* NỘI DUNG GỌN TRONG 1 KHỐI */}
        <div className="min-w-0 flex-1">
          {order.productUrl ? (
            <a
              href={order.productUrl}
              target="_blank"
              rel="noreferrer"
              className="line-clamp-2 text-[13px] sm:text-sm font-bold leading-snug text-slate-900 hover:text-emerald-700 dark:text-white dark:hover:text-emerald-400"
            >
              {order.productName || `Đơn hàng ${pName}`}
            </a>
          ) : (
            <div className="line-clamp-2 text-[13px] sm:text-sm font-bold leading-snug text-slate-900 dark:text-white">
              {order.productName || `Đơn hàng ${pName}`}
            </div>
          )}

          {/* Dòng Sàn · Mã đơn · Ngày (1 dòng gọn, không tràn) */}
          <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
            <span className="shrink-0 font-bold text-slate-800 dark:text-slate-200">{pName}</span>
            <button
              type="button"
              onClick={onCopy}
              className="truncate font-mono text-[11px] text-slate-400 hover:text-emerald-600 cursor-pointer"
              title="Bấm sao chép mã đơn"
            >
              {order.orderId}
              {copied ? ' ✓' : ''}
            </button>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[10.5px] text-slate-400">
              <Icon name="calendar" size={11} />
              <span>{dateLabel}</span>
            </span>
          </div>

          {/* THANH TIẾN TRÌNH 3 ĐOẠN MẢNH GỌN */}
          <div className="mt-2">
            <div className="grid grid-cols-3 gap-1">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-1 rounded-full ${
                    idx <= progressMeta.step
                      ? progressMeta.barColor
                      : 'bg-orange-100/70 dark:bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <div className="mt-1 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {progressMeta.caption}
            </div>
          </div>

          {/* HÀNG DƯỚI CÙNG: NHÃN TRẠNG THÁI (+ NÚT MUA NGAY CHO ĐƠN CHƯA ĐỐI SOÁT) & TIỀN HOÀN */}
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${progressMeta.pillClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${progressMeta.dotClass}`} />
                <span>{progressMeta.pillLabel}</span>
              </span>

              {group === 'tracking' && order.productUrl && (
                <a
                  href={order.productUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-2xs transition active:scale-95"
                >
                  <span>Mua ngay ↗</span>
                </a>
              )}
            </div>

            <div className="text-right shrink-0">
              <div className="text-[10px] font-medium leading-none text-slate-400 dark:text-slate-500">
                {progressMeta.amountLabel}
              </div>
              <div className={`mt-0.5 text-sm sm:text-[15px] font-black tabular-nums leading-none ${progressMeta.amountClass}`}>
                +{formatVnd(Number(order.cashbackAmount || 0))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {canDemoComplete(order, demoMode) && (
        <button
          type="button"
          onClick={() => onComplete(order.id)}
          disabled={busy}
          className="mt-2.5 w-full rounded-lg border border-emerald-200 bg-emerald-50 py-1.5 text-xs font-extrabold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
        >
          {busy ? 'Đang cập nhật...' : 'Hoàn tất đơn dùng thử'}
        </button>
      )}
    </article>
  );
}
