import { useEffect, useState } from 'react';
import { Chips, Empty, Loading, Modal, Notice, Page, PageHead, SearchBox, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { plain } from '../lib/format';
import { setPageSeo } from '../utils/seo';

const KINDS = [
  { id: 'all', label: 'Tất cả', test: () => true },
  { id: 'tea', label: 'Trà và Freeze', test: (title) => /trà|freeze|matcha/.test(title) },
  { id: 'coffee', label: 'Cà phê và Phin', test: (title) => /phin|cà phê|bạc xỉu/.test(title) },
  { id: 'combo', label: 'Bánh và combo', test: (title) => /bánh|combo|bill/.test(title) },
];

const tidy = (text) => plain(text).replace(/[ \t\u200b]+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

// Nguồn viết cả đoạn điều kiện vào một ô: tách phần mở đầu và các dòng điều kiện
function parts(voucher) {
  const lines = tidy(voucher.description)
    .split('\n')
    .map((line) => line.replace(/^["\-•*\s]+|["\s]+$/g, ''))
    .filter(Boolean);
  const at = lines.findIndex((line) => /^điều kiện/i.test(line));
  const title = tidy(voucher.title).toLowerCase();
  const intro = (at < 0 ? lines : lines.slice(0, at)).filter((line) => line.toLowerCase() !== title);
  const incomplete = voucher.description?.split('ĐIỀU KIỆN ÁP DỤNG:\n')[1]?.length === 400;
  return { incomplete, intro: intro[0] || '', rules: at < 0 ? lines : lines.slice(at + 1) };
}

export default function HighlandsVouchers() {
  const [vouchers, setVouchers] = useState(null);
  const [error, setError] = useState('');
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [reading, setReading] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    setPageSeo({
      title: 'Voucher Highlands Coffee',
      description: 'Voucher đồ uống và bánh của Highlands Coffee, kèm điều kiện từng mã. Lấy mã rồi đưa cho nhân viên quét tại quầy.',
      canonicalUrl: 'https://cashzone.vn/highlands-vouchers',
    });
    api('/highlands/vouchers')
      .then((data) => setVouchers(data.vouchers || []))
      .catch((err) => {
        setVouchers([]);
        setError(err.message || 'Chưa tải được voucher. Bạn thử lại sau nhé.');
      });
  }, []);

  async function take(voucher) {
    setBusy(voucher.id);
    setError('');
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    try {
      const data = await api('/highlands/get-code', { method: 'POST', body: { voucherId: voucher.id, code: voucher.code } });
      if (!data?.affiliateUrl) throw new Error('Mã này chưa mở được. Bạn thử mã khác nhé.');
      if (tab) tab.location.replace(data.affiliateUrl);
      else window.location.assign(data.affiliateUrl);
      setReading(null);
    } catch (err) {
      tab?.close();
      setReading(null);
      setError(err.message || 'Chưa mở được mã. Bạn thử lại nhé.');
    } finally {
      setBusy(null);
    }
  }

  const words = query.trim().toLowerCase();
  const rows = (vouchers || []).filter((voucher) => {
    const title = voucher.title.toLowerCase();
    return KINDS.find((item) => item.id === kind).test(title) && (title.includes(words) || voucher.code.toLowerCase().includes(words));
  });

  return (
    <Page>
      <div className="flex items-center gap-4 sm:gap-6">
        <img src="/brands/highlands.png" alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-white object-cover sm:h-20 sm:w-20" />
        <div className="min-w-0 flex-1">
          <PageHead title="Voucher Highlands Coffee" text="Lấy mã ở đây, mở trên Zalo rồi đưa nhân viên quét tại quầy." />
        </div>
      </div>
      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <Chips label="Loại đồ" value={kind} onChange={setKind} items={KINDS} />
          <SearchBox className="w-full sm:w-72" value={query} onChange={setQuery} placeholder="Tìm tên đồ uống" />
        </div>
        <Notice tone="bad" className="mt-4">{error}</Notice>
        <div className="mt-4">
          {!vouchers ? (
            <div className="min-h-[100svh]"><Loading rows={4} /></div>
          ) : rows.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((voucher) => (
                <li key={voucher.id} className="card flex flex-col">
                  <h2 className="text-lg font-bold leading-normal">{tidy(voucher.title)}</h2>
                  {parts(voucher).intro && <p className="mt-1.5 soft">{parts(voucher).intro}</p>}
                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    <button type="button" className="btn-quiet !px-0 hover:!bg-transparent hover:underline" onClick={() => setReading(voucher)}>
                      Xem điều kiện
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => take(voucher)} disabled={Boolean(busy)}>
                      {busy === voucher.id && <Spinner />}
                      {busy === voucher.id ? 'Đang mở' : 'Lấy mã'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="coffee" title={vouchers.length ? 'Không có voucher nào khớp' : 'Lúc này chưa có voucher nào'} text={vouchers.length ? 'Thử tên khác hoặc chọn mục Tất cả.' : 'Voucher mới sẽ hiện ở đây khi Highlands phát hành.'} />
          )}
        </div>
      </section>
      <Modal
        open={Boolean(reading)}
        onClose={() => setReading(null)}
        title="Điều kiện dùng"
        foot={
          <button type="button" className="btn-primary" onClick={() => take(reading)} disabled={Boolean(busy)}>
            {busy ? 'Đang mở' : 'Lấy mã'}
          </button>
        }
      >
        {reading && (
          <>
            <p className="font-semibold">{tidy(reading.title)}</p>
            {parts(reading).incomplete && (
              <Notice tone="bad" className="mt-3">Điều kiện chưa tải đủ. Hãy xác nhận số lượng và cửa hàng áp dụng với Highlands trước khi lấy mã.</Notice>
            )}
            <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700 dark:text-slate-200">
              {parts(reading).rules.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </>
        )}
      </Modal>
    </Page>
  );
}
