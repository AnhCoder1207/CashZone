import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import Leaderboard from '../components/Leaderboard';
import { Page, PageHead } from '../components/ui';
import { formatVnd } from '../lib/api';
import useConfig from '../lib/useConfig';

// Tên hạng do máy chủ đặt (services/rank.js); mốc, phần trăm và thưởng lấy từ Cài đặt.
const RANKS = [
  { key: 'bronze', name: 'Tân Thủ', minEarned: 0, bonusPct: 0, rewardCash: 0 },
  { key: 'silver', name: 'Cao Thủ', minEarned: 100000, bonusPct: 2, rewardCash: 10000 },
  { key: 'gold', name: 'Chuyên Gia', minEarned: 500000, bonusPct: 5, rewardCash: 50000 },
  { key: 'diamond', name: 'Siêu Phẩm', minEarned: 2000000, bonusPct: 8, rewardCash: 200000 },
  { key: 'legend', name: 'Huyền Thoại', minEarned: 5000000, bonusPct: 10, rewardCash: 500000 },
];

export default function Membership() {
  const { user } = useAuth();
  const config = useConfig();
  const mine = user?.rankInfo;
  const ranks = RANKS.map((rank) => ({ ...rank, ...(config?.vipRanks?.[rank.key] || {}) }));
  const [sample, setSample] = useState(100000);
  // Máy chủ cộng phần thưởng hạng vào tỷ lệ chia (vd 70% + 5%), không nhân thêm lên tiền hoàn
  const share = config?.cashbackShare > 0 ? config.cashbackShare : 0.7;
  const received = (bonusPct) => Math.round((sample * Math.min(1, share + bonusPct / 100)) / share);

  return (
    <Page>
      <PageHead title="Hạng thành viên" text="Nhận hoàn càng nhiều, phần cộng thêm trên mỗi đơn càng cao. Lên hạng tự động, không phải mua gói." />

      {user ? (
        <section className="scene rounded-2xl p-5 sm:p-8">
          <div className="grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-14">
            <div>
              <p className="text-slate-700 dark:text-slate-200">Hạng của bạn</p>
              <p className="text-4xl font-bold text-brand-800 dark:text-brand-200 sm:text-5xl">{mine?.rankName || 'Tân Thủ'}</p>
              <p className="mt-2 text-slate-700 dark:text-slate-200">
                {mine?.bonusCashbackPct > 0 ? `Mỗi đơn mới được cộng thêm ${mine.bonusCashbackPct}% vào tỷ lệ hoàn.` : 'Lên hạng kế tiếp để được cộng thêm trên mỗi đơn.'}
              </p>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-slate-700 dark:text-slate-200">Đã tích lũy</span>
                <span className="money text-xl">{formatVnd(mine?.currentEarned || 0)}</span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--ground)]" role="progressbar" aria-label="Tiến độ lên hạng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={mine?.progressPct || 0}>
                <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400" style={{ width: `${mine?.progressPct || 0}%` }} />
              </div>
              <p className="mt-2 text-slate-700 dark:text-slate-200">
                {mine?.nextRankName ? `Còn ${formatVnd(mine.amountNeeded || 0)} nữa là lên ${mine.nextRankName}.` : 'Bạn đang ở hạng cao nhất.'}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <Link to="/register" className="btn-primary btn-tall justify-self-start no-underline">
          Tạo tài khoản, bắt đầu từ Tân Thủ
        </Link>
      )}

      <section>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h2 className="text-lg font-bold">Năm hạng</h2>
          <label className="flex items-center gap-3 text-sm">
            <span className="shrink-0 font-semibold">Đơn được hoàn</span>
            <select className="input !w-auto" value={sample} onChange={(event) => setSample(Number(event.target.value))}>
              {[20000, 50000, 100000, 200000].map((amount) => (
                <option key={amount} value={amount}>
                  {formatVnd(amount)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <ol className="mt-3 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {ranks.map((rank) => {
            const here = user && (mine?.rankKey || 'bronze') === rank.key;
            return (
              <li key={rank.key} className={`grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-1 py-4 sm:px-4 md:grid-cols-[2.5rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_8rem] ${here ? 'bg-brand-50 dark:bg-brand-900/30' : ''}`}>
                <Icon name={rank.key === 'legend' ? 'crown' : 'award'} size={26} className="leaf" />
                <div className="min-w-0">
                  <h3 className="font-bold">
                    {rank.name}
                    {here && <span className="ml-2 text-sm font-semibold leaf">hạng của bạn</span>}
                  </h3>
                  <p className="text-sm soft">{rank.minEarned ? `Tích lũy từ ${formatVnd(rank.minEarned)}` : 'Ngay khi tạo tài khoản'}</p>
                </div>
                <p className="max-md:col-start-2 max-md:text-sm">{rank.bonusPct > 0 ? `Tỷ lệ hoàn cộng thêm ${rank.bonusPct}%` : 'Tỷ lệ hoàn cơ bản'}</p>
                <p className="max-md:col-start-2 max-md:text-sm">{rank.rewardCash > 0 ? `Thưởng lên hạng ${formatVnd(rank.rewardCash)}` : ''}</p>
                <p className="text-right max-md:col-start-3 max-md:row-start-1">
                  <span className="money text-lg">{formatVnd(received(rank.bonusPct))}</span>
                </p>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm soft">Số bên phải là ước tính cho cùng một đơn, tùy hạng.</p>
      </section>

      {config?.leaderboard_enabled && (
        <section>
          <h2 className="mb-1 text-lg font-bold">Xếp hạng tháng</h2>
          <Leaderboard />
        </section>
      )}
    </Page>
  );
}
