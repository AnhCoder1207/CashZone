import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, formatVnd } from '../lib/api';
import Icon from './Icon';
import { Notice, Spinner, say } from './ui';

export default function CheckinWidget() {
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    api('/gamification/checkin-status')
      .then((data) =>
        setStatus({
          streak: data.currentStreak || 0,
          canCheckin: !data.hasCheckedInToday,
          todayReward: data.todayReward || 500,
        })
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user || !status) return null;

  const streak = status.canCheckin && status.streak === 7 ? 0 : status.streak;

  async function checkin() {
    setBusy(true);
    setError('');
    try {
      const res = await api('/gamification/checkin', { method: 'POST' });
      setStatus((prev) => ({ ...prev, streak: res.newStreak || prev.streak + 1, canCheckin: false }));
      say(`Đã cộng ${formatVnd(res.reward || res.rewardAmount || status.todayReward)} vào ví`);
      await refresh?.();
    } catch (err) {
      setError(err.message || 'Chưa điểm danh được. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">Điểm danh hôm nay</h2>
        <Link to="/rewards" className="reach shrink-0 text-sm font-semibold leaf underline underline-offset-4">
          Đổi quà
        </Link>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label={`Đã điểm danh ${streak} trên 7 ngày`}>
        {[1, 2, 3, 4, 5, 6, 7].map((n) => {
          const done = n <= streak;
          const next = status.canCheckin && n === streak + 1;
          return (
            <li
              key={n}
              className={`grid aspect-square place-items-center rounded-lg text-sm font-semibold tabular-nums ${
                done
                  ? 'bg-brand-600 text-white'
                  : next
                    ? 'bg-brand-50 text-brand-800 ring-2 ring-brand-600 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-400'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {done ? <Icon name="check" size={16} strokeWidth={2.4} /> : n === 7 ? <Icon name="gift" size={17} /> : n}
            </li>
          );
        })}
      </ol>
      <button type="button" className="btn-secondary mt-4 w-full" disabled={!status.canCheckin || busy} onClick={checkin}>
        {busy && <Spinner />}
        {status.canCheckin ? `Nhận ${formatVnd(status.todayReward)}` : 'Hôm nay đã nhận, mai quay lại nhé'}
      </button>
      <Notice tone="bad" className="mt-3">{error}</Notice>
    </section>
  );
}
