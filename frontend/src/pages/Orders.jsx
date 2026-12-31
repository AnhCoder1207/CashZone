import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import DateRangePicker from '../components/DateRangePicker';
import Icon from '../components/Icon';
import StatusPill from '../components/StatusPill';
import Thumb from '../components/Thumb';
import { Empty, Loading, Notice, Page, PageHead, SearchBox, Tabs, say } from '../components/ui';
import { openLinkBox } from '../components/nav';
import { formatVnd, publicApi, walletApi } from '../lib/api';
import { safeCopyText } from '../lib/clipboard';
import { day, ymd } from '../lib/format';

const STATUS_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'tracking', label: 'Chờ lên đơn' },
  { id: 'pending', label: 'Chờ duyệt' },
  { id: 'paid', label: 'Đã cộng ví' },
  { id: 'issue', label: 'Không được duyệt' },
];

const SHOPS = [
  ['all', 'Mọi nơi mua'],
  ['shopee', 'Sộp Pe'],
  ['tiktok', 'Tóp Tóp Sốp'],
  ['partner', 'Nơi khác'],
];

const PARTNERS = [
  ['all', 'Tất cả nơi khác'],
  ['lazada', 'Là Zá Đà'],
  ['tiki', 'Tiki'],
  ['vexere', 'VeXeRe'],
  ['cellphones', 'CellphoneS'],
  ['highlands', 'Highlands'],
  ['traveloka', 'Traveloka'],
  ['agoda', 'Agoda'],
  ['klook', 'Klook'],
];

function groupOf(status) {
  if (status === 'tracking') return 'tracking';
  if (['pending_review', 'pending', 'completed', 'held'].includes(status)) return 'pending';
  if (status === 'paid' || status === 'approved') return 'paid';
  if (status === 'rejected' || status === 'cancelled') return 'issue';
  return 'pending';
}

function resolvePlatformGroup(order) {
  if (order.platformGroup) return order.platformGroup;
  const p = String(order.platform || '').toLowerCase();
  const prov = String(order.provider || '').toLowerCase();
  const src = String(order.source || '').toLowerCase();
  if (p === 'tiktok' || prov === 'riohub' || src.includes('riohub') || src.includes('tiktok')) {
    return 'tiktok';
  }
  if (!p || p === 'shopee' || prov === 'camlink' || prov === 'shopee_direct' || prov === 'addlivetag') {
    return 'shopee';
  }
  return 'partner';
}

function platformName(order) {
  const p = String(order?.platform || '').toLowerCase();
  const map = {
    shopee: 'Sộp Pe',
    tiktok: 'Tóp Tóp Sốp',
    dienmayxanh: 'Điện Máy Xanh',
    thegioididong: 'Thế Giới Di Động',
    fptshop: 'FPT Shop',
    vexere: 'VeXeRe',
    lazada: 'Là Zá Đà',
    tiki: 'Tiki',
    cellphones: 'CellphoneS',
    highlands: 'Highlands',
    thecoffeehouse: 'The Coffee House',
    traveloka: 'Traveloka',
    agoda: 'Agoda',
    klook: 'Klook',
  };
  if (map[p]) return map[p];
  if (order?.platformLabel) {
    return String(order.platformLabel)
      .replace(/TikTok Shop/gi, 'Tóp Tóp Sốp')
      .replace(/Shopee/gi, 'Sộp Pe')
      .replace(/Lazada/gi, 'Là Zá Đà');
  }
  const g = resolvePlatformGroup(order || {});
  if (g === 'tiktok') return 'Tóp Tóp Sốp';
  if (g === 'shopee') return 'Sộp Pe';
  return order?.platform ? String(order.platform).toUpperCase() : 'Đối Tác';
}

const PAGE = 20;

const canTry = (order, demoMode) => demoMode && !order.isVirtualTracking && ['pending', 'pending_review', 'held'].includes(order.status);

function noteOf(order) {
  const group = groupOf(order.status);
  if (group === 'tracking') return 'Sàn chưa báo đơn';
  if (order.status === 'held' && order.holdUntil) return `Cộng ví ${day(order.holdUntil)}`;
  if (group === 'pending') return 'Sàn đã nhận đơn';
  if (group === 'issue') return order.adminNote || 'Đơn hủy, trả hàng hoặc sai điều kiện';
  return '';
}

function Row({ order, demoMode, busy, onComplete }) {
  const group = groupOf(order.status);
  const name = order.productName || `Đơn hàng ${platformName(order)}`;
  const note = noteOf(order);
  const back = Number(order.cashbackAmount || 0);

  async function copy() {
    if (await safeCopyText(order.orderId)) say('Đã chép mã đơn');
  }

  return (
    <li className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-4 lg:grid-cols-[3.5rem_minmax(0,1fr)_auto]">
      <Thumb src={order.productImage} platform={order.platform || resolvePlatformGroup(order)} className="h-14 w-14" />
      <div className="min-w-0">
        {order.productUrl ? (
          <a href={order.productUrl} target="_blank" rel="noreferrer" data-cut="2" className="font-semibold no-underline hover:text-brand-700 dark:hover:text-brand-300">
            {name}
          </a>
        ) : (
          <p data-cut="2" className="font-semibold">{name}</p>
        )}
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm soft">
          <span className="shrink-0">{platformName(order)}</span>
          {order.orderId && (
            <button type="button" className="inline-flex min-w-0 items-center gap-1 !p-0 tabular-nums reach hover:text-brand-700 dark:hover:text-brand-300" style={{ minHeight: '1.75rem' }} onClick={copy} aria-label={`Chép mã đơn ${order.orderId}`}>
              <span data-cut>{order.orderId}</span>
              <Icon name="copy" size={14} className="shrink-0" />
            </button>
          )}
        </p>
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:col-span-1 lg:grid lg:grid-cols-[6rem_11rem_8rem_7rem]">
        <span data-whole className="text-sm tabular-nums soft">{day(order.purchaseTime || order.createdAt)}</span>
        <div className="min-w-0 max-lg:order-last max-lg:flex max-lg:w-full max-lg:items-center max-lg:gap-2">
          <StatusPill status={order.status} />
          {note && (
            <p data-cut={group === 'issue' ? '2' : ''} className="text-sm soft lg:mt-1">
              {note}
            </p>
          )}
        </div>
        <div className="text-right">
          <p className={`money text-lg ${group === 'issue' ? 'text-slate-500 line-through dark:text-slate-400' : group === 'paid' ? 'leaf' : ''}`}>
            {formatVnd(back)}
          </p>
          <p className="text-sm soft">{group === 'paid' ? 'đã nhận' : group === 'issue' ? 'không hoàn' : 'dự kiến'}</p>
        </div>
        <div className="max-lg:hidden lg:text-right">
          <Action order={order} group={group} demoMode={demoMode} busy={busy} onComplete={onComplete} />
        </div>
      </div>
      <div className="col-span-2 empty:hidden lg:hidden">
        <Action order={order} group={group} demoMode={demoMode} busy={busy} onComplete={onComplete} wide />
      </div>
    </li>
  );
}

function Action({ order, group, demoMode, busy, onComplete, wide }) {
  const look = `btn-secondary no-underline ${wide ? 'w-full' : ''}`;
  if (group === 'tracking' && order.productUrl) {
    return (
      <a href={order.productUrl} target="_blank" rel="noreferrer" className={look}>
        Mua tiếp
      </a>
    );
  }
  if (canTry(order, demoMode)) {
    return (
      <button type="button" className={look} disabled={busy} onClick={() => onComplete(order.id)}>
        {busy ? 'Đang cộng' : 'Thử cộng'}
      </button>
    );
  }
  return null;
}

export default function Orders() {
  const { refresh } = useAuth();
  const [orders, setOrders] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [shop, setShop] = useState('all');
  const [partner, setPartner] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [range, setRange] = useState({ startDate: '', endDate: '' });
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    setError('');
    try {
      const [data, config] = await Promise.all([walletApi.orders(), publicApi.config().catch(() => ({}))]);
      setOrders(data.orders || []);
      setDemoMode(Boolean(config.demoMode));
    } catch (err) {
      setOrders((now) => now || []);
      setError(err.message || 'Chưa tải được đơn hàng.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setShown(PAGE), [shop, partner, status, query, range]);

  async function complete(id) {
    setBusyId(id);
    setError('');
    try {
      const result = await walletApi.completeOrder(id);
      say(`${formatVnd(result.order.cashbackAmount)} đã cộng vào ví`);
      await load();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const matching = useMemo(() => {
    const words = query.trim().toLowerCase();
    return (orders || []).filter((order) => {
      if (shop !== 'all' && resolvePlatformGroup(order) !== shop) return false;
      if (shop === 'partner' && partner !== 'all' && String(order.platform || '').toLowerCase() !== partner) return false;
      if (words && ![order.orderId, order.productName, platformName(order)].some((text) => String(text || '').toLowerCase().includes(words))) return false;
      if (range.startDate || range.endDate) {
        const date = ymd(order.purchaseTime || order.createdAt);
        if (!date || (range.startDate && date < range.startDate) || (range.endDate && date > range.endDate)) return false;
      }
      return true;
    });
  }, [orders, query, range, shop, partner]);

  const count = (id) => (id === 'all' ? matching.length : matching.filter((order) => groupOf(order.status) === id).length);
  const sum = (id) => matching.filter((order) => groupOf(order.status) === id).reduce((total, order) => total + Number(order.cashbackAmount || 0), 0);
  const rows = status === 'all' ? matching : matching.filter((order) => groupOf(order.status) === status);
  const filtered = Boolean(query || range.startDate || range.endDate || shop !== 'all' || status !== 'all');

  function clear() {
    setQuery('');
    setRange({ startDate: '', endDate: '' });
    setShop('all');
    setPartner('all');
    setStatus('all');
  }

  return (
    <Page>
      <PageHead title="Đơn hàng" text="Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ.">
        <Link to="/claim" className="btn-secondary no-underline">
          Tìm đơn thiếu
        </Link>
      </PageHead>

      <dl className="grid grid-cols-2 gap-x-6 border-y border-slate-200 py-4 dark:border-slate-800 sm:grid-cols-3">
        {[
          ['Đã cộng vào ví', sum('paid'), 'leaf'],
          ['Đang chờ duyệt', sum('pending'), ''],
          ['Dự kiến nếu lên đơn', sum('tracking'), 'max-sm:hidden'],
        ].map(([label, amount, look]) => (
          <div key={label} className={look.includes('hidden') ? 'max-sm:hidden' : ''}>
            <dt className="text-sm soft">{label}</dt>
            <dd className={`money text-2xl sm:text-3xl ${look}`}>{formatVnd(amount)}</dd>
          </div>
        ))}
      </dl>

      <section className="min-w-0">
        <Tabs label="Trạng thái đơn" value={status} onChange={setStatus} items={STATUS_TABS.map((tab) => ({ ...tab, count: count(tab.id) }))} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <SearchBox className="min-w-0 flex-1 basis-60" value={query} onChange={setQuery} placeholder="Tên món hoặc mã đơn" />
          <select className="input !w-auto" aria-label="Nơi mua" value={shop} onChange={(event) => setShop(event.target.value)}>
            {SHOPS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          {shop === 'partner' && (
            <select className="input !w-auto" aria-label="Nơi mua khác" value={partner} onChange={(event) => setPartner(event.target.value)}>
              {PARTNERS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
          <DateRangePicker className="btn-secondary !min-h-11" startDate={range.startDate} endDate={range.endDate} onChange={({ startDate, endDate }) => setRange({ startDate, endDate })} />
        </div>

        <Notice tone="bad" className="mt-4">{error}</Notice>

        <div className="mt-2">
          {!orders ? (
            <div className="mt-4">
              <Loading rows={5} />
            </div>
          ) : rows.length ? (
            <>
              <ul className="divided">
                {rows.slice(0, shown).map((order) => (
                  <Row key={order.id} order={order} demoMode={demoMode} busy={busyId === order.id} onComplete={complete} />
                ))}
              </ul>
              {rows.length > shown && (
                <button type="button" className="btn-secondary mt-4" onClick={() => setShown((n) => n + PAGE)}>
                  Xem thêm {Math.min(PAGE, rows.length - shown)} đơn
                </button>
              )}
            </>
          ) : filtered ? (
            <Empty icon="search" title="Không có đơn nào khớp" text="Thử đổi từ khóa, khoảng ngày hoặc trạng thái.">
              <button type="button" className="btn-secondary" onClick={clear}>
                Bỏ mọi bộ lọc
              </button>
            </Empty>
          ) : (
            <Empty title="Chưa có đơn nào" text="Dán link món hàng, mua từ link đó, đơn sẽ tự hiện ở đây.">
              <button type="button" className="btn-primary" onClick={openLinkBox}>
                Tạo link hoàn tiền
              </button>
            </Empty>
          )}
        </div>
      </section>
    </Page>
  );
}
