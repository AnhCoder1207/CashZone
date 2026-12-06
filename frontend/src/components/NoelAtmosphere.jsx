import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

const SNOWFLAKE_COUNT = 22;

export default function NoelAtmosphere() {
  const { themeMode, snowEnabled } = useTheme();

  const flakes = useMemo(() => {
    return Array.from({ length: SNOWFLAKE_COUNT }, (_, i) => {
      const left = ((i * 37) % 100) + ((i % 3) * 0.7);
      const duration = 13 + (i % 9) * 2;
      const delay = -((i * 1.9) % 16);
      const size = i % 5 === 0 ? 12 : i % 3 === 0 ? 9 : 7;
      const opacity = i % 4 === 0 ? 0.65 : 0.4;
      const sway = i % 2 === 0 ? 'noel-snow-sway-a' : 'noel-snow-sway-b';
      const symbol = i % 5 === 0 ? '❅' : i % 3 === 0 ? '❆' : '•';
      return { id: i, left, duration, delay, size, opacity, sway, symbol };
    });
  }, []);

  if (themeMode !== 'noel') return null;

  return (
    <>
      {/* Hiệu ứng Tuyết rơi Mùa Đông tinh tế (GPU-accelerated, không loang màu, không cản click) */}
      {snowEnabled && (
        <div
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
          aria-hidden="true"
        >
          {flakes.map((f) => (
            <span
              key={f.id}
              className={`noel-snowflake ${f.sway} text-slate-400/70 dark:text-white/75`}
              style={{
                left: `${f.left}%`,
                fontSize: `${f.size}px`,
                opacity: f.opacity,
                animationDuration: `${f.duration}s`,
                animationDelay: `${f.delay}s`,
              }}
            >
              {f.symbol}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
