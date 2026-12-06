import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon';
import LinkConverter from '../components/LinkConverter';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { formatVnd, linksApi, apiFetch } from '../lib/api';

export default function Links() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState(null);
  const [savedMap, setSavedMap] = useState({});

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await linksApi.mine();
      setLinks(data.links || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filteredLinks = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return links;
    return links.filter((item) =>
      `${item.productName || ''} ${item.platform || ''} ${item.shortUrl || ''} ${item.affiliateUrl || ''}`
        .toLowerCase()
        .includes(needle)
    );
  }, [links, query]);

  const clickTotal = links.reduce((total, item) => total + Number(item.clicks || 0), 0);
  const estimateTotal = links.reduce(
    (total, item) => total + Number(item.estimatedCashback || 0),
    0
  );

  async function copy(item) {
    const text = item.shortUrl || item.affiliateUrl;
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      /* ignore clipboard permission denial */
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="mx-auto max-w-[1380px] space-y-4 px-4 py-4 sm:px-6 lg:px-8 lg:py-8 relative w-full min-w-0 overflow-x-hidden">
      {/* Toast Notification Chuyên Nghiệp */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white px-5 py-3.5 shadow-2xl backdrop-blur-md border border-slate-700/80 animate-fade-in">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-lg">
            {toast.icon || '❤️'}
          </div>
          <div>
            <div className="text-xs font-black text-white">{toast.title}</div>
            <div className="text-[11px] text-slate-300">{toast.message}</div>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-3 text-slate-400 hover:text-white text-xs font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <WorkspacePageHeader
        icon="link"
        eyebrow="HOÀN TIỀN ĐA SÀN"
        title="Tạo link và mua hàng"
        description="Mỗi link hoàn tiền gắn với tài khoản của bạn để đơn được ghi nhận đúng người."
      />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] w-full min-w-0">
        <div className="rounded-[24px] border border-[#e9ded1] bg-white p-4 shadow-[0_22px_60px_-34px_rgba(65,43,22,0.45)] dark:border-slate-700 dark:bg-slate-900 sm:p-5 w-full min-w-0 overflow-hidden">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-shopee">
                THỬ NGAY, MẤT KHOẢNG 5 GIÂY
              </div>
              <h2 className="mt-1 text-lg font-black text-ink dark:text-white sm:text-xl">
                Tạo link hoàn tiền cho món bạn muốn mua
              </h2>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200">
              <Icon name="link" size={18} />
            </span>
          </div>

          <LinkConverter compact />

          <div className="mt-3 flex flex-col gap-2 text-[11px] leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>Nhận link sản phẩm Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Tiki, Agoda, VeXeRe...</span>
          </div>
        </div>

        <div className="rounded-[22px] bg-[#10211a] dark:bg-slate-900 dark:border dark:border-slate-800 p-5 text-white shadow-sm sm:p-6">
          <div className="text-[10px] font-black uppercase tracking-[0.15em] text-brand-300">
            Hiệu quả link hoàn tiền
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            <LinkMetric label="Đã tạo" value={links.length} />
            <LinkMetric label="Lượt mở" value={clickTotal} />
            <LinkMetric label="Tạm tính" value={formatVnd(estimateTotal)} compact />
          </div>
          <div className="mt-5 flex items-start gap-2.5 border-t border-white/10 pt-4 text-xs leading-5 text-slate-300">
            <Icon name="clock" size={15} className="mt-0.5 shrink-0 text-brand-300" />
            Mở link rồi mua trong 20–30 phút. Nếu đổi sản phẩm, bạn nên tạo link hoàn tiền mới.
          </div>
        </div>
      </section>

      <section className="space-y-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Link Hoàn Tiền Của Bạn</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Danh sách các sản phẩm bạn vừa chuyển đổi link và trạng thái đối soát ghi nhận đơn.
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Icon
              name="activity"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className="input !py-2.5 !pl-9 text-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên sản phẩm..."
            />
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
            {error}
            <button type="button" onClick={load} className="ml-2 font-black underline">
              Thử lại
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-32 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : filteredLinks.length === 0 ? (
          <div className="mt-5 flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-5 text-center dark:border-slate-700 dark:bg-slate-950">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
              <Icon name="link" size={20} />
            </span>
            <div className="mt-3 text-sm font-black text-slate-700 dark:text-slate-200">
              {links.length === 0 ? 'Bạn chưa tạo link hoàn tiền nào' : 'Không tìm thấy link phù hợp'}
            </div>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-400">
              {links.length === 0
                ? 'Dán link Sộp Pe hoặc Tóp Tóp Sốp ở phía trên. Link mới sẽ được lưu lại tại đây.'
                : 'Thử tìm bằng một từ ngắn hơn trong tên sản phẩm.'}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 lg:grid-cols-2">
            {filteredLinks.map((item) => {
              const info = getPlatformInfo(item.platform);
              const isHighlands = (item.platform || '').toLowerCase() === 'highlands';
              const hasClicks = Number(item.clicks || 0) > 0;

              return (
                <article
                  key={item.id}
                  className="min-w-0 rounded-xl border border-slate-200/85 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-2.5"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {item.productImage ? (
                      <img
                        src={item.productImage}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-xl border border-slate-100 bg-white object-cover dark:border-slate-800 shadow-2xs"
                        onError={(e) => {
                          const cur = e.currentTarget.src || '';
                          if (cur.includes('down-vn.img.susercontent.com')) {
                            e.currentTarget.src = cur.replace('down-vn.img.susercontent.com', 'cf.shopee.vn');
                          } else {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = info.logoUrl;
                          }
                        }}
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-100 p-1.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                        <img
                          src={info.logoUrl}
                          alt={info.name}
                          className={`h-full w-full ${isHighlands ? 'object-cover scale-125' : 'object-contain'}`}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.style.display = 'none';
                            e.target.parentNode.innerHTML = '🛍️';
                          }}
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="line-clamp-2 text-xs sm:text-sm font-bold leading-snug text-slate-900 dark:text-white">
                        {item.productName || `Sản phẩm / Dịch vụ ${info.name}`}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-black uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {info.name}
                        </span>
                        {item.productPrice ? (
                          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            {formatVnd(item.productPrice)}
                          </span>
                        ) : null}
                        <span className="text-[11px] font-semibold">
                          {item.clicks || 0} lượt mở
                        </span>
                        {item.estimatedCashback ? (
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs">
                            Hoàn +{formatVnd(item.estimatedCashback)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Trạng thái đối soát đơn hàng từ sàn (Xanh dương cho Chờ đối soát) */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-[11px] dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Trạng thái:</span>
                    {hasClicks ? (
                      <span className="font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
                        Đã mở link · Chờ sàn đối soát
                      </span>
                    ) : (
                      <span className="font-medium text-slate-500 dark:text-slate-400">
                        Link sẵn sàng · Chưa mở
                      </span>
                    )}
                  </div>

                  {/* Action Bar gọn 3 nút trên 1 hàng, không lặp nút thừa */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <a
                      href={item.affiliateUrl || item.shortUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => {
                        const directUrl = item.affiliateUrl || item.shortUrl;
                        if (item.shortUrl && item.shortUrl.includes('/r/')) {
                          fetch(`${item.shortUrl}${item.shortUrl.includes('?') ? '&' : '?'}track=1`, { mode: 'no-cors', keepalive: true }).catch(() => {});
                        }
                        if (window.webkit?.messageHandlers?.cashzoneOpenExternal && directUrl) {
                          e.preventDefault();
                          window.webkit.messageHandlers.cashzoneOpenExternal.postMessage({ url: directUrl });
                        }
                      }}
                      className={`inline-flex flex-1 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-black text-white shadow-2xs transition hover:brightness-110 ${info.btnBg}`}
                    >
                      <span className="truncate">{info.btnText}</span>
                      <Icon name="arrow" size={13} className="shrink-0" />
                    </a>
                    <button
                      type="button"
                      onClick={() => copy(item)}
                      className="btn-secondary !px-3 !py-2 text-xs font-bold shrink-0 whitespace-nowrap"
                    >
                      {copiedId === item.id ? '✓ Đã chép' : 'Sao chép'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch('/links/saved', {
                            method: 'POST',
                            body: {
                              title: item.productName || `Sản phẩm ${info.name}`,
                              originalUrl: item.originalUrl || item.shortUrl,
                              convertedUrl: item.shortUrl || item.affiliateUrl,
                              imageUrl: item.productImage || info.logoUrl,
                              estimatedCashback: item.estimatedCashback || 0
                            }
                          });
                          setSavedMap((prev) => ({ ...prev, [item.id]: true }));
                          setToast({
                            icon: '❤️',
                            title: 'Lưu sản phẩm thành công!',
                            message: 'Đã thêm món hàng vào danh sách "Sản phẩm đã lưu".'
                          });
                          setTimeout(() => setToast(null), 3000);
                        } catch (e) {
                          setToast({
                            icon: '⚠️',
                            title: 'Không thể lưu sản phẩm',
                            message: e.message || 'Vui lòng đăng nhập lại hoặc thử lại sau'
                          });
                          setTimeout(() => setToast(null), 3000);
                        }
                      }}
                      className={`shrink-0 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        savedMap[item.id]
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300'
                      }`}
                      title="Lưu vào mục Sản Phẩm Đã Lưu"
                    >
                      {savedMap[item.id] ? '✓ Đã lưu' : '❤️ Lưu'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function getPlatformInfo(platformKey = '') {
  const p = String(platformKey || '').toLowerCase().trim();
  if (p === 'shopee') {
    return { name: 'Sộp Pe', btnText: 'Mua trên Sộp Pe', logoUrl: '/brands/soppe-logo.svg', color: 'text-orange-600 font-bold', btnBg: 'bg-shopee' };
  }
  if (p === 'tiktok') {
    return { name: 'Tóp Tóp Sốp', btnText: 'Mua trên Tóp Tóp', logoUrl: '/brands/tiktok.png', color: 'text-slate-700 dark:text-slate-200 font-bold', btnBg: 'bg-slate-950' };
  }
  if (p === 'lazada') {
    return { name: 'Là Zá Đà', btnText: 'Mua trên Là Zá Đà', logoUrl: '/brands/lazada.png', color: 'text-blue-600 font-bold', btnBg: 'bg-blue-600' };
  }
  if (p === 'tiki') {
    return { name: 'Tiki', btnText: 'Mua trên Tiki', logoUrl: '/brands/tiki.png', color: 'text-sky-600 font-bold', btnBg: 'bg-sky-500' };
  }
  if (p === 'highlands' || p === 'zalo') {
    return { name: 'Highlands Coffee', btnText: 'Mở Highlands', logoUrl: '/brands/highlands.png', color: 'text-[#8b0000] font-bold', btnBg: 'bg-[#8b0000]' };
  }
  if (p === 'thecoffeehouse') {
    return { name: 'The Coffee House', btnText: 'Mở Coffee House', logoUrl: '/brands/thecoffeehouse.png', color: 'text-amber-700 font-bold', btnBg: 'bg-amber-700' };
  }
  if (p === 'cellphones') {
    return { name: 'CellphoneS', btnText: 'Mua CellphoneS', logoUrl: '/brands/cellphones.png', color: 'text-red-600 font-bold', btnBg: 'bg-red-600' };
  }
  if (p === 'agoda') {
    return { name: 'Agoda', btnText: 'Đặt trên Agoda', logoUrl: '/brands/agoda.png', color: 'text-purple-600 font-bold', btnBg: 'bg-purple-600' };
  }
  if (p === 'traveloka') {
    return { name: 'Traveloka', btnText: 'Đặt Traveloka', logoUrl: '/brands/traveloka.png', color: 'text-cyan-600 font-bold', btnBg: 'bg-cyan-600' };
  }
  if (p === 'vexere') {
    return { name: 'VeXeRe', btnText: 'Đặt vé VeXeRe', logoUrl: '/brands/vexere.png', color: 'text-indigo-600 font-bold', btnBg: 'bg-indigo-600' };
  }
  if (p === 'klook') {
    return { name: 'Klook', btnText: 'Đặt trên Klook', logoUrl: '/brands/klook.png', color: 'text-orange-500 font-bold', btnBg: 'bg-orange-500' };
  }
  if (p === 'kokomi') {
    return { name: 'KOKOMI Masan', btnText: 'Mở KOKOMI', logoUrl: '/brands/kokomi.png', color: 'text-red-700 font-bold', btnBg: 'bg-red-700' };
  }
  const cap = p ? p.charAt(0).toUpperCase() + p.slice(1) : 'Sộp Pe';
  return { name: cap, btnText: `Mua trên ${cap}`, logoUrl: '/brands/soppe-logo.svg', color: 'text-emerald-600 font-bold', btnBg: 'bg-emerald-600' };
}

function LinkMetric({ label, value, compact = false }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/[0.07] px-2 py-3 text-center">
      <div className={`truncate font-black tabular-nums ${compact ? 'text-sm' : 'text-xl'}`}>
        {value}
      </div>
      <div className="mt-1 truncate text-[9px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </div>
    </div>
  );
}
