import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from './Icon';
import { linksApi } from '../lib/api';

const MERCHANTS = [
  {
    id: 'shopee',
    name: 'Sộp Pe',
    category: 'ecommerce',
    categoryName: 'Thương mại điện tử',
    logoCdn: '/brands/soppe-logo.svg',
    logoEmoji: '🛍️',
    color: 'from-orange-500 to-amber-600',
    cashback: 'Hoàn tiền đến 25.8% đơn hàng',
    actionText: 'Dán Link Sản Phẩm',
    url: 'https://shopee.vn/',
    badge: 'HOT TOP 1',
    description: 'Mua sắm thời trang, mỹ phẩm, điện tử giá siêu rẻ',
  },
  {
    id: 'tiktok',
    name: 'Tóp Tóp Sốp',
    category: 'ecommerce',
    categoryName: 'Thương mại điện tử',
    logoCdn: '/brands/tiktok.png',
    logoEmoji: '🎵',
    color: 'from-slate-900 via-pink-600 to-cyan-500',
    cashback: 'Hoàn tiền đến 20.0% đơn hàng',
    actionText: 'Dán Link Tóp Tóp',
    url: 'https://www.tiktok.com/',
    badge: 'OFFICIAL API',
    description: 'Chợ mua sắm xu hướng livestream Tóp Tóp',
  },
  {
    id: 'lazada',
    name: 'Là Zá Đà',
    category: 'ecommerce',
    categoryName: 'Thương mại điện tử',
    logoCdn: '/brands/lazada.png',
    logoEmoji: '📦',
    color: 'from-purple-600 to-pink-600',
    cashback: 'Hoàn tiền tới 26.4%',
    actionText: 'Mua trên Là Zá Đà',
    url: 'https://www.lazada.vn/',
    campaignId: '5087153089503673507',
    badge: 'SÀN CHÍNH HÃNG',
    description: 'Là Zá Đà Supersonic voucher giảm sâu hàng tháng',
  },
  {
    id: 'tiki',
    name: 'Tiki',
    category: 'ecommerce',
    categoryName: 'Thương mại điện tử',
    logoCdn: '/brands/tiki.png',
    logoEmoji: '🛒',
    color: 'from-blue-500 to-cyan-600',
    cashback: 'Hoàn tiền tới 15.0%',
    actionText: 'Mua trên Tiki',
    url: 'https://tiki.vn/',
    campaignId: '4348614231480407268',
    badge: 'TỐT & NHANH',
    description: 'Hàng ngàn sách hay, đồ gia dụng & công nghệ giao nhanh 2h',
  },
  {
    id: 'vexere',
    name: 'VeXeRe',
    category: 'travel',
    categoryName: 'Vé xe & Du lịch',
    logoCdn: '/brands/vexere.png',
    logoEmoji: '🚌',
    color: 'from-blue-500 to-indigo-600',
    cashback: 'Hoàn tiền tới 6.36%',
    actionText: 'Đặt vé VeXeRe',
    url: 'https://vexere.com/',
    campaignId: '5222734619328835827',
    badge: 'VÉ XE LỄ TẾT',
    description: 'Đặt vé xe khách, xe giường nằm Limousine toàn quốc',
  },
  {
    id: 'agoda',
    name: 'Agoda',
    category: 'travel',
    categoryName: 'Vé xe & Du lịch',
    logoCdn: '/brands/agoda.png',
    logoEmoji: '🏨',
    color: 'from-blue-600 to-cyan-600',
    cashback: 'Hoàn tiền tới 4.0%',
    actionText: 'Đặt phòng Agoda',
    url: 'https://www.agoda.com/vi-vn/',
    campaignId: '6817930100651517825',
    badge: 'KHÁCH SẠN VIP',
    description: 'Đặt phòng khách sạn & Resort toàn cầu giá tốt nhất',
  },
  {
    id: 'traveloka',
    name: 'Traveloka',
    category: 'travel',
    categoryName: 'Vé xe & Du lịch',
    logoCdn: '/brands/traveloka.png',
    logoEmoji: '✈️',
    color: 'from-sky-500 to-blue-700',
    cashback: 'Hoàn tiền tới 4.5%',
    actionText: 'Đặt chỗ Traveloka',
    url: 'https://www.traveloka.com/vi-vn/',
    campaignId: '6654251588167732819',
    badge: 'MÁY BAY & HOTEL',
    description: 'Vé máy bay, combo du lịch & dịch vụ lữ hành',
  },
  {
    id: 'klook',
    name: 'Klook',
    category: 'travel',
    categoryName: 'Vé xe & Du lịch',
    logoCdn: '/brands/klook.png',
    logoEmoji: '🎡',
    color: 'from-orange-500 to-pink-500',
    cashback: 'Hoàn tiền tới 3.5%',
    actionText: 'Đặt tour Klook',
    url: 'https://www.klook.com/vi/',
    campaignId: '4704521809526929067',
    badge: 'VÉ THAM QUAN',
    description: 'Vé công viên giải trí, SIM 4G du lịch & tour trải nghiệm',
  },
  {
    id: 'highlands',
    name: 'Highlands Coffee',
    category: 'food',
    categoryName: 'Voucher & Ăn uống',
    isVoucherPortal: true,
    logoCdn: '/brands/highlands.png',
    logoEmoji: '☕',
    color: 'from-red-600 to-amber-700',
    cashback: 'Voucher QR Quét Tại Quầy',
    actionText: 'Săn Voucher Highlands',
    url: '/highlands',
    badge: 'KHO MÃ ƯU ĐÃI',
    description: 'Kho Mã Ưu Đãi Đồ Uống Highlands Coffee Độc Quyền — Nhận Mã QR & Mã Vạch Dùng Trực Tiếp Tại Quầy Tất Cả Cửa Hàng Toàn Quốc',
  },
  {
    id: 'thecoffeehouse',
    name: 'The Coffee House',
    category: 'food',
    categoryName: 'Voucher & Ăn uống',
    logoCdn: '/brands/thecoffeehouse.png',
    logoEmoji: '🥤',
    color: 'from-orange-500 to-amber-600',
    cashback: 'Voucher Đồ Uống 1-Click',
    actionText: 'Săn Voucher TCH',
    url: 'https://thecoffeehouse.com/',
    campaignId: '6699917486599106569',
    badge: 'ƯU ĐÃI ĐỒ UỐNG',
    description: 'Mã ưu đãi giảm giá & tặng ly đồ uống The Coffee House',
  },
  {
    id: 'kokomi',
    name: 'KOKOMI Masan',
    category: 'food',
    categoryName: 'Voucher & Ăn uống',
    logoCdn: '/brands/kokomi.png',
    logoEmoji: '🍜',
    color: 'from-red-600 to-rose-700',
    cashback: 'Quay Số & Quà Tặng',
    actionText: 'Săn Quà KOKOMI',
    url: 'https://zalo.me/s/796902638343367480/campaign?page=apps/kokomi_0107',
    campaignId: '7013785652904745954',
    badge: 'ZALO MINI APP',
    description: 'Vòng quay may mắn & voucher quà tặng chính hãng Masan Consumer',
  },
  {
    id: 'cellphones',
    name: 'CellphoneS',
    category: 'tech',
    categoryName: 'Công nghệ',
    logoCdn: '/brands/cellphones.png',
    logoEmoji: '📱',
    color: 'from-rose-600 to-red-700',
    cashback: 'Hoàn tiền tới 3.0%',
    actionText: 'Mua CellphoneS',
    url: 'https://cellphones.com.vn/',
    campaignId: '6259155740535091857',
    badge: 'ĐIỆN THOẠI & LAPTOP',
    description: 'Hệ thống bán lẻ điện thoại, máy tính hàng đầu',
  },
];

export default function MerchantGrid({ onSelectUrl }) {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [recentlyUsed, setRecentlyUsed] = useState([]);
  const [loadingBrandId, setLoadingBrandId] = useState(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('cashzone_recent_merchants');
      if (saved) {
        setRecentlyUsed(JSON.parse(saved));
      }
    } catch (e) {}
  }, []);

  const trackClick = async (item) => {
    try {
      const existing = recentlyUsed.filter((m) => m.id !== item.id);
      const updated = [item, ...existing].slice(0, 4);
      setRecentlyUsed(updated);
      localStorage.setItem('cashzone_recent_merchants', JSON.stringify(updated));
    } catch (e) {}

    // 1. Nếu là Sộp Pe hoặc Tóp Tóp Sốp: Cuộn mượt lên khung dán link sản phẩm
    if (item.id === 'shopee' || item.id === 'tiktok') {
      const targetEl = document.getElementById('tao-link') || document.getElementById('urlInput');
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          const inputEl = targetEl.querySelector('input') || document.querySelector('input[type="text"]');
          if (inputEl) inputEl.focus();
        }, 400);
      }
      return;
    }

    // 2. Nếu là Highlands Coffee: Dẫn thẳng sang Cổng Săn Voucher Highlands (/highlands)
    if (item.id === 'highlands' || item.isVoucherPortal) {
      navigate('/highlands');
      return;
    }

    // 3. Nếu là các thương hiệu SmartLink (Agoda, VeXeRe, Traveloka, Klook, Là Zá Đà, Tiki, CellphoneS):
    // Tạo link hoàn tiền đối soát cho trang chủ thương hiệu và chuyển hướng ngay (tránh bị popup blocker chặn)
    setLoadingBrandId(item.id);
    const publisherId = '5873068354112377014';
    const cid = item.campaignId || '6817930100651517825';
    const guaranteedAffUrl = `https://go.isclix.com/deep_link/${publisherId}/${cid}?url=${encodeURIComponent(item.url)}&utm_source=cashzone&utm_medium=website&utm_campaign=brand_grid`;

    try {
      const res = await linksApi.convert(item.url);
      const targetUrl = res?.shortUrl || res?.affiliateUrl || guaranteedAffUrl;
      window.location.href = targetUrl;
    } catch (e) {
      // Khi chưa login hoặc API lỗi, vẫn mở link có nhúng Publisher ID chính thức 100% không thất thoát traffic!
      window.location.href = guaranteedAffUrl;
    } finally {
      setLoadingBrandId(null);
    }
  };

  const categories = [
    { id: 'all', label: '⚡ Tất cả thương hiệu', icon: 'grid' },
    { id: 'ecommerce', label: '🛍️ Mua Sắm E-Com', icon: 'shopping-bag' },
    { id: 'travel', label: '✈️ Vé Xe & Du Lịch', icon: 'compass' },
    { id: 'food', label: '☕ Voucher & F&B', icon: 'coffee' },
    { id: 'tech', label: '📱 Đồ Công Nghệ', icon: 'smartphone' },
  ];

  const filteredMerchants = MERCHANTS.filter((m) => {
    const matchesCategory = activeCategory === 'all' || m.category === activeCategory;
    const matchesSearch =
      !searchQuery ||
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.categoryName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-4">
      {/* Header & Quick Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            Mạng Lưới Tiếp Thị Liên Kết Độc Lập
          </div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            Danh Mục Nền Tảng Hỗ Trợ Hoàn Tiền
          </h2>
        </div>

        {/* Quick Search */}
        <div className="relative min-w-[220px] sm:min-w-[260px]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Tìm nhanh (Tóp Tóp, Là Zá Đà, Agoda, VeXeRe...)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 placeholder-slate-400 shadow-xs transition focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Horizontal Scroll */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all whitespace-nowrap border shrink-0 ${
              activeCategory === cat.id
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Compact Brand Tiles Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {filteredMerchants.map((item) => {
          const isLoading = loadingBrandId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => trackClick(item)}
              disabled={isLoading}
              className={`group text-left relative flex items-center gap-2.5 p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-98 cursor-pointer ${
                item.id === 'highlands'
                  ? 'bg-gradient-to-r from-red-50 to-amber-50 dark:from-red-950/30 dark:to-amber-950/20 border-red-200 dark:border-red-900/40 hover:border-red-400'
                  : item.id === 'shopee'
                  ? 'bg-gradient-to-r from-orange-50/80 to-amber-50/50 dark:from-orange-950/20 dark:to-slate-900 border-orange-200 dark:border-orange-900/40 hover:border-orange-400'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-emerald-400'
              }`}
            >
              {/* Brand Logo */}
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 flex items-center justify-center p-1 shadow-2xs shrink-0 group-hover:scale-105 transition-transform">
                {item.logoCdn ? (
                  <img
                    src={item.logoCdn}
                    alt={item.name}
                    className={`w-full h-full rounded-lg ${
                      item.id === 'highlands' ? 'object-cover scale-110' : 'object-contain'
                    }`}
                  />
                ) : (
                  <span className="text-xl">{item.logoEmoji}</span>
                )}
              </div>

              {/* Brand Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {item.name}
                  </h3>
                  {item.badge && (
                    <span className={`hidden sm:inline-block text-[9px] font-black px-1.5 py-0.2 rounded-md ${
                      item.id === 'highlands' ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300' :
                      item.id === 'shopee' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300' :
                      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                </div>

                <div className="mt-0.5 flex items-center justify-between gap-1">
                  <span className={`text-[11px] font-black truncate ${
                    item.id === 'highlands' ? 'text-red-600 dark:text-red-400' :
                    item.id === 'shopee' ? 'text-orange-600 dark:text-orange-400' :
                    'text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {item.cashback}
                  </span>
                  {isLoading && (
                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent shrink-0" />
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
