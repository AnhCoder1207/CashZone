import { Link } from 'react-router-dom';
import CashbackArt from './CashbackArt';
import Logo from './Logo';
import { isRunningInAppMode } from '../lib/appMode';

export default function AuthShell({ title, description, children, footer }) {
  return (
    <div className="scene flex min-h-[calc(100svh-4rem)] items-center py-6 sm:py-10">
      <div data-frame className="grid items-center lg:grid-cols-2 lg:gap-x-12">
        <div className="hidden lg:block">
          <CashbackArt />
          <p className="mt-5 text-center text-3xl font-bold tracking-tight">Mua sắm online, <span className="leaf">nhận tiền hoàn</span></p>
          <p className="mt-2 text-center soft">Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo.</p>
        </div>
        <div className="mx-auto w-full max-w-[27rem] 2xl:max-w-[31rem] 2xl:mr-[9%]">
          {isRunningInAppMode() && (
            <Link to="/" className="mb-5 flex justify-center" aria-label="CashZone, về trang chủ">
              <Logo />
            </Link>
          )}
          <section className="rounded-3xl border hair bg-[var(--ground)] p-5 shadow-float sm:p-8">
            <h1 className="text-2xl font-bold">{title}</h1>
            {description && <p className="mt-1.5 soft">{description}</p>}
            <div className="mt-6">{children}</div>
            {footer && <div className="mt-6 border-t border-slate-200 pt-4 text-center dark:border-slate-800">{footer}</div>}
          </section>
        </div>
      </div>
    </div>
  );
}

export const authLink = 'reach font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300';
