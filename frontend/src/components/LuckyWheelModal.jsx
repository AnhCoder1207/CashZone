import { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { api, formatVnd } from '../lib/api';
import { useAuth } from '../context/AuthContext';

const DEFAULT_PRIZES = [
  { id: 1, name: '1.000đ Tiền Mặt', val: '1.000đ', sub: 'TIỀN MẶT', icon: '💵', rewardAmount: 1000, color: '#10B981' },
  { id: 2, name: '2.000đ Tiền Mặt', val: '2.000đ', sub: 'TIỀN MẶT', icon: '💰', rewardAmount: 2000, color: '#F59E0B' },
  { id: 3, name: 'Voucher Highlands Mua 1 Tặng 1', val: 'Highlands', sub: 'VOUCHER', icon: '☕', rewardAmount: 0, color: '#059669' },
  { id: 4, name: '5.000đ Tiền Mặt', val: '5.000đ', sub: 'TIỀN MẶT', icon: '⚡', rewardAmount: 5000, color: '#D97706' },
  { id: 5, name: '10.000đ Đại Thưởng 🎉', val: '10.000đ', sub: 'ĐẠI THƯỞNG', icon: '💎', rewardAmount: 10000, color: '#047857' },
  { id: 6, name: 'Chúc Bạn May Mắn Lần Sau', val: 'May Mắn', sub: 'HỘP QUÀ', icon: '🎁', rewardAmount: 0, color: '#B45309' },
];

function polarToCartesian(cx, cy, r, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(angleInRadians),
    y: cy + r * Math.sin(angleInRadians),
  };
}

function describeArc(x, y, radius, startAngle, endAngle) {
  const start = polarToCartesian(x, y, radius, endAngle);
  const end = polarToCartesian(x, y, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M', x, y,
    'L', start.x, start.y,
    'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y,
    'Z',
  ].join(' ');
}

export default function LuckyWheelModal({ isOpen, onClose, isInline = false }) {
  const { user, refresh } = useAuth();
  const [prizes, setPrizes] = useState(DEFAULT_PRIZES);
  const [spinsAvailable, setSpinsAvailable] = useState(0);
  const [streak, setStreak] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [wonPrize, setWonPrize] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [historyLogs, setHistoryLogs] = useState([]);

  const loadWheelConfig = async () => {
    try {
      const res = await api('/gamification/lucky-wheel-config');
      if (res?.config?.prizes && res.config.prizes.length > 0) {
        const mapped = res.config.prizes.map((p, i) => {
          const def = DEFAULT_PRIZES[i % DEFAULT_PRIZES.length];
          return {
            ...p,
            val: p.rewardAmount ? formatVnd(p.rewardAmount) : (p.name.split(' ')[0] || def.val),
            sub: p.rewardAmount ? 'TIỀN MẶT' : (p.type === 'voucher' ? 'VOUCHER' : 'HỘP QUÀ'),
            icon: p.icon || def.icon,
            color: p.color || def.color,
          };
        });
        setPrizes(mapped);
      }
      if (res?.spinsAvailable !== undefined) {
        setSpinsAvailable(res.spinsAvailable);
      }
    } catch {}

    if (user) {
      try {
        const checkinRes = await api('/gamification/checkin-status');
        if (checkinRes) {
          setStreak(checkinRes.currentStreak || 0);
          if (checkinRes.spinsAvailable !== undefined) {
            setSpinsAvailable(checkinRes.spinsAvailable);
          }
          if (Array.isArray(checkinRes.wheelHistory) && checkinRes.wheelHistory.length > 0) {
            setHistoryLogs(checkinRes.wheelHistory);
          } else if (Array.isArray(checkinRes.recentLogs)) {
            setHistoryLogs(
              checkinRes.recentLogs.map((l, idx) => ({
                id: `log_${idx}`,
                amount: l.reward_amount,
                description: `Điểm danh tích chuỗi ngày ${l.date}`,
                created_at: l.created_at || l.date,
              }))
            );
          }
        }
      } catch {}
    }
  };

  useEffect(() => {
    if (isOpen || isInline) {
      loadWheelConfig();
    }
  }, [isOpen, isInline, user]);

  if (!isOpen && !isInline) return null;

  const spinWheel = async () => {
    if (spinning) return;
    if (spinsAvailable <= 0) {
      setErrorMsg('Bạn chưa có lượt quay khả dụng. Hãy điểm danh 7 ngày liên tiếp để nhận lượt quay!');
      return;
    }

    setSpinning(true);
    setWonPrize(null);
    setErrorMsg('');

    try {
      const res = await api('/gamification/lucky-spin', { method: 'POST' });

      const winningIdx = res.winningIndex ?? 0;
      const count = prizes.length || 6;
      const sliceAngle = 360 / count;

      const prizeCenterAngle = winningIdx * sliceAngle + sliceAngle / 2;
      const targetAngle = 360 - prizeCenterAngle;

      const nextRotation = rotation + 1800 + (targetAngle - (rotation % 360));
      setRotation(nextRotation);

      if (res.spinsAvailable !== undefined) {
        setSpinsAvailable(res.spinsAvailable);
      } else {
        setSpinsAvailable((prev) => Math.max(0, prev - 1));
      }

      setTimeout(async () => {
        setSpinning(false);
        const prize = res.prize || prizes[winningIdx];
        setWonPrize(prize);

        try {
          confetti({
            particleCount: 150,
            spread: 85,
            origin: { y: 0.5 },
            colors: ['#10b981', '#f59e0b', '#ec4899', '#3b82f6'],
          });
        } catch {}

        await loadWheelConfig();
        if (typeof refresh === 'function') await refresh();
      }, 4500);
    } catch (err) {
      setSpinning(false);
      setErrorMsg(err.message || 'Chưa thể thực hiện lượt quay lúc này');
    }
  };

  const count = prizes.length || 6;
  const sliceAngle = 360 / count;

  const ledBulbs = Array.from({ length: 12 }).map((_, i) => {
    const angle = i * 30;
    const pos = polarToCartesian(150, 150, 142, angle);
    return { ...pos, angle };
  });

  const content = (
    <div className="w-full max-w-lg mx-auto space-y-4">
      {/* Header Banner */}
      <div className="text-center space-y-1.5 pr-6 sm:pr-0">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 text-[11px] font-black uppercase tracking-wider shadow-xs">
          🎡 VÒNG QUAY TÍCH CHUỖI CASHZONE
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          Tích Chuỗi 7 Ngày · Quay Thưởng Tiền Mặt
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          Điểm danh đủ 7 ngày liên tiếp nhận <strong className="text-amber-600 dark:text-amber-400">+1 Lượt Quay Tích Chuỗi</strong> cộng thẳng vào ví.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent border border-amber-300 dark:border-amber-700/70 text-center">
          <span className="text-[10px] font-black text-amber-800 dark:text-amber-300 uppercase tracking-wider block">LƯỢT QUAY KHẢ DỤNG</span>
          <div className="text-lg sm:text-xl font-black text-amber-600 dark:text-amber-400 font-mono mt-0.5 flex items-center justify-center gap-1">
            <span>🎟️</span>
            <span>{spinsAvailable} Lượt</span>
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent border border-emerald-300 dark:border-emerald-700/70 text-center">
          <span className="text-[10px] font-black text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">CHUỖI TÍCH LŨY</span>
          <div className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 flex items-center justify-center gap-1">
            <span>🔥</span>
            <span>{Math.min(7, streak)}/7 Ngày</span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200 text-xs font-extrabold text-center">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Wheel Stage */}
      <div className="relative w-64 h-64 sm:w-76 sm:h-76 mx-auto my-2">
        {/* Top Pointer Arrow */}
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 drop-shadow-xl animate-bounce">
          <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-amber-400" />
        </div>

        {/* Outer Gold Rim */}
        <div className="absolute inset-0 rounded-full border-[10px] border-amber-400 dark:border-amber-500 shadow-[0_8px_30px_rgba(245,158,11,0.3)] z-10 pointer-events-none">
          {ledBulbs.map((led, idx) => (
            <div
              key={idx}
              className="absolute w-3 h-3 rounded-full bg-amber-200 border-2 border-white shadow-[0_0_8px_#FCD34D] animate-pulse"
              style={{
                top: `${(led.y / 300) * 100}%`,
                left: `${(led.x / 300) * 100}%`,
                transform: 'translate(-50%, -50%)',
                animationDelay: `${idx * 150}ms`,
              }}
            />
          ))}
        </div>

        {/* SVG Wheel Rotor */}
        <div
          className="w-full h-full rounded-full overflow-hidden transition-all duration-[4500ms] cubic-bezier(0.15, 0.99, 0.18, 1)"
          style={{ transform: `rotate(${rotation}deg)` }}
        >
          <svg viewBox="0 0 300 300" className="w-full h-full">
            {prizes.map((prize, idx) => {
              const startDeg = idx * sliceAngle;
              const endDeg = (idx + 1) * sliceAngle;
              const midDeg = startDeg + sliceAngle / 2;
              const pathD = describeArc(150, 150, 142, startDeg, endDeg);

              return (
                <g key={idx}>
                  <path
                    d={pathD}
                    fill={prize.color || (idx % 2 === 0 ? '#10B981' : '#F59E0B')}
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <g transform={`rotate(${midDeg}, 150, 150)`}>
                    <text
                      x="150"
                      y="36"
                      fontSize="16"
                      textAnchor="middle"
                      dominantBaseline="central"
                    >
                      {prize.icon || '🎁'}
                    </text>
                    <text
                      x="150"
                      y="60"
                      fill="#FFFFFF"
                      fontSize="11"
                      fontWeight="900"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}
                    >
                      {String(prize.val || prize.name).replace(/đđ/g, 'đ')}
                    </text>
                    <text
                      x="150"
                      y="76"
                      fill="#FEF08A"
                      fontSize="8"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
                    >
                      {prize.sub || 'THƯỞNG'}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Center Spin Button */}
        <button
          type="button"
          disabled={spinning}
          onClick={spinWheel}
          className={`absolute inset-0 m-auto w-18 h-18 rounded-full border-4 border-white text-slate-950 font-black text-sm shadow-[0_8px_25px_rgba(0,0,0,0.4)] z-20 flex flex-col items-center justify-center transition-all ${
            spinning
              ? 'bg-slate-300 cursor-not-allowed opacity-80'
              : 'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 hover:scale-105 active:scale-95 cursor-pointer shadow-amber-500/40'
          }`}
        >
          <span className="text-[11px] uppercase font-black tracking-tight">{spinning ? 'QUAY...' : 'QUAY'}</span>
          <span className="text-[9px] font-extrabold opacity-85">NGAY</span>
        </button>
      </div>

      {/* Won Prize Announcement Card */}
      {wonPrize && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-slate-950 border border-amber-300 text-center font-black text-sm shadow-lg animate-bounce">
          🎉 CHÚC MỪNG BẠN ĐÃ TRÚNG: {String(wonPrize.name || wonPrize.val).replace(/đđ/g, 'đ').toUpperCase()}!
        </div>
      )}

      {/* BẢNG PHẦN THƯỞNG CỤ THỂ */}
      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-wider">
            🎁 CƠ CẤU 6 PHẦN THƯỞNG VÒNG QUAY
          </h4>
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-extrabold uppercase">
            Cộng Ví Tự Động
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {prizes.map((p, idx) => (
            <div
              key={idx}
              className="p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center gap-2.5 shadow-2xs"
            >
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center text-base shrink-0">
                {p.icon || '🎁'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black text-slate-900 dark:text-white truncate">
                  {String(p.name).replace(/đđ/g, 'đ')}
                </div>
                <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  {p.rewardAmount > 0 ? `+${formatVnd(p.rewardAmount)}` : 'Quà tặng'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Lịch sử nhận thưởng vòng quay & tích chuỗi */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-[11px] font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
            <span>📜 LỊCH SỬ NHẬN THƯỞNG TÍCH CHUỖI</span>
          </h4>
          <span className="text-[10px] font-bold text-slate-400">Gần đây</span>
        </div>

        {historyLogs.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-400 font-medium">
            Chưa có lịch sử nhận thưởng. Hãy điểm danh mỗi ngày để nhận quà nhé!
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto pr-1">
            {historyLogs.map((log, i) => (
              <div key={log.id || i} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                    {log.description || 'Thưởng tích chuỗi'}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {log.created_at ? new Date(log.created_at).toLocaleDateString('vi-VN') : ''}
                  </div>
                </div>
                <span className="shrink-0 font-black text-emerald-600 dark:text-emerald-400">
                  +{formatVnd(log.amount || 0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Footer */}
      {!isInline && (
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-xs transition-all cursor-pointer"
        >
          Đóng cửa sổ
        </button>
      )}
    </div>
  );

  if (isInline) {
    return <div className="card !p-4 sm:!p-6">{content}</div>;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[28px] p-4 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Nút X đóng nhanh ở góc trên bên phải */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng vòng quay"
          className="sticky top-0 float-right z-40 -mt-1 -mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-rose-100 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-300 shadow-sm transition cursor-pointer font-black"
        >
          ✕
        </button>
        {content}
      </div>
    </div>
  );
}
