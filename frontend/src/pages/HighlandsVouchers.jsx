import React, { useEffect, useState } from 'react';
import Icon from '../components/Icon';
import { setPageSeo } from '../utils/seo';
import { apiUrl } from '../lib/api';

export default function HighlandsVouchers() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingCodeId, setLoadingCodeId] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [tcVoucher, setTcVoucher] = useState(null);

  useEffect(() => {
    setPageSeo({
      title: 'Voucher Highlands Coffee Mua 2 Tặng 1 & Giảm 50% - Quét Mã QR Tại Quầy',
      description: 'Nhận mã QR Voucher Highlands Coffee độc quyền: Mua 2 Tặng 1, Freeze 39K, Trà Sen Vàng 29K quét mã trực tiếp tại mọi cửa hàng Highlands trên toàn quốc.',
      canonicalUrl: 'https://cashzone.vn/highlands-vouchers',
    });
    fetch(apiUrl('/api/highlands/vouchers'))
      .then((res) => res.json())
      .then((data) => {
        if (data.vouchers) setVouchers(data.vouchers);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleGetCode = async (voucher) => {
    setLoadingCodeId(voucher.id);
    try {
      const res = await fetch(apiUrl('/api/highlands/get-code'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voucherId: voucher.id, code: voucher.code }),
      });
      const data = await res.json();
      if (data && data.affiliateUrl) {
        window.location.href = data.affiliateUrl;
      } else {
        window.location.href = `https://go.isclix.com/deep_link/5873068354112377014/6709203674879803188?url=${encodeURIComponent('https://zalo.me/s/327411629127312067/games/affiliate?pos_code=' + voucher.code)}`;
      }
    } catch (e) {
      window.location.href = `https://go.isclix.com/deep_link/5873068354112377014/6709203674879803188?url=${encodeURIComponent('https://zalo.me/s/327411629127312067/games/affiliate?pos_code=' + voucher.code)}`;
    } finally {
      setLoadingCodeId(null);
    }
  };

  const filterTabs = [
    { id: 'all', label: '⚡ Tất Cả Mã Ưu Đãi' },
    { id: 'tea', label: '🍹 Trà & Freeze' },
    { id: 'coffee', label: '☕ Cà Phê & Phin' },
    { id: 'combo', label: '🍰 Bánh & Combo' },
  ];

  const filteredVouchers = vouchers.filter((v) => {
    const titleLower = v.title.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      titleLower.includes(searchQuery.toLowerCase()) ||
      v.code.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;
    if (activeTab === 'all') return true;
    if (activeTab === 'tea') return titleLower.includes('trà') || titleLower.includes('freeze') || titleLower.includes('matcha');
    if (activeTab === 'coffee') return titleLower.includes('phin') || titleLower.includes('cà phê') || titleLower.includes('bạc xỉu');
    if (activeTab === 'combo') return titleLower.includes('bánh') || titleLower.includes('combo') || titleLower.includes('bill');
    return true;
  });

  return (
    <div className="min-h-screen bg-[#faf6f0] dark:bg-slate-950 text-slate-900 dark:text-white pb-20">
      {/* Top Brand Banner */}
      <div className="bg-gradient-to-r from-[#700000] via-[#8b0000] to-[#5a0000] text-white py-12 px-4 relative overflow-hidden shadow-lg">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 text-center md:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
              <span>☕ Official Highlands Partner</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-amber-50 tracking-tight leading-tight">
              Săn Voucher Highlands Coffee Ngay
            </h1>
            <p className="text-sm sm:text-base text-amber-100/90 max-w-2xl font-medium leading-relaxed">
              Nhận Mã Ưu Đãi Đồ Uống Highlands Coffee Độc Quyền — Mở Mã QR & Mã Vạch Dùng Trực Tiếp Tại Quầy Tất Cả Cửa Hàng Toàn Quốc!
            </p>
          </div>

          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white p-2 shadow-2xl shrink-0 rotate-2 hover:rotate-0 transition-transform">
            <img src="/brands/highlands.png" alt="Highlands Coffee" className="w-full h-full object-cover rounded-2xl" />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 mt-8 space-y-6">
        {/* Search & Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap border shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#8b0000] text-white border-[#8b0000] shadow-md'
                    : 'bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300 border-amber-200/80 dark:border-slate-800 hover:border-[#8b0000]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[260px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 Tìm mã Highlands (Trà, Phin, Freeze...)"
              className="w-full rounded-2xl border border-amber-200 bg-white px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 shadow-xs focus:border-[#8b0000] focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* List of Voucher Cards */}
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-10 h-10 mx-auto border-4 border-[#8b0000] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-bold text-slate-500">Đang nạp kho voucher Highlands mới nhất...</p>
          </div>
        ) : filteredVouchers.length === 0 ? (
          <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-3xl border border-amber-200/60 dark:border-slate-800 space-y-2">
            <div className="text-4xl">☕</div>
            <h3 className="font-extrabold text-base">Không tìm thấy voucher phù hợp</h3>
            <p className="text-xs text-slate-500">Hãy thử tìm kiếm với từ khóa khác</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredVouchers.map((v) => (
              <div
                key={v.id}
                className="group relative overflow-hidden rounded-3xl border border-amber-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-xl overflow-hidden bg-white border border-amber-100 p-0.5 shrink-0">
                        <img src="/brands/highlands.png" alt="Highlands" className="w-full h-full object-cover rounded-lg" />
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#8b0000] dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 rounded-lg">
                        MÃ VOUCHER HIGHLANDS
                      </span>
                    </div>

                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200/60 dark:border-emerald-900/40">
                      ÁP DỤNG QUẦY
                    </span>
                  </div>

                  <h3 className="font-black text-base text-slate-900 dark:text-amber-50 leading-snug group-hover:text-[#8b0000] dark:group-hover:text-amber-300 transition-colors">
                    {v.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                    {v.description.split('\n')[0]}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-amber-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setTcVoucher(v)}
                    className="text-[11px] font-bold text-slate-400 hover:text-[#8b0000] underline cursor-pointer"
                  >
                    Xem điều kiện ℹ️
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGetCode(v)}
                    disabled={loadingCodeId === v.id}
                    className="px-4 py-2.5 rounded-xl bg-[#8b0000] hover:bg-[#a00000] disabled:opacity-50 text-white font-black text-xs shadow-md active:scale-95 transition flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {loadingCodeId === v.id ? (
                      <span className="inline-flex items-center gap-1">
                        <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Đang mở mã...
                      </span>
                    ) : (
                      <>
                        <span>Lấy Mã Ngay</span>
                        <Icon name="arrow-right" size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Terms & Conditions Modal */}
      {tcVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="relative w-full max-w-lg overflow-hidden bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-2xl space-y-4 border border-amber-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-base text-[#8b0000] dark:text-amber-300">
                Điều Kiện Áp Dụng — {tcVoucher.title}
              </h4>
              <button
                type="button"
                onClick={() => setTcVoucher(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center"
              >
                ✕
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto pr-2 text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed font-medium">
              {tcVoucher.description}
            </div>
            <button
              type="button"
              onClick={() => {
                const target = tcVoucher;
                setTcVoucher(null);
                handleGetCode(target);
              }}
              className="w-full py-3 rounded-2xl bg-[#8b0000] text-white font-black text-xs shadow-md"
            >
              Lấy Mã Ngay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
