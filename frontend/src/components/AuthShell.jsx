import { Link } from 'react-router-dom';
import Icon from './Icon';
import Logo from './Logo';

const benefits = [
  {
    icon: 'link',
    title: 'Tạo link hoàn tiền',
    description: 'Mỗi link gắn với đúng tài khoản của bạn.',
  },
  {
    icon: 'orders',
    title: 'Theo dõi từng đơn',
    description: 'Biết đơn đang chờ, đối soát hay đã cộng tiền.',
  },
  {
    icon: 'withdraw',
    title: 'Rút tiền khi đủ số dư',
    description: 'Nhận về ngân hàng hoặc MoMo đã lưu.',
  },
];

export default function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}) {
  return (
    <div className="auth-surface px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[28px] border border-[#e8ddd0] bg-white shadow-[0_30px_90px_-48px_rgba(50,36,20,0.5)] dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="brand-panel hidden min-h-[640px] flex-col justify-between p-9 lg:flex">
          <div className="relative z-10">
            <Link to="/" className="inline-flex">
              <Logo size="lg" dark />
            </Link>
            <div className="mt-16 text-[11px] font-black uppercase tracking-[0.17em] text-brand-300">
              Một tài khoản cho mọi khoản hoàn
            </div>
            <h2 className="mt-3 max-w-md text-4xl font-black leading-tight tracking-[-0.05em]">
              Link, đơn hàng và số dư nằm cùng một chỗ.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-slate-300">
              Đăng nhập để tiếp tục từ đúng nơi bạn đã dừng. CashZone lưu lịch sử
              link và cập nhật tiền hoàn theo báo cáo từ đối tác.
            </p>
          </div>

          <div className="relative z-10 space-y-3">
            {benefits.map((benefit) => (
              <div
                key={benefit.title}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-400/15 text-brand-200">
                  <Icon name={benefit.icon} size={17} />
                </span>
                <div>
                  <div className="text-sm font-black text-white">{benefit.title}</div>
                  <div className="mt-0.5 text-xs leading-5 text-slate-400">
                    {benefit.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>

        <main className="flex min-w-0 flex-col justify-center p-5 sm:p-9 lg:p-12">
          <div className="mx-auto w-full max-w-md">
            {/* Thanh điều hướng Mobile kèm nút Quay lại và Logo */}
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.history.length > 1) {
                    window.history.back();
                  } else {
                    window.location.href = '/';
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs font-black text-slate-700 shadow-xs hover:bg-slate-100 active:scale-95 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-200 cursor-pointer"
              >
                <span>←</span>
                <span>Quay lại</span>
              </button>
              <Link to="/" className="inline-flex">
                <Logo size="sm" />
              </Link>
            </div>

            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-shopee">
              {eyebrow}
            </div>
            <h1 className="mt-2 text-3xl font-black leading-tight tracking-[-0.045em] text-ink dark:text-white">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              {description}
            </p>

            <div className="mt-7">{children}</div>
            {footer && (
              <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500 dark:border-slate-800">
                {footer}
              </div>
            )}

            <div className="mt-7 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5 lg:hidden dark:border-slate-800">
              {benefits.map((benefit) => (
                <div key={benefit.title} className="text-center">
                  <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
                    <Icon name={benefit.icon} size={16} />
                  </span>
                  <div className="mt-2 text-[10px] font-bold leading-4 text-slate-500">
                    {benefit.title}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
