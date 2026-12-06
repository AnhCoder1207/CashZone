import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatVnd, publicApi } from '../lib/api';
import Icon from '../components/Icon';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import UserAvatar from '../components/UserAvatar';
import Leaderboard from '../components/Leaderboard';

const DEFAULT_RANKS = [
  {
    key: 'bronze',
    name: 'Tân Thủ',
    badge: '🥉',
    color: 'from-amber-700 to-amber-900',
    borderColor: 'border-amber-700/40',
    minEarned: 0,
    bonusPct: 0,
    perks: [
      { title: 'Thưởng % Hoàn Tiền', desc: 'Mức hoàn tiền tiêu chuẩn từ Sộp Pe & Tóp Tóp Sốp', icon: '🛒' },
      { title: 'Tính Năng Độc Quyền', desc: 'Tự động tạo link hoàn tiền, xem lịch sử đơn hàng', icon: '🔗' },
      { title: 'Đội Nữ Hỗ Trợ', desc: 'Hỗ trợ giải đáp thắc mắc qua Telegram & Zalo Bot', icon: '💬' },
    ],
  },
  {
    key: 'silver',
    name: 'Cao Thủ',
    badge: '🥈',
    color: 'from-slate-400 to-slate-600',
    borderColor: 'border-slate-400/40',
    minEarned: 100000,
    bonusPct: 2,
    rewardCash: 10000,
    perks: [
      { title: 'Thưởng +2% Hoàn Tiền', desc: 'Tặng thêm 2% trên tổng tiền hoàn tất cả đơn phát sinh', icon: '📈' },
      { title: 'Huy Hiệu Cao Thủ', desc: 'Vinh danh huy hiệu Silver viền lấp lánh trên trang cá nhân', icon: '🥈' },
      { title: 'Thưởng Thăng Hạng', desc: 'Nhận ngay tiền thưởng khi thăng hạng Cao Thủ', icon: '🎁' },
      { title: 'Nhân 1.2x CashPoint', desc: 'Nhân 1.2 lần điểm thưởng khi điểm danh hàng ngày', icon: '⚡' },
    ],
  },
  {
    key: 'gold',
    name: 'Chuyên Gia',
    badge: '🥇',
    color: 'from-amber-400 to-amber-600',
    borderColor: 'border-amber-400/40',
    minEarned: 500000,
    bonusPct: 5,
    rewardCash: 50000,
    perks: [
      { title: 'Thưởng +5% Hoàn Tiền', desc: 'Tặng thêm 5% tiền thưởng hoàn tiền cho mỗi đơn thành công', icon: '🔥' },
      { title: 'Rút Tiền Siêu Tốc', desc: 'Ưu tiên duyệt lệnh rút tiền siêu tốc trong 5 phút', icon: '⚡' },
      { title: 'Thưởng Thăng Hạng', desc: 'Nhận ngay tiền thưởng khi cán mốc Chuyên Gia', icon: '🎁' },
      { title: 'Nhân 1.5x CashPoint', desc: 'Tăng tốc tích điểm quà tặng trên toàn hệ thống', icon: '🚀' },
    ],
  },
  {
    key: 'diamond',
    name: 'Siêu Phẩm',
    badge: '💎',
    color: 'from-cyan-400 to-blue-600',
    borderColor: 'border-cyan-400/40',
    minEarned: 2000000,
    bonusPct: 8,
    rewardCash: 200000,
    perks: [
      { title: 'Thưởng +8% Hoàn Tiền', desc: 'Nhận mức thưởng hoàn tiền VIP đỉnh cao +8%', icon: '💎' },
      { title: 'Quà Sinh Nhật 50.000đ', desc: 'Tặng quà mừng sinh nhật trực tiếp vào ví', icon: '🎂' },
      { title: 'Thưởng Thăng Hạng', desc: 'Nhận ngay tiền thưởng khi đạt mốc Siêu Phẩm Diamond', icon: '🎉' },
      { title: 'Viền Avatar Neon Kim Cương', desc: 'Viền Neon xanh ngọc lấp lánh khẳng định đẳng cấp', icon: '✨' },
    ],
  },
  {
    key: 'legend',
    name: 'Huyền Thoại',
    badge: '👑',
    color: 'from-fuchsia-500 via-purple-600 to-amber-500',
    borderColor: 'border-fuchsia-500/50',
    minEarned: 5000000,
    bonusPct: 10,
    rewardCash: 500000,
    perks: [
      { title: 'Thưởng +10% Hoàn Tiền Max', desc: 'Mức thưởng tối đa trên toàn bộ đơn hàng', icon: '👑' },
      { title: 'Thưởng Thăng Hạng Khủng', desc: 'Phần thưởng khủng chuyển thẳng vào ví', icon: '💰' },
      { title: 'Quà Tết & Độc Quyền Năm', desc: 'Gửi quà tặng độc quyền mỗi dịp lễ Tết', icon: '🧧' },
      { title: 'Chăm Sóc 1-1 VIP Manager', desc: 'Có Chuyên viên hỗ trợ riêng 24/7 giải quyết mọi đơn hàng', icon: '🛡️' },
    ],
  },
];

export default function Membership() {
  const { user } = useAuth();
  const currentRankKey = user?.rankInfo?.rankKey || 'bronze';
  const [selectedRankKey, setSelectedRankKey] = useState(currentRankKey);
  const [ranksList, setRanksList] = useState(DEFAULT_RANKS);
  const [vipTheme, setVipTheme] = useState('theme1_galaxy');

  useEffect(() => {
    publicApi.config().then((cfg) => {
      if (cfg?.membershipVipTheme) {
        setVipTheme(cfg.membershipVipTheme);
      }
      if (cfg?.vipRanks) {
        const v = cfg.vipRanks;
        setRanksList(DEFAULT_RANKS.map((r) => {
          if (v[r.key]) {
            const conf = v[r.key];
            const updated = {
              ...r,
              minEarned: conf.minEarned ?? r.minEarned,
              bonusPct: conf.bonusPct ?? r.bonusPct,
              rewardCash: conf.rewardCash ?? r.rewardCash,
            };
            updated.perks = updated.perks.map((p) => {
              if (p.title.includes('Thưởng +') || p.title.includes('Thưởng %')) {
                return {
                  ...p,
                  title: updated.bonusPct > 0 ? `Thưởng +${updated.bonusPct}% Hoàn Tiền` : 'Thưởng % Hoàn Tiền',
                  desc:
                    updated.bonusPct > 0
                      ? `Tặng thêm +${updated.bonusPct}% tiền thưởng hoàn tiền cho mỗi đơn hàng thành công`
                      : 'Mức hoàn tiền tiêu chuẩn từ Sộp Pe & Tóp Tóp Sốp',
                };
              }
              if (p.title.includes('Thưởng Thăng Hạng') && updated.rewardCash > 0) {
                return { ...p, desc: `Nhận ngay ${formatVnd(updated.rewardCash)} khi thăng hạng` };
              }
              return p;
            });
            return updated;
          }
          return r;
        }));
      }
    }).catch(() => {});
  }, []);

  const activeRank = ranksList.find((r) => r.key === selectedRankKey) || ranksList[0];

  const getThemeClass = (theme) => {
    switch (theme) {
      case 'theme2_cyberpunk':
        return 'bg-gradient-to-r from-slate-950 via-zinc-900 to-amber-950 text-white shadow-2xl border-2 border-amber-500/60 ring-4 ring-amber-500/20';
      case 'theme3_glass_light':
        return 'bg-gradient-to-br from-white via-amber-50/40 to-slate-100 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/40 text-slate-900 dark:text-white shadow-2xl border-2 border-amber-300 dark:border-amber-700/60';
      case 'theme4_emerald':
        return 'bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-950 text-white shadow-2xl border-2 border-emerald-500/50 ring-4 ring-emerald-500/10';
      case 'theme1_galaxy':
      default:
        return 'bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900 text-white shadow-2xl border border-purple-900/40';
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <WorkspacePageHeader
        icon="users"
        eyebrow="Đặc Quyền Thành Viên"
        title="Cấp Bậc & Ưu Đãi VIP CashZone"
        description="Tích lũy mua sắm càng nhiều, nhận thưởng hoàn tiền càng cao và tận hưởng hàng loạt đặc quyền VIP!"
      />

      {/* Dynamic VIP Hero Card (Selectable Admin Theme) */}
      <div className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 transition-all duration-500 ${getThemeClass(vipTheme)}`}>
        <div className="absolute -top-32 -right-32 h-80 w-80 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <UserAvatar size="xl" showBadge={true} />
            <div className="space-y-1 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                <h1 className="text-2xl font-black">{user?.name || 'Thành viên CashZone'}</h1>
                <span className="rounded-full bg-amber-500/20 px-3.5 py-1 text-xs font-black text-amber-600 dark:text-amber-300 border border-amber-500/40 shadow-sm">
                  {user?.rankInfo?.rankBadge} Hạng {user?.rankInfo?.rankName || 'Tân Thủ'}
                </span>
              </div>
              <p className="text-xs opacity-80">
                Thu nhập tích lũy: <strong className="text-amber-500 dark:text-amber-400 font-mono text-sm">{formatVnd(user?.rankInfo?.currentEarned || 0)}</strong>
              </p>
              {user?.rankInfo?.nextRankName && (
                <p className="text-xs opacity-90">
                  Cần thêm <strong className="font-mono text-amber-500 dark:text-amber-300">{formatVnd(user?.rankInfo?.amountNeeded || 0)}</strong> để lên <strong>{user?.rankInfo?.nextRankName}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Progress Bar Container */}
          <div className="w-full md:w-80 space-y-2 rounded-2xl bg-black/10 dark:bg-white/5 p-4 border border-black/10 dark:border-white/10 backdrop-blur-md">
            <div className="flex justify-between text-xs font-bold">
              <span>Tiến trình thăng hạng</span>
              <span className="text-amber-500 dark:text-amber-400 font-mono">{user?.rankInfo?.progressPct || 0}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800/40 dark:bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-emerald-500 to-purple-500 transition-all duration-500"
                style={{ width: `${user?.rankInfo?.progressPct || 0}%` }}
              />
            </div>
            <div className="text-[11px] opacity-75 text-center">
              🗓️ {user?.rankInfo?.daysAttached || 1} ngày gắn bó cùng CashZone.Vn
            </div>
          </div>
        </div>
      </div>

      {/* Tier Selector Tabs (AccessTrade Style Horizontal Scroll) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        {ranksList.map((r) => {
          const isSelected = r.key === selectedRankKey;
          const isCurrentRank = r.key === currentRankKey;

          return (
            <button
              key={r.key}
              type="button"
              onClick={() => setSelectedRankKey(r.key)}
              className={`flex shrink-0 items-center gap-2.5 rounded-2xl px-5 py-3.5 text-xs font-black transition-all ${
                isSelected
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xl scale-105'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="text-lg">{r.badge}</span>
              <div className="text-left">
                <div className="flex items-center gap-1">
                  <span>{r.name}</span>
                  {isCurrentRank && (
                    <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.2 text-[9px] text-emerald-400 font-bold">
                      Hiện tại
                    </span>
                  )}
                </div>
                <div className="text-[10px] opacity-70 font-mono">
                  {r.minEarned === 0 ? 'Từ 0đ' : `>= ${formatVnd(r.minEarned)}`}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Tier Perks Showcase */}
      <div className="rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{activeRank.badge}</span>
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                Hạng {activeRank.name}
                {activeRank.bonusPct > 0 && (
                  <span className="rounded-full bg-rose-500/10 px-3 py-0.5 text-xs font-black text-rose-500 border border-rose-500/20">
                    +{activeRank.bonusPct}% Hoàn Tiền Bonus
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Mốc thu nhập hoàn tiền yêu cầu: <strong className="text-slate-800 dark:text-slate-200 font-mono">{formatVnd(activeRank.minEarned)}</strong>
              </p>
            </div>
          </div>

          {activeRank.rewardCash && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 flex items-center gap-3">
              <span className="text-2xl">🎁</span>
              <div>
                <div className="text-xs font-bold text-amber-800 dark:text-amber-300">Thưởng thăng hạng</div>
                <div className="text-sm font-black text-amber-600 dark:text-amber-400 font-mono">+{formatVnd(activeRank.rewardCash)}</div>
              </div>
            </div>
          )}
        </div>

        {/* Perks Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
          {activeRank.perks.map((p, idx) => (
            <div
              key={idx}
              className="flex items-start gap-4 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 p-4 transition hover:shadow-md"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-xl shadow-xs">
                {p.icon}
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{p.title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Leaderboard Top 10 Sever */}
      <Leaderboard />
    </div>
  );
}
