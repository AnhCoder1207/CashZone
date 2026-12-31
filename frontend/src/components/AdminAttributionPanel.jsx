import { useEffect, useState } from 'react';
import { adminApi, formatVnd } from '../lib/api';

const CHANNEL_LABELS = {
  blog_seo: { label: 'Blog SEO (Bài viết)', color: 'bg-emerald-500/15 leaf border-emerald-500/30' },
  organic_search: { label: 'Google / Bing / Cốc Cốc', color: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' },
  paid_ads: { label: 'Quảng cáo (Ads)', color: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  referral: { label: 'Giới thiệu bạn bè (Ref)', color: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  social_community: { label: 'Mạng xã hội (FB/TikTok/Zalo)', color: 'bg-pink-500/15 text-pink-400 border-pink-500/30' },
  direct: { label: 'Truy cập trực tiếp (Direct)', color: 'bg-slate-500/15 text-slate-700 dark:text-slate-200 border-slate-500/30' },
};

export default function AdminAttributionPanel() {
  const [range, setRange] = useState('30d');
  const [attrData, setAttrData] = useState(null);
  const [ledgerData, setLedgerData] = useState(null);
  const [loading, setLoading] = useState(true);

  async function loadAll(selectedRange = range) {
    setLoading(true);
    try {
      const [attrRes, ledgerRes] = await Promise.all([
        adminApi.trafficAttribution(selectedRange).catch(() => null),
        adminApi.ledgerAudit().catch(() => null),
      ]);
      setAttrData(attrRes);
      setLedgerData(ledgerRes);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(range);
  }, [range]);

  const channels = attrData?.channels || [];
  const topBlogPaths = attrData?.topBlogLandingPaths || [];
  const summary = attrData?.summary || {};

  return (
    <div className="space-y-6">
      {/* Header & Range Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border hair bg-white dark:bg-slate-900 p-5">
        <div>
          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>Phân Tích Nguồn Traffic Đa Kênh (Omnichannel Attribution) &amp; Kiểm Toán Sổ Cái</span>
          </h3>
          <p className="text-xs soft mt-0.5">
            Đo lường chính xác User mới, Lượt tạo link và Đơn hàng đến từ Blog SEO, Google Search, Quảng cáo Paid Ads, Referral hay Mạng xã hội.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {[
            { id: 'today', label: 'Hôm nay' },
            { id: '7d', label: '7 ngày' },
            { id: '30d', label: '30 ngày' },
            { id: 'all', label: 'Toàn thời gian' },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                range === r.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-slate-300 text-slate-700 hover:border-brand-500 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="card">
          <div className="text-xs font-bold soft">Khách truy cập (Unique)</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {Number(summary.totalVisitors || 0).toLocaleString('vi-VN')}
          </div>
          <div className="text-xs leaf mt-0.5">Đã lọc chống spam F5 &amp; Bot</div>
        </div>

        <div className="card">
          <div className="text-xs font-bold soft">User Đăng Ký Mới</div>
          <div className="text-2xl font-black leaf mt-1">
            {Number(summary.totalRegistrations || 0).toLocaleString('vi-VN')}
          </div>
          <div className="text-xs soft mt-0.5">Gắn First-Touch &amp; Last-Touch</div>
        </div>

        <div className="card">
          <div className="text-xs font-bold soft">Đơn Hàng Thực Tế</div>
          <div className="text-2xl font-black text-sky-700 dark:text-sky-300 mt-1">
            {Number(summary.totalOrders || 0).toLocaleString('vi-VN')}
          </div>
          <div className="text-xs soft mt-0.5">Đã loại trừ 100% đơn demo</div>
        </div>

        <div className="card">
          <div className="text-xs font-bold soft">GMV Qua Kênh</div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">
            {formatVnd(summary.totalGmv || 0)}
          </div>
          <div className="text-xs soft mt-0.5">Tổng giá trị đơn hàng</div>
        </div>
      </div>

      {/* 6-Channel Funnel Table */}
      <div className="rounded-2xl border hair bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b hair flex items-center justify-between">
          <h4 className="text-sm font-black text-slate-900 dark:text-white">
            Bảng Phễu Chuyển Đổi 6 Kênh (Visitors → Đăng ký → Tạo link → Đơn hàng)
          </h4>
          {loading && <span className="text-xs soft">Đang cập nhật...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
            <thead className="bg-slate-50 dark:bg-slate-100 dark:bg-slate-800/60 text-xs font-bold soft">
              <tr>
                <th className="px-4 py-3">Kênh Tiếp Cận (Channel)</th>
                <th className="px-4 py-3 text-right">Khách (Unique)</th>
                <th className="px-4 py-3 text-right">Lượt Xem</th>
                <th className="px-4 py-3 text-right">User Mới (First-Touch)</th>
                <th className="px-4 py-3 text-right">Lượt Dán Link</th>
                <th className="px-4 py-3 text-right">Số Đơn Hàng</th>
                <th className="px-4 py-3 text-right">GMV</th>
                <th className="px-4 py-3 text-right">Hoàn Tiền</th>
              </tr>
            </thead>
            <tbody className="divided">
              {channels.map((ch) => {
                const meta = CHANNEL_LABELS[ch.channel] || {
                  label: ch.channel,
                  color: 'bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-700',
                };
                return (
                  <tr key={ch.channel} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${meta.color}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
                      {Number(ch.uniqueVisitors || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {Number(ch.totalEvents || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold leaf">
                      {Number(ch.newUsersFirstTouch || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right text-sky-700 dark:text-sky-300 font-semibold">
                      {Number(ch.linksCreated || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-700 dark:text-amber-300">
                      {Number(ch.ordersCount || 0).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatVnd(ch.gmv || 0)}
                    </td>
                    <td className="px-4 py-3 text-right leaf font-bold">
                      {formatVnd(ch.cashback || 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Blog SEO Landing Pages + Wallet Ledger Audit */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border hair bg-white dark:bg-slate-900 p-5">
          <h4 className="text-sm font-black text-slate-900 dark:text-white mb-3">
            Top Bài Viết Blog SEO Kéo Traffic Tự Nhiên
          </h4>
          {topBlogPaths.length === 0 ? (
            <p className="text-xs soft">Chưa có dữ liệu phiên truy cập Blog trong kỳ này.</p>
          ) : (
            <div className="space-y-2">
              {topBlogPaths.map((b, idx) => (
                <div
                  key={b.landing_path || idx}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-100 dark:bg-slate-800/60 px-3.5 py-2 text-xs"
                >
                  <span data-cut className="font-medium text-slate-700 dark:text-slate-200">{b.landing_path}</span>
                  <span className="shrink-0 font-bold leaf">
                    {b.unique_visitors} khách ({b.visits} lượt)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Ledger Integrity Auditor */}
        <div className="rounded-2xl border hair bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Kiểm Toán Toàn Vẹn Sổ Cái Ví (Ledger Auditor)
            </h4>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                ledgerData?.healthy
                  ? 'bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-200 border border-emerald-500/30'
                  : 'bg-amber-50 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-500/30'
              }`}
            >
              {ledgerData?.healthy ? 'Sổ cái khớp 100%' : `${ledgerData?.anomalyCount || 0} cảnh báo đối soát`}
            </span>
          </div>
          <p className="text-xs soft mb-3">
            Đối chiếu tự động số dư khả dụng, số dư tạm giữ (Hold 7 ngày) và các lệnh rút tiền đang xử lý qua PayOS.
          </p>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3">
              <div className="soft">Lệnh rút đang xử lý (In-flight):</div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                {ledgerData?.inFlightPayouts?.length || 0} lệnh
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3">
              <div className="soft">Chênh lệch tạm giữ phát hiện:</div>
              <div className="text-base font-black leaf mt-0.5">
                {ledgerData?.anomalyCount || 0} tài khoản
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
