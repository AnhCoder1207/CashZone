import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { linksApi } from '../lib/api';
import { getFrontendBrand } from '../lib/brandConfig';
import Icon from './Icon';
import { Chips, SearchBox, Spinner } from './ui';
import { openLinkBox } from './nav';

const SHOPS = [
  { id: 'shopee', kind: 'shop', does: 'Dán link sản phẩm' },
  { id: 'tiktok', kind: 'shop', does: 'Dán link sản phẩm' },
  { id: 'lazada', kind: 'shop', url: 'https://www.lazada.vn/' },
  { id: 'tiki', kind: 'shop', url: 'https://tiki.vn/' },
  { id: 'cellphones', kind: 'shop', url: 'https://cellphones.com.vn/' },
  { id: 'agoda', kind: 'travel', url: 'https://www.agoda.com/vi-vn/' },
  { id: 'traveloka', kind: 'travel', url: 'https://www.traveloka.com/vi-vn/' },
  { id: 'vexere', kind: 'travel', url: 'https://vexere.com/' },
  { id: 'klook', kind: 'travel', url: 'https://www.klook.com/vi/' },
  { id: 'highlands', kind: 'food', does: 'Xem voucher', to: '/highlands' },
  { id: 'thecoffeehouse', kind: 'food', url: 'https://thecoffeehouse.com/' },
  { id: 'kokomi', kind: 'food', url: 'https://zalo.me/s/796902638343367480/campaign?page=apps/kokomi_0107' },
].map((shop) => ({ ...shop, ...getFrontendBrand(shop.id) }));

const KINDS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'shop', label: 'Mua sắm' },
  { id: 'travel', label: 'Vé và phòng' },
  { id: 'food', label: 'Ăn uống' },
];

export default function MerchantGrid() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [opening, setOpening] = useState('');
  const [error, setError] = useState('');

  const shown = SHOPS.filter((shop) => (kind === 'all' || shop.kind === kind) && (!query.trim() || window.kit.has(shop.name, query) || window.kit.has(shop.id, query)));

  async function open(shop) {
    setError('');
    if (shop.to) return navigate(shop.to);
    if (!shop.url) return openLinkBox();
    if (!user) {
      // Chưa đăng nhập thì sàn không biết hoàn tiền cho ai: giữ link lại, tạo ngay sau khi đăng nhập
      sessionStorage.setItem('cz_pending_convert_url', shop.url);
      return navigate(`/register?redirect=${encodeURIComponent(shop.url)}`);
    }
    setOpening(shop.id);
    try {
      const made = await linksApi.convert(shop.url);
      window.location.href = made.shortUrl || made.affiliateUrl;
    } catch (err) {
      setError(err.message || `Chưa mở được ${shop.name}. Bạn thử lại nhé.`);
    } finally {
      setOpening('');
    }
    return undefined;
  }

  return (
    <div>
      <div className="spread">
        <h2 className="home-title">Sàn hoàn tiền</h2>
        <Chips label="Loại nơi mua" value={kind} onChange={setKind} items={KINDS} />
        <SearchBox className="w-full sm:w-60" value={query} onChange={setQuery} placeholder="Tìm tên sàn" />
      </div>
      {error && (
        <p role="alert" className="mt-3 text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      {shown.length === 0 ? (
        <p className="py-10 text-center soft">
          Chưa có sàn này trong danh sách. Bạn cứ dán link vào ô phía trên, CashZone sẽ báo ngay có hoàn tiền hay không.
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 xl:gap-4">
          {shown.map((shop) => (
            <li key={shop.id}>
              <button
                type="button"
                onClick={() => open(shop)}
                disabled={Boolean(opening)}
                className="group flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border hair px-2 py-5 text-center transition hover:border-brand-400 hover:shadow-soft dark:hover:border-brand-500"
              >
                <img src={shop.logoUrl} alt="" width="48" height="48" className="h-12 w-12 rounded-lg bg-white object-contain" />
                <span className="font-semibold">{shop.name}</span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-600 group-hover:text-brand-700 dark:text-slate-300 dark:group-hover:text-brand-300">
                  {opening === shop.id ? <Spinner size={14} /> : null}
                  {shop.does || (user ? 'Mở qua CashZone' : 'Đăng nhập để mở')}
                  {!shop.does && user && <Icon name="external-link" size={14} />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
