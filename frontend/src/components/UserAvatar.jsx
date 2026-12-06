import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-20 w-20 text-2xl',
  xl: 'h-28 w-28 text-3xl font-black',
};

const RANK_RINGS = {
  bronze: 'ring-3 ring-amber-700 shadow-[0_0_12px_rgba(180,83,9,0.5)]',
  silver: 'ring-3 ring-slate-300 dark:ring-slate-300 shadow-[0_0_16px_rgba(203,213,225,0.85)]',
  gold: 'ring-4 ring-amber-400 dark:ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.95)]',
  diamond: 'ring-4 ring-cyan-400 dark:ring-cyan-300 shadow-[0_0_28px_rgba(34,211,238,1)] animate-pulse',
  legend: 'ring-4 ring-fuchsia-500 dark:ring-purple-400 shadow-[0_0_35px_rgba(217,70,239,1)] animate-pulse',
};

const TOP_SERVER_RINGS = {
  1: 'ring-4 ring-amber-400 shadow-[0_0_30px_rgba(251,191,36,1)] animate-pulse',
  2: 'ring-4 ring-sky-300 shadow-[0_0_25px_rgba(56,189,248,0.9)]',
  3: 'ring-4 ring-rose-500 shadow-[0_0_25px_rgba(244,63,94,0.9)]',
};

const RANK_BADGES = {
  bronze: '🥉',
  silver: '🥈',
  gold: '🥇',
  diamond: '💎',
  legend: '👑',
};

function getInitials(name) {
  if (!name) return 'CZ';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function hashColor(name) {
  const colors = [
    'from-emerald-500 to-teal-700',
    'from-blue-500 to-indigo-700',
    'from-purple-500 to-violet-700',
    'from-pink-500 to-rose-700',
    'from-amber-500 to-orange-700',
    'from-cyan-500 to-sky-700',
    'from-fuchsia-500 to-purple-700',
  ];
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export default function UserAvatar({
  user: propUser,
  name: propName,
  avatarUrl: propAvatarUrl,
  size = 'md',
  className = '',
  showBadge = true,
  topRank = null,
}) {
  const { user: authUser } = useAuth();
  const [imgError, setImgError] = useState(false);

  const hasProps = Boolean(propUser || propName !== undefined || propAvatarUrl !== undefined);
  const user = propUser || (hasProps ? null : authUser);

  const sizeClass = SIZES[size] || SIZES.md;
  const rankKey = user?.rankInfo?.rankKey || 'bronze';
  const rankBadge = topRank
    ? (topRank === 1 ? '👑 #1' : topRank === 2 ? '🥈 #2' : '🥉 #3')
    : (user?.rankInfo?.rankBadge || RANK_BADGES[rankKey] || '🥉');
  const ringClass = topRank
    ? (TOP_SERVER_RINGS[topRank] || RANK_RINGS[rankKey])
    : (RANK_RINGS[rankKey] || RANK_RINGS.bronze);

  const avatarUrl = propAvatarUrl !== undefined ? propAvatarUrl : (user?.avatarUrl || user?.avatar_url);
  const name = propName !== undefined ? propName : (user?.name || user?.email || 'User');

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const isLarge = size === 'lg' || size === 'xl';

  return (
    <div className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${className}`}>
      {/* Top 1 Crown Decorator */}
      {topRank === 1 && (
        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-2xl z-20 drop-shadow-[0_2px_8px_rgba(251,191,36,0.9)] animate-bounce">
          👑
        </span>
      )}

      {avatarUrl && !imgError ? (
        <img
          src={avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className={`${sizeClass} ${ringClass} rounded-full object-cover shadow-sm transition-all`}
          onError={() => setImgError(true)}
        />
      ) : (
        <span
          className={`${sizeClass} ${ringClass} inline-flex items-center justify-center rounded-full bg-gradient-to-br ${hashColor(name)} font-black text-white shadow-md select-none transition-all tracking-wider`}
        >
          {getInitials(name)}
        </span>
      )}

      {/* Rank Badge Overlay */}
      {showBadge && (isLarge || topRank) && (
        <span
          className={`absolute -bottom-1 -right-1 flex ${topRank ? 'px-1.5 py-0.5 text-[10px]' : 'h-7 w-7 text-sm'} items-center justify-center rounded-full bg-slate-950 border-2 border-white dark:border-slate-800 font-black text-amber-300 shadow-xl z-10`}
          title={topRank ? `Top ${topRank} Sever` : `Rank ${user?.rankInfo?.rankName || 'Tân Thủ'}`}
        >
          {rankBadge}
        </span>
      )}
    </div>
  );
}
