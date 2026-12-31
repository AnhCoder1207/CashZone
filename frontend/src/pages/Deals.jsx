import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import Thumb from '../components/Thumb';
import { Chips, Empty, Field, Loading, Menu, Modal, Notice, Page, PageHead, SearchBox, Spinner, Tabs } from '../components/ui';
import useShop from '../components/useShop';
import { dealsApi, formatVnd } from '../lib/api';
import { getFrontendBrand } from '../lib/brandConfig';
import { plain } from '../lib/format';
import useSaleHour from '../lib/saleHours';

const STEP = 40;
const price = (deal) => Number(deal.dealPrice || 0);
// Tính từ hai mức giá đang hiện. Cột phần trăm của nguồn deal thường không khớp với giá nên không dùng.
const off = (deal) => (Number(deal.originalPrice) > price(deal) && price(deal) > 0 ? Math.round((1 - price(deal) / Number(deal.originalPrice)) * 100) : 0);
const soldShare = (deal) => (Number(deal.amount) > 0 ? Number(deal.sold || 0) / Number(deal.amount) : 0);
const shopOf = (deal) => String(deal.shopId || deal.shopName || '');
const named = (deal) => (/^\d*$/.test(String(deal.shopName || '').trim()) ? '' : String(deal.shopName).trim());

// "31/12 Khung: 02:00" của nguồn deal
function when(deal) {
  const text = String(deal.timeRaw || deal.saleSlot || '');
  const [hour] = text.match(/\d\d:\d\d/) || [''];
  const [date] = text.match(/\d\d?\/\d\d?/) || [''];
  return { hour, text: hour && date ? `${hour}, ${date}` : hour || date };
}

const GROUPS = [
  {
    label: 'Chỉ xem giá',
    any: true,
    items: [
      { id: 'under1k', label: '1.000đ', test: (deal) => price(deal) > 0 && price(deal) <= 1000 },
      { id: 'is9k', label: '9.000đ', test: (deal) => price(deal) === 9000 },
      { id: 'is29k', label: '29.000đ', test: (deal) => price(deal) === 29000 },
    ],
  },
  {
    label: 'Bỏ bớt giá',
    items: [
      { id: 'no1k', label: 'Bỏ 1.000đ', test: (deal) => price(deal) > 1000 },
      { id: 'no9k', label: 'Bỏ 9.000đ', test: (deal) => price(deal) !== 9000 },
      { id: 'no29k', label: 'Bỏ 29.000đ', test: (deal) => price(deal) !== 29000 },
    ],
  },
  {
    label: 'Mức giảm',
    items: [
      { id: 'off50', label: 'Từ 50%', test: (deal) => off(deal) >= 50 },
      { id: 'off90', label: 'Từ 90%', test: (deal) => off(deal) >= 90 },
      { id: 'under90', label: 'Dưới 90%', test: (deal) => off(deal) < 90 },
    ],
  },
  {
    label: 'Số lượng mở bán',
    items: [
      { id: 'stock50', label: 'Từ 50 món', test: (deal) => Number(deal.amount || 0) >= 50 },
      { id: 'stock100', label: 'Từ 100 món', test: (deal) => Number(deal.amount || 0) >= 100 },
    ],
  },
  {
    label: 'Đã bán',
    items: [
      { id: 'sold20', label: 'Trên 20%', test: (deal) => soldShare(deal) >= 0.2 },
      { id: 'sold50', label: 'Trên 50%', test: (deal) => soldShare(deal) >= 0.5 },
    ],
  },
];
const ALL = GROUPS.flatMap((group) => group.items);

const SORTS = {
  none: { label: 'Mới cập nhật' },
  discount: { label: 'Giảm nhiều nhất', by: (a, b) => off(b) - off(a) },
  priceAsc: { label: 'Giá từ thấp', by: (a, b) => price(a) - price(b) },
  priceDesc: { label: 'Giá từ cao', by: (a, b) => price(b) - price(a) },
  time: { label: 'Theo khung giờ', by: (a, b) => String(a.timeRaw || '').localeCompare(String(b.timeRaw || '')) },
  sold: { label: 'Bán nhiều nhất', by: (a, b) => Number(b.sold || 0) - Number(a.sold || 0) },
};

function useSavedSet(key) {
  const [set, setSet] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) || '[]'));
    } catch {
      return new Set();
    }
  });
  const write = (next) => {
    try {
      localStorage.setItem(key, JSON.stringify([...next]));
    } catch {
      /* trình duyệt chặn lưu trữ */
    }
    setSet(next);
  };
  const toggle = (id) => {
    const next = new Set(set);
    if (!next.delete(id)) next.add(id);
    write(next);
  };
  return [set, toggle, () => write(new Set())];
}

function Deal({ deal, liked, hidden, busy, onBuy, onLike, onHide, onShop }) {
  const share = Math.min(100, Math.round(soldShare(deal) * 100));
  const time = when(deal);
  const percent = off(deal);
  return (
    <li className="group relative flex flex-col">
      <button type="button" className="block !p-0 text-left" onClick={() => onBuy(deal)} aria-label={`Mở ${plain(deal.title)}`}>
        <Thumb src={deal.imageUrl} platform={deal.platform || 'shopee'} className="aspect-square !h-auto w-full" />
        <span className="mt-2.5 flex flex-wrap items-baseline gap-x-2">
          <span className="money text-lg">{formatVnd(deal.dealPrice)}</span>
          {percent > 0 && <span className="text-sm font-semibold text-orange-700 dark:text-orange-300">giảm {percent}%</span>}
        </span>
        {percent > 0 && <span className="block text-sm text-slate-600 line-through dark:text-slate-400">{formatVnd(deal.originalPrice)}</span>}
        <span data-cut="2" className="mt-1">{plain(deal.title)}</span>
      </button>
      <span className="absolute right-1.5 top-1.5 rounded-xl bg-[var(--ground)] shadow">
        <Menu
          label={`Việc khác với ${plain(deal.title)}`}
          icon={liked ? 'heart' : 'more'}
          items={[
            { label: liked ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích', icon: 'heart', checked: liked, onClick: () => onLike(deal.id) },
            { label: hidden ? 'Hiện lại món này' : 'Ẩn món này', icon: hidden ? 'eye' : 'eye-off', onClick: () => onHide(deal.id) },
            shopOf(deal) && { label: 'Chỉ xem shop này', icon: 'store', onClick: () => onShop(shopOf(deal)) },
          ]}
        />
      </span>
      <div className="mt-auto pt-2">
        <p className="text-sm soft">{[time.text, Number(deal.amount) > 0 ? `đã bán ${deal.sold || 0}/${deal.amount}` : ''].filter(Boolean).join(' · ')}</p>
        {share > 0 && (
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div className="h-full rounded-full bg-orange-600 dark:bg-orange-400" style={{ width: `${share}%` }} />
          </div>
        )}
        <button type="button" className="btn-secondary mt-3 w-full" onClick={() => onBuy(deal)} disabled={busy}>
          {busy && <Spinner />}
          {busy ? 'Đang mở' : 'Mua'}
        </button>
      </div>
    </li>
  );
}

export default function Deals() {
  const shop = useShop();
  const hour = useSaleHour();
  const [deals, setDeals] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState([]);
  const [slot, setSlot] = useState('');
  const [store, setStore] = useState('');
  const [sort, setSort] = useState('none');
  const [filtering, setFiltering] = useState(false);
  const [shown, setShown] = useState(STEP);
  const [liked, like] = useSavedSet('cashzone_deals_favs');
  const [hidden, hide, unhideAll] = useSavedSet('cashzone_deals_hidden');

  const load = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await dealsApi.list('shopee');
      setDeals(res.data || []);
    } catch (err) {
      setDeals((now) => now || []);
      setError(err.message || 'Chưa tải được deal. Bạn thử lại nhé.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => setShown(STEP), [tab, query, picked, slot, store, sort]);

  const slots = useMemo(() => [...new Set((deals || []).map((deal) => when(deal).hour).filter(Boolean))].sort(), [deals]);
  const stores = useMemo(() => {
    const all = new Map();
    (deals || []).forEach((deal) => named(deal) && all.set(shopOf(deal), named(deal)));
    return [...all].sort((a, b) => a[1].localeCompare(b[1], 'vi'));
  }, [deals]);

  const rows = useMemo(() => {
    const words = query.trim().toLocaleLowerCase('vi-VN');
    const tests = GROUPS.flatMap((group) => {
      const on = group.items.filter((item) => picked.includes(item.id)).map((item) => item.test);
      return group.any && on.length ? [(deal) => on.some((test) => test(deal))] : on;
    });
    const list = (deals || []).filter(
      (deal) =>
        (tab === 'fav' ? liked.has(deal.id) : tab === 'hidden' ? hidden.has(deal.id) : !hidden.has(deal.id)) &&
        `${deal.title} ${deal.timeRaw} ${deal.shopName}`.toLocaleLowerCase('vi-VN').includes(words) &&
        (!slot || when(deal).hour === slot) &&
        (!store || shopOf(deal) === store) &&
        tests.every((test) => test(deal))
    );
    return SORTS[sort].by ? list.sort(SORTS[sort].by) : list;
  }, [deals, tab, liked, hidden, query, slot, store, picked, sort]);

  const toggle = (id) => setPicked((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]));
  const clear = () => {
    setPicked([]);
    setSlot('');
    setStore('');
    setQuery('');
  };
  const active = [
    ...picked.map((id) => ({ id, label: ALL.find((item) => item.id === id).label, off: () => toggle(id) })),
    store && { id: 'store', label: stores.find(([id]) => id === store)?.[1] || 'Một shop', off: () => setStore('') },
  ].filter(Boolean);

  return (
    <Page>
      <PageHead title="Deal giá thấp" text={`Món đang giảm theo khung giờ trên ${getFrontendBrand('shopee').name}. Đăng nhập rồi bấm Mua thì đơn được hoàn tiền.`}>
        <p className="lg:text-right">
          <span className="block text-sm soft">{hour.open ? 'Khung đang mở' : `Khung ${hour.next}, còn`}</span>
          <strong className={`text-2xl tabular-nums ${hour.open ? 'text-orange-700 dark:text-orange-300' : ''}`}>{hour.open || hour.left}</strong>
        </p>
      </PageHead>

      <section className="min-w-0">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_14rem_auto]">
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm tên món" className="sm:col-span-2 lg:col-span-1" />
          <label>
            <span className="sr-only">Sắp xếp</span>
            <select className="input" value={sort} onChange={(event) => setSort(event.target.value)}>
              {Object.entries(SORTS).map(([id, item]) => (
                <option key={id} value={id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-1">
            <button type="button" className="btn-secondary flex-1" style={{ minHeight: '2.75rem' }} onClick={() => setFiltering(true)}>
              <Icon name="filter" size={18} />
              Bộ lọc{active.length ? ` (${active.length})` : ''}
            </button>
            <button type="button" className="icon-button" aria-label="Tải lại danh sách deal" onClick={load} disabled={refreshing}>
              {refreshing ? <Spinner /> : <Icon name="refresh" size={20} />}
            </button>
          </div>
        </div>
        {slots.length > 1 && (
          <div className="mt-3">
            <Chips label="Khung giờ" value={slot} onChange={setSlot} items={[{ id: '', label: 'Mọi khung giờ' }, ...slots.map((id) => ({ id, label: id }))]} />
          </div>
        )}
        {active.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {active.map((item) => (
              <button key={item.id} type="button" className="chip" aria-label={`Bỏ lọc ${item.label}`} onClick={item.off}>
                {item.label}
                <Icon name="x" size={15} />
              </button>
            ))}
            <button type="button" className="btn-quiet" onClick={clear}>
              Bỏ hết
            </button>
          </div>
        )}
        <div className="mt-5">
          <Tabs
            label="Danh sách deal"
            value={tab}
            onChange={setTab}
            items={[
              { id: 'all', label: 'Tất cả' },
              { id: 'fav', label: 'Yêu thích', count: liked.size },
              { id: 'hidden', label: 'Đã ẩn', count: hidden.size },
            ]}
          />
        </div>
        <Notice tone="bad" className="mt-4">{error}</Notice>
        {tab === 'hidden' && rows.length > 0 && (
          <button type="button" className="btn-secondary mt-4" onClick={unhideAll}>
            Hiện lại tất cả
          </button>
        )}
        <div className="mt-6">
          {!deals ? (
            <Loading rows={5} />
          ) : rows.length ? (
            <>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                {rows.slice(0, shown).map((deal) => (
                  <Deal
                    key={deal.id}
                    deal={deal}
                    liked={liked.has(deal.id)}
                    hidden={hidden.has(deal.id)}
                    busy={shop.busy === deal.id}
                    onBuy={(one) => shop.open(one.targetUrl, { id: one.id, ask: true })}
                    onLike={like}
                    onHide={hide}
                    onShop={setStore}
                  />
                ))}
              </ul>
              {shown < rows.length && (
                <div className="mt-8 text-center">
                  <button type="button" className="btn-secondary btn-tall" onClick={() => setShown((n) => n + STEP)}>
                    Xem thêm {Math.min(STEP, rows.length - shown)} món
                  </button>
                  <p className="mt-2 text-sm soft">
                    Đang hiện {shown} trên {rows.length}
                  </p>
                </div>
              )}
            </>
          ) : tab === 'fav' ? (
            <Empty icon="heart" title="Chưa có món yêu thích nào" text="Mở dấu ba chấm trên ảnh món hàng rồi chọn Thêm vào yêu thích." />
          ) : tab === 'hidden' ? (
            <Empty icon="eye-off" title="Chưa ẩn món nào" text="Món đã ẩn sẽ nằm ở đây để bạn hiện lại khi cần." />
          ) : (
            <Empty icon="search" title={deals.length ? 'Không có món nào khớp' : 'Lúc này chưa có deal nào'} text={deals.length ? 'Bớt một điều kiện lọc hoặc thử từ khác.' : 'Deal được cập nhật liên tục, bạn quay lại sau ít phút nhé.'}>
              {deals.length > 0 && (
                <button type="button" className="btn-secondary" onClick={clear}>
                  Bỏ hết điều kiện lọc
                </button>
              )}
            </Empty>
          )}
        </div>
      </section>

      <Modal
        open={filtering}
        onClose={() => setFiltering(false)}
        title="Bộ lọc"
        foot={
          <>
            <button type="button" className="btn-quiet" onClick={clear}>
              Bỏ hết
            </button>
            <button type="button" className="btn-primary" onClick={() => setFiltering(false)}>
              Xem {rows.length} món
            </button>
          </>
        }
      >
        <div className="grid gap-5">
          {GROUPS.map((group) => (
            <fieldset key={group.label}>
              <legend className="mb-2 text-sm font-semibold">{group.label}</legend>
              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <button key={item.id} type="button" className="chip" aria-pressed={picked.includes(item.id)} onClick={() => toggle(item.id)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          {stores.length > 0 && (
            <Field label="Shop">
              <select className="input" value={store} onChange={(event) => setStore(event.target.value)}>
                <option value="">Mọi shop</option>
                {stores.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
      </Modal>
      {shop.dialog}
    </Page>
  );
}
