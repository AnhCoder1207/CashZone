import { useEffect, useState } from 'react';
import { api, formatVnd } from '../lib/api';
import UserAvatar from './UserAvatar';
import { Empty, Loading, Notice } from './ui';

function Column({ title, text, rows, value, reward }) {
  return (
    <section className="min-w-0">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-0.5 soft">{text}</p>
      {rows.length ? (
        <ol className="mt-3 divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {rows.map((row) => (
            <li key={row.rank} className="flex items-center gap-3 py-3">
              <span className={`w-7 shrink-0 text-center text-lg font-bold tabular-nums ${row.rank <= 3 ? 'leaf' : 'soft'}`}>{row.rank}</span>
              <UserAvatar name={row.name} avatarUrl={row.avatarUrl} size="md" showBadge={false} />
              <span className="min-w-0 flex-1">
                <span data-cut className="font-semibold">{row.name}</span>
                {reward && row.rankReward > 0 && <span className="block text-sm soft">thưởng {formatVnd(row.rankReward)}</span>}
              </span>
              <span className="money">{value(row)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <Empty icon="trophy" title="Tháng này chưa có ai" text="Người đầu tiên sẽ đứng ở đây." />
      )}
    </section>
  );
}

/** Xếp hạng tháng, lấy từ đơn và lượt mời có thật. */
export default function Leaderboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/gamification/leaderboard')
      .then(setData)
      .catch((err) => setError(err.message || 'Chưa tải được bảng xếp hạng.'));
  }, []);

  if (error) return <Notice tone="bad">{error}</Notice>;
  if (!data) return <Loading rows={5} />;
  return (
    <div className="grid gap-6">
      <p className="soft">
        Tháng {data.monthStr}.{' '}
        {data.enabled ? 'Ba người đứng đầu mỗi bảng nhận thưởng vào ví khi hết tháng.' : 'Tháng này chưa mở trao thưởng, bảng chỉ để theo dõi.'}
      </p>
      <div className="grid gap-10 lg:grid-cols-2">
        <Column title="Nhận hoàn nhiều nhất" text="Tổng tiền hoàn từ đơn trong tháng" rows={data.topCashback || []} value={(row) => formatVnd(row.totalCashback)} reward={data.enabled} />
        <Column title="Mời được nhiều bạn nhất" text="Số người đăng ký trong tháng" rows={data.topReferrals || []} value={(row) => `${row.totalReferrals} người`} reward={data.enabled} />
      </div>
    </div>
  );
}
