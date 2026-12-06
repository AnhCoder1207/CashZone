import { useCallback, useEffect, useState, useMemo } from 'react';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { formatVnd, dealsApi, linksApi } from '../lib/api';

const PILL_FILTERS = [
  { id: 'under1k', label: '1K ⚡' },
  { id: 'is9k', label: '9K ⚡' },
  { id: 'is29k', label: '29K ⚡' },
  { id: 'off50', label: 'Từ 50% OFF 🎯' },
  { id: 'off90', label: 'Từ 90% OFF 🎯' },
  { id: 'under90', label: 'Dưới 90% OFF 🎯' },
  { id: 'on50Stock', label: 'Từ 50 SL 📦' },
  { id: 'on100Stock', label: 'Từ 100 SL 📦' },
  { id: 'soldAbove50', label: 'Đã bán trên 50% 🔥' },
  { id: 'soldAbove20', label: 'Đã bán trên 20% 🔥' },
];

const EXCLUDE_FILTERS = [
  { id: 'excludeUnder1k', label: '✖️ 1K' },
  { id: 'excludeIs9k', label: '✖️ 9K' },
  { id: 'excludeIs29k', label: '✖️ 29K' },
];

const TIME_SLOTS = ['02:00', '09:00', '12:00', '15:00', '17:00', '19:00', '21:00'];

const SORT_OPTIONS = [
  { id: 'random', label: '🎲 Ngẫu nhiên' },
  { id: 'discount', label: '💸 Giảm sâu nhất' },
  { id: 'priceAsc', label: '⬆️ Giá tăng dần' },
  { id: 'priceDesc', label: '⬇️ Giá giảm dần' },
  { id: 'time', label: '⏰ Khung giờ' },
  { id: 'soldDesc', label: '📊 Đã bán nhiều nhất' },
];

export default function Deals() {
  const { user } = useAuth();
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [convertingId, setConvertingId] = useState(null);

  // Filter States
  const [selectedPills, setSelectedPills] = useState({});
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('');
  const [selectedShop, setSelectedShop] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('random');
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'fav', 'hidden'

  // Saved Favorites & Hidden list stored in localStorage
  const [favorites, setFavorites] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('cashzone_deals_favs') || '[]'));
    } catch {
      return new Set();
    }
  });

  const [hiddenSet, setHiddenSet] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('cashzone_deals_hidden') || '[]'));
    } catch {
      return new Set();
    }
  });

  // Live Clock State with Milliseconds
  const [clockStr, setClockStr] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('en-US', { hour12: false });
      const ms = String(now.getMilliseconds()).padStart(3, '0');
      setClockStr(`${timeStr}.${ms}`);
    };
    updateClock();
    const interval = setInterval(updateClock, 100);
    return () => clearInterval(interval);
  }, []);

  // Fetch Live Deals from AddLiveTag Feed
  const loadDeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dealsApi.list('shopee');
      setDeals(res.data || []);
    } catch (e) {
      console.error('[Deals Fetch Error]', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  // Unique shops for dropdown
  const uniqueShops = useMemo(() => {
    const map = new Map();
    deals.forEach((d) => {
      if (d.shopId || d.shopName) {
        const id = String(d.shopId || d.shopName);
        const rawName = String(d.shopName || '').trim();
        const name =
          rawName && !/^\d+$/.test(rawName)
            ? rawName
            : `Gian hàng chính hãng #${id.slice(-5)}`;
        if (!map.has(id)) map.set(id, name);
      }
    });
    return Array.from(map.entries()).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  }, [deals]);

  // Save Favorites & Hidden to localStorage
  const toggleFavorite = (dealId) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(dealId)) next.delete(dealId);
      else next.add(dealId);
      localStorage.setItem('cashzone_deals_favs', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const toggleHide = (dealId) => {
    setHiddenSet((prev) => {
      const next = new Set(prev);
      if (next.has(dealId)) next.delete(dealId);
      else next.add(dealId);
      localStorage.setItem('cashzone_deals_hidden', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const resetAllFilters = () => {
    setSelectedPills({});
    setSelectedTimeSlot('');
    setSelectedShop('');
    setSearchQuery('');
    setSortBy('random');
    setFavorites(new Set());
    setHiddenSet(new Set());
    localStorage.removeItem('cashzone_deals_favs');
    localStorage.removeItem('cashzone_deals_hidden');
  };

  const togglePill = (id) => {
    setSelectedPills((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Filter & Sort Logic
  const filteredDeals = useMemo(() => {
    let list = [...deals];

    // Filter by Tab
    if (activeTab === 'fav') {
      list = list.filter((d) => favorites.has(d.id));
    } else if (activeTab === 'hidden') {
      list = list.filter((d) => hiddenSet.has(d.id));
    } else {
      // 'all' tab -> exclude hidden items
      list = list.filter((d) => !hiddenSet.has(d.id));
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (d) =>
          (d.title || '').toLowerCase().includes(q) ||
          (d.timeRaw || '').toLowerCase().includes(q) ||
          (d.shopName || '').toLowerCase().includes(q)
      );
    }

    // Filter by Shop
    if (selectedShop) {
      list = list.filter((d) => String(d.shopId || d.shopName) === selectedShop);
    }

    // Filter by Time Slot
    if (selectedTimeSlot) {
      list = list.filter((d) => (d.timeRaw || d.saleSlot || '').includes(selectedTimeSlot));
    }

    // Filter by Pill Filters
    if (selectedPills.under1k || selectedPills.is9k || selectedPills.is29k) {
      list = list.filter((d) => {
        const p = Number(d.dealPrice || 0);
        let match = false;
        if (selectedPills.under1k && p > 0 && p <= 1000) match = true;
        if (selectedPills.is9k && p === 9000) match = true;
        if (selectedPills.is29k && p === 29000) match = true;
        return match;
      });
    }

    if (selectedPills.excludeUnder1k) list = list.filter((d) => Number(d.dealPrice || 0) > 1000);
    if (selectedPills.excludeIs9k) list = list.filter((d) => Number(d.dealPrice || 0) !== 9000);
    if (selectedPills.excludeIs29k) list = list.filter((d) => Number(d.dealPrice || 0) !== 29000);

    if (selectedPills.off50) list = list.filter((d) => Number(d.percent || 0) >= 50);
    if (selectedPills.off90) list = list.filter((d) => Number(d.percent || 0) >= 90);
    if (selectedPills.under90) list = list.filter((d) => Number(d.percent || 0) < 90);

    if (selectedPills.on50Stock) list = list.filter((d) => Number(d.amount || 0) >= 50);
    if (selectedPills.on100Stock) list = list.filter((d) => Number(d.amount || 0) >= 100);

    if (selectedPills.soldAbove50) {
      list = list.filter((d) => {
        const amt = Number(d.amount || 0);
        const sld = Number(d.sold || 0);
        return amt > 0 && sld / amt >= 0.5;
      });
    }

    if (selectedPills.soldAbove20) {
      list = list.filter((d) => {
        const amt = Number(d.amount || 0);
        const sld = Number(d.sold || 0);
        return amt > 0 && sld / amt >= 0.2;
      });
    }

    // Sort Logic
    if (sortBy === 'discount') {
      list.sort((a, b) => Number(b.percent || 0) - Number(a.percent || 0));
    } else if (sortBy === 'priceAsc') {
      list.sort((a, b) => Number(a.dealPrice || 0) - Number(b.dealPrice || 0));
    } else if (sortBy === 'priceDesc') {
      list.sort((a, b) => Number(b.dealPrice || 0) - Number(a.dealPrice || 0));
    } else if (sortBy === 'time') {
      list.sort((a, b) => String(a.timeRaw || '').localeCompare(String(b.timeRaw || '')));
    } else if (sortBy === 'soldDesc') {
      list.sort((a, b) => Number(b.sold || 0) - Number(a.sold || 0));
    }

    return list;
  }, [deals, activeTab, searchQuery, selectedShop, selectedTimeSlot, selectedPills, sortBy, favorites, hiddenSet]);

  // Pagination for smooth rendering without DOM overload
  const [visibleCount, setVisibleCount] = useState(40);

  useEffect(() => {
    setVisibleCount(40);
  }, [searchQuery, selectedShop, selectedTimeSlot, selectedPills, sortBy, activeTab]);

  const displayedDeals = useMemo(() => {
    return filteredDeals.slice(0, visibleCount);
  }, [filteredDeals, visibleCount]);

  // Handle Buy & Open Affiliate Link Instantly
  const handleBuy = useCallback((deal) => {
    const targetUrl = deal.targetUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank');
    }
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 pb-28 sm:px-6 lg:pb-12 space-y-6">
      {/* Top Navigation Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-5 shadow-md text-slate-900 dark:text-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl animate-pulse">🔥</span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                <span>Flash Sale Deal 1K</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cập nhật tự động sản phẩm giảm giá sâu hàng giờ từ Sộp Pe &amp; Tóp Tóp Sốp.
              </p>
            </div>
          </div>

          {/* Live Millisecond Clock */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm sm:text-base font-black px-3.5 py-1.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 dark:bg-slate-800/90 dark:border-slate-700 dark:text-amber-400 shadow-inner">
              ⏰{clockStr || '00:00:00.000'}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                onClick={loadDeals}
                title="Tải lại dữ liệu"
              >
                🔄️
              </button>
              <button
                type="button"
                className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 dark:bg-rose-600/20 dark:text-rose-400 dark:border-rose-600/30 text-xs font-bold dark:hover:bg-rose-600/30 transition cursor-pointer"
                onClick={resetAllFilters}
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Filter Section */}
        <div className="space-y-3 pt-1 text-xs">
          {/* Bộ lọc chính */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">Bộ lọc:</span>
            <div className="flex flex-wrap gap-1.5">
              {PILL_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => togglePill(f.id)}
                  className={`px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                    selectedPills[f.id]
                      ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/40'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:border-slate-700/60'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Bộ lọc loại trừ */}
          <div className="space-y-1.5">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">Loại trừ:</span>
            <div className="flex flex-wrap gap-1.5">
              {EXCLUDE_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => togglePill(f.id)}
                  className={`px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                    selectedPills[f.id]
                      ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-400/40'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:border-slate-700/60'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lọc theo khung giờ & Shop */}
          <div className="space-y-1.5 pt-1">
            <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[11px]">Lọc theo khung giờ &amp; Shop:</span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5">
                {TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedTimeSlot(selectedTimeSlot === slot ? '' : slot)}
                    className={`px-3 py-1.5 rounded-xl font-bold font-mono transition-all cursor-pointer ${
                      selectedTimeSlot === slot
                        ? 'bg-sky-500 text-slate-950 shadow-md'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:border-slate-700'
                    }`}
                  >
                    ⏰ {slot}
                  </button>
                ))}
              </div>

              {/* Shop Filter Select Dropdown */}
              <select
                className="input !w-auto py-1.5 px-3 text-xs rounded-xl min-w-[200px]"
                value={selectedShop}
                onChange={(e) => setSelectedShop(e.target.value)}
              >
                <option value="">Tất cả Shop ({uniqueShops.length} Shop)</option>
                {uniqueShops.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Toolbar Tìm Kiếm & Sắp Xếp */}
        <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="relative">
            <input
              type="text"
              className="input w-full py-2 text-xs rounded-xl font-semibold"
              placeholder="🔍 Tìm tên sản phẩm bạn cần mua..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div>
            <select
              className="input w-full py-2 px-3 text-xs font-bold rounded-xl"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`pb-2.5 px-4 text-xs font-black transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'all'
                ? 'border-brand-500 text-brand-700 dark:text-brand-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>Tất cả</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-mono">{deals.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fav')}
            className={`pb-2.5 px-4 text-xs font-black transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'fav'
                ? 'border-rose-500 text-rose-600 dark:text-rose-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>❤️ Yêu thích</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-mono">{favorites.size}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('hidden')}
            className={`pb-2.5 px-4 text-xs font-black transition border-b-2 flex items-center gap-2 cursor-pointer ${
              activeTab === 'hidden'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span>👁️ Đã ẩn</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-mono">{hiddenSet.size}</span>
          </button>
        </div>
      </div>

      {/* Main Grid Showcase ProMax */}
      {loading ? (
        <div className="flex min-h-[350px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-3 border-brand-200 border-t-brand-600"></div>
        </div>
      ) : filteredDeals.length > 0 ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
            {displayedDeals.map((deal, idx) => {
              const price = Number(deal.dealPrice || 0);
              const original = Number(deal.originalPrice || 0);
              const discountPct = Number(deal.percent || (original > price ? Math.round(((original - price) / original) * 100) : 0));
              const totalStock = Number(deal.amount || 0);
              const soldCount = Number(deal.sold || 0);
              const soldPct = totalStock > 0 ? Math.min(100, Math.round((soldCount / totalStock) * 100)) : 0;
              const isFav = favorites.has(deal.id);

              return (
                <div
                  key={deal.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-3 shadow-xs hover:shadow-xl transition-all duration-200 hover:-translate-y-1"
                >
                  <div className="space-y-2">
                    {/* Thumbnail Image Container */}
                    <div className="relative aspect-square overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                      <img
                        src={deal.imageUrl || 'https://cf.shopee.vn/file/vn-11134207-7ras8-m3vl6f8xt3n930'}
                        alt={deal.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        loading={idx < 12 ? 'eager' : 'lazy'}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://cf.shopee.vn/file/vn-11134207-7ras8-m3vl6f8xt3n930';
                        }}
                      />

                      {/* Discount Badge */}
                      {discountPct > 0 && (
                        <span className="absolute top-2 left-2 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow-md">
                          -{discountPct}%
                        </span>
                      )}

                      {/* Sale Slot Time Badge */}
                      {(deal.timeRaw || deal.saleSlot) && (
                        <span className="absolute bottom-2 left-2 rounded-lg bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-md font-mono">
                          ⏰ {deal.timeRaw || deal.saleSlot}
                        </span>
                      )}
                    </div>

                    {/* Title & Metadata */}
                    <div className="space-y-1">
                      <h3
                        className="line-clamp-2 text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-snug"
                        title={deal.title}
                      >
                        {deal.title}
                      </h3>

                      {/* Price Showcase */}
                      <div className="flex flex-wrap items-baseline gap-1.5 pt-0.5">
                        <span className="text-sm sm:text-base font-black text-rose-600 dark:text-rose-400 font-mono">
                          {formatVnd(deal.dealPrice)}
                        </span>
                        {original > price && (
                          <span className="text-[11px] font-medium text-slate-400 line-through font-mono">
                            {formatVnd(deal.originalPrice)}
                          </span>
                        )}
                      </div>

                      {/* Stock & Sold Progress Bar */}
                      {totalStock > 0 && (
                        <div className="space-y-1 pt-1">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className="h-full bg-gradient-to-r from-amber-500 to-rose-500 rounded-full transition-all"
                              style={{ width: `${soldPct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                            <span>SL: {totalStock}</span>
                            <span>Đã bán: {soldCount}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3 Nút Hành Động: 🛒 Mua & Hoàn Tiền + ❤️ Yêu Thích + ✖️ Ẩn */}
                  <div className="flex items-center gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 mt-2">
                    <button
                      type="button"
                      onClick={() => handleBuy(deal)}
                      disabled={convertingId === deal.id}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black flex items-center justify-center gap-1 shadow-sm transition active:scale-95 disabled:opacity-50"
                    >
                      {convertingId === deal.id ? (
                        <span className="animate-spin text-xs">🌀</span>
                      ) : (
                        <>
                          <span>🛒 Mua</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(deal.id)}
                      className={`p-2 rounded-xl border text-xs transition ${
                        isFav
                          ? 'bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-950/40 dark:border-rose-800'
                          : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-800 dark:border-slate-700'
                      }`}
                      title="Yêu thích"
                    >
                      {isFav ? '❤️' : '🩶'}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleHide(deal.id)}
                      className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 hover:text-rose-500 dark:bg-slate-800 dark:border-slate-700 text-xs transition"
                      title="Ẩn deal này"
                    >
                      ✖️
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Load More Button */}
          {visibleCount < filteredDeals.length && (
            <div className="flex flex-col items-center gap-2 pt-4">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 40)}
                className="px-8 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-black text-xs shadow-xl transition active:scale-95 border border-slate-700 hover:border-amber-400/50 flex items-center gap-2"
              >
                <span>⚡ Xem Thêm (Đang hiển thị {visibleCount} / {filteredDeals.length} Deal)</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 p-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-200 dark:bg-slate-800 text-slate-400">
            <Icon name="search" size={24} />
          </div>
          <p className="mt-3 text-sm font-bold text-slate-600 dark:text-slate-300">
            Không tìm thấy sản phẩm Flash Sale phù hợp với bộ lọc.
          </p>
          <button
            type="button"
            className="mt-3 btn-secondary py-1.5 px-4 text-xs font-bold"
            onClick={resetAllFilters}
          >
            Đặt lại tất cả bộ lọc
          </button>
        </div>
      )}
    </div>
  );
}
