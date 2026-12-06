import React, { useMemo, useState, useEffect } from 'react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import Icon from './Icon';
import StatusPill from './StatusPill';
import AdminAttributionPanel from './AdminAttributionPanel';
import { formatVnd, blogApi, adminApi } from '../lib/api';

const DATE_RANGES = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: 'last7', label: '7 ngày qua' },
  { id: 'thisMonth', label: 'Tháng này' },
  { id: 'all', label: 'Toàn thời gian' },
  { id: 'custom', label: '📅 Tùy chỉnh' }
];

const BLOG_TIME_RANGES = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'yesterday', label: 'Hôm qua' },
  { id: 'last7', label: '7 ngày (Tuần)' },
  { id: 'thisMonth', label: 'Tháng này' },
  { id: 'all', label: 'Toàn thời gian' },
  { id: 'custom', label: '📅 Tùy chỉnh' }
];

function StatCard({ title, value, subtext, icon, colorClass, bgClass, iconColorClass, trend, trendUp }) {
  return (
    <div className={`relative overflow-hidden rounded-xl bg-white p-3.5 sm:p-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] transition-all hover:shadow-[0_8px_30px_-4px_rgba(0,0,0,0.1)] dark:bg-[#111c18] dark:shadow-none dark:border dark:border-slate-800 w-full min-w-0 max-w-full ${bgClass || ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider dark:text-slate-400 mb-1.5 truncate">{title}</p>
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className={`text-base sm:text-xl lg:text-2xl font-black truncate ${colorClass || 'text-ink dark:text-white'}`}>
              {value}
            </h3>
            {trend && (
              <span className={`text-[10px] sm:text-[11px] font-bold flex items-center px-1.5 py-0.5 rounded-full shrink-0 ${trendUp ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' : (trendUp === false ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400')}`}>
                {trendUp ? <Icon name="arrowUp" size={10} className="mr-0.5" /> : (trendUp === false ? <Icon name="arrowDown" size={10} className="mr-0.5" /> : null)}
                {trend}
              </span>
            )}
          </div>
          {subtext && (
            <p className="mt-1 text-[11px] sm:text-xs font-medium text-slate-400 truncate">
              {subtext}
            </p>
          )}
        </div>
        <div className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg ${iconColorClass || 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}>
          <Icon name={icon} size={18} />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard({
  stats,
  orders,
  withdrawals,
  dateRange,
  onDateRangeChange,
  customStartDate,
  onCustomStartDateChange,
  customEndDate,
  onCustomEndDateChange,
  chartRange,
  onChartRangeChange,
  onTabChange
}) {
  // Blog Analytics dedicated time filter (defaults to 'today')
  const [blogRange, setBlogRange] = useState('today');
  const [blogCustomStart, setBlogCustomStart] = useState('');
  const [blogCustomEnd, setBlogCustomEnd] = useState('');
  const [blogAnalytics, setBlogAnalytics] = useState(null);
  const [blogLoading, setBlogLoading] = useState(false);

  // AutoBlog Integration State
  const [autoblogStatus, setAutoblogStatus] = useState(null);
  const [autoblogSyncModal, setAutoblogSyncModal] = useState(false);
  const [autoblogEnqueueModal, setAutoblogEnqueueModal] = useState(false);
  const [autoblogSyncing, setAutoblogSyncing] = useState(false);
  const [autoblogSyncLimit, setAutoblogSyncLimit] = useState(20);
  const [autoblogForceUpdate, setAutoblogForceUpdate] = useState(false);
  const [autoblogSyncMsg, setAutoblogSyncMsg] = useState('');
  const [crawlKeyword, setCrawlKeyword] = useState('');
  const [crawling, setCrawling] = useState(false);
  const [crawlMsg, setCrawlMsg] = useState('');
  const [autoblogApiKey, setAutoblogApiKey] = useState('');
  const [addingKey, setAddingKey] = useState(false);

  const fetchAutoblogStatus = () => {
    adminApi.autoblogStatus?.()
      .then((res) => setAutoblogStatus(res))
      .catch((err) => setAutoblogStatus({ online: false, error: err.message }));
  };

  useEffect(() => {
    fetchAutoblogStatus();
  }, []);

  const handleAutoBlogAddKey = async () => {
    if (!autoblogApiKey.trim()) return;
    setAddingKey(true);
    setCrawlMsg('Đang kiểm tra và kích hoạt API Key...');
    try {
      const res = await adminApi.autoblogAddKeys({ keys: autoblogApiKey.trim(), label: 'CashZone Admin Key' });
      setCrawlMsg(res.data?.message || res.message || 'Đã lưu và kích hoạt API Key thành công!');
      setAutoblogApiKey('');
      fetchAutoblogStatus();
    } catch (err) {
      setCrawlMsg(`Lỗi: ${err.message}`);
    } finally {
      setAddingKey(false);
    }
  };

  const handleAutoBlogSync = async () => {
    setAutoblogSyncing(true);
    setAutoblogSyncMsg('Đang kéo bài viết từ AutoBlog...');
    try {
      const res = await adminApi.autoblogSync({ limit: Number(autoblogSyncLimit), forceUpdate: autoblogForceUpdate });
      setAutoblogSyncMsg(res.message || 'Đồng bộ hoàn tất!');
      fetchAutoblogStatus();
      blogApi.analytics({ range: blogRange }).then(setBlogAnalytics).catch(() => {});
      setTimeout(() => {
        setAutoblogSyncModal(false);
        setAutoblogSyncMsg('');
      }, 2500);
    } catch (err) {
      setAutoblogSyncMsg(`Lỗi: ${err.message}`);
    } finally {
      setAutoblogSyncing(false);
    }
  };

  const handleAutoBlogEnqueue = async (e) => {
    e?.preventDefault?.();
    if (!crawlKeyword.trim()) return;
    setCrawling(true);
    setCrawlMsg('Đang đưa vào hàng đợi AI...');
    try {
      const res = await adminApi.autoblogEnqueue({ keyword: crawlKeyword.trim() });
      setCrawlMsg(res.data?.message || res.message || 'Đã thêm từ khóa vào hàng đợi thành công!');
      fetchAutoblogStatus();
      setTimeout(() => {
        setAutoblogEnqueueModal(false);
        setCrawlKeyword('');
        setCrawlMsg('');
      }, 2200);
    } catch (err) {
      setCrawlMsg(`Lỗi: ${err.message}`);
    } finally {
      setCrawling(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (blogRange === 'custom' && (!blogCustomStart || !blogCustomEnd)) {
      return;
    }
    setBlogLoading(true);
    blogApi.analytics({
      range: blogRange,
      startDate: blogCustomStart || undefined,
      endDate: blogCustomEnd || undefined,
    })
      .then((res) => {
        if (isMounted) setBlogAnalytics(res);
      })
      .catch((err) => {
        console.warn('[blog analytics error]:', err);
      })
      .finally(() => {
        if (isMounted) setBlogLoading(false);
      });

    return () => { isMounted = false; };
  }, [blogRange, blogCustomStart, blogCustomEnd]);

  const activeBlogData = useMemo(() => {
    if (blogAnalytics) return blogAnalytics;
    const bs = stats?.blogStats || {};
    const pViews = bs.viewsToday || 0;
    const pClicks = bs.clicksToday || 0;
    return {
      totalPosts: bs.totalPosts || 136,
      totalViewsAllTime: bs.viewsAllTime || 0,
      periodViews: pViews,
      periodClicks: pClicks,
      uniqueVisitors: 0,
      ctr: pViews > 0 ? Number(((pClicks / pViews) * 100).toFixed(1)) : 0,
      timeline: [],
      topPosts: bs.topPosts || [],
      topProducts: [],
      trafficSources: [],
      categories: bs.categories || [],
      merchantClicks: [],
      recentClicks: [],
    };
  }, [blogAnalytics, stats]);

  const activeBlogRangeLabel = useMemo(() => {
    const found = BLOG_TIME_RANGES.find((r) => r.id === blogRange);
    if (blogRange === 'custom') {
      return blogCustomStart && blogCustomEnd ? `${blogCustomStart} → ${blogCustomEnd}` : 'Tùy chỉnh';
    }
    return found ? found.label : 'Hôm nay';
  }, [blogRange, blogCustomStart, blogCustomEnd]);

  const recentOrders = useMemo(() => {
    return (stats?.recentPendingOrders || []).map(o => ({
      id: o.id,
      orderId: o.order_id,
      cashbackAmount: o.cashback_est,
      status: o.status,
      userName: o.user_name || o.user_email || 'Unknown',
      userEmail: o.user_email
    }));
  }, [stats]);

  const recentWithdrawals = useMemo(() => {
    return (stats?.recentPendingWithdrawals || []).map(w => ({
      id: w.id,
      amount: w.amount,
      status: w.status,
      userName: w.user_name || w.user_email || 'Unknown',
      method: w.method,
      bankName: w.bank_name
    }));
  }, [stats]);

  const chartData = useMemo(() => {
    if (!stats || !stats.last7) return [];
    let data = stats.last7.map(item => ({
      name: item.d,
      doanhThuShopee: item.cashback || 0,
      doanhThuChuaGhiNhan: 0,
      tienHoanF0: 0,
      hoaHongMLM: 0,
      loiNhuanDaGhiNhan: 0,
      loiNhuanChuaGhiNhan: 0
    }));

    if (data.length === 0) {
      data = [
        { name: 'Đầu kỳ', doanhThuShopee: 0, doanhThuChuaGhiNhan: 0, tienHoanF0: 0, hoaHongMLM: 0, loiNhuanDaGhiNhan: 0, loiNhuanChuaGhiNhan: 0 },
        { name: 'Cuối kỳ', doanhThuShopee: 0, doanhThuChuaGhiNhan: 0, tienHoanF0: 0, hoaHongMLM: 0, loiNhuanDaGhiNhan: 0, loiNhuanChuaGhiNhan: 0 }
      ];
    } else if (data.length === 1) {
      data = [
        { ...data[0], name: data[0].name + ' (Đầu)' },
        { ...data[0], name: data[0].name + ' (Cuối)' }
      ];
    }

    return data;
  }, [stats]);

  const getGrowth = (current, prev) => {
    if (prev === undefined || current === undefined) return {};
    if (prev === 0) {
      if (current > 0) return { trend: '+100%', trendUp: true };
      return {};
    }
    const diff = current - prev;
    const percent = Math.abs((diff / prev) * 100).toFixed(1).replace('.0', '');
    if (diff > 0) return { trend: `+${percent}%`, trendUp: true };
    if (diff < 0) return { trend: `-${percent}%`, trendUp: false };
    return { trend: '0%', trendUp: null };
  };

  if (!stats) return null;

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-ink dark:text-white">Bảng Điều Khiển Tổng Quan</h2>
          <p className="text-sm text-slate-500">Giám sát các chỉ số vận hành và tài chính của CashZone (Đơn hàng thật 100%).</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex bg-white dark:bg-slate-800 rounded-lg p-1 shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto hide-scrollbar">
            {DATE_RANGES.map(r => (
              <button
                key={r.id}
                onClick={() => onDateRangeChange(r.id)}
                className={`whitespace-nowrap px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-md transition-colors ${
                  dateRange === r.id 
                    ? 'bg-shopee text-white shadow-sm' 
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/50'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {dateRange === 'custom' && (
            <div className="flex items-center gap-2 bg-white dark:bg-slate-800 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm text-xs">
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-medium">Từ:</span>
                <input
                  type="date"
                  value={customStartDate || ''}
                  onChange={(e) => onCustomStartDateChange(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-shopee"
                />
              </div>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-medium">Đến:</span>
                <input
                  type="date"
                  value={customEndDate || ''}
                  onChange={(e) => onCustomEndDateChange(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-shopee"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dense Grid of Stats Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        <StatCard 
          title="Tổng Thành Viên" 
          value={stats.users?.toLocaleString('vi-VN') || 0} 
          subtext={stats.newUsersPeriod > 0 ? `+${stats.newUsersPeriod} mới trong kỳ` : 'Toàn hệ thống'}
          icon="users"
          iconColorClass="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
          {...getGrowth(stats.newUsersPeriod ?? stats.users, stats.prevStats?.users)}
        />
        <StatCard 
          title="Tổng Đơn Hàng" 
          value={stats.orders?.toLocaleString('vi-VN') || 0} 
          icon="orders"
          iconColorClass="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
          {...getGrowth(stats.orders, stats.prevStats?.orders)}
        />
        <StatCard 
          title="Doanh Thu GMV" 
          value={formatVnd(stats.gmv)} 
          colorClass="text-emerald-600 dark:text-emerald-400"
          icon="chart"
          iconColorClass="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
          {...getGrowth(stats.gmv, stats.prevStats?.gmv)}
        />
        <StatCard 
          title="Hoa Hồng Ước Tính" 
          value={formatVnd(stats.commissionEst)} 
          subtext={
            stats.commissionEst > 0
              ? `Hoàn User: ${formatVnd(stats.userCashbackEst || 0)} · Lãi: +${formatVnd(stats.platformProfitEst || 0)}`
              : undefined
          }
          colorClass="text-shopee"
          icon="gift"
          iconColorClass="bg-orange-100 text-shopee dark:bg-orange-900/30 dark:text-shopee"
          {...getGrowth(stats.commissionEst, stats.prevStats?.commissionEst)}
        />

        <StatCard 
          title="Tiền Mặt Đã Chi (Paid)" 
          value={formatVnd(stats.paidCashback)} 
          icon="wallet"
          iconColorClass="bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400"
          {...getGrowth(stats.paidCashback, stats.prevStats?.paidCashback)}
        />
        <StatCard 
          title="Đang Đối Soát (Tiền)" 
          value={formatVnd(stats.heldCashback)} 
          subtext={`${stats.held?.toLocaleString('vi-VN') || 0} đơn đang giữ`}
          icon="workflow"
          iconColorClass="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
        />
        <StatCard 
          title="Đơn Chờ Duyệt" 
          value={stats.pendingReview?.toLocaleString('vi-VN') || 0} 
          subtext="Hàng đợi cần xử lý"
          icon="clock"
          iconColorClass="bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
        />
        <StatCard 
          title="Rút Chờ Xử Lý" 
          value={stats.pendingWithdraw?.toLocaleString('vi-VN') || 0} 
          subtext="Lệnh rút đang chờ"
          icon="withdraw"
          iconColorClass="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
        />

        {/* Clicks, Links & Traffic section */}
        <StatCard 
          title={`Lượng Truy Cập Web (${dateRange === 'today' ? 'Hôm nay' : 'Trong kỳ'})`} 
          value={dateRange === 'today' ? (stats.visitsToday?.toLocaleString() || 0) : (stats.visits?.toLocaleString() || 0)} 
          icon="activity"
          colorClass="text-emerald-600 dark:text-emerald-400"
          iconColorClass="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
          {...getGrowth(dateRange === 'today' ? stats.visitsToday : stats.visits, dateRange === 'today' ? undefined : stats.prevStats?.visits)}
        />
        <StatCard 
          title={`Click Affiliate (${dateRange === 'today' ? 'Hôm nay' : 'Trong kỳ'})`} 
          value={dateRange === 'today' ? (stats.clicksToday?.toLocaleString() || 0) : (stats.clicks?.toLocaleString() || 0)} 
          icon="click"
          iconColorClass="bg-sky-100 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400"
          {...getGrowth(dateRange === 'today' ? stats.clicksToday : stats.clicks, dateRange === 'today' ? undefined : stats.prevStats?.clicks)}
        />
        <StatCard 
          title={`Link Mới (${dateRange === 'today' ? 'Hôm nay' : 'Trong kỳ'})`} 
          value={dateRange === 'today' ? (stats.linksToday?.toLocaleString() || 0) : (stats.linksTotal?.toLocaleString() || 0)} 
          icon="link"
          iconColorClass="bg-cyan-100 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400"
          {...getGrowth(dateRange === 'today' ? stats.linksToday : stats.linksTotal, dateRange === 'today' ? undefined : stats.prevStats?.linksTotal)}
        />
      </div>

      {/* Top Traffic Sources Pills */}
      {stats.topTrafficSources && stats.topTrafficSources.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap bg-white dark:bg-[#111c18] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Icon name="activity" size={14} className="text-emerald-500" />
            Nguồn truy cập hàng đầu:
          </span>
          {stats.topTrafficSources.map((src, idx) => (
            <span key={idx} className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg font-semibold text-slate-700 dark:text-slate-300">
              <span className="font-mono text-indigo-600 dark:text-indigo-400">{src.source || 'organic'}</span>:
              <span className="text-emerald-600 dark:text-emerald-400">{src.clicks} lượt</span>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:bg-[#111c18] dark:border dark:border-slate-800">
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Icon name="chart" size={24} className="text-orange-500" />
            <h3 className="text-lg font-bold text-ink dark:text-white">
              Biểu Đồ Tăng Trưởng Doanh Thu & Chi Phí 
            </h3>
          </div>
          <div className="flex bg-slate-50 dark:bg-slate-800 rounded-lg p-1 text-sm border border-slate-200 dark:border-slate-700">
            <button onClick={() => onChartRangeChange?.('today')} className={`px-4 py-1.5 font-medium rounded-md transition-colors ${chartRange === 'today' ? 'bg-white dark:bg-slate-700 text-orange-600 font-bold shadow-sm border border-slate-200 dark:border-slate-600' : 'text-slate-600 dark:text-slate-400 hover:text-ink'}`}>Hôm nay</button>
            <button onClick={() => onChartRangeChange?.('last7')} className={`px-4 py-1.5 font-medium rounded-md transition-colors ${chartRange === 'last7' ? 'bg-white dark:bg-slate-700 text-orange-600 font-bold shadow-sm border border-slate-200 dark:border-slate-600' : 'text-slate-600 dark:text-slate-400 hover:text-ink'}`}>7 ngày</button>
            <button onClick={() => onChartRangeChange?.('last30')} className={`px-4 py-1.5 font-medium rounded-md transition-colors ${chartRange === 'last30' ? 'bg-white dark:bg-slate-700 text-orange-600 font-bold shadow-sm border border-slate-200 dark:border-slate-600' : 'text-slate-600 dark:text-slate-400 hover:text-ink'}`}>30 ngày</button>
            <button onClick={() => onChartRangeChange?.('thisYear')} className={`px-4 py-1.5 font-medium rounded-md transition-colors ${chartRange === 'thisYear' ? 'bg-white dark:bg-slate-700 text-orange-600 font-bold shadow-sm border border-slate-200 dark:border-slate-600' : 'text-slate-600 dark:text-slate-400 hover:text-ink'}`}>1 năm</button>
          </div>
        </div>
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#e2e8f0" dark:stroke="#1e293b" />
              <XAxis 
                dataKey="name" 
                axisLine={{stroke: '#e2e8f0'}} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 12 }} 
                dy={10} 
              />
              <YAxis 
                axisLine={{stroke: '#e2e8f0'}} 
                tickLine={false} 
                tick={{ fill: '#94a3b8', fontSize: 12 }} 
                tickFormatter={(value) => {
                  if (value >= 1000000) return (value / 1000000) + 'tr';
                  if (value >= 1000) return (value / 1000) + 'k';
                  return value;
                }}
                dx={-10}
              />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px -2px rgba(0,0,0,0.1)' }}
                formatter={(value) => formatVnd(value)}
                labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
              />
              <Legend 
                verticalAlign="top" 
                height={60}
                content={(props) => {
                  const { payload } = props;
                  return (
                    <ul className="flex flex-wrap justify-center gap-4 text-[13px] text-slate-500 mb-8">
                      {payload.map((entry, index) => (
                        <li key={`item-${index}`} className="flex items-center gap-1.5">
                          <span className="block w-4 h-4 rounded-full border-[2.5px] bg-white dark:bg-[#111c18]" style={{ borderColor: entry.color }}></span>
                          {entry.value}
                        </li>
                      ))}
                    </ul>
                  );
                }}
              />
              <Line type="monotone" name="Doanh thu hoa hồng Sộp Pe (VNĐ)" dataKey="doanhThuShopee" stroke="#10b981" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6 }} />
              <Line type="monotone" name="Doanh thu chưa ghi nhận (VNĐ)" dataKey="doanhThuChuaGhiNhan" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
              <Line type="monotone" name="Tiền hoàn trả F0 (VNĐ)" dataKey="tienHoanF0" stroke="#ef4444" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
              <Line type="monotone" name="Hoa hồng MLM F1+F2 (VNĐ)" dataKey="hoaHongMLM" stroke="#a855f7" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
              <Line type="monotone" name="Lợi nhuận đã ghi nhận (VNĐ)" dataKey="loiNhuanDaGhiNhan" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
              <Line type="monotone" name="Lợi nhuận chưa ghi nhận (VNĐ)" dataKey="loiNhuanChuaGhiNhan" stroke="#6366f1" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Blog & SEO Traffic Analytics Widget */}
      <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:bg-[#111c18] dark:border dark:border-slate-800">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <Icon name="edit" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-ink dark:text-white flex items-center gap-2">
                Báo Cáo Traffic &amp; Hiệu Quả Blog SEO
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                  {activeBlogData.totalPosts || 136} bài
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Thống kê lượt đọc, tương tác bài viết và lượt click link tiếp thị (Sộp Pe, Agoda, Xe khách...)
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {autoblogStatus?.online ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800" title="Bot AutoBlog đang chạy ngầm trên cổng 3000">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                AutoBlog: Online ({autoblogStatus.data?.stats?.totalPosts || 0} bài MySQL)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                AutoBlog: Offline (Port 3000)
              </span>
            )}

            <button
              onClick={() => setAutoblogSyncModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition shrink-0"
              title="Đồng bộ bài viết từ AutoBlog MySQL sang CashZone Blog"
            >
              <Icon name="refresh" size={13} className={autoblogSyncing ? 'animate-spin' : ''} />
              <span>🤖 Đồng Bộ AutoBlog</span>
            </button>

            <button
              onClick={() => setAutoblogEnqueueModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border dark:border-emerald-800 shadow-sm transition shrink-0"
              title="Gửi từ khóa hoặc URL cào cho AutoBlog AI cào ngầm"
            >
              <Icon name="plus" size={13} />
              <span>➕ Cào Từ Khóa Mới</span>
            </button>

            <button
              onClick={() => onTabChange?.('blog')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 shadow-sm transition shrink-0"
            >
              <Icon name="edit" size={13} />
              <span>Quản lý bài viết</span>
            </button>
          </div>
        </div>

        {/* Dedicated Blog Time Filter */}
        <div className="my-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-xl border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5 max-w-full">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 shrink-0 flex items-center gap-1">
              <Icon name="activity" size={13} className="text-emerald-500" />
              Lọc theo:
            </span>
            {BLOG_TIME_RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setBlogRange(r.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                  blogRange === r.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-ink dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {blogRange === 'custom' && (
            <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs shadow-sm">
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-medium">Từ:</span>
                <input
                  type="date"
                  value={blogCustomStart}
                  onChange={(e) => setBlogCustomStart(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
              <div className="flex items-center gap-1">
                <span className="text-slate-400 font-medium">Đến:</span>
                <input
                  type="date"
                  value={blogCustomEnd}
                  onChange={(e) => setBlogCustomEnd(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-2 py-0.5 text-xs text-slate-700 dark:text-slate-200 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>
          )}

          {blogLoading && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium pr-2">
              <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
              Đang lọc...
            </div>
          )}
        </div>

        {/* Merchant Click Breakdown Badges (if any in period) */}
        {activeBlogData.merchantClicks && activeBlogData.merchantClicks.length > 0 && (
          <div className="mb-4 flex items-center gap-2 flex-wrap bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
            <span className="font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <span>🛒</span> Sàn được click ({activeBlogRangeLabel}):
            </span>
            {activeBlogData.merchantClicks.map((m, idx) => (
              <span key={idx} className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 px-2.5 py-0.5 rounded-md font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shadow-sm">
                <span className="uppercase text-[11px] text-amber-600 font-black">{m.merchant}</span>:
                <span className="text-emerald-600 font-bold">{m.clicks} lượt</span>
              </span>
            ))}
          </div>
        )}

        {/* 5 Quick Stat Cards */}
        <div className="grid gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-5 mb-6">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tổng Bài Viết SEO</p>
            <h4 className="mt-1 text-xl font-black text-emerald-600 dark:text-emerald-400">
              {activeBlogData.totalPosts || 136}
            </h4>
            <span className="text-[10px] text-slate-400">Đã tối ưu chuẩn SEO Mega</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Lượt Đọc ({activeBlogRangeLabel})
            </p>
            <h4 className="mt-1 text-xl font-black text-blue-600 dark:text-blue-400">
              {(activeBlogData.periodViews || 0).toLocaleString('vi-VN')}
            </h4>
            <span className="text-[10px] text-slate-400">
              {activeBlogData.uniqueVisitors ? `${activeBlogData.uniqueVisitors.toLocaleString('vi-VN')} độc giả riêng` : 'Lượt xem theo bộ lọc'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Click Tiếp Thị ({activeBlogRangeLabel})
            </p>
            <h4 className="mt-1 text-xl font-black text-amber-600 dark:text-amber-400">
              {(activeBlogData.periodClicks || 0).toLocaleString('vi-VN')}
            </h4>
            <span className="text-[10px] text-slate-400">Từ box sản phẩm trong bài</span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tỷ Lệ CTR Chuyển Đổi</p>
            <h4 className="mt-1 text-xl font-black text-purple-600 dark:text-purple-400 flex items-center gap-1">
              <span>🎯</span>
              <span>{activeBlogData.ctr || 0}%</span>
            </h4>
            <span className="text-[10px] text-slate-400">
              {activeBlogData.ctr >= 3 ? '🔥 Hiệu quả chuyển đổi cao' : 'Tỷ lệ bấm link mua hàng'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tổng Lượt Đọc All-time</p>
            <h4 className="mt-1 text-xl font-black text-ink dark:text-white">
              {(activeBlogData.totalViewsAllTime || 0).toLocaleString('vi-VN')}
            </h4>
            <span className="text-[10px] text-slate-400">Lượt xem tích lũy toàn bộ bài</span>
          </div>
        </div>

        {/* Mini Timeline Trend Chart */}
        {activeBlogData.timeline && activeBlogData.timeline.length > 0 && (
          <div className="mb-6 rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-900/40">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Icon name="chart" size={14} className="text-emerald-500" />
                Biểu Đồ Xu Hướng Lượt Đọc &amp; Click Tiếp Thị ({activeBlogRangeLabel})
              </h4>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" /> Lượt Đọc
                </span>
                <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" /> Click Mua Hàng
                </span>
              </div>
            </div>
            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activeBlogData.timeline} margin={{ top: 8, right: 10, left: -25, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.12)', fontSize: '12px' }}
                    formatter={(val, name) => [val + ' lượt', name === 'views' ? 'Lượt đọc' : 'Click mua hàng']}
                  />
                  <Area type="monotone" dataKey="views" name="views" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorViews)" />
                  <Area type="monotone" dataKey="clicks" name="clicks" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#colorClicks)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 3 Detailed Columns: Top Posts + Top Products + Categories & Traffic Sources */}
        <div className="grid gap-4 xl:grid-cols-3">
          {/* Cột 1: Top 5 Bài Viết Đọc Nhiều Nhất */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-[#111c18]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>🔥</span> Top Bài Đọc Nhiều Nhất
              </span>
              <span className="text-[11px] text-slate-400 font-normal">
                {activeBlogData.periodViews > 0 ? activeBlogRangeLabel : 'Sắp xếp theo view'}
              </span>
            </h4>
            <div className="space-y-2.5">
              {(activeBlogData.topPosts || []).length > 0 ? (
                activeBlogData.topPosts.slice(0, 5).map((post, idx) => (
                  <div
                    key={post.id || idx}
                    className="flex items-center justify-between gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                        idx === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40' :
                        idx === 1 ? 'bg-slate-200 text-slate-700 dark:bg-slate-700' :
                        idx === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40' :
                        'bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}>
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <a
                          href={`/blog/${post.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-emerald-600 dark:hover:text-emerald-400 truncate block transition"
                          title={post.title}
                        >
                          {post.title}
                        </a>
                        <span className="text-[10px] text-slate-400">
                          {post.category || 'Tin tức'}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {post.period_views > 0 ? `${post.period_views} lượt` : `${(post.total_views || post.views || 0).toLocaleString()} lượt`}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 py-4 text-center">Chưa có dữ liệu bài viết</p>
              )}
            </div>
          </div>

          {/* Cột 2: Top Sản Phẩm / Dịch Vụ Tiếp Thị Được Click */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-[#111c18]">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span>🛒</span> Top Sản Phẩm Được Click
              </span>
              <span className="text-[11px] text-slate-400 font-normal">
                {activeBlogRangeLabel}
              </span>
            </h4>
            <div className="space-y-2.5">
              {(activeBlogData.topProducts || []).length > 0 ? (
                activeBlogData.topProducts.map((prod, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition group"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={prod.product_name}>
                          {prod.product_name}
                        </p>
                        <span className="inline-block uppercase text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 dark:bg-amber-900/30">
                          {prod.merchant || 'Sộp Pe'}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="text-xs font-black text-amber-600 dark:text-amber-400">
                        {prod.clicks} click
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  <p>Chưa có lượt click sản phẩm trong kỳ này</p>
                  <span className="text-[10px] text-slate-400 block mt-1">Khi khách bấm vào box sản phẩm Sộp Pe/Agoda, deal sẽ hiện tại đây</span>
                </div>
              )}
            </div>
          </div>

          {/* Cột 3: Nguồn Độc Giả & Phân Bổ Chuyên Mục */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-[#111c18] space-y-4">
            {/* Nguồn Độc Giả (Traffic Sources) */}
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                <span>🌐</span> Nguồn Độc Giả Truy Cập
              </h4>
              <div className="space-y-1.5">
                {(activeBlogData.trafficSources || []).length > 0 ? (
                  activeBlogData.trafficSources.map((src, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800 last:border-0">
                      <span className="text-slate-600 dark:text-slate-300 font-medium">{src.source}</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{src.count} lượt ({src.percent}%)</span>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-slate-400 py-1">Chưa có dữ liệu nguồn truy cập trong kỳ</p>
                )}
              </div>
            </div>

            {/* Phân Bổ Theo Chuyên Mục */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span>📁</span> Chuyên Mục Nổi Bật
                </span>
                <span className="text-[10px] text-slate-400 font-normal">Tỷ lệ quan tâm</span>
              </h4>
              <div className="space-y-2">
                {(activeBlogData.categories || []).length > 0 ? (
                  activeBlogData.categories.slice(0, 4).map((cat, idx) => {
                    const maxPosts = activeBlogData.totalPosts || 1;
                    const pct = Math.round(((cat.post_count || 0) / maxPosts) * 100);
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[140px]">{cat.category}</span>
                          <span className="text-slate-400 text-[10px]">{cat.post_count} bài ({(cat.total_views || 0).toLocaleString()} views)</span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                            style={{ width: `${Math.max(5, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-400 text-center">Chưa có dữ liệu</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Recent Orders */}
        <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:bg-[#111c18] dark:border dark:border-slate-800">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-black text-ink dark:text-white">Đơn Chờ Xử Lý</h3>
            <button 
              onClick={() => onTabChange('orders')}
              className="text-xs font-bold text-brand-600 hover:underline dark:text-brand-400"
            >
              Xem tất cả
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 rounded-l-lg">User</th>
                  <th className="px-3 py-2">Mã Đơn</th>
                  <th className="px-3 py-2">Tiền Hoàn</th>
                  <th className="px-3 py-2 rounded-r-lg text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentOrders.length > 0 ? (
                  recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/50 transition-colors">
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink dark:text-white">{o.userName}</div>
                        <div className="text-[10px] text-slate-400">{o.userEmail}</div>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{o.orderId}</td>
                      <td className="px-3 py-2 font-bold text-emerald-600">{formatVnd(o.cashbackAmount)}</td>
                      <td className="px-3 py-2 text-right">
                        <StatusPill status={o.status} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="px-3 py-6 text-center text-slate-400">Không có đơn chờ duyệt/đối soát</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Withdrawals */}
        <div className="rounded-2xl bg-white p-5 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.1)] dark:bg-[#111c18] dark:border dark:border-slate-800">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-black text-ink dark:text-white">Lệnh Rút Tiền Mới</h3>
            <button 
              onClick={() => onTabChange('withdraw')}
              className="text-xs font-bold text-brand-600 hover:underline dark:text-brand-400"
            >
              Xử lý rút tiền
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 rounded-l-lg">User</th>
                  <th className="px-3 py-2">Số Tiền</th>
                  <th className="px-3 py-2">Phương thức</th>
                  <th className="px-3 py-2 rounded-r-lg text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentWithdrawals.length > 0 ? (
                  recentWithdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/50 transition-colors">
                      <td className="px-3 py-2">
                         <div className="font-medium text-ink dark:text-white">{w.userName}</div>
                      </td>
                      <td className="px-3 py-2 font-bold text-amber-600">{formatVnd(w.amount)}</td>
                      <td className="px-3 py-2 text-xs text-slate-500 uppercase font-semibold">
                        {w.method === 'bank' ? w.bankName : (w.method === 'store' ? 'Store' : 'MoMo')}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <StatusPill status={w.status} label="Chờ xử lý" />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="px-3 py-6 text-center text-slate-400">Không có lệnh rút tiền nào đang chờ</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal: Đồng Bộ AutoBlog */}
      {autoblogSyncModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111c18] dark:border dark:border-slate-800">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                  <Icon name="refresh" size={18} />
                </div>
                <div>
                  <h4 className="font-black text-ink dark:text-white text-base">Đồng Bộ AutoBlog → CashZone</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Kéo bài viết từ MySQL AutoBlog sang SQLite Blog SEO</p>
                </div>
              </div>
              <button
                onClick={() => setAutoblogSyncModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Trạng thái AutoBlog (Port 3000):</span>
                <span className={`font-bold flex items-center gap-1.5 ${autoblogStatus?.online ? 'text-emerald-600' : 'text-rose-500'}`}>
                  <span className={`w-2 h-2 rounded-full ${autoblogStatus?.online ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                  {autoblogStatus?.online ? `Online (${autoblogStatus?.data?.stats?.totalPosts || 0} bài có sẵn)` : 'Mất kết nối'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Số lượng bài viết cần kéo:
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[10, 20, 50, 100].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setAutoblogSyncLimit(num)}
                      className={`py-2 rounded-xl text-xs font-bold transition border ${
                        autoblogSyncLimit === num
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300'
                      }`}
                    >
                      {num} bài
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
                <input
                  type="checkbox"
                  checked={autoblogForceUpdate}
                  onChange={(e) => setAutoblogForceUpdate(e.target.checked)}
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  <strong>Cập nhật lại bài đã tồn tại (Force Update):</strong> Tự động làm mới nội dung, phân loại danh mục, ảnh bìa và box tiếp thị nếu bài đã có trên web.
                </span>
              </label>

              <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900 text-[11px] text-indigo-900 dark:text-indigo-200 leading-relaxed">
                ✨ <strong>Tự động tối ưu:</strong> Tự sinh URL SEO chuẩn tiếng Việt không dấu, sao chép ảnh bìa vào <code className="px-1 py-0.5 bg-indigo-100 dark:bg-indigo-900 rounded font-mono">public/blog_covers</code> và tự động gắn Box Sộp Pe Mall / Du Lịch Agoda chuyển đổi cao.
              </div>

              {autoblogSyncMsg && (
                <div className={`p-3 rounded-xl text-xs font-bold ${autoblogSyncMsg.startsWith('Lỗi') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                  {autoblogSyncMsg}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAutoblogSyncModal(false)}
                disabled={autoblogSyncing}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleAutoBlogSync}
                disabled={autoblogSyncing || !autoblogStatus?.online}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
              >
                <Icon name="refresh" size={14} className={autoblogSyncing ? 'animate-spin' : ''} />
                <span>{autoblogSyncing ? 'Đang đồng bộ...' : 'Bắt đầu đồng bộ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cào Từ Khóa Mới */}
      {autoblogEnqueueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111c18] dark:border dark:border-slate-800">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                  <Icon name="plus" size={18} />
                </div>
                <div>
                  <h4 className="font-black text-ink dark:text-white text-base">Cào Bài Viết Chuẩn SEO Mới</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Gửi từ khóa cho Worker AutoBlog tự động cào và viết lại bằng AI</p>
                </div>
              </div>
              <button
                onClick={() => setAutoblogEnqueueModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAutoBlogEnqueue} className="py-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Từ khóa SEO hoặc Link bài viết gốc:
                </label>
                <input
                  type="text"
                  required
                  value={crawlKeyword}
                  onChange={(e) => setCrawlKeyword(e.target.value)}
                  placeholder="VD: cách săn voucher shopee live, mua sắm đồ đông, phụ kiện gaming..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-ink dark:text-white text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    🔑 Thêm / Kích hoạt lại Gemini API Key (Tùy chọn):
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Có sẵn AI Proxy dự phòng 24/7
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={autoblogApiKey}
                    onChange={(e) => setAutoblogApiKey(e.target.value)}
                    placeholder="Dán AIzaSy... hoặc AQ... vào đây"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleAutoBlogAddKey}
                    disabled={addingKey || !autoblogApiKey.trim()}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap transition"
                  >
                    {addingKey ? 'Đang lưu...' : 'Lưu Key'}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                <p>🤖 <strong>Quy trình xử lý tự động (Hybrid AI):</strong></p>
                <p>1. Bot <code className="px-1 py-0.5 bg-slate-200 dark:bg-slate-800 rounded font-mono">autoblog-worker</code> nhận từ khóa trực tiếp hoặc cào nguồn bài viết.</p>
                <p>2. Gemini 2.5 Flash (+ Proxy dự phòng tự động khi hết hạn mức) viết bài SEO &gt; 7.000 ký tự.</p>
                <p>3. Lưu vào kho bài viết để bạn bấm &quot;Đồng bộ&quot; lên CashZone bất kỳ lúc nào.</p>
              </div>

              {crawlMsg && (
                <div className={`p-3 rounded-xl text-xs font-bold ${crawlMsg.startsWith('Lỗi') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                  {crawlMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAutoblogEnqueueModal(false)}
                  disabled={crawling}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={crawling || !crawlKeyword.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm"
                >
                  <Icon name="check" size={14} />
                  <span>{crawling ? 'Đang gửi...' : 'Gửi cho Bot cào ngay'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Omnichannel Attribution 6 Channels & Wallet Ledger Auditor */}
      <AdminAttributionPanel />
    </div>
  );
}

