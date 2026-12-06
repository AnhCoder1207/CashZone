import { useState, useEffect } from 'react';
import { linksApi, vouchersApi, formatVnd } from '../lib/api';
import Icon from './Icon';

function extractUrl(text) {
  if (!text) return '';
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : text.trim();
}

export default function VoucherHunter() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [liveVouchers, setLiveVouchers] = useState([]);
  const [loadingVouchers, setLoadingVouchers] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');
  const [isFbBrowser, setIsFbBrowser] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || "";
    if (/FBAN\/|FBAV\//i.test(ua)) {
      setIsFbBrowser(true);
    }

    async function fetchVouchers() {
      try {
        setLoadingVouchers(true);
        const data = await vouchersApi.list();
        const list = Array.isArray(data.vouchers) ? data.vouchers : [];
        // Ưu tiên các mã còn lượt hoặc sắp hết
        const active = list.filter(v => v.available || v.status === 'available' || v.status === 'almost_gone');
        setLiveVouchers(active.length > 0 ? active : list.slice(0, 10));
      } catch (e) {
        console.error('Không thể tải voucher live:', e);
      } finally {
        setLoadingVouchers(false);
      }
    }
    fetchVouchers();
  }, []);

  function getVoucherMeta(code = '') {
    const upper = code.toUpperCase();
    if (upper.startsWith('META')) {
      return {
        type: 'meta',
        label: 'Facebook',
        badge: 'Mã Độc Quyền Meta / FB',
        badgeBg: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200',
        btnBg: 'bg-blue-600 hover:bg-blue-700',
        getRedirect: (target) => `https://m.facebook.com/flx/warn/?u=${encodeURIComponent(target)}`
      };
    }
    if (upper.startsWith('YOUTUBE')) {
      return {
        type: 'youtube',
        label: 'YouTube',
        badge: 'Mã Độc Quyền YouTube',
        badgeBg: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-200',
        btnBg: 'bg-red-600 hover:bg-red-700',
        getRedirect: (target) => `https://www.youtube.com/redirect?q=${encodeURIComponent(target)}`
      };
    }
    return {
      type: 'shopee',
      label: 'Sộp Pe',
      badge: 'Mã Sộp Pe Toàn Sàn',
      badgeBg: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200',
      btnBg: 'bg-orange-600 hover:bg-orange-700',
      getRedirect: (target) => target
    };
  }

  async function handlePaste() {
    setError('');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          const cleanUrl = extractUrl(text);
          setUrl(cleanUrl);
          await executeHunt(cleanUrl);
          return;
        }
        setError('Bộ nhớ tạm trống. Hãy sao chép link sản phẩm rồi chạm giữ vào ô nhập chọn "Dán" nhé!');
        return;
      }
    } catch {
      // fallback
    }
    setError('Trình duyệt đang chặn nút Dán tự động. Hãy chạm giữ vào ô nhập rồi chọn "Dán" (Paste) nhé!');
  }

  async function executeHunt(targetUrl) {
    const cleanUrl = extractUrl(targetUrl || url || '');
    setError('');
    setResult(null);

    if (!cleanUrl) {
      setError('Bạn chưa dán link Sộp Pe.');
      return;
    }
    
    if (!/shopee\.|shope\.ee|shp\.ee/.test(cleanUrl.toLowerCase())) {
      setError('Công cụ này hiện chỉ hỗ trợ link sản phẩm Sộp Pe.');
      return;
    }

    setUrl(cleanUrl);
    setLoading(true);
    
    try {
      const data = await linksApi.convert(cleanUrl).catch(async () => {
         const preview = await linksApi.preview(cleanUrl);
         return { ...preview, affiliateUrl: preview.affiliateUrl || preview.shortUrl };
      });
      setResult(data);
    } catch (err) {
      setError(err.message || 'Lỗi phân tích link.');
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyAndRedirect(voucher, targetAffUrl) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(voucher.code);
      }
      setCopiedCode(voucher.code);
      setTimeout(() => setCopiedCode(''), 3000);
    } catch (e) {
      console.warn('Clipboard copy error:', e);
    }

    const meta = getVoucherMeta(voucher.code);
    const finalUrl = meta.getRedirect(targetAffUrl);
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  }

  const effectiveAffUrl = result?.shortUrl || result?.affiliateUrl || 'https://shopee.vn/';

  return (
    <div className="mb-8 rounded-3xl border border-rose-200 bg-rose-50/40 p-4 shadow-soft dark:border-rose-900/30 dark:bg-rose-950/20 sm:p-6">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-black text-rose-700 dark:text-rose-400 flex items-center gap-2">
            <Icon name="gift" size={22} className="text-rose-600" /> 
            Công cụ Ép Mã Giảm Giá Sộp Pe (Voucher Hunter)
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Dán link sản phẩm để tự động tạo <b>Link Chuyển Hướng (Double-Step)</b> qua Facebook/YouTube, mở khóa các mã ẩn độc quyền của đối tác!
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Đang cập nhật {liveVouchers.length} mã thật
        </span>
      </div>

      {isFbBrowser && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 shadow-sm flex items-start gap-3">
          <Icon name="alert-circle" size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Bạn đang dùng Trình duyệt Facebook!</p>
            <p className="mt-1 leading-relaxed">Vui lòng bấm dấu 3 chấm góc phải và chọn <b>Mở bằng trình duyệt (Chrome/Safari)</b> để không bị chặn chuyển tiếp.</p>
          </div>
        </div>
      )}

      {/* INPUT FORM */}
      <form onSubmit={(e) => { e.preventDefault(); executeHunt(url); }} className="space-y-3">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <input
              className="input w-full font-medium text-base sm:text-sm pl-4 pr-24 py-3.5"
              placeholder="Dán link sản phẩm Sộp Pe cần mua vào đây..."
              value={url}
              onChange={(e) => { setUrl(e.target.value); setError(''); }}
              autoComplete="off"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {url && (
                <button type="button" onClick={() => { setUrl(''); setResult(null); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Icon name="close" size={14} />
                </button>
              )}
              <button type="button" onClick={handlePaste} className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-200 dark:bg-rose-900/50 dark:text-rose-200">
                <Icon name="clipboard" size={13} />
                <span>Dán</span>
              </button>
            </div>
          </div>
          <button type="submit" className="btn-primary w-full sm:w-auto bg-rose-600 hover:bg-rose-700 text-white font-black px-6" disabled={loading}>
            {loading ? 'Đang phân tích...' : 'Tìm & Ép Mã'}
          </button>
        </div>
        {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40 dark:text-red-300">{error}</div>}
      </form>

      {/* COPIED TOAST NOTIFICATION */}
      {copiedCode && (
        <div className="mt-3 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-md flex items-center justify-between animate-fadeIn">
          <span>✓ Đã sao chép mã <b>{copiedCode}</b> vào bộ nhớ tạm! Hãy dán mã ở bước thanh toán Shopee.</span>
          <span className="text-xs opacity-80">Đang chuyển tiếp...</span>
        </div>
      )}

      {/* PRODUCT PREVIEW IF ANALYZED */}
      {result && result.platform === 'shopee' && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-3.5 border border-rose-100 dark:bg-slate-900 dark:border-slate-800 shadow-sm">
          {result.productImage ? (
            <img src={result.productImage} alt="" className="h-12 w-12 rounded-xl object-cover border border-slate-100 dark:border-slate-800" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600 font-bold">SP</div>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-slate-900 line-clamp-1 text-sm dark:text-white">
              {result.productName || 'Sản phẩm Sộp Pe đã chọn'}
            </h3>
            <p className="text-xs text-emerald-600 font-semibold mt-0.5 dark:text-emerald-400">
              ✓ Đã gắn mã Hoàn Tiền của bạn: <code className="font-mono">{result.subId || 'Tự động'}</code>
            </p>
          </div>
        </div>
      )}

      {/* VOUCHER LIST (REAL LIVE VOUCHERS) */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Icon name="tag" size={15} className="text-rose-500" />
            {result ? 'Chọn mã ưu đãi để mở kèm sản phẩm:' : 'Các mã giảm giá đang kích hoạt sẵn:'}
          </h3>
          <span className="text-xs text-slate-500">Bấm nút để vừa Copy mã vừa mở App</span>
        </div>

        {loadingVouchers ? (
          <div className="py-8 text-center text-sm text-slate-400">Đang tải danh sách mã độc quyền...</div>
        ) : liveVouchers.length === 0 ? (
          <div className="rounded-xl bg-white p-6 text-center text-sm text-slate-500 dark:bg-slate-900">
            Hiện chưa có mã giảm giá nào trong phiên này.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liveVouchers.map((voucher) => {
              const meta = getVoucherMeta(voucher.code);
              const isUsedHigh = voucher.usedPercent >= 90;
              const isUsedMedium = voucher.usedPercent >= 60;
              const progressColor = isUsedHigh ? 'bg-red-500' : isUsedMedium ? 'bg-amber-500' : 'bg-emerald-500';

              return (
                <div 
                  key={voucher.id || voucher.code} 
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    {/* Header: Code + Badge */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-black uppercase ${meta.badgeBg}`}>
                        {meta.badge}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        Đã dùng <b className={isUsedHigh ? 'text-red-500' : 'text-slate-700 dark:text-slate-300'}>{voucher.usedPercent}%</b>
                      </span>
                    </div>

                    {/* Code name */}
                    <div className="font-mono text-base font-black text-slate-900 dark:text-white tracking-wide">
                      {voucher.code}
                    </div>

                    {/* Title / Description */}
                    <div className="mt-1 text-sm font-bold text-rose-600 dark:text-rose-400">
                      {voucher.title || voucher.discountLabel}
                    </div>

                    {/* Conditions */}
                    <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {voucher.minOrder > 0 && (
                        <div>• Đơn tối thiểu: <b>{formatVnd(voucher.minOrder)}</b></div>
                      )}
                      {voucher.maxDiscount > 0 && (
                        <div>• Giảm tối đa: <b>{formatVnd(voucher.maxDiscount)}</b></div>
                      )}
                      {voucher.additionalInfo && voucher.additionalInfo.length > 0 && (
                        <div className="line-clamp-1">• {voucher.additionalInfo.join(', ')}</div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-3 mb-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div 
                        className={`h-full rounded-full ${progressColor} transition-all duration-700`} 
                        style={{ width: `${voucher.usedPercent}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <button
                    type="button"
                    onClick={() => handleApplyAndRedirect(voucher, effectiveAffUrl)}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl ${meta.btnBg} px-4 py-2.5 text-xs font-black text-white shadow-sm transition active:scale-[0.98]`}
                  >
                    <Icon name="copy" size={13} />
                    <span>Copy mã & Mở qua {meta.label}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="mt-4 text-center text-xs text-rose-700/80 dark:text-rose-400/80 italic">
        💡 Mẹo: Bấm nút trên sẽ tự động chép mã giảm giá và chuyển hướng qua {isFbBrowser ? 'trình duyệt ngoài' : 'Facebook/YouTube'} để Sộp Pe tự động kích hoạt mã độc quyền.
      </p>
    </div>
  );
}
