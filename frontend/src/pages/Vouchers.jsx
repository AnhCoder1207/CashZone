import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import { extractUrl } from '../components/LinkConverter';
import Thumb from '../components/Thumb';
import { Chips, Empty, Fold, Loading, Notice, Page, PageHead, SearchBox, Spinner, say } from '../components/ui';
import useShop from '../components/useShop';
import { useAuth } from '../context/AuthContext';
import { formatVnd, linksApi, vouchersApi } from '../lib/api';
import { getFrontendBrand } from '../lib/brandConfig';
import { safeCopyText } from '../lib/clipboard';
import { clock, day, plain } from '../lib/format';
import useSaleHour from '../lib/saleHours';
import { setPageSeo } from '../utils/seo';

const SHOPEE = getFrontendBrand('shopee').name;
const FILTERS = [
  { id: 'available', label: 'Còn lượt' },
  { id: 'global', label: 'Toàn sàn' },
  { id: 'brand', label: 'Của thương hiệu' },
  { id: 'almost_gone', label: 'Sắp hết' },
];

const usable = (voucher) => voucher.available === true || ['available', 'almost_gone'].includes(voucher.status);
const TEST = {
  available: usable,
  global: (voucher) => usable(voucher) && voucher.voucherScope !== 'brand',
  brand: (voucher) => usable(voucher) && voucher.voucherScope === 'brand',
  almost_gone: (voucher) => voucher.status === 'almost_gone',
};
const STATUS = { almost_gone: 'Sắp hết lượt', fully_used: 'Đã hết lượt', expired: 'Đã hết hạn', upcoming: 'Sắp mở' };

// Mã của Facebook và YouTube chỉ nhận khi vào sàn từ hai nơi đó
const partner = (code) => (/^META/i.test(code) ? 'facebook' : /^YOUTUBE/i.test(code) ? 'youtube' : '');
const through = (code) => (url) => {
  const from = partner(code);
  if (from === 'facebook') return `https://m.facebook.com/flx/warn/?u=${encodeURIComponent(url)}`;
  if (from === 'youtube') return `https://www.youtube.com/redirect?q=${encodeURIComponent(url)}`;
  return url;
};

function whose(voucher) {
  const from = partner(voucher.code);
  if (from === 'facebook') return 'Mã dành cho người đến từ Facebook';
  if (from === 'youtube') return 'Mã dành cho người đến từ YouTube';
  return voucher.voucherScope === 'brand' && voucher.brandName ? voucher.brandName : `Toàn sàn ${SHOPEE}`;
}

function Voucher({ voucher, product, busy, onUse }) {
  const ready = usable(voucher);
  const used = Math.min(100, Math.max(0, Number(voucher.usedPercent) || 0));
  const notes = (voucher.additionalInfo || []).map(plain).filter(Boolean);
  return (
    <li className={`flex flex-col rounded-2xl border hair ${ready ? 'bg-[var(--ground)]' : 'bg-slate-50 dark:bg-slate-900'}`}>
      <div className="flex-1 p-4 sm:p-5">
        <p data-cut className="text-sm soft">{whose(voucher)}</p>
        <h3 data-cut="2" className="mt-0.5 text-lg font-bold">{plain(voucher.title || voucher.discountLabel || voucher.code)}</h3>
        {voucher.description && <p data-cut="2" className="mt-1.5 text-sm soft">{plain(voucher.description)}</p>}
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {voucher.minOrder > 0 && (
            <div className="flex min-w-0 flex-wrap gap-x-1">
              <dt className="soft">Đơn từ </dt>
              <dd className="money">{formatVnd(voucher.minOrder)}</dd>
            </div>
          )}
          {voucher.maxDiscount > 0 && (
            <div className="flex min-w-0 flex-wrap gap-x-1">
              <dt className="soft">Giảm tối đa </dt>
              <dd className="money">{formatVnd(voucher.maxDiscount)}</dd>
            </div>
          )}
        </dl>
        {notes.length > 0 && <p data-cut="2" className="mt-2 text-sm soft">{notes.join('. ')}</p>}
        {used > 0 && ready && (
          <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div className={`h-full rounded-full ${used >= 90 ? 'bg-orange-600' : 'bg-brand-600 dark:bg-brand-400'}`} style={{ width: `${used}%` }} />
            </div>
            <p className="mt-1 text-sm soft">
              đã dùng {used}%{voucher.status === 'almost_gone' ? ', sắp hết' : ''}
            </p>
          </div>
        )}
      </div>
      <div className="relative flex items-center justify-between gap-3 border-t border-dashed border-slate-300 px-4 py-3 dark:border-slate-700 sm:px-5">
        <span aria-hidden="true" className="absolute -left-2 -top-2 h-4 w-4 rounded-full border-r border-slate-200 bg-[var(--ground)] dark:border-slate-800" />
        <span aria-hidden="true" className="absolute -right-2 -top-2 h-4 w-4 rounded-full border-l border-slate-200 bg-[var(--ground)] dark:border-slate-800" />
        <strong data-cut className="min-w-0 tabular-nums">{voucher.code}</strong>
        {ready ? (
          <button type="button" className="btn-secondary" onClick={() => onUse(voucher)} disabled={busy} aria-label={`Chép mã ${voucher.code} và mở ${product ? 'món đã chọn' : SHOPEE}`}>
            {busy ? <Spinner /> : <Icon name="copy" size={17} />}
            {product ? 'Dùng cho món này' : 'Chép và mở'}
          </button>
        ) : (
          <span className="shrink-0 text-sm soft">{STATUS[voucher.status] || 'Chưa dùng được'}</span>
        )}
      </div>
    </li>
  );
}

/** Dán món định mua: mã nào bấm cũng mở đúng món đó, qua link hoàn tiền */
function ForProduct({ product, onProduct }) {
  const { user } = useAuth();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function find(raw) {
    const link = extractUrl(raw) || '';
    setError('');
    if (!link) return setError('Dán link món hàng bạn định mua.');
    if (!/shopee\.|shope\.ee|shp\.ee/i.test(link)) return setError(`Mã ở đây chỉ dùng được cho món trên ${SHOPEE}.`);
    setBusy(true);
    try {
      const found = await (user ? linksApi.convert(link).catch(() => linksApi.preview(link)) : linksApi.preview(link));
      return onProduct({ ...found, original: link });
    } catch (err) {
      return setError(err.message || 'Chưa đọc được link này.');
    } finally {
      setBusy(false);
    }
  }

  async function paste() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return setError('Chưa có gì để dán.');
      setUrl(text);
      return find(text);
    } catch {
      return setError('Chạm giữ vào ô rồi chọn Dán.');
    }
  }

  if (product) {
    return (
      <div className="flex items-center gap-4 rounded-2xl border border-brand-300 bg-brand-50 p-4 dark:border-brand-800 dark:bg-brand-950/60">
        <Thumb src={product.productImage} platform={product.platform} />
        <div className="min-w-0 flex-1">
          <p data-cut="2" className="font-semibold">{product.productName || `Món trên ${SHOPEE}`}</p>
          <p className="text-sm">
            {product.estimatedCashback > 0 && user ? `Hoàn dự kiến ${formatVnd(product.estimatedCashback)}. ` : ''}
            Chọn một mã bên dưới để dùng cho món này.
          </p>
        </div>
        <button type="button" className="icon-button" aria-label="Bỏ món này" onClick={() => onProduct(null)}>
          <Icon name="x" size={20} />
        </button>
      </div>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        find(url);
      }}
    >
      <label htmlFor="voucher-product" className="mb-1.5 block text-sm font-semibold">
        Đang định mua món nào?
      </label>
      <div className="flex gap-2 max-sm:flex-wrap">
        <input
          id="voucher-product"
          className="input"
          inputMode="url"
          autoComplete="off"
          placeholder={`Dán link ${SHOPEE}`}
          value={url}
          aria-invalid={error ? 'true' : undefined}
          onChange={(event) => {
            setUrl(event.target.value);
            setError('');
          }}
        />
        {url ? (
          <button type="submit" className="btn-primary max-sm:w-full" style={{ minHeight: '2.75rem' }} disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang xem' : 'Chọn món này'}
          </button>
        ) : (
          <button type="button" className="btn-primary max-sm:w-full" style={{ minHeight: '2.75rem' }} onClick={paste} disabled={busy}>
            <Icon name="clipboard" size={18} />
            Dán link
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </form>
  );
}

export default function Vouchers() {
  const shop = useShop();
  const hour = useSaleHour();
  const [vouchers, setVouchers] = useState(null);
  const [events, setEvents] = useState([]);
  const [deals, setDeals] = useState([]);
  const [updated, setUpdated] = useState('');
  const [filter, setFilter] = useState('available');
  const [query, setQuery] = useState('');
  const [product, setProduct] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [list, extra] = await Promise.all([vouchersApi.list(), vouchersApi.campaigns().catch(() => null)]);
      setVouchers(Array.isArray(list.vouchers) ? list.vouchers : []);
      setUpdated(list.meta?.fetchedAt || '');
      setEvents(extra?.campaigns || []);
      setDeals(extra?.hotDeals || []);
      setError('');
    } catch (err) {
      setVouchers((now) => now || []);
      setError(err.message || 'Chưa tải được mã giảm giá.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    setPageSeo({
      title: `Mã giảm giá ${SHOPEE} đang dùng được`,
      description: `Mã giảm giá ${SHOPEE} toàn sàn và của thương hiệu, kèm số lượt còn lại. Dán link món hàng để dùng mã và nhận hoàn tiền cùng lúc.`,
      canonicalUrl: 'https://cashzone.vn/vouchers',
    });
    load();
    const timer = setInterval(load, 90_000);
    const back = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [load]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(({ id }) => [id, (vouchers || []).filter(TEST[id]).length])), [vouchers]);
  const words = query.trim().toLocaleLowerCase('vi-VN');
  const rows = (vouchers || []).filter(
    (voucher) =>
      TEST[filter](voucher) &&
      [voucher.code, voucher.title, voucher.description, voucher.brandName, ...(voucher.additionalInfo || [])].join(' ').toLocaleLowerCase('vi-VN').includes(words)
  );

  async function use(voucher) {
    const copied = safeCopyText(voucher.code);
    shop.open(product?.original || voucher.targetUrl || voucher.deepLink || 'https://shopee.vn/', { id: voucher.id || voucher.code, wrap: through(voucher.code) });
    if (await copied) say(`Đã chép ${voucher.code}, dán vào ô mã khi thanh toán`);
    else setError(`Trình duyệt chưa cho chép. Nhấn giữ vào mã ${voucher.code} để chép tay.`);
  }

  return (
    <Page>
      <PageHead title="Mã giảm giá" text="Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số còn lại.">
        <p className="lg:text-right" aria-live="off">
          {hour.open ? (
            <>
              <span className="block text-sm soft">Sàn đang thêm lượt</span>
              <strong className="text-2xl tabular-nums text-orange-700 dark:text-orange-300">khung {hour.open}</strong>
            </>
          ) : (
            <>
              <span className="block text-sm soft">Sàn thêm lượt lúc {hour.next}, còn</span>
              <strong className="text-2xl tabular-nums">{hour.left}</strong>
            </>
          )}
        </p>
      </PageHead>

      <ForProduct product={product} onProduct={setProduct} />

      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Chips label="Lọc mã" value={filter} onChange={setFilter} items={FILTERS.map((item) => ({ ...item, label: counts[item.id] ? `${item.label} (${counts[item.id]})` : item.label }))} />
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:max-w-sm">
            <SearchBox className="flex-1" value={query} onChange={setQuery} placeholder="Tìm theo mã hoặc tên shop" />
            <button type="button" className="icon-button" aria-label="Tải lại danh sách mã" onClick={load} disabled={refreshing}>
              {refreshing ? <Spinner /> : <Icon name="refresh" size={20} />}
            </button>
          </div>
        </div>
        {updated && (
          <p className="mt-2 text-sm soft">
            Cập nhật lúc {clock(updated)}, {day(updated)}
          </p>
        )}
        <Notice tone="bad" className="mt-3">{error}</Notice>
        <div className="mt-4">
          {!vouchers ? (
            <Loading rows={4} />
          ) : rows.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((voucher) => (
                <Voucher key={voucher.id || voucher.code} voucher={voucher} product={product} busy={shop.busy === (voucher.id || voucher.code)} onUse={use} />
              ))}
            </ul>
          ) : (
            <Empty
              icon="tag"
              title={words ? 'Không có mã nào khớp' : 'Lúc này chưa có mã nào'}
              text={words ? 'Thử tên shop hoặc vài chữ đầu của mã.' : `Sàn thêm lượt lúc ${hour.next}. Bạn vẫn xem được kho mã ngay trên ${SHOPEE}.`}
            >
              {!words && (
                <button type="button" className="btn-secondary" onClick={() => shop.open('https://shopee.vn/m/ma-giam-gia')}>
                  Mở kho mã của {SHOPEE}
                </button>
              )}
            </Empty>
          )}
        </div>
      </section>

      {events.length > 0 && (
        <section>
          <h2 className="text-lg font-bold">Trang ưu đãi của {SHOPEE}</h2>
          <ul className="mt-2 grid border-t hair sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-3">
            {events.map((event) => (
              <li key={event.id} className="border-b hair">
                <button type="button" className="group flex w-full items-center gap-4 !px-0 py-4 text-left" onClick={() => shop.open(event.targetUrl, { id: event.id })}>
                  <span className="min-w-0 flex-1">
                    <span data-cut className="font-semibold group-hover:text-brand-700 dark:group-hover:text-brand-300">{plain(event.title)}</span>
                    <span data-cut className="text-sm soft">{plain(event.subtitle)}</span>
                  </span>
                  {shop.busy === event.id ? <Spinner /> : <Icon name="external-link" size={18} className="shrink-0 text-slate-500" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deals.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-lg font-bold">Món giá thấp đang mở bán</h2>
            <Link to="/deals" className="shrink-0 font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
              Xem tất cả
            </Link>
          </div>
          <ul className="no-scrollbar -mx-1 mt-3 flex gap-4 overflow-x-auto px-1 pb-1">
            {deals.map((deal) => (
              <li key={deal.id} className="w-40 shrink-0">
                <button type="button" className="block w-full !p-0 text-left" onClick={() => shop.open(deal.targetUrl, { id: deal.id, ask: true })}>
                  <Thumb src={deal.imageUrl} platform="shopee" className="!h-40 !w-40" />
                  <span data-cut="2" className="mt-2 text-sm">{plain(deal.title)}</span>
                  <span className="money mt-1 block">{formatVnd(deal.dealPrice)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <Fold title="Vì sao mã báo không dùng được?">
          Sàn giới hạn lượt theo khung giờ, theo tài khoản và theo loại hàng. Thử mã khác cùng mức, hoặc quay lại đúng khung giờ kế tiếp.
        </Fold>
        <Fold title="Dùng mã rồi có mất tiền hoàn không?">Không. Tiền hoàn vẫn được ghi, tính trên số tiền bạn trả sau khi trừ mã. Chỉ cần mở sàn từ CashZone rồi mới thanh toán.</Fold>
      </section>
      {shop.dialog}
    </Page>
  );
}
