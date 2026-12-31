import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CheckinWidget from '../components/CheckinWidget';
import Icon from '../components/Icon';
import { JourneyThing } from '../components/Journey';
import LinkConverter from '../components/LinkConverter';
import WithdrawalList from '../components/WithdrawalList';
import { CopyButton, Empty, Loading, Notice, Page, PageHead, Tabs } from '../components/ui';
import { formatVnd, linksApi, publicApi, walletApi } from '../lib/api';
import { day, dayTime } from '../lib/format';
import useConfig, { terms } from '../lib/useConfig';

const KIND = {
  cashback_approved: 'Hoàn tiền đơn hàng',
  withdraw: 'Rút tiền',
  bonus: 'Thưởng',
  adjust: 'Điều chỉnh số dư',
};

function Purse({ summary, minWithdraw, holdDays }) {
  const balance = Number(summary.balance) || 0;
  const missing = minWithdraw - balance;
  const onTheWay = [
    { thing: 'slip', label: 'Chờ sàn xác nhận', amount: summary.pendingBalance },
    { thing: 'stamp', label: `Đã xác nhận, chờ hết ${summary.holdDays || holdDays} ngày`, amount: summary.heldBalance || summary.heldCashback },
  ];
  return (
    <section className="scene grid overflow-hidden rounded-2xl xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" aria-label="Tiền của bạn">
      <div className="flex items-center gap-6 p-5 sm:p-8">
        <JourneyThing name="wallet" className="h-auto w-40 shrink-0 max-sm:hidden" />
        <div className="min-w-0">
          <p className="text-slate-700 dark:text-slate-200">Rút được ngay</p>
          <p className="money text-4xl text-brand-800 dark:text-brand-200 sm:text-5xl">{formatVnd(balance)}</p>
          {missing > 0 && <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">Thêm {formatVnd(missing)} nữa là đủ mức rút.</p>}
          <div className="mt-5 flex gap-2">
            <Link to="/withdraw" className="btn-primary btn-tall no-underline">
              Rút tiền
            </Link>
            <Link to="/orders" className="btn-secondary btn-tall no-underline">
              {summary.totalOrders ? `Xem ${summary.totalOrders} đơn` : 'Xem đơn hàng'}
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-brand-200 p-5 dark:border-brand-900 sm:px-8 xl:border-l xl:border-t-0 xl:py-7">
        <h2 className="font-semibold">Đang trên đường về ví</h2>
        <dl className="mt-2">
          {onTheWay.map((step) => (
            <div key={step.thing} className="flex items-center gap-4 py-2">
              <JourneyThing name={step.thing} className="h-auto w-16 shrink-0" />
              <dt className="min-w-0 flex-1 text-slate-700 dark:text-slate-200">{step.label}</dt>
              <dd className="money text-xl">{formatVnd(step.amount)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Banners() {
  const [banners, setBanners] = useState([]);
  const [at, setAt] = useState(0);
  const [still, setStill] = useState(false);
  const config = useConfig();

  useEffect(() => {
    if (!config?.bannerEnabled) return;
    publicApi
      .banners()
      .then((res) => setBanners(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [config?.bannerEnabled]);

  useEffect(() => {
    if (still || banners.length < 2) return undefined;
    const timer = setInterval(() => setAt((n) => (n + 1) % banners.length), 5000);
    return () => clearInterval(timer);
  }, [banners.length, still]);

  if (!banners.length) return null;
  const banner = banners[at % banners.length];
  const picture = <img src={banner.image_url} alt={banner.title || 'Chương trình đang chạy'} className="h-full w-full object-cover" />;
  return (
    <section aria-label="Chương trình đang chạy" onMouseEnter={() => setStill(true)} onMouseLeave={() => setStill(false)} onFocus={() => setStill(true)}>
      <div className="aspect-[21/9] overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800 md:aspect-[5/1]">
        {banner.target_url ? (
          <a href={banner.target_url} target="_blank" rel="noreferrer" className="block h-full">
            {picture}
          </a>
        ) : (
          picture
        )}
      </div>
      {banners.length > 1 && (
        <div className="mt-1 flex justify-center">
          {banners.map((one, index) => (
            <button
              key={one.id || index}
              type="button"
              className="grid h-9 w-9 place-items-center !p-0"
              aria-label={`Xem chương trình ${index + 1}`}
              aria-current={index === at || undefined}
              onClick={() => {
                setAt(index);
                setStill(true);
              }}
            >
              <span className={`h-2 rounded-full transition-[width,background-color] ${index === at ? 'w-5 bg-brand-600 dark:bg-brand-400' : 'w-2 bg-slate-300 dark:bg-slate-600'}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Transactions({ items }) {
  const [shown, setShown] = useState(10);
  if (!items.length) {
    return <Empty icon="activity" title="Ví chưa có biến động" text="Khi đơn được cộng tiền hoặc bạn điểm danh, từng khoản sẽ ghi lại ở đây." />;
  }
  return (
    <>
      <ul className="divided">
        {items.slice(0, shown).map((item) => {
          const plus = Number(item.amount) >= 0;
          return (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p data-cut className="font-semibold">{item.description || KIND[item.type] || 'Giao dịch ví'}</p>
                <p className="text-sm soft">{dayTime(item.createdAt || item.created_at)}</p>
              </div>
              <span className={`money ${plus ? 'leaf' : ''}`}>
                {plus ? '+' : ''}
                {formatVnd(item.amount)}
              </span>
            </li>
          );
        })}
      </ul>
      {items.length > shown && (
        <button type="button" className="btn-quiet mt-2" onClick={() => setShown((n) => n + 20)}>
          Xem thêm {Math.min(20, items.length - shown)} khoản
        </button>
      )}
    </>
  );
}

function RecentLinks({ items }) {
  if (!items.length) {
    return <Empty icon="link" title="Chưa tạo link nào" text="Dán link món hàng vào ô phía trên, link hoàn tiền sẽ lưu lại ở đây để mở lại sau." />;
  }
  return (
    <>
      <ul className="divided">
        {items.slice(0, 8).map((item) => {
          const href = item.shortUrl || item.short_url;
          return (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p data-cut className="font-semibold">{item.productName || 'Sản phẩm đã tạo link'}</p>
                <p className="text-sm soft">{day(item.createdAt || item.created_at)}</p>
              </div>
              {href && (
                <a href={href} target="_blank" rel="noreferrer" className="btn-secondary shrink-0 no-underline">
                  Mở để mua
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <Link to="/links" className="btn-quiet mt-2 no-underline">
        Xem mọi link đã tạo
      </Link>
    </>
  );
}

const SHORTCUTS = [
  { to: '/missions', icon: 'target', label: 'Nhiệm vụ có thưởng' },
  { to: '/vouchers', icon: 'tag', label: 'Mã giảm giá đang phát' },
  { to: '/claim', icon: 'claim', label: 'Mua rồi mà chưa thấy đơn' },
];

export default function Dashboard() {
  const { user, refresh } = useAuth();
  const config = useConfig();
  const { minWithdraw, holdDays } = terms(config);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('transactions');

  const load = useCallback(async () => {
    setError('');
    try {
      const [summary, txs, withdrawals, links] = await Promise.all([
        walletApi.summary(),
        walletApi.transactions().catch(() => ({})),
        walletApi.withdrawals().catch(() => ({})),
        linksApi.mine().catch(() => ({})),
      ]);
      setData({ summary, txs: txs.transactions || [], withdrawals: withdrawals.withdrawals || [], links: links.links || [] });
    } catch (err) {
      setError(err.message || 'Chưa tải được ví của bạn.');
    }
  }, []);

  useEffect(() => {
    load();
    refresh();
    const again = () => linksApi.mine().then((res) => setData((now) => now && { ...now, links: res.links || [] })).catch(() => {});
    window.addEventListener('links-updated', again);
    return () => window.removeEventListener('links-updated', again);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const name = String(user?.name || '').trim().split(/\s+/).at(-1);
  const code = data?.summary.referralCode;

  return (
    <Page>
      <PageHead title={name ? `Chào ${name}` : 'Ví của bạn'} text="Dán link trước khi mua, tiền hoàn sẽ đi dần về ví." />

      {error && (
        <Notice tone="bad">
          {error}{' '}
          <button type="button" className="!p-0 font-semibold underline underline-offset-4" onClick={load}>
            Tải lại
          </button>
        </Notice>
      )}
      {!data && !error && <Loading rows={3} />}
      {data && <Purse summary={data.summary} minWithdraw={minWithdraw} holdDays={holdDays} />}

      <section id="tao-link">
        <h2 className="mb-3 text-lg font-bold">Bạn định mua món nào?</h2>
        <LinkConverter />
      </section>

      <Banners />

      {data && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <section className="min-w-0">
            <Tabs
              label="Lịch sử ví"
              value={tab}
              onChange={setTab}
              items={[
                { id: 'transactions', label: 'Biến động', count: data.txs.length },
                { id: 'withdrawals', label: 'Lệnh rút', count: data.withdrawals.length },
                { id: 'links', label: 'Link gần đây', count: data.links.length },
              ]}
            />
            <div className="pt-1">
              {tab === 'transactions' && <Transactions items={data.txs} />}
              {tab === 'withdrawals' &&
                (data.withdrawals.length ? (
                  <WithdrawalList items={data.withdrawals.slice(0, 10)} onChanged={load} />
                ) : (
                  <Empty icon="withdraw" title="Chưa có lệnh rút nào" text={`Khi số dư từ ${formatVnd(minWithdraw)}, bạn rút về ngân hàng hoặc MoMo.`} />
                ))}
              {tab === 'links' && <RecentLinks items={data.links} />}
            </div>
          </section>

          <aside className="grid content-start gap-6">
            <CheckinWidget />
            {code && (
              <section className="card">
                <h2 className="text-lg font-bold">Mời bạn cùng dùng</h2>
                <p className="mt-1 soft">Bạn nhận thưởng khi người được mời có đơn hoàn tiền.</p>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-slate-100 py-1.5 pl-4 pr-1.5 dark:bg-slate-800">
                  <span data-cut className="font-bold tabular-nums">{code}</span>
                  <CopyButton text={code} label="Chép mã" className="btn-secondary !min-h-9 shrink-0" />
                </div>
                <Link to="/referrals" className="mt-3 inline-block font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
                  Lấy link mời
                </Link>
              </section>
            )}
            <ul className="border-t hair">
              {SHORTCUTS.map((item) => (
                <li key={item.to} className="border-b hair">
                  <Link to={item.to} className="flex items-center gap-3 py-3.5 font-semibold no-underline hover:text-brand-700 dark:hover:text-brand-300">
                    <Icon name={item.icon} size={20} className="shrink-0 leaf" />
                    <span className="min-w-0 flex-1">{item.label}</span>
                    <Icon name="chevron-right" size={18} className="shrink-0 text-slate-500" />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </Page>
  );
}
