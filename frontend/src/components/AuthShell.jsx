import { Link } from 'react-router-dom';
import { JourneyThing } from './Journey';
import Logo from './Logo';
import { isRunningInAppMode } from '../lib/appMode';

const BEFORE = [
  ['parcel', 'Dán link món hàng', 'Thấy ngay số tiền hoàn'],
  ['slip', 'Mua như bình thường', 'Trên chính shop đó'],
];
const AFTER = [
  ['stamp', 'Shop xác nhận đơn', 'Bạn theo dõi từng bước'],
  ['wallet', 'Tiền về ví', 'Rút về ngân hàng hoặc MoMo'],
];

function Things({ list, side }) {
  return (
    <ul className={`hidden content-center gap-12 lg:grid ${side === 'left' ? 'justify-items-end text-right' : 'justify-items-start'}`}>
      {list.map(([thing, title, text], index) => (
        <li key={thing} className={index % 2 ? (side === 'left' ? 'xl:mr-24 2xl:mr-48' : 'xl:ml-24 2xl:ml-48') : ''}>
          <JourneyThing name={thing} className={`h-28 w-auto xl:h-36 2xl:h-44 ${side === 'left' ? 'ml-auto' : ''}`} />
          <p className="mt-2 text-lg font-bold">{title}</p>
          <p className="text-slate-700 dark:text-slate-300">{text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Khung cho đăng nhập, đăng ký, mật khẩu: mẫu ở giữa, bốn chặng của một đơn đứng hai bên. */
export default function AuthShell({ title, description, children, footer }) {
  return (
    <div className="scene flex min-h-[calc(100svh-4rem)] items-center py-6 sm:py-10">
      <div data-frame className="grid w-full gap-x-12 lg:grid-cols-[minmax(0,1fr)_27rem_minmax(0,1fr)] xl:gap-x-20">
        <Things list={BEFORE} side="left" />
        <div className="mx-auto w-full max-w-[27rem]">
          {isRunningInAppMode() && (
            <Link to="/" className="mb-5 flex justify-center" aria-label="CashZone, về trang chủ">
              <Logo />
            </Link>
          )}
          <main className="rounded-2xl bg-[var(--ground)] p-5 shadow-float sm:p-7">
            <h1 className="text-2xl font-bold">{title}</h1>
            {description && <p className="mt-1.5 soft">{description}</p>}
            <div className="mt-6">{children}</div>
            {footer && <div className="mt-6 border-t border-slate-200 pt-4 text-center dark:border-slate-800">{footer}</div>}
          </main>
        </div>
        <Things list={AFTER} side="right" />
      </div>
    </div>
  );
}

export const authLink = 'reach font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300';
