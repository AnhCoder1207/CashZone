import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { useAuth } from '../context/AuthContext';
import { api, publicApi, gamificationApi, formatVnd } from '../lib/api';
import Icon from '../components/Icon';
import { CashZoneAppIcon } from '../components/Logo';
import UserAvatar from '../components/UserAvatar';
import { isRunningInAppMode } from '../components/AppWelcomeGate';

const Sparkles = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    <path d="M5 3v4" /><path d="M19 17v4" /><path d="M3 5h4" /><path d="M17 19h4" />
  </svg>
);

const Trophy = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
);

const Medal = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15" />
    <path d="M11 12 5.12 2.2" />
    <path d="m13 12 5.88-9.8" />
    <path d="M8 7h8" />
    <circle cx="12" cy="17" r="5" />
    <path d="M12 18v-2" />
  </svg>
);

const ChevronRight = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 18 6-6-6-6" />
  </svg>
);

export default function Missions() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('missions'); // 'missions' | 'leaderboard'
  const [missionFilter, setMissionFilter] = useState('all'); // 'all' | 'in_progress' | 'pending' | 'completed'
  const [loading, setLoading] = useState(true);
  const [missions, setMissions] = useState([]);
  const [leaderboard, setLeaderboard] = useState({ topCashback: [], topReferrals: [], monthStr: '' });
  const [claimingMissionId, setClaimingMissionId] = useState(null);
  const [feedback, setFeedback] = useState({ message: '', type: '' });
  const [selectedMissionForGuide, setSelectedMissionForGuide] = useState(null);
  const [referralCampaign, setReferralCampaign] = useState({
    hookAmount: 50000,
    shortHookLabel: '50K',
    targetFriends: 5,
    perFriendEquivalent: 10000,
    title: 'Đại Sứ Lan Toả (Mời Bạn Bè Nhận 50K)',
    ruleText:
      'Giới thiệu thành công 5 người bạn đăng ký mới và có phát sinh đơn hàng hợp lệ qua link giới thiệu của bạn (Tương đương 10.000đ/người × 5 người = 50.000đ, cần Admin đối soát & duyệt tay).',
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const results = await Promise.allSettled([
        api('/gamification/missions'),
        api('/gamification/leaderboard'),
        publicApi.config(),
      ]);

      const missionsRes = results[0].status === 'fulfilled' ? results[0].value : null;
      const leaderRes = results[1].status === 'fulfilled' ? results[1].value : null;
      const cfgRes = results[2]?.status === 'fulfilled' ? results[2].value : null;

      if (missionsRes?.missions && Array.isArray(missionsRes.missions)) {
        setMissions(missionsRes.missions);
      }
      if (leaderRes) setLeaderboard(leaderRes);
      if (cfgRes?.growth?.referralCampaign) {
        setReferralCampaign((prev) => ({
          ...prev,
          ...cfgRes.growth.referralCampaign,
        }));
      }
    } catch (e) {
      console.error('Error fetching missions data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const handleClaimMission = async (missionId) => {
    if (!user) {
      navigate('/login?redirect=/missions');
      return;
    }
    setClaimingMissionId(missionId);
    setFeedback({ message: '', type: '' });
    try {
      const res = await gamificationApi.claimMission(missionId);
      setFeedback({ message: res.message || 'Nhận thưởng thành công!', type: 'success' });
      fetchData();
      if (refresh) refresh();
      window.dispatchEvent(new Event('missions-updated'));

      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#10b981', '#f59e0b', '#3b82f6', '#ec4899']
      });
    } catch (e) {
      setFeedback({ message: e.message || 'Không thể nhận thưởng lúc này', type: 'error' });
    } finally {
      setClaimingMissionId(null);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Banner Tiêu Đề Gọn Gàng Nổi Bật */}
      <div className="card relative overflow-hidden !p-6 sm:!p-8 bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 dark:from-emerald-900 dark:via-slate-900 dark:to-slate-900 text-white border-0 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 text-white text-xs font-black uppercase tracking-wider backdrop-blur-md mb-2.5 ring-1 ring-white/30">
              <Sparkles className="w-3.5 h-3.5" /> 🎯 TRUNG TÂM NHIỆM VỤ SĂN THƯỞNG
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Làm Nhiệm Vụ & Nhận Tiền Thưởng
            </h1>
            <p className="mt-2 text-sm text-emerald-100 dark:text-slate-300 max-w-2xl leading-relaxed font-medium">
              Cài app PWA 1-chạm (+5k), mời {referralCampaign.targetFriends} bạn bè (+{referralCampaign.shortHookLabel || `${Math.round((referralCampaign.hookAmount || 50000) / 1000)}K`}), hoàn thành đơn hàng và ghi danh trên Bảng xếp hạng!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isRunningInAppMode() && (
              <Link
                to="/app"
                className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-black text-xs sm:text-sm shadow-lg transition-all"
              >
                📲 Tải App CashZone (+5K) →
              </Link>
            )}
            {!user && (
              <Link
                to="/login?redirect=/missions"
                className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg transition-all transform hover:-translate-y-0.5"
              >
                Đăng nhập làm nhiệm vụ →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Thông báo Feedback */}
      {feedback.message && (
        <div className={`p-4 rounded-2xl border text-sm font-bold flex items-center justify-between shadow-md transition-all ${
          feedback.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/70 dark:border-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/70 dark:border-rose-800 dark:text-rose-200'
        }`}>
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback({ message: '', type: '' })} className="font-bold opacity-60 hover:opacity-100">✕</button>
        </div>
      )}

      {/* Thanh Tabs Gọn Gàng */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('missions')}
          className={`relative shrink-0 flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-2xl font-black text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'missions'
              ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
          }`}
        >
          <span>🎯 Nhiệm Vụ ({missions.length})</span>
          {missions.some((m) => m.isCompleted && !m.isClaimed && m.approvalStatus !== 'pending_admin') && (
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600 ring-2 ring-white"></span>
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`shrink-0 flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-2xl font-black text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'leaderboard'
              ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
              : 'bg-slate-100 hover:bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
          }`}
        >
          <span>🏆 Đua Top Tháng</span>
        </button>
      </div>

      {/* Tab 1: Danh sách Nhiệm Vụ */}
      {activeTab === 'missions' && (
        <div className="space-y-4">
          {/* Bộ lọc trạng thái */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span>Nhiệm Vụ Đang Mở</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                Tự động cộng thưởng
              </span>
            </h2>

            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl text-xs font-bold">
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'in_progress', label: 'Đang làm' },
                { id: 'pending', label: 'Chờ duyệt' },
                { id: 'completed', label: 'Hoàn thành' }
              ].map((f) => {
                const readyCount = missions.filter(
                  (m) => (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) && m.approvalStatus !== 'pending_admin'
                ).length;
                const showTabRedDot = (f.id === 'all' || f.id === 'in_progress') && readyCount > 0;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMissionFilter(f.id)}
                    className={`relative px-3 py-1.5 rounded-xl transition flex items-center gap-1.5 ${
                      missionFilter === f.id
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <span>{f.label}</span>
                    {showTabRedDot && (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white animate-pulse">
                        {readyCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {missions.some(
            (m) => (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) && m.approvalStatus !== 'pending_admin'
          ) && (
            <div className="rounded-2xl border-2 border-rose-500/40 bg-gradient-to-r from-rose-50 via-amber-50 to-emerald-50 dark:from-rose-950/40 dark:via-slate-900 dark:to-emerald-950/40 p-4 flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="relative flex h-4 w-4 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-600"></span>
                </span>
                <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                  🎁 Bạn có{' '}
                  <span className="text-rose-600 dark:text-rose-400 underline">
                    {
                      missions.filter(
                        (m) =>
                          (m.isReadyToClaim || (m.isCompleted && !m.isClaimed)) &&
                          m.approvalStatus !== 'pending_admin'
                      ).length
                    }{' '}
                    nhiệm vụ đã hoàn thành
                  </span>{' '}
                  sẵn sàng nhận thưởng! Hãy bấm nút <b className="text-emerald-700 dark:text-emerald-400">NHẬN THƯỞNG</b> bên dưới ngay nhé.
                </div>
              </div>
            </div>
          )}

          {/* Card Nhiệm vụ */}
          {loading ? (
            <div className="card p-12 text-center text-slate-500 dark:text-slate-400">
              <div className="animate-spin w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full mx-auto mb-3"></div>
              Đang tải danh sách nhiệm vụ...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {missions
                .filter((m) => {
                  if (missionFilter === 'completed') return m.isClaimed;
                  if (missionFilter === 'pending') return m.approvalStatus === 'pending_admin';
                  if (missionFilter === 'in_progress') return !m.isClaimed && m.approvalStatus !== 'pending_admin';
                  return true;
                })
                .map((mission) => {
                  const isStandalone =
                    typeof window !== 'undefined' &&
                    (window.matchMedia('(display-mode: standalone)').matches ||
                      window.navigator.standalone === true ||
                      /CashZoneAndroid|CashZoneIOS/i.test(window.navigator?.userAgent || '') ||
                      window.location.search.includes('utm_source=ios_app_profile') ||
                      localStorage.getItem('cz_app_installed') === '1' ||
                      Boolean(window.Capacitor?.isNativePlatform?.()));

                  const isPwaReadyToClaim =
                    mission.targetType === 'pwa_install' && (isStandalone || mission.isCompleted);

                  return (
                    <div
                      key={mission.id}
                      className={`relative rounded-[24px] border bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4 hover:shadow-md transition-all ${
                        mission.isClaimed
                          ? 'border-slate-200 dark:border-slate-800 opacity-75'
                          : mission.isCompleted || isPwaReadyToClaim
                          ? 'border-emerald-400 dark:border-emerald-700 ring-2 ring-emerald-500/20'
                          : 'border-slate-200/90 dark:border-slate-800'
                      }`}
                    >
                      {!mission.isClaimed &&
                        mission.approvalStatus !== 'pending_admin' &&
                        (mission.isCompleted || isPwaReadyToClaim) && (
                          <span
                            className="absolute top-3.5 right-3.5 flex h-3.5 w-3.5 items-center justify-center"
                            title="Đã hoàn thành — Bấm để nhận thưởng"
                          >
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600 ring-2 ring-white dark:ring-slate-900"></span>
                          </span>
                        )}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {mission.targetType === 'pwa_install' ? (
                            <CashZoneAppIcon className="w-12 h-12 rounded-2xl shadow-sm ring-1 ring-emerald-500/30" />
                          ) : (
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-xl shrink-0 ${
                              mission.targetType === 'save_product'
                                ? 'bg-amber-100/80 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : mission.targetType === 'referral_count'
                                ? 'bg-orange-100/80 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                                : mission.targetType === 'bind_telegram'
                                ? 'bg-sky-100/80 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                                : mission.targetType === 'withdraw_count'
                                ? 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}>
                              {mission.targetType === 'save_product' ? '🔖' :
                               mission.targetType === 'referral_count' ? '⭐' :
                               mission.targetType === 'bind_telegram' ? '🤖' :
                               mission.targetType === 'withdraw_count' ? '💳' : '🛍️'}
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                                {mission.title}
                              </h3>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                mission.isClaimed
                                  ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  : mission.approvalStatus === 'pending_admin'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : mission.isCompleted || isPwaReadyToClaim
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                              }`}>
                                {mission.isClaimed
                                  ? '✅ Đã hoàn thành'
                                  : mission.approvalStatus === 'pending_admin'
                                  ? '⌛ Chờ Admin duyệt'
                                  : mission.isCompleted || isPwaReadyToClaim
                                  ? '🎉 Sẵn sàng nhận thưởng'
                                  : '💥 Đang thực hiện'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                              {mission.description}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Dòng Thưởng & Nút Action */}
                      <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-slate-800/60">
                        <div>
                          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                            +{formatVnd(mission.rewardAmount)}
                          </div>
                        </div>

                        <div>
                          {mission.isClaimed ? (
                            <div className="px-5 py-2 rounded-2xl bg-slate-100 text-slate-400 font-extrabold text-xs">
                              ✓ Đã nhận
                            </div>
                          ) : mission.approvalStatus === 'pending_admin' ? (
                            <div className="px-4 py-2 rounded-2xl bg-amber-100 text-amber-800 font-extrabold text-xs">
                              ⌛ Đang duyệt
                            </div>
                          ) : mission.isCompleted || isPwaReadyToClaim ? (
                            <button
                              type="button"
                              onClick={() => handleClaimMission(mission.id)}
                              disabled={claimingMissionId === mission.id}
                              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md animate-bounce flex items-center gap-1.5"
                            >
                              {claimingMissionId === mission.id
                                ? 'Đang nhận...'
                                : `NHẬN THƯỞNG ${formatVnd(mission.rewardAmount)} 🎉`}
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedMissionForGuide(mission)}
                                className="px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 font-bold text-xs flex items-center gap-1 transition-all"
                              >
                                <span>📖 Hướng dẫn</span>
                              </button>
                              <Link
                                to={
                                  mission.targetType === 'save_product'
                                    ? '/links'
                                    : mission.targetType === 'referral_count'
                                    ? '/referrals'
                                    : mission.targetType === 'bind_telegram'
                                    ? '/guide?tab=telegram'
                                    : '/links'
                                }
                                className="px-4 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1 transition-all shadow-xs"
                              >
                                <span>Làm ngay</span>
                                <ChevronRight className="w-4 h-4" />
                              </Link>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Thanh Tiến Độ */}
                      <div className="space-y-1.5 pt-2">
                        <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-400">
                          <span>Tiến độ thực hiện</span>
                          <span className="text-brand-600 dark:text-brand-400">
                            {mission.currentProgress} / {mission.targetCount}
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-brand-500 to-emerald-400 transition-all duration-500"
                            style={{
                              width: `${Math.min(100, Math.round((mission.currentProgress / mission.targetCount) * 100))}%`
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Bảng Xếp Hạng Đồng Bộ 100% Đẹp Mắt */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Header Đua Top Tháng */}
          <div className="card relative overflow-hidden bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-amber-200/80 dark:border-amber-900/40 p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 text-xs font-black uppercase tracking-wider mb-2">
                  🏆 ĐUA TOP THÁNG {leaderboard?.monthStr || `${new Date().getMonth() + 1}/${new Date().getFullYear()}`}
                </div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                  Bảng Xếp Hạng Đua Top Theo Tháng
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
                  Top 3 thành viên đứng đầu mỗi tháng sẽ được trao thưởng tiền mặt trực tiếp vào Ví CashZone!
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="px-3 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 shadow-sm text-center">
                  <div className="text-[10px] font-black text-amber-600">🥇 TOP 1</div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">+100.000đ</div>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-sm text-center">
                  <div className="text-[10px] font-black text-slate-400">🥈 TOP 2</div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">+50.000đ</div>
                </div>
                <div className="px-3 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-amber-700/60 dark:border-amber-800 shadow-sm text-center">
                  <div className="text-[10px] font-black text-amber-700">🥉 TOP 3</div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">+30.000đ</div>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top 10 Mua Sắm Hoàn Tiền */}
            <div className="card space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center shadow-md font-black">
                  <Trophy className="w-6 h-6 text-slate-950" />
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
                          <div className="relative shrink-0">
                            <UserAvatar user={{ name: item.name, avatarUrl: item.avatarUrl }} size="md" showBadge={false} />
                            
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
                          <div className="relative shrink-0">
                            <UserAvatar user={{ name: item.name, avatarUrl: item.avatarUrl }} size="md" showBadge={false} />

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

      {/* Modal Hướng Dẫn Chi Tiết */}
      {selectedMissionForGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="card relative w-full max-w-lg overflow-hidden !p-6 space-y-5 bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center font-bold text-lg">
                  📖
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Hướng Dẫn {selectedMissionForGuide.title}
                  </h3>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                    Nhận thưởng: +{formatVnd(selectedMissionForGuide.rewardAmount)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMissionForGuide(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {selectedMissionForGuide.targetType === 'pwa_install' ? (
                <div className="space-y-2.5">
                  <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 font-bold text-emerald-900 dark:text-emerald-200">
                    📲 Chọn cách cài đặt phù hợp với điện thoại của bạn để nhận ngay +5.000đ:
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                    <strong className="text-emerald-600 dark:text-emerald-400">1. Máy Android:</strong> Tải trực tiếp trên <a href="https://play.google.com/store/apps/details?id=vn.cashzone.app" target="_blank" rel="noopener noreferrer" className="underline font-bold">Google Play (CH Play)</a> (hoặc tải file dự phòng <b>CashZone-v2.5.4.apk</b> tại trang Tải App).
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                    <strong className="text-sky-600 dark:text-sky-400">2. Máy iPhone / iPad (1-Click):</strong> Tải hồ sơ <b>.mobileconfig</b> trên Safari &rarr; vào <b>Cài đặt (Settings) &rarr; Đã tải về hồ sơ &rarr; Cài đặt</b> (hoặc trên Safari chọn <b>Chia sẻ ⇡ &rarr; Thêm vào MH chính</b>).
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
                    <strong className="text-indigo-600 dark:text-indigo-400">3. Máy iPhone có ESign / TrollStore / Sideloadly:</strong> Tải gói <b>CashZone-iOS-v2.5.4.ipa (7.65 MB)</b> để ký cài đặt Native.
                  </div>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                    <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px]">1</span>
                      Thực hiện yêu cầu nhiệm vụ:
                    </div>
                    <p className="pl-7">{selectedMissionForGuide.description}</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                    <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px]">2</span>
                      Kiểm tra tiến độ:
                    </div>
                    <p className="pl-7">Hệ thống sẽ tự động cập nhật tiến độ khi bạn thực hiện xong thao tác trên CashZone.</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
                    <div className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center text-[10px]">3</span>
                      Bấm nút Nhận thưởng:
                    </div>
                    <p className="pl-7">Khi đạt đủ tiến độ, nút <strong className="text-emerald-600 dark:text-emerald-400">"NHẬN THƯỞNG 🎉"</strong> sẽ xuất hiện để cộng tiền ngay vào số dư ví của bạn.</p>
                  </div>
                </>
              )}
            </div>

            <div className="pt-3 flex items-center justify-end gap-3">
              {selectedMissionForGuide.targetType === 'pwa_install' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMissionForGuide(null);
                    window.dispatchEvent(new CustomEvent('open-pwa-modal'));
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md cursor-pointer"
                >
                  📲 Mở Bảng Tải &amp; Cài Đặt App
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedMissionForGuide(null)}
                className="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
