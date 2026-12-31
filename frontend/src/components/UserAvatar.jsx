import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

const SIZES = {
  xs: 'h-7 w-7 text-2xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-20 w-20 text-2xl',
  xl: 'h-24 w-24 text-3xl',
};

const RANKS = {
  bronze: ['Đồng', 'bg-amber-800 text-white', 'ring-amber-700'],
  silver: ['Bạc', 'bg-slate-600 text-white', 'ring-slate-400'],
  gold: ['Vàng', 'bg-amber-400 text-amber-950', 'ring-amber-400'],
  diamond: ['Kim cương', 'bg-sky-700 text-white', 'ring-sky-400'],
  legend: ['Huyền thoại', 'bg-violet-700 text-white', 'ring-violet-400'],
};

const GROUNDS = ['bg-brand-700', 'bg-blue-700', 'bg-violet-700', 'bg-rose-700', 'bg-amber-700', 'bg-teal-700', 'bg-slate-700'];

function initials(name) {
  const parts = String(name || 'CZ').trim().split(/\s+/);
  return (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0].slice(0, 2)).toUpperCase();
}

const ground = (name) => GROUNDS[[...String(name || '')].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % GROUNDS.length];

export default function UserAvatar({ user: given, name: givenName, avatarUrl: givenUrl, size = 'md', className = '', showBadge = true, topRank = null }) {
  const { user: me } = useAuth();
  const [failed, setFailed] = useState(false);
  const user = given || (givenName !== undefined || givenUrl !== undefined ? null : me);
  const url = givenUrl !== undefined ? givenUrl : user?.avatarUrl || user?.avatar_url;
  const name = givenName !== undefined ? givenName : user?.name || user?.email || 'CZ';
  const large = size === 'lg' || size === 'xl';
  const [rankName, badge, ring] = RANKS[user?.rankInfo?.rankKey] || RANKS.bronze;
  const look = `${SIZES[size] || SIZES.md} rounded-full ${showBadge && large ? `ring-4 ${ring}` : ''}`;

  useEffect(() => setFailed(false), [url]);

  return (
    <span className={`relative inline-flex shrink-0 rounded-full ${className}`}>
      {url && !failed ? (
        <img src={url} alt="" referrerPolicy="no-referrer" className={`${look} object-cover`} onError={() => setFailed(true)} />
      ) : (
        <span aria-hidden="true" className={`${look} ${ground(name)} grid select-none place-items-center font-bold text-white`}>
          {initials(name)}
        </span>
      )}
      {topRank ? (
        <span className={`absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-md px-2 py-0.5 text-xs font-bold ${RANKS[['gold', 'silver', 'bronze'][topRank - 1]]?.[1] || badge}`}>
          {topRank}
        </span>
      ) : (
        showBadge &&
        large && (
          <span role="img" aria-label={`Hạng ${user?.rankInfo?.rankName || rankName}`} className={`absolute -bottom-0.5 -right-0.5 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--ground)] ${badge}`}>
            <Icon name={user?.rankInfo?.rankKey === 'legend' ? 'crown' : 'award'} size={16} />
          </span>
        )
      )}
    </span>
  );
}
