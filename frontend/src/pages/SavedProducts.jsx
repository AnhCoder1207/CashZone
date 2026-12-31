import { useCallback, useEffect, useState } from 'react';
import Thumb from '../components/Thumb';
import { openLinkBox } from '../components/nav';
import { Empty, Loading, Menu, Notice, Page, PageHead, ask, say } from '../components/ui';
import { apiFetch, formatVnd } from '../lib/api';
import { safeCopyText } from '../lib/clipboard';

export default function SavedProducts() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await apiFetch('/links/saved');
      setItems(res.items || []);
    } catch (err) {
      setItems([]);
      setError(err.message || 'Chưa tải được danh sách đã lưu.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(item) {
    if (!(await ask(`Bỏ "${item.title}" khỏi danh sách đã lưu?`, 'Bỏ lưu', 'Giữ lại'))) return;
    try {
      await apiFetch(`/links/saved/${item.id}`, { method: 'DELETE' });
      setItems((now) => now.filter((one) => one.id !== item.id));
      say('Đã bỏ khỏi danh sách');
    } catch (err) {
      setError(err.message || 'Chưa xóa được món này. Bạn thử lại nhé.');
    }
  }

  return (
    <Page>
      <PageHead title="Sản phẩm đã lưu" text="Món bạn để dành mua sau, link hoàn tiền đã sẵn." />
      <Notice tone="bad">{error}</Notice>
      {!items ? (
        <Loading rows={4} />
      ) : items.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((item) => (
            <li key={item.id} className="card flex flex-col">
              <div className="flex items-start gap-3">
                <Thumb src={item.imageUrl} className="h-20 w-20" />
                <h2 data-cut="3" className="min-w-0 flex-1 text-base font-semibold">{item.title}</h2>
                <Menu
                  label={`Việc khác với ${item.title}`}
                  className="icon-button -mr-2 -mt-2"
                  items={[
                    {
                      label: 'Chép link hoàn tiền',
                      icon: 'copy',
                      onClick: async () => (await safeCopyText(item.convertedUrl)) && say('Đã chép link'),
                    },
                    { label: 'Bỏ khỏi danh sách', icon: 'trash', danger: true, onClick: () => remove(item) },
                  ]}
                />
              </div>
              <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                <p>
                  <span className="block text-sm soft">Hoàn dự kiến</span>
                  <span className="money text-xl leaf">{item.estimatedCashback > 0 ? formatVnd(item.estimatedCashback) : 'Theo giá đơn'}</span>
                </p>
                <a href={item.convertedUrl} target="_blank" rel="noreferrer" className="btn-secondary no-underline">
                  Mở để mua
                </a>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        !error && (
          <Empty icon="bookmark" title="Chưa lưu món nào" text="Khi tạo link hoàn tiền, bấm Lưu để giữ món đó lại đây.">
            <button type="button" className="btn-primary" onClick={openLinkBox}>
              Tạo link hoàn tiền
            </button>
          </Empty>
        )
      )}
    </Page>
  );
}
