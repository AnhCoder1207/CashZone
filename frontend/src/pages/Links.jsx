import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LinkConverter, { openTracked } from '../components/LinkConverter';
import Thumb from '../components/Thumb';
import { Empty, Loading, Menu, Notice, Page, PageHead, SearchBox, say } from '../components/ui';
import { apiFetch, formatVnd, linksApi } from '../lib/api';
import { getFrontendBrand } from '../lib/brandConfig';
import { safeCopyText } from '../lib/clipboard';
import { day } from '../lib/format';

function Row({ item, saved, onSave }) {
  const brand = getFrontendBrand(item.platform);
  const facts = [
    brand.name,
    item.productPrice ? formatVnd(item.productPrice) : '',
    item.clicks ? `đã mở ${item.clicks} lần` : 'chưa mở',
    item.createdAt ? day(item.createdAt) : '',
  ].filter(Boolean);
  return (
    <li className="grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 md:grid-cols-[4rem_minmax(0,1fr)_9rem_auto]">
      <Thumb src={item.productImage} platform={item.platform} />
      <div className="min-w-0 max-md:col-span-2">
        <h3 data-cut="2" className="font-semibold">{item.productName || `Sản phẩm trên ${brand.name}`}</h3>
        <p data-cut className="mt-0.5 text-sm soft">{facts.join(' · ')}</p>
      </div>
      <p className="max-md:col-span-2 max-md:flex max-md:items-baseline max-md:gap-2 md:text-right">
        <span className="money text-lg leaf">{item.estimatedCashback ? formatVnd(item.estimatedCashback) : '–'}</span>
        <span className="text-sm soft md:block">hoàn dự kiến</span>
      </p>
      <div className="flex items-center gap-1 justify-self-end">
        <a
          href={item.affiliateUrl || item.shortUrl}
          target="_blank"
          rel="noreferrer"
          className="btn-secondary no-underline"
          onClick={(event) => openTracked(event, { affiliateUrl: item.affiliateUrl, shortUrl: item.shortUrl })}
        >
          Mở để mua
        </a>
        <Menu
          label="Việc khác với link này"
          items={[
            {
              label: 'Chép link hoàn tiền',
              icon: 'copy',
              onClick: async () => (await safeCopyText(item.shortUrl || item.affiliateUrl)) && say('Đã chép link'),
            },
            { label: saved ? 'Đã lưu để mua sau' : 'Lưu để mua sau', icon: saved ? 'check' : 'bookmark', onClick: () => !saved && onSave(item) },
          ]}
        />
      </div>
    </li>
  );
}

export default function Links() {
  const [links, setLinks] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState({});

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await linksApi.mine();
      setLinks(data.links || []);
    } catch (err) {
      setLinks((now) => now || []);
      setError(err.message || 'Chưa tải được danh sách link.');
    }
  }, []);

  useEffect(() => {
    load();
    window.addEventListener('links-updated', load);
    return () => window.removeEventListener('links-updated', load);
  }, [load]);

  async function save(item) {
    const brand = getFrontendBrand(item.platform);
    try {
      await apiFetch('/links/saved', {
        method: 'POST',
        body: {
          title: item.productName || `Sản phẩm trên ${brand.name}`,
          originalUrl: item.originalUrl || item.shortUrl,
          convertedUrl: item.shortUrl || item.affiliateUrl,
          imageUrl: item.productImage || brand.logoUrl,
          estimatedCashback: item.estimatedCashback || 0,
        },
      });
      setSaved((now) => ({ ...now, [item.id]: true }));
      say('Đã lưu vào Sản phẩm đã lưu');
    } catch (err) {
      setError(err.message || 'Chưa lưu được. Bạn thử lại nhé.');
    }
  }

  const words = query.trim().toLowerCase();
  const rows = (links || []).filter((item) =>
    `${item.productName || ''} ${getFrontendBrand(item.platform).name} ${item.shortUrl || ''} ${item.affiliateUrl || ''}`.toLowerCase().includes(words)
  );

  return (
    <Page>
      <PageHead title="Link đã tạo" text="Mỗi link gắn với tài khoản của bạn. Đổi món khác thì tạo link mới để đơn được ghi đúng." />
      <div id="tao-link">
        <LinkConverter />
      </div>
      <section className="min-w-0">
        <div className="spread">
          <h2 className="text-lg font-bold">
            {links?.length ? `${links.length} link` : 'Danh sách link'}
          </h2>
          {links?.length > 0 && <SearchBox className="w-full sm:w-80" value={query} onChange={setQuery} placeholder="Tìm theo tên món" />}
        </div>
        <Notice tone="bad" className="mt-4">
          {error && (
            <>
              {error}{' '}
              <button type="button" className="!p-0 font-semibold underline underline-offset-4" onClick={load}>
                Tải lại
              </button>
            </>
          )}
        </Notice>
        {!links ? (
          <div className="mt-4">
            <Loading rows={4} />
          </div>
        ) : rows.length ? (
          <ul className="mt-2 divided">
            {rows.map((item) => (
              <Row key={item.id} item={item} saved={saved[item.id]} onSave={save} />
            ))}
          </ul>
        ) : links.length ? (
          <Empty icon="search" title="Không có link nào khớp" text="Thử một từ ngắn hơn trong tên món." />
        ) : (
          <Empty icon="link" title="Chưa có link nào" text="Dán link món hàng vào ô phía trên. Link tạo xong được giữ ở đây để mở lại sau." />
        )}
        {links?.length > 0 && (
          <Link to="/saved" className="reach mt-4 inline-block font-semibold leaf underline underline-offset-4">
            Xem sản phẩm đã lưu
          </Link>
        )}
      </section>
    </Page>
  );
}
