import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, gamificationApi, publicApi, formatVnd } from '../lib/api';
import confetti from 'canvas-confetti';
import UserAvatar from '../components/UserAvatar';
import Icon from '../components/Icon';

// Tối ưu SVG Icons đồng bộ, nhẹ và độc lập
const Gift = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>
);
const Flame = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>
);
const Trophy = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
);
const CheckCircle2 = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>
);
const Sparkles = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/><path d="M19 3v4"/><path d="M21 5h-4"/></svg>
);
const Store = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
);
const Users = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
);
const Calendar = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
);
const ShoppingBag = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
);
const Wallet = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>
);
const Crown = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/></svg>
);
const Medal = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><circle cx="12" cy="15" r="5"/></svg>
);
const ChevronRight = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
);
const Zap = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
);

export default function Rewards() {
  const { user, refresh } = useAuth();
  const [activeTab, setActiveTab] = useState('checkin'); // 'checkin' | 'leaderboard' | 'giftcodes' | 'store'
  const [missionFilter, setMissionFilter] = useState('all'); // 'all' | 'in_progress' | 'pending' | 'completed'
  const [loading, setLoading] = useState(true);
  const [checkinData, setCheckinData] = useState(null);
  const [missions, setMissions] = useState([]);
  const [leaderboard, setLeaderboard] = useState({ topCashback: [], topReferrals: [] });
  const [claimingCheckin, setClaimingCheckin] = useState(false);
  const [claimingMissionId, setClaimingMissionId] = useState(null);
  const [feedback, setFeedback] = useState({ message: '', type: '' });
  
  const [giftcode, setGiftcode] = useState('');
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [storeItems, setStoreItems] = useState([]);
  const [redeemingStore, setRedeemingStore] = useState(null);
  const [selectedMissionForGuide, setSelectedMissionForGuide] = useState(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      const results = await Promise.allSettled([
        api('/gamification/checkin-status'),
        api('/gamification/missions'),
        api('/gamification/leaderboard'),
        publicApi.storeItems(),
        publicApi.config(),
      ]);

      const checkinRes = results[0].status === 'fulfilled' ? results[0].value : null;
      const missionsRes = results[1].status === 'fulfilled' ? results[1].value : null;
      const leaderRes = results[2].status === 'fulfilled' ? results[2].value : null;
      const storeRes = results[3].status === 'fulfilled' ? results[3].value : null;
      const configRes = results[4].status === 'fulfilled' ? results[4].value : null;

      if (checkinRes) setCheckinData(checkinRes);
      if (missionsRes?.missions && Array.isArray(missionsRes.missions)) {
        setMissions(missionsRes.missions);
      }
      if (leaderRes) setLeaderboard(leaderRes);
      setStoreItems(storeRes?.data || []);
      if (configRes?.gamification) {
        if (!checkinRes)
          setCheckinData({
            streakRewards: configRes.gamification.streakRewards,
            enabled: configRes.gamification.checkinEnabled,
          });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCheckin = async () => {
    if (!user) return;
    setClaimingCheckin(true);
    setFeedback({ message: '', type: '' });
    try {
      const res = await api('/gamification/checkin', { method: 'POST' });
      setFeedback({ message: res.message || 'Điểm danh thành công!', type: 'success' });
      if (typeof refresh === 'function') await refresh();
      await fetchData();

      try {
        const confetti = (await import('canvas-confetti')).default;
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#10b981', '#059669', '#f59e0b', '#3b82f6']
        });
      } catch (e) {}
    } catch (e) {
      setFeedback({ 
        message: e.message || 'Điểm danh thất bại. Vui lòng thử lại sau.', 
        type: 'error' 
      });
    } finally {
      setClaimingCheckin(false);
    }
  };

  const handleClaimMission = async (missionId) => {
    if (!user) return;
    setClaimingMissionId(missionId);
    setFeedback({ message: '', type: '' });
    try {
      const isStandalone =
        typeof window !== 'undefined' &&
        (window.matchMedia('(display-mode: standalone)').matches ||
          window.navigator.standalone === true ||
          window.location.search.includes('utm_source=ios_app_profile') ||
          localStorage.getItem('cz_app_installed') === '1' ||
          Boolean(window.Capacitor?.isNativePlatform?.()));

      const res = await api(`/gamification/missions/${missionId}/claim`, {
        method: 'POST',
        body: { isStandalone },
      });
      setFeedback({ message: res.message || 'Nhận thưởng thành công!', type: 'success' });
      if (typeof refresh === 'function') await refresh();
      await fetchData();

      try {
        const confetti = (await import('canvas-confetti')).default;
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.5 },
          colors: ['#10b981', '#fbbf24', '#3b82f6'],
        });
      } catch (e) {}
    } catch (e) {
      setFeedback({ message: e.message || 'Lỗi nhận thưởng nhiệm vụ', type: 'error' });
    } finally {
      setClaimingMissionId(null);
      setTimeout(() => setFeedback({ message: '', type: '' }), 5000);
    }
  };

  const handleRedeemGiftcode = async (e) => {
    e.preventDefault();
    if (!giftcode) return;
    setRedeemingCode(true);
    setFeedback({ message: '', type: '' });
    try {
      const res = await gamificationApi.redeemGiftcode(giftcode);
      setFeedback({ message: res.message || 'Đổi mã thành công!', type: 'success' });
      setGiftcode('');
      if (refresh) refresh();
      
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#10b981', '#3b82f6', '#ec4899']
      });
    } catch (e) {
      setFeedback({ message: e.message || 'Mã không hợp lệ', type: 'error' });
    } finally {
      setRedeemingCode(false);
    }
  };

  const daysOfWeek = ['Ngày 1', 'Ngày 2', 'Ngày 3', 'Ngày 4', 'Ngày 5', 'Ngày 6', 'Ngày 7 (Đại Thưởng)'];
  const streakRewards = checkinData?.streakRewards || [500, 1000, 1500, 2000, 2500, 3000, 10000];

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner - Phong cách chuẩn website */}
      <div className="card relative overflow-hidden !p-6 sm:!p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-2.5">
              <Sparkles className="w-3.5 h-3.5" /> 📅 Điểm Danh Nhận Tiền Mỗi Ngày
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              Điểm Danh Nhận Thưởng & Quà Tặng <span className="text-sm bg-emerald-500 text-white font-black px-2.5 py-0.5 rounded-full uppercase tracking-normal">FREE</span>
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Chỉ 1 chạm mỗi ngày để nhận ngay tiền thưởng miễn phí, duy trì chuỗi Streak 🔥 nhận quà lớn và đổi các phần thưởng giá trị!
            </p>
          </div>

          {user && (
            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 rounded-2xl p-3.5 shadow-sm">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Flame className="w-6 h-6 animate-bounce" />
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Chuỗi điểm danh (Streak)</div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-1">
                  {checkinData?.currentStreak || 0} <span className="text-xs font-normal text-slate-500">ngày liên tiếp 🔥</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tab Navigation - Đồng bộ segmented controls */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setActiveTab('checkin')}
            className={`shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'checkin'
                ? 'bg-emerald-600 text-white shadow-sm font-black ring-2 ring-emerald-500/30'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Gift className="w-4 h-4 text-amber-300" />
            🔥 Điểm Danh
          </button>
          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'leaderboard'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Trophy className="w-4 h-4" />
            Bảng Xếp Hạng
          </button>
          <button
            onClick={() => setActiveTab('giftcodes')}
            className={`shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'giftcodes'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Gift className="w-4 h-4" />
            Mã Thưởng
          </button>
          <button
            onClick={() => setActiveTab('store')}
            className={`shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'store'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800'
            }`}
          >
            <Store className="w-4 h-4" />
            Đổi Quà
          </button>
        </div>
      </div>

      {/* Thông báo kết quả thao tác */}
      {feedback.message && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 transition-all ${
          feedback.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
            : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
        }`}>
          <Sparkles className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-semibold">{feedback.message}</span>
        </div>
      )}

      {/* TAB 1: ĐIỂM DANH 7 NGÀY */}
      {activeTab === 'checkin' && (
        <div className="space-y-6">
          {/* Banner Nhắc Điểm Danh Tự Động Rực Rỡ */}
          {user && !checkinData?.hasCheckedInToday && (
            <div className="rounded-3xl border border-amber-300 dark:border-amber-700/60 bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-teal-500/10 p-5 sm:p-6 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-2xl shadow-md shrink-0">
                  🔔
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    BẠN CHƯA ĐIỂM DANH HÔM NAY!
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-medium">
                    Bấm điểm danh ngay để duy trì chuỗi 7 ngày liên tục và nhận thưởng quà lớn ngày 7!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckin}
                disabled={claimingCheckin}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-sm shadow-xl hover:shadow-2xl transition-all shrink-0"
              >
                {claimingCheckin ? 'Đang xử lý...' : '⚡ BẤM ĐIỂM DANH NGAY 🎉'}
              </button>
            </div>
          )}

          <div className="card space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-brand-600 dark:text-brand-400" />
                  Chuỗi Điểm Danh Nhận Thưởng
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Điểm danh mỗi ngày để nhận quà tăng dần. Ngày thứ 7 nhận thưởng lớn +{formatVnd(streakRewards[6] || 10000)}!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {user ? (
                  <button
                    onClick={handleCheckin}
                    disabled={claimingCheckin || checkinData?.hasCheckedInToday || checkinData?.enabled === false}
                    className={`btn-primary !py-2.5 !px-5 text-sm font-bold flex items-center gap-2 ${
                      checkinData?.hasCheckedInToday
                        ? '!bg-slate-100 !text-slate-500 !border-slate-200 dark:!bg-slate-800 dark:!text-slate-400 dark:!border-slate-700 cursor-not-allowed shadow-none'
                        : ''
                    }`}
                  >
                    {claimingCheckin ? (
                      'Đang xử lý...'
                    ) : checkinData?.hasCheckedInToday ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Đã Điểm Danh Hôm Nay
                      </>
                    ) : checkinData?.enabled === false ? (
                      'Tạm bảo trì'
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" /> Điểm Danh Nhận +{formatVnd(checkinData?.todayReward || streakRewards[0] || 500)}
                      </>
                    )}
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="btn-primary !py-2.5 !px-5 text-sm font-bold"
                  >
                    Đăng Nhập Để Điểm Danh
                  </Link>
                )}
              </div>
            </div>

            {/* Lưới 7 Ngày Chuỗi */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {streakRewards.map((reward, idx) => {
                const dayNum = idx + 1;
                const currentStreak = checkinData?.currentStreak || 0;
                const isPast = dayNum <= (currentStreak % 7 === 0 && currentStreak > 0 ? 7 : (currentStreak % 7)) && checkinData?.hasCheckedInToday;
                const isCurrent = !checkinData?.hasCheckedInToday && (dayNum === (currentStreak % 7) + 1);
                const isBigBonus = dayNum === 7;

                return (
                  <div
                    key={dayNum}
                    className={`relative rounded-2xl p-3.5 flex flex-col items-center justify-between border transition-all text-center ${
                      isPast
                        ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/60'
                        : isCurrent
                        ? 'bg-brand-50/80 border-brand-500 shadow-md ring-2 ring-brand-500/20 dark:bg-brand-950/40 dark:border-brand-500 scale-[1.02]'
                        : 'bg-slate-50/70 border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-800'
                    }`}
                  >
                    {isBigBonus && (
                      <div className="absolute -top-2.5 px-2 py-0.5 rounded-full bg-amber-500 text-[10px] font-black text-white uppercase tracking-wider shadow-sm">
                        Đại Thưởng
                      </div>
                    )}

                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      {daysOfWeek[idx]}
                    </div>

                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center my-1 ${
                      isPast
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : isCurrent
                        ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 animate-pulse'
                        : 'bg-slate-200/80 text-slate-400 dark:bg-slate-700 dark:text-slate-500'
                    }`}>
                      {isPast ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Gift className="w-5 h-5" />
                      )}
                    </div>

                    <div className={`mt-1.5 font-bold text-sm ${
                      isBigBonus
                        ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                        : isPast
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : isCurrent
                        ? 'text-brand-700 dark:text-brand-300'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}>
                      +{formatVnd(reward)}
                    </div>

                    <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                      {isPast ? 'Đã nhận' : isCurrent ? 'Hôm nay' : 'Chưa mở'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quy tắc điểm danh */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card !p-5">
              <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400 flex items-center justify-center mb-3">
                <Flame className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Duy Trì Chuỗi Liên Tục</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Nếu bạn bỏ lỡ 1 ngày không điểm danh, chuỗi sẽ tự động được làm mới về Ngày 1.
              </p>
            </div>

            <div className="card !p-5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 flex items-center justify-center mb-3">
                <Wallet className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Cộng Trực Tiếp Vào Ví</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Tiền thưởng điểm danh được cộng ngay vào số dư khả dụng và có thể rút về ngân hàng.
              </p>
            </div>

            <div className="card !p-5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center mb-3">
                <Trophy className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Vòng Lặp Vô Hạn</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Sau khi hoàn thành ngày 7, bạn sẽ tiếp tục chuỗi mới với mức thưởng tăng dần tương tự.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BẢNG XẾP HẠNG THÁNG HOÀNH TÁ TRÀNG (PRO MAX VIP) */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Status Banner */}
          {leaderboard?.enabled === false && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-base">⏸️</span>
                <span>Tính năng Đua Top & Trao Thưởng Tháng hiện đang ở chế độ Tắt (OFF) từ Admin quản trị.</span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-200 dark:bg-amber-900 text-[10px] font-black uppercase">Chờ duyệt</span>
            </div>
          )}

          {/* Leaderboard Header */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-amber-500/10 via-brand-500/10 to-purple-500/10 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 text-xs font-black uppercase tracking-wider mb-2">
                🏆 Đua Top Tháng {leaderboard?.monthStr || ''}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                Bảng Xếp Hạng Đua Top Theo Tháng
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Top 3 thành viên đứng đầu mỗi tháng sẽ được trao thưởng tiền mặt trực tiếp vào Ví CashZone!
              </p>
            </div>
            <div className="flex gap-2">
              <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-center shadow-sm">
                <div className="text-[10px] font-black text-amber-500 uppercase">🥇 Top 1</div>
                <div className="text-xs font-black text-slate-900 dark:text-white">+100.000đ</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-center shadow-sm">
                <div className="text-[10px] font-black text-slate-400 uppercase">🥈 Top 2</div>
                <div className="text-xs font-black text-slate-900 dark:text-white">+50.000đ</div>
              </div>
              <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-amber-700/40 dark:border-amber-800 text-center shadow-sm">
                <div className="text-[10px] font-black text-amber-700 uppercase">🥉 Top 3</div>
                <div className="text-xs font-black text-slate-900 dark:text-white">+30.000đ</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Top 10 Mua Sắm Hoàn Tiền */}
            <div className="card space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-md">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">Top 10 Mua Sắm Hoàn Tiền</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Thành viên tích luỹ cashback cao nhất tháng</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {!leaderboard?.topCashback || leaderboard.topCashback.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-sm font-bold">Chưa có dữ liệu bảng xếp hạng tháng này</div>
                ) : (
                  leaderboard.topCashback.map((item, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
                          isTop1
                            ? 'bg-gradient-to-r from-amber-500/15 via-amber-50/70 to-white dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 border-amber-400 shadow-md ring-2 ring-amber-400/40'
                            : isTop2
                            ? 'bg-gradient-to-r from-slate-100/80 to-white dark:from-slate-800/60 dark:to-slate-900 border-slate-300 shadow-sm'
                            : isTop3
                            ? 'bg-gradient-to-r from-amber-700/10 to-white dark:from-amber-950/20 dark:to-slate-900 border-amber-600/50 shadow-sm'
                            : 'bg-white border-slate-200/80 dark:bg-slate-900/60 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {/* Viền Avatar Hoàng Gia Hoành Tá Tràng */}
                          <div className="relative shrink-0">
                            <UserAvatar user={{ name: item.name, avatarUrl: item.avatarUrl }} size="md" showBadge={false} />
                            
                            {/* Crown / Badge đính kèm góc avatar */}
                            <div className={`absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shadow-md ${
                              isTop1 ? 'bg-amber-400 text-slate-950 ring-2 ring-white' :
                              isTop2 ? 'bg-slate-300 text-slate-950 ring-2 ring-white' :
                              isTop3 ? 'bg-amber-700 text-white ring-2 ring-white' :
                              'bg-slate-900 text-white text-[10px]'
                            }`}>
                              {isTop1 ? '👑' : isTop2 ? '🥈' : isTop3 ? '🥉' : item.rank}
                            </div>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                                {item.name}
                              </span>
                              {item.rankReward > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-black shadow-2xs">
                                  +{formatVnd(item.rankReward)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-bold mt-0.5">
                              {idx === 0 ? (
                                <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                  👑 Đại Cao Thủ Hoàn Tiền
                                </span>
                              ) : idx === 1 ? (
                                <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                  ⚡ Chiến Thần Mua Sắm
                                </span>
                              ) : idx === 2 ? (
                                <span className="text-amber-700 dark:text-amber-500 flex items-center gap-1">
                                  🔥 Bậc Thầy Săn Deal
                                </span>
                              ) : idx < 5 ? (
                                <span className="text-sky-600 dark:text-sky-400 font-semibold">💎 Thần Tài Mua Sắm</span>
                              ) : (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">✨ Tín Đồ Săn Hoàn Tiền</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-black text-sm sm:text-base text-emerald-600 dark:text-emerald-400">
                            {formatVnd(item.totalCashback)}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400">Hoàn tiền tháng này</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Top 10 Đại Sứ Lan Toả */}
            <div className="card space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md">
                  <Medal className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">Top 10 Đại Sứ Lan Toả</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Thành viên mời bạn bè nhiều nhất tháng</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {!leaderboard?.topReferrals || leaderboard.topReferrals.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-sm font-bold">Chưa có dữ liệu bảng xếp hạng tháng này</div>
                ) : (
                  leaderboard.topReferrals.map((item, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-2xl border flex items-center justify-between transition-all ${
                          isTop1
                            ? 'bg-gradient-to-r from-brand-500/15 via-brand-50/70 to-white dark:from-brand-950/40 dark:via-slate-900 dark:to-slate-900 border-brand-400 shadow-md ring-2 ring-brand-400/40'
                            : isTop2
                            ? 'bg-gradient-to-r from-slate-100/80 to-white dark:from-slate-800/60 dark:to-slate-900 border-slate-300 shadow-sm'
                            : isTop3
                            ? 'bg-gradient-to-r from-amber-700/10 to-white dark:from-amber-950/20 dark:to-slate-900 border-amber-600/50 shadow-sm'
                            : 'bg-white border-slate-200/80 dark:bg-slate-900/60 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {/* Viền Avatar Hoàng Gia Hoành Tá Tràng */}
                          <div className="relative shrink-0">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-sm text-white overflow-hidden transition-all ${
                              isTop1
                                ? 'ring-4 ring-brand-400 bg-gradient-to-br from-brand-400 to-brand-600 shadow-[0_0_18px_rgba(16,185,129,0.6)]'
                                : isTop2
                                ? 'ring-4 ring-slate-300 bg-gradient-to-br from-slate-400 to-slate-600 shadow-[0_0_12px_rgba(203,213,225,0.5)]'
                                : isTop3
                                ? 'ring-4 ring-amber-700 bg-gradient-to-br from-amber-600 to-amber-800 shadow-[0_0_10px_rgba(180,83,9,0.4)]'
                                : 'ring-2 ring-slate-200 dark:ring-slate-700 bg-slate-700'
                            }`}>
                              {item.avatarUrl ? (
                                <img src={item.avatarUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span>{(item.name || 'U').charAt(0).toUpperCase()}</span>
                              )}
                            </div>

                            {/* Crown / Badge đính kèm góc avatar */}
                            <div className={`absolute -top-2 -right-2 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shadow-md ${
                              isTop1 ? 'bg-amber-400 text-slate-950 ring-2 ring-white' :
                              isTop2 ? 'bg-slate-300 text-slate-950 ring-2 ring-white' :
                              isTop3 ? 'bg-amber-700 text-white ring-2 ring-white' :
                              'bg-slate-900 text-white text-[10px]'
                            }`}>
                              {isTop1 ? '👑' : isTop2 ? '🥈' : isTop3 ? '🥉' : item.rank}
                            </div>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                                {item.name}
                              </span>
                              {item.rankReward > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-black shadow-2xs">
                                  +{formatVnd(item.rankReward)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-bold mt-0.5">
                              {idx === 0 ? (
                                <span className="text-brand-600 dark:text-brand-400 flex items-center gap-1">
                                  👑 Vua Lan Toả #1
                                </span>
                              ) : idx === 1 ? (
                                <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                  🚀 Siêu Kết Nối CashZone
                                </span>
                              ) : idx === 2 ? (
                                <span className="text-amber-700 dark:text-amber-500 flex items-center gap-1">
                                  ⭐ Đại Sứ Kim Cương
                                </span>
                              ) : idx < 5 ? (
                                <span className="text-amber-600 dark:text-amber-400 font-semibold">🌟 Đại Sứ Vàng</span>
                              ) : (
                                <span className="text-sky-600 dark:text-sky-400 font-semibold">🤝 Đại Sứ Thân Thiết</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-black text-sm sm:text-base text-brand-600 dark:text-brand-400">
                            {item.totalReferrals} <span className="text-xs font-normal text-slate-400">bạn</span>
                          </div>
                          <div className="text-[10px] font-bold text-slate-400">Giới thiệu tháng này</div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: NHẬP MÃ KHUYẾN MÃI (GIFTCODE) */}
      {activeTab === 'giftcodes' && (
        <div className="max-w-xl mx-auto space-y-6">
          <div className="card space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 rounded-full flex items-center justify-center mb-4">
                <Gift className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Nhập Mã Khuyến Mãi</h2>
              <p className="text-sm text-slate-500 mt-2">
                Nhập mã Code để nhận tiền thưởng mặt trực tiếp vào ví CashZone. 
                Theo dõi Telegram/Zalo của CashZone để săn mã mỗi ngày!
              </p>
            </div>

            <form onSubmit={handleRedeemGiftcode} className="space-y-4 pt-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Mã Giftcode</label>
                <input
                  required
                  type="text"
                  className="input !text-lg !py-3 font-mono font-bold uppercase tracking-wider text-center"
                  placeholder="VD: RECASHVIP"
                  value={giftcode}
                  onChange={(e) => setGiftcode(e.target.value.toUpperCase())}
                />
              </div>

              <button
                type="submit"
                disabled={redeemingCode || !giftcode}
                className="btn-primary w-full !py-3 text-base"
              >
                {redeemingCode ? 'Đang xử lý...' : 'Xác nhận đổi mã'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* TAB CỬA HÀNG ĐỔI THƯỞNG */}
      {activeTab === 'store' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
              <Store className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Cửa Hàng Đổi Thưởng</h2>
              <p className="text-sm text-slate-500">Dùng số dư của bạn để đổi lấy thẻ cào hoặc phần quà giá trị</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {storeItems.map((item) => (
              <div key={item.id} className="card relative overflow-hidden group">
                <div className="aspect-[16/9] mb-4 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                  {item.image ? (
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <Gift className="w-12 h-12" />
                    </div>
                  )}
                </div>
                <div className="flex justify-between items-start gap-2 mb-4">
                  <h3 className="font-bold text-slate-900 dark:text-white line-clamp-2">{item.name}</h3>
                  <div className="shrink-0 bg-brand-50 text-brand-700 px-2.5 py-1 rounded-lg font-bold text-sm">
                    {Number(item.price).toLocaleString()}đ
                  </div>
                </div>
                <button
                  disabled={redeemingStore === item.id}
                  onClick={async () => {
                    if (!confirm(`Bạn có chắc muốn dùng ${Number(item.price).toLocaleString()}đ để đổi ${item.name}?`)) return;
                    setRedeemingStore(item.id);
                    try {
                      const res = await walletApi.storeRedeem(item.id);
                      setFeedback({ message: res.message || 'Đổi quà thành công!', type: 'success' });
                      confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
                      await refresh();
                    } catch (e) {
                      setFeedback({ message: e.message || 'Lỗi đổi quà', type: 'error' });
                    } finally {
                      setRedeemingStore(null);
                    }
                  }}
                  className="btn-primary w-full shadow-sm shadow-brand-500/20"
                >
                  {redeemingStore === item.id ? 'Đang đổi...' : 'Đổi Ngay'}
                </button>
              </div>
            ))}
            {storeItems.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                Chưa có phần thưởng nào đang mở bán.
              </div>
            )}
          </div>
        </div>
      )}

    {/* Modal Hướng Dẫn Chi Tiết Tất Cả Nhiệm Vụ */}
    {selectedMissionForGuide && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn">
        <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white dark:bg-slate-900 p-6 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white space-y-5">
          {/* Header Modal */}
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl shrink-0">
                {selectedMissionForGuide.targetType === 'pwa_install' ? '📲' :
                 selectedMissionForGuide.targetType === 'save_product' ? '🔖' :
                 selectedMissionForGuide.targetType === 'referral_count' ? '⭐' :
                 selectedMissionForGuide.targetType === 'bind_telegram' ? '🤖' : '🛍️'}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-base sm:text-lg truncate">
                  {selectedMissionForGuide.title}
                </h3>
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Phần thưởng: +{formatVnd(selectedMissionForGuide.rewardAmount)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMissionForGuide(null)}
              className="rounded-full bg-slate-100 dark:bg-slate-800 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
            >
              <Icon name="x" size={18} />
            </button>
          </div>

          {/* Các bước Hướng Dẫn Chi Tiết theo Loại Nhiệm Vụ */}
          <div className="space-y-3.5 text-xs sm:text-sm leading-relaxed">
            {selectedMissionForGuide.targetType === 'pwa_install' ? (
              <div className="space-y-3">
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-300 font-bold text-xs">
                  👉 Bạn có thể chọn 1 trong 3 cách cài đặt ứng dụng CashZone bên dưới tùy theo dòng máy đang sử dụng:
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">1</span>
                    <div>
                      <strong>Máy Android (Samsung, Xiaomi, OPPO, Vivo...):</strong>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Tải bộ cài chính thức <strong className="text-slate-900 dark:text-white">CashZone-v2.5.4.apk (30.9 MB)</strong> hoặc bấm dấu <strong className="text-slate-900 dark:text-white">3 chấm (⋮)</strong> trên Chrome ➔ chọn <strong className="text-slate-900 dark:text-white">&quot;Cài đặt ứng dụng&quot;</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[11px] font-black text-white">2</span>
                    <div>
                      <strong>Máy iPhone / iPad (Mọi máy thường - 1-Click):</strong>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Tải hồ sơ <strong className="text-slate-900 dark:text-white">CashZone-iOS.mobileconfig</strong> trên Safari ➔ Vào <strong className="text-slate-900 dark:text-white">Cài đặt (Settings) &rarr; Đã tải về hồ sơ &rarr; Cài đặt</strong> (hoặc trên Safari bấm <strong className="text-slate-900 dark:text-white">Chia sẻ ⇡ &rarr; Thêm vào MH chính</strong>).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-black text-white">3</span>
                    <div>
                      <strong>Máy iPhone có ESign / TrollStore / Sideloadly (.IPA):</strong>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Tải gói <strong className="text-slate-900 dark:text-white">CashZone-iOS-v2.5.4.ipa (7.65 MB)</strong> để ký cài đặt Native (hỗ trợ hộp thoại đăng nhập Google gốc của iOS).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[11px] font-black text-slate-950">4</span>
                    <div>
                      <strong>Mở App &amp; Bấm Nhận Thưởng +5.000đ:</strong>
                      <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
                        Sau khi cài đặt, mở ứng dụng CashZone và bấm nút <strong className="text-emerald-600 dark:text-emerald-400 font-black">&quot;NHẬN THƯỞNG 5.000Đ 🎉&quot;</strong> để cộng tiền ngay vào ví!
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : selectedMissionForGuide.targetType === 'save_product' ? (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">1</span>
                  <div>Mở trang <strong className="text-slate-900 dark:text-white">Tạo link hoàn tiền</strong> hoặc tìm sản phẩm bạn thích.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">2</span>
                  <div>Bấm vào biểu tượng <strong className="text-slate-900 dark:text-white">Thẻ lưu (🔖)</strong> để lưu sản phẩm vào danh sách mua sau.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">3</span>
                  <div>Tích lũy đủ <strong className="text-slate-900 dark:text-white">{selectedMissionForGuide.targetCount} sản phẩm</strong> trong mục <strong className="text-slate-900 dark:text-white">Sản Phẩm Đã Lưu (/saved)</strong>.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">4</span>
                  <div>Quay lại đây bấm nút <strong className="text-emerald-600 font-bold">"Nhận thưởng"</strong> để nhận tiền về ví!</div>
                </div>
              </div>
            ) : selectedMissionForGuide.targetType === 'referral_count' ? (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">1</span>
                  <div>Mở trang <strong className="text-slate-900 dark:text-white">Giới thiệu bạn bè (/referrals)</strong> để lấy link mời độc quyền.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">2</span>
                  <div>Gửi link giới thiệu cho bạn bè đăng ký tài khoản CashZone.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">3</span>
                  <div>Khi có đủ <strong className="text-slate-900 dark:text-white">{selectedMissionForGuide.targetCount} người bạn</strong> phát sinh đơn mua sắm thành công.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">4</span>
                  <div>Hệ thống chuyển trạng thái chờ duyệt Admin và cộng thưởng cho bạn!</div>
                </div>
              </div>
            ) : selectedMissionForGuide.targetType === 'bind_telegram' ? (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">1</span>
                  <div>Mở Telegram và tìm Bot chính thức: <strong className="text-sky-600 font-mono">@YourCashback_bot</strong>.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">2</span>
                  <div>Bấm <strong className="text-slate-900 dark:text-white">Start</strong> ➔ Bấm nút <strong className="text-slate-900 dark:text-white">"Liên kết tài khoản"</strong>.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">3</span>
                  <div>Nhập mã kết nối hiển thị tại trang <strong className="text-slate-900 dark:text-white">Hướng dẫn Bot (/guide?tab=telegram)</strong>.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">4</span>
                  <div>Quay lại đây bấm nút <strong className="text-emerald-600 font-bold">"Nhận thưởng"</strong>!</div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">1</span>
                  <div>Mở ứng dụng Sộp Pe, Tóp Tóp Sốp hoặc Là Zá Đà chọn sản phẩm muốn mua.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-black text-white">2</span>
                  <div>Sao chép link sản phẩm và dán vào thanh <strong className="text-slate-900 dark:text-white">Tạo link hoàn tiền</strong> trên CashZone.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">3</span>
                  <div>Bấm <strong className="text-slate-900 dark:text-white">"Mua Ngay Trên Sàn"</strong> và hoàn tất thanh toán đơn hàng.</div>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-black text-white">4</span>
                  <div>Khi hệ thống đối soát tự động ghi nhận đơn, nhiệm vụ sẽ hoàn thành và cộng thưởng!</div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Action Nút bấm */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedMissionForGuide(null)}
              className="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs"
            >
              Đóng
            </button>
            {selectedMissionForGuide.targetType === 'pwa_install' ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedMissionForGuide(null);
                  window.dispatchEvent(new CustomEvent('open-pwa-modal'));
                }}
                className="px-5 py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-black text-xs shadow-md flex items-center gap-1.5"
              >
                <span>Mở Hướng Dẫn Cài App 📲</span>
              </button>
            ) : (
              <Link
                to={
                  selectedMissionForGuide.targetType === 'save_product'
                    ? '/links'
                    : selectedMissionForGuide.targetType === 'referral_count'
                    ? '/referrals'
                    : selectedMissionForGuide.targetType === 'bind_telegram'
                    ? '/guide?tab=telegram'
                    : selectedMissionForGuide.targetType === 'withdraw_count'
                    ? '/withdraw'
                    : '/links'
                }
                onClick={() => setSelectedMissionForGuide(null)}
                className="px-5 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-black text-xs shadow-md flex items-center gap-1.5"
              >
                <span>Thực hiện ngay</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>
    )}
    </div>
  );
}
