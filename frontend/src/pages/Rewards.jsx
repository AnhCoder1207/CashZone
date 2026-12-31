import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import LuckyWheel from '../components/LuckyWheel';
import { Empty, Field, Notice, Page, PageHead, Spinner, Tabs, ask } from '../components/ui';
import { api, formatVnd, gamificationApi, publicApi, walletApi } from '../lib/api';

const DEFAULT_REWARDS = [500, 1000, 1500, 2000, 2500, 3000, 10000];

function Checkin({ data, onDone }) {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const rewards = data?.streakRewards || DEFAULT_REWARDS;
  const done = Boolean(data?.hasCheckedInToday);
  const streak = done ? Math.min(7, data?.currentStreak || 0) : (data?.currentStreak || 0) % 7;
  const paused = data?.enabled === false;

  async function checkin() {
    setBusy(true);
    setResult(null);
    try {
      const res = await api('/gamification/checkin', { method: 'POST' });
      setResult({ tone: 'good', text: `Ngày ${res.newStreak}, đã cộng ${formatVnd(res.reward)} vào ví.${res.newStreak === 7 ? ' Bạn có thêm một lượt quay thưởng.' : ''}` });
      await Promise.allSettled([refresh?.(), onDone()]);
    } catch (err) {
      setResult({ tone: 'bad', text: err.message || 'Chưa điểm danh được. Bạn thử lại nhé.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8">
      <ol className="grid grid-cols-4 gap-2 sm:grid-cols-7 sm:gap-3" aria-label={`Đã điểm danh ${streak} trên 7 ngày`}>
        {rewards.slice(0, 7).map((reward, index) => {
          const n = index + 1;
          const past = n <= streak;
          const today = !done && n === streak + 1;
          return (
            <li
              key={n}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-1 py-5 text-center sm:px-2 ${
                n === 7 ? 'max-sm:col-span-2' : ''
              } ${
                past
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : today
                    ? 'border-brand-600 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-brand-900/40 dark:text-brand-100'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <span data-whole className="text-sm">{today ? 'Hôm nay' : `Ngày ${n}`}</span>
              <Icon name={past ? 'check' : n === 7 ? 'gift' : 'wallet'} size={24} className={past ? '' : 'leaf'} />
              <span className="money">{formatVnd(reward)}</span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        {user ? (
          <button type="button" className="btn-primary btn-tall" onClick={checkin} disabled={busy || done || paused || !data}>
            {busy && <Spinner />}
            {paused ? 'Điểm danh đang tạm dừng' : done ? 'Hôm nay đã điểm danh' : `Điểm danh, nhận ${formatVnd(data?.todayReward || rewards[0])}`}
          </button>
        ) : (
          <Link to="/login?redirect=/rewards" className="btn-primary btn-tall no-underline">
            Đăng nhập để điểm danh
          </Link>
        )}
        {done && data?.tomorrowReward && <p className="soft">Ngày mai nhận {formatVnd(data.tomorrowReward)}.</p>}
      </div>
      {result && <Notice tone={result.tone}>{result.text}</Notice>}

      {/* Lượt quay sinh ra từ chuỗi điểm danh, nên vòng quay nằm ngay dưới. Điểm danh xong thì tải lại số lượt. */}
      {data && (
        <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
          <LuckyWheel key={data.spinsAvailable || 0} />
        </section>
      )}

      <ul className="grid gap-x-10 border-t border-slate-200 pt-6 text-slate-600 dark:border-slate-800 dark:text-slate-300 md:grid-cols-3">
        <li className="py-1.5">Bỏ một ngày thì chuỗi bắt đầu lại từ ngày 1.</li>
        <li className="py-1.5">Tiền điểm danh vào thẳng số dư rút được.</li>
        <li className="py-1.5">Đủ 7 ngày được thêm một lượt quay thưởng, rồi chuỗi mới bắt đầu.</li>
      </ul>
    </div>
  );
}

function Giftcode() {
  const { user, refresh } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [done, setDone] = useState('');

  async function redeem(event) {
    event.preventDefault();
    setDone('');
    if (!code.trim()) return setWrong('Nhập mã thưởng bạn nhận được.');
    setBusy(true);
    setWrong('');
    try {
      const res = await gamificationApi.redeemGiftcode(code.trim());
      setDone(res.message || 'Đã đổi mã, tiền đã vào ví.');
      setCode('');
      return refresh?.();
    } catch (err) {
      return setWrong(err.message || 'Mã này không dùng được.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-x-16 gap-y-8 lg:grid-cols-2">
      <form onSubmit={redeem} noValidate className="grid content-start gap-4">
        <Field label="Mã thưởng" error={wrong} hint="Mỗi mã dùng được một lần cho một tài khoản.">
          <input
            className="input !text-xl font-bold"
            style={{ minHeight: '3.5rem' }}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder="VD: CASHZONE10"
            value={code}
            aria-invalid={wrong ? 'true' : undefined}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setWrong('');
            }}
          />
        </Field>
        {user ? (
          <button type="submit" className="btn-primary btn-tall justify-self-start" disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang đổi' : 'Đổi mã'}
          </button>
        ) : (
          <Link to="/login?redirect=/rewards" className="btn-primary btn-tall justify-self-start no-underline">
            Đăng nhập để đổi mã
          </Link>
        )}
        <Notice tone="good">{done}</Notice>
      </form>
      <div className="soft">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Lấy mã ở đâu?</h2>
        <p className="mt-2 max-w-prose">CashZone phát mã trong nhóm Telegram, Zalo và các chương trình riêng. Tiền trong mã cộng thẳng vào số dư rút được.</p>
      </div>
    </div>
  );
}

function Store({ items, onError }) {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState('');
  const balance = Number(user?.balance || 0);

  async function redeem(item) {
    if (!(await ask(`Dùng ${formatVnd(item.price)} trong ví để đổi "${item.name}"?`, 'Đổi quà', 'Để sau'))) return;
    setBusy(item.id);
    setDone('');
    onError('');
    try {
      const res = await walletApi.storeRedeem(item.id);
      setDone(`${res.message || `Đã đổi ${item.name}`}. Theo dõi ở lịch sử rút tiền.`);
      await refresh();
    } catch (err) {
      onError(err.message || 'Chưa đổi được món này. Bạn thử lại nhé.');
    } finally {
      setBusy(null);
    }
  }

  if (!items.length) return <Empty icon="store" title="Chưa có quà nào đang mở" text="Khi có quà mới, món đó sẽ hiện ở đây." />;
  return (
    <>
      {done && <Notice tone="good" className="mb-5">{done}</Notice>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {items.map((item) => {
          const missing = Number(item.price) - balance;
          return (
            <li key={item.id} className="card flex flex-col !p-0">
              <div className="grid aspect-[16/9] place-items-center overflow-hidden rounded-t-2xl bg-slate-50 dark:bg-slate-800">
                {item.image ? <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Icon name="gift" size={44} className="leaf" />}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 data-cut="2" className="font-semibold">{item.name}</h3>
                {item.description && <p data-cut="2" className="mt-1 text-sm soft">{item.description}</p>}
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className="money text-xl">{formatVnd(item.price)}</span>
                  <button type="button" className="btn-secondary" disabled={!user || missing > 0 || busy === item.id} onClick={() => redeem(item)}>
                    {busy === item.id ? 'Đang đổi' : missing > 0 && user ? `Thiếu ${formatVnd(missing)}` : 'Đổi quà'}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const TABS = [
  { id: 'checkin', label: 'Điểm danh, quay thưởng' },
  { id: 'store', label: 'Mã thưởng, đổi quà' },
];

export default function Rewards() {
  const { user } = useAuth();
  const [tab, setTab] = useState('checkin');
  const [checkin, setCheckin] = useState(null);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      if (user) return setCheckin(await api('/gamification/checkin-status'));
      const config = await publicApi.config();
      return setCheckin({ streakRewards: config.gamification?.streakRewards, enabled: config.gamification?.checkinEnabled });
    } catch (err) {
      return setError(err.message || 'Chưa tải được trạng thái điểm danh.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    publicApi
      .storeItems()
      .then((res) => setItems(res?.data || []))
      .catch(() => {});
  }, []);

  return (
    <Page>
      <PageHead title="Điểm danh và quà" text="Mỗi ngày một lần, tiền vào ví ngay." />
      <div>
        <Tabs label="Điểm danh và quà" value={tab} onChange={setTab} items={TABS} />
        <Notice tone="bad" className="mt-5">{error}</Notice>
        <div className="pt-7">
          {tab === 'checkin' && <Checkin data={checkin} onDone={load} />}
          {tab === 'store' && (
            <div className="grid gap-10">
              <Giftcode />
              <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
                <h2 className="mb-4 text-lg font-bold">Đổi tiền trong ví lấy quà</h2>
                <Store items={items} onError={setError} />
              </section>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
