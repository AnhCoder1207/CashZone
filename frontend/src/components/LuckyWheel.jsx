import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, formatVnd } from '../lib/api';
import { day } from '../lib/format';
import { Notice } from './ui';

const TURN = 4200;
const plain = (name) =>
  String(name || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/đđ/g, 'đ')
    .trim()
    .toLocaleLowerCase('vi-VN')
    .replace(/^./, (letter) => letter.toLocaleUpperCase('vi-VN'))
    .replace(/highlands/gi, 'Highlands');
const short = (prize) => (prize.rewardAmount > 0 ? formatVnd(prize.rewardAmount) : prize.type === 'voucher' ? 'Voucher' : 'Lần sau');

function point(radius, degrees) {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [150 + radius * Math.cos(angle), 150 + radius * Math.sin(angle)];
}

function slice(from, to) {
  const [x1, y1] = point(138, from);
  const [x2, y2] = point(138, to);
  return `M150 150L${x1} ${y1}A138 138 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}Z`;
}

const FILLS = [
  ['rgb(var(--brand-600))', '#fff'],
  ['rgb(var(--brand-100))', 'rgb(var(--brand-900))'],
  ['rgb(var(--brand-800))', '#fff'],
  ['rgb(var(--accent-100))', 'rgb(var(--accent-900))'],
];

/** Vòng quay: mỗi chuỗi 7 ngày điểm danh được một lượt. Kết quả do máy chủ quyết định, vòng chỉ dừng đúng ô đó. */
export default function LuckyWheel() {
  const { user, refresh } = useAuth();
  const [prizes, setPrizes] = useState([]);
  const [open, setOpen] = useState(true);
  const [spins, setSpins] = useState(0);
  const [streak, setStreak] = useState(0);
  const [history, setHistory] = useState([]);
  const [angle, setAngle] = useState(0);
  const [turning, setTurning] = useState(false);
  const [won, setWon] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [wheel, checkin] = await Promise.allSettled([api('/gamification/lucky-wheel-config'), user ? api('/gamification/checkin-status') : null]);
    if (wheel.status === 'fulfilled') {
      setPrizes(wheel.value?.config?.prizes || []);
      setOpen(wheel.value?.config?.enabled !== false);
    } else setError('Chưa tải được vòng quay. Bạn thử lại sau nhé.');
    if (checkin.status === 'fulfilled' && checkin.value) {
      setSpins(checkin.value.spinsAvailable || 0);
      setStreak(Math.min(7, checkin.value.currentStreak || 0));
      setHistory((checkin.value.wheelHistory || []).filter((item) => /Vòng quay/i.test(item.description || '')));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const step = 360 / (prizes.length || 1);

  async function spin() {
    setTurning(true);
    setWon(null);
    setError('');
    try {
      const res = await api('/gamification/lucky-spin', { method: 'POST' });
      const target = 360 - (res.winningIndex * step + step / 2);
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setAngle((now) => now + 1800 + ((target - (now % 360) + 360) % 360));
      setTimeout(
        async () => {
          setTurning(false);
          setWon(res.prize);
          setSpins(res.spinsAvailable ?? 0);
          await Promise.allSettled([load(), refresh?.()]);
        },
        calm ? 50 : TURN
      );
    } catch (err) {
      setTurning(false);
      setError(err.message || 'Chưa quay được lúc này. Bạn thử lại nhé.');
    }
  }

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16">
      <div className="mx-auto w-full max-w-[24rem]">
        <svg viewBox="0 0 300 312" role="img" aria-label={`Vòng quay ${prizes.length} phần thưởng`} className="block w-full">
          <ellipse cx="150" cy="300" rx="104" ry="9" fill="rgb(var(--shade))" opacity=".14" />
          <circle cx="150" cy="150" r="148" fill="rgb(var(--brand-900))" />
          <circle cx="150" cy="148" r="145" fill="rgb(var(--brand-700))" />
          <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: '150px 150px', transition: turning ? `transform ${TURN}ms cubic-bezier(.12,.75,.15,1)` : 'none' }}>
            {prizes.map((prize, index) => {
              const [fill, ink] = FILLS[index % FILLS.length];
              return (
                <g key={prize.id || index}>
                  <path d={slice(index * step, (index + 1) * step)} fill={fill} stroke="rgb(var(--brand-900))" strokeWidth="1.5" />
                  <text x="150" y="46" fill={ink} fontSize="15" fontWeight="700" textAnchor="middle" transform={`rotate(${index * step + step / 2} 150 150)`}>
                    {short(prize)}
                  </text>
                </g>
              );
            })}
          </g>
          <circle cx="150" cy="152" r="30" fill="rgb(var(--shade))" opacity=".25" />
          <circle cx="150" cy="150" r="29" fill="#fff" />
          <circle cx="150" cy="150" r="20" fill="rgb(var(--brand-600))" />
          <path d="M138 2H162L150 30Z" fill="rgb(var(--accent-500))" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      </div>

      <div className="min-w-0">
        <h2 className="text-2xl font-bold">{spins > 0 ? `Bạn có ${spins} lượt quay` : 'Điểm danh đủ 7 ngày, quay một lượt'}</h2>
        <p className="mt-2 soft">
          {spins > 0 ? 'Tiền trúng cộng thẳng vào ví.' : `Chuỗi hiện tại ${streak} trên 7 ngày. Mỗi lần đủ chuỗi được thêm một lượt.`}
        </p>
        <button type="button" className="btn-primary btn-tall mt-5" disabled={turning || !open || !user || spins < 1} onClick={spin}>
          {turning ? 'Đang quay' : open ? 'Quay thưởng' : 'Đang tạm dừng'}
        </button>
        <div aria-live="polite" className="mt-4 grid gap-3">
          {won && <Notice tone={won.rewardAmount > 0 ? 'good' : 'info'}>{won.rewardAmount > 0 ? `Bạn trúng ${formatVnd(won.rewardAmount)}, đã cộng vào ví.` : `Kết quả: ${plain(won.name)}.`}</Notice>}
          <Notice tone="bad">{error}</Notice>
        </div>
        {history.length > 0 && (
          <>
            <h3 className="mt-6 font-semibold">Các lần quay trước</h3>
            <ul className="mt-1 divided">
              {history.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-2.5">
                  <span className="soft">{day(item.created_at)}</span>
                  <span className="money">{Number(item.amount) > 0 ? `+${formatVnd(item.amount)}` : plain(item.description.split(':').slice(1).join(':'))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
