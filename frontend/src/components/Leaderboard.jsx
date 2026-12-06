import { useState, useEffect } from 'react';
import { formatVnd, publicApi } from '../lib/api';
import UserAvatar from './UserAvatar';
import VerifiedBadge from './VerifiedBadge';

const MOCK_TOP_HUNTERS = [
  { id: 101, name: 'Nguyễn Tiến Dũng', avatarUrl: null, earned: 38450000, orders: 248, isVerified: true, rankKey: 'legend', rankName: 'Huyền Thoại' },
  { id: 102, name: 'Trần Quỳnh Trang', avatarUrl: null, earned: 27900000, orders: 189, isVerified: true, rankKey: 'legend', rankName: 'Huyền Thoại' },
  { id: 103, name: 'Phạm Minh Nhật', avatarUrl: null, earned: 19850000, orders: 142, isVerified: true, rankKey: 'diamond', rankName: 'Siêu Phẩm' },
  { id: 104, name: 'Đặng Huy Chiến', avatarUrl: null, earned: 14600000, orders: 105, isVerified: true, rankKey: 'diamond', rankName: 'Siêu Phẩm' },
  { id: 105, name: 'Lê Thùy Linh', avatarUrl: null, earned: 11250000, orders: 88, isVerified: true, rankKey: 'gold', rankName: 'Chuyên Gia' },
  { id: 106, name: 'Vũ Đức Mạnh', avatarUrl: null, earned: 9400000, orders: 74, isVerified: false, rankKey: 'gold', rankName: 'Chuyên Gia' },
  { id: 107, name: 'Hoàng Anh Tuấn', avatarUrl: null, earned: 7850000, orders: 62, isVerified: true, rankKey: 'gold', rankName: 'Chuyên Gia' },
  { id: 108, name: 'Bùi Bảo Ngọc', avatarUrl: null, earned: 6200000, orders: 51, isVerified: true, rankKey: 'silver', rankName: 'Cao Thủ' },
  { id: 109, name: 'Đỗ Tuấn Kiệt', avatarUrl: null, earned: 4950000, orders: 43, isVerified: true, rankKey: 'silver', rankName: 'Cao Thủ' },
  { id: 110, name: 'Ngô Khánh Vy', avatarUrl: null, earned: 3800000, orders: 36, isVerified: true, rankKey: 'silver', rankName: 'Cao Thủ' },
];

export default function Leaderboard() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    publicApi.config().then((cfg) => {
      if (cfg.leaderboard_enabled !== undefined) {
        setEnabled(cfg.leaderboard_enabled !== '0' && cfg.leaderboard_enabled !== false);
      }
    }).catch(() => {});
  }, []);

  if (!enabled) return null;

  const top1 = MOCK_TOP_HUNTERS[0];
  const top2 = MOCK_TOP_HUNTERS[1];
  const top3 = MOCK_TOP_HUNTERS[2];
  const rest = MOCK_TOP_HUNTERS.slice(3);

  return (
    <div className="space-y-8 rounded-3xl border border-purple-900/40 bg-gradient-to-br from-slate-950 via-purple-950/60 to-slate-950 p-6 sm:p-8 text-white shadow-2xl overflow-hidden relative">
      {/* Background Glow Effects */}
      <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-purple-600/15 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 text-center space-y-2 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/10 border border-amber-400/30 px-3.5 py-1 text-xs font-black text-amber-300">
          👑 BẢNG XẾP HẠNG TOP SEVER THÁNG TƯ
        </div>
        <h2 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
          Top 10 Thượng Thủ Săn Sale Hoàn Tiền
        </h2>
        <p className="text-xs sm:text-sm text-slate-400">
          Vinh danh các cao thủ có thành tích hoàn tiền xuất sắc nhất toàn server CashZone.Vn!
        </p>
      </div>

      {/* Top 3 Esport 3D Podium */}
      <div className="relative z-10 grid grid-cols-3 items-end gap-3 sm:gap-6 max-w-3xl mx-auto pt-6">
        {/* Top 2 Silver Eagle */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="relative">
            <UserAvatar
              user={{ name: top2.name, avatarUrl: top2.avatarUrl, rankInfo: { rankKey: top2.rankKey, rankBadge: '🥈' } }}
              size="lg"
              topRank={2}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 font-extrabold text-sm text-white truncate max-w-[120px] sm:max-w-none">
              <span>{top2.name}</span>
              {top2.isVerified && <VerifiedBadge size="xs" />}
            </div>
            <div className="text-[11px] font-black text-sky-400 font-mono">{formatVnd(top2.earned)}</div>
            <div className="text-[10px] text-slate-400">{top2.orders} đơn hàng</div>
          </div>
          {/* Podium Pillar 2 */}
          <div className="w-full rounded-t-2xl bg-gradient-to-b from-slate-700/80 to-slate-900 border-t-2 border-sky-300/60 h-28 flex items-center justify-center font-black text-2xl text-slate-300 shadow-lg">
            2
          </div>
        </div>

        {/* Top 1 Golden Dragon */}
        <div className="flex flex-col items-center text-center space-y-3 -mt-6">
          <div className="relative">
            <UserAvatar
              user={{ name: top1.name, avatarUrl: top1.avatarUrl, rankInfo: { rankKey: top1.rankKey, rankBadge: '👑' } }}
              size="xl"
              topRank={1}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 font-black text-base text-amber-300 truncate max-w-[130px] sm:max-w-none">
              <span>{top1.name}</span>
              {top1.isVerified && <VerifiedBadge size="sm" />}
            </div>
            <div className="text-xs font-black text-amber-400 font-mono text-sm">{formatVnd(top1.earned)}</div>
            <div className="text-[11px] text-amber-200/80 font-bold">{top1.orders} đơn hoàn tất</div>
          </div>
          {/* Podium Pillar 1 */}
          <div className="w-full rounded-t-2xl bg-gradient-to-b from-amber-500/80 via-amber-600/60 to-slate-950 border-t-4 border-amber-300 h-36 flex items-center justify-center font-black text-4xl text-amber-200 shadow-2xl">
            1
          </div>
        </div>

        {/* Top 3 Ruby Titan */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="relative">
            <UserAvatar
              user={{ name: top3.name, avatarUrl: top3.avatarUrl, rankInfo: { rankKey: top3.rankKey, rankBadge: '🥉' } }}
              size="lg"
              topRank={3}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-center gap-1 font-extrabold text-sm text-white truncate max-w-[120px] sm:max-w-none">
              <span>{top3.name}</span>
              {top3.isVerified && <VerifiedBadge size="xs" />}
            </div>
            <div className="text-[11px] font-black text-rose-400 font-mono">{formatVnd(top3.earned)}</div>
            <div className="text-[10px] text-slate-400">{top3.orders} đơn hàng</div>
          </div>
          {/* Podium Pillar 3 */}
          <div className="w-full rounded-t-2xl bg-gradient-to-b from-rose-900/80 to-slate-900 border-t-2 border-rose-400/60 h-24 flex items-center justify-center font-black text-xl text-rose-300 shadow-lg">
            3
          </div>
        </div>
      </div>

      {/* Rank 4-10 Glassmorphism Table */}
      <div className="relative z-10 space-y-2 pt-4">
        {rest.map((u, idx) => (
          <div
            key={u.id}
            className="flex items-center justify-between gap-4 rounded-2xl bg-white/5 p-3.5 border border-white/5 hover:bg-white/10 transition backdrop-blur-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 font-black text-sm text-slate-400 font-mono text-center shrink-0">
                #{idx + 4}
              </span>
              <UserAvatar
                user={{ name: u.name, avatarUrl: u.avatarUrl, rankInfo: { rankKey: u.rankKey } }}
                size="sm"
                showBadge={false}
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1 font-bold text-sm text-white truncate">
                  <span>{u.name}</span>
                  {u.isVerified && <VerifiedBadge size="xs" />}
                </div>
                <div className="text-[11px] text-slate-400">{u.orders} đơn hàng</div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-xs font-black text-emerald-400">{formatVnd(u.earned)}</div>
              <div className="text-[10px] text-purple-300 font-bold">{u.rankName}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
