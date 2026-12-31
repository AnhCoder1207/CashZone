/** @type {import('tailwindcss').Config} */

// Mọi màu đọc từ biến trong src/index.css. Mỗi màu một việc:
// brand = nút và tiền về · amber/orange = điểm cần nhìn · rose/red = lỗi · blue... = thông tin.
const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const scale = (name) =>
  Object.fromEntries(steps.map((step) => [step, `rgb(var(--${name}-${step}) / <alpha-value>)`]));

const brand = scale('brand');
const neutral = scale('neutral');
const accent = scale('accent');
const danger = scale('danger');
const info = scale('info');

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand,
        emerald: brand,
        teal: brand,
        green: brand,
        lime: brand,
        slate: neutral,
        gray: neutral,
        zinc: neutral,
        amber: accent,
        orange: accent,
        yellow: accent,
        rose: danger,
        red: danger,
        pink: danger,
        blue: info,
        sky: info,
        cyan: info,
        indigo: info,
        violet: info,
        purple: info,
        fuchsia: info,
        shopee: 'rgb(var(--accent-600) / <alpha-value>)',
        ink: 'var(--ink)',
        cream: 'var(--page-ground)',
        line: 'var(--line)',
      },
      fontFamily: {
        sans: ['Be Vietnam Pro', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      fontWeight: { medium: '400', semibold: '600', bold: '600', extrabold: '700', black: '700' },
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1.05rem' }],
        xs: ['0.8125rem', { lineHeight: '1.2rem' }],
        sm: ['0.9rem', { lineHeight: '1.4rem' }],
      },
      borderRadius: { lg: '0.5rem', xl: '0.625rem', '2xl': '0.75rem', '3xl': '1rem' },
      boxShadow: {
        '2xs': '0 1px 1px rgb(var(--shade) / 0.04)',
        xs: '0 1px 2px rgb(var(--shade) / 0.05)',
        sm: '0 1px 2px rgb(var(--shade) / 0.06)',
        md: '2px 4px 12px -4px rgb(var(--shade) / 0.14)',
        lg: '4px 10px 26px -12px rgb(var(--shade) / 0.24)',
        xl: '6px 16px 40px -18px rgb(var(--shade) / 0.3)',
        '2xl': '10px 26px 64px -24px rgb(var(--shade) / 0.38)',
        soft: '4px 12px 34px -18px rgb(var(--shade) / 0.28)',
        float: '10px 26px 64px -26px rgb(var(--shade) / 0.36)',
      },
      // Huy hiệu không nhấp nháy, nút không nhảy
      animation: { ping: 'none', bounce: 'none' },
    },
  },
  plugins: [],
};
