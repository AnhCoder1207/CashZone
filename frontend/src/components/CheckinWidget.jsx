import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import Icon from './Icon';

export default function CheckinWidget() {
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);

  useEffect(() => {
    if (!user) return;
    api('/gamification/checkin-status')
      .then((data) => {
        if (data) {
          setStatus({
            streak: data.currentStreak || 0,
            canCheckin: !data.hasCheckedInToday,
            todayReward: data.todayReward || 500,
            streakRewards: data.streakRewards || [500, 1000, 1500, 2000, 2500, 3000, 10000],
          });
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  const handleCheckin = async () => {
    if (checkingIn || !status?.canCheckin) return;
    setCheckingIn(true);
    try {
      const res = await api('/gamification/checkin', { method: 'POST' });
      setStatus((prev) => ({
        ...prev,
        streak: res.newStreak || (prev?.streak || 0) + 1,
        canCheckin: false,
      }));

      if (typeof refresh === 'function') {
        await refresh();
      }

      try {
        const confetti = (await import('canvas-confetti')).default;
        confetti({
          particleCount: 100,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#10b981', '#f59e0b', '#3b82f6', '#ec4899'],
        });
      } catch {}
    } catch (err) {
      alert(err.message || 'Lỗi điểm danh');
    } finally {
      setCheckingIn(false);
    }
  };

  if (!user || loading || !status) return null;

  let currentStreak = status.streak || 0;
  const isDoneToday = !status.canCheckin;

  if (!isDoneToday && currentStreak === 7) {
    currentStreak = 0;
  }

  const days = [1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="relative overflow-hidden rounded-[24px] border border-brand-200/70 bg-gradient-to-br from-brand-50/90 via-white to-emerald-50/70 p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
      <div className="relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-100/90 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <Icon name="activity" size={12} />
                Chuỗi 7 ngày
              </span>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-ink dark:text-white">
                Điểm danh tích chuỗi
              </h3>
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Điểm danh mỗi ngày nhận thưởng tích lũy & nhận thưởng lớn ngày 7.
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-emerald-100/80 dark:bg-emerald-950/60 px-2.5 py-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
            🔥 {currentStreak}/7 ngày
          </span>
        </div>

        {/* 7-day compact grid that fits 100% on mobile without horizontal overflow */}
        <div className="mt-3.5 grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {days.map((day) => {
            const isCompleted = day <= currentStreak;
            const isToday = !isDoneToday && day === currentStreak + 1;
            const isLast = day === 7;

            return (
              <div key={day} className="flex flex-col items-center gap-1 min-w-0">
                <div
                  className={`relative flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full text-xs sm:text-sm font-extrabold transition-all ${
                    isCompleted
                      ? 'bg-brand-600 text-white shadow-xs'
                      : isToday
                      ? 'ring-2 ring-brand-500 ring-offset-1 bg-brand-50 text-brand-700 shadow-sm dark:ring-offset-slate-900 dark:bg-brand-900/30 dark:text-brand-300'
                      : 'bg-white text-slate-400 ring-1 ring-inset ring-slate-200/80 dark:bg-slate-800 dark:ring-slate-700'
                  }`}
                >
                  {isCompleted ? (
                    <Icon name="check" size={15} />
                  ) : isLast ? (
                    <Icon name="gift" size={15} className={isToday ? 'animate-bounce text-brand-600 dark:text-brand-400' : 'text-amber-500'} />
                  ) : (
                    <span>{day}</span>
                  )}

                  {isLast && isToday && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                    </span>
                  )}
                </div>
                <span
                  className={`truncate text-[10px] sm:text-[11px] font-bold ${
                    isCompleted || isToday ? 'text-brand-700 dark:text-brand-400' : 'text-slate-400'
                  }`}
                >
                  {isLast ? 'Ngày 7' : `N.${day}`}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={handleCheckin}
            disabled={!status?.canCheckin || checkingIn}
            className={`flex-1 rounded-xl py-2.5 px-4 text-xs sm:text-sm font-black tracking-wide transition-all cursor-pointer ${
              status?.canCheckin
                ? 'bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-md shadow-brand-500/20 hover:brightness-105 active:scale-[0.99]'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400 cursor-not-allowed'
            }`}
          >
            {checkingIn
              ? 'Đang điểm danh...'
              : status?.canCheckin
              ? `✨ Điểm danh hôm nay (+${(status?.todayReward || 500).toLocaleString('vi-VN')}đ)`
              : `✓ Đã điểm danh hôm nay (Chuỗi ${currentStreak}/7 ngày)`}
          </button>

          <Link
            to="/rewards"
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition"
          >
            <span>Đổi quà & Lịch sử</span>
            <Icon name="arrow" size={12} />
          </Link>
        </div>
      </div>
    </div>
  );
}
