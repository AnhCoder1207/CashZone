import React, { useState, useEffect } from 'react';
import { apiUrl } from '../lib/api';
import { say } from './ui';

export default function AdsDashboardWidget() {
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [campaignCode, setCampaignCode] = useState('');
  const [targetPage, setTargetPage] = useState('home'); // 'home' or 'register'
  const [copyStatus, setCopyStatus] = useState('');

  const loadStats = async () => {
    try {
      setLoading(true);
      const res = await fetch(apiUrl('/api/admin/analytics/ads'), {
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
      });
      const data = await res.json();
      if (data.stats) {
        setStats(data.stats);
      }
    } catch (error) {
      console.error('Failed to load ads stats', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleCopyLink = () => {
    const code = campaignCode.trim();
    if (!code) {
      say('Nhập mã chiến dịch trước khi chép link');
      return;
    }
    const path = targetPage === 'register' ? '/register' : '/';
    const url = `https://cashzone.vn${path}?c=${encodeURIComponent(code)}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopyStatus('Đã copy!');
      setTimeout(() => setCopyStatus(''), 2000);
    })?.catch?.(() => {});
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            Tạo Link Theo Dõi Ads
          </h2>
        </div>
        
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4 items-center">
            <span className="text-sm font-semibold soft">Trang đích:</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="radio" 
                name="targetPage" 
                value="home" 
                checked={targetPage === 'home'} 
                onChange={() => setTargetPage('home')}
                className="w-4 h-4 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-sm text-slate-700 dark:text-slate-200">Trang chủ (cashzone.vn)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="radio" 
                name="targetPage" 
                value="register" 
                checked={targetPage === 'register'} 
                onChange={() => setTargetPage('register')}
                className="w-4 h-4 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-sm text-slate-700 dark:text-slate-200">Trang Đăng ký (cashzone.vn/register)</span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input 
              type="text" 
              value={campaignCode}
              onChange={(e) => setCampaignCode(e.target.value)}
              className="input text-sm flex-1" 
              placeholder="Nhập tên chiến dịch ngắn gọn (vd: fb_thang8, tiktok_livestream)..." 
            />
            <button 
              className="btn-primary !py-2 !px-5 text-sm font-bold whitespace-nowrap flex items-center justify-center gap-2 transition-colors"
              onClick={handleCopyLink}
            >
              {copyStatus ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  {copyStatus}
                </>
              ) : (
                'Copy Link Ads'
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Hiệu Quả Chiến Dịch (Real-time)
          </h2>
          <button onClick={loadStats} className="p-2 text-slate-500 dark:text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors" title="Làm mới">
            <svg xmlns="http://www.w3.org/2000/svg" className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 text-xs font-semibold dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap">Mã Chiến Dịch</th>
                <th className="px-4 py-3 whitespace-nowrap">Lượt Truy Cập</th>
                <th className="px-4 py-3 whitespace-nowrap">Lượt Đăng Ký</th>
                <th className="px-4 py-3 whitespace-nowrap">Tỉ Lệ Chuyển Đổi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading && stats.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    <div className="flex justify-center items-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-brand-500 border-t-transparent animate-spin"></div>
                      Đang tải dữ liệu...
                    </div>
                  </td>
                </tr>
              ) : stats.length > 0 ? (
                stats.map((s, idx) => {
                  const cr = s.clicks > 0 ? ((s.signups / s.clicks) * 100).toFixed(1) : 0;
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                      <td className="px-4 py-3 tabular-nums text-indigo-600 dark:text-indigo-400 font-bold whitespace-nowrap">
                        <span className="bg-indigo-50 dark:bg-indigo-500/10 px-2 py-1 rounded text-xs">{s.code}</span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300">{s.clicks}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-600 dark:text-emerald-400">{s.signups}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold ${cr > 10 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400' : cr > 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
                          {cr}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="4" className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Chưa có dữ liệu chiến dịch nào. Hãy tạo link và chạy Ads ngay!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
