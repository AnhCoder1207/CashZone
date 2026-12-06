import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { linksApi, publicApi, apiFetch, formatVnd } from '../lib/api';
import Icon from './Icon';
import CashbackStepsAnim from './CashbackStepsAnim';
import PriceBenchmarkCard from './PriceBenchmarkCard';

function extractUrl(text) {
  if (!text) return '';
  const str = String(text).trim();
  const httpMatch = str.match(/(https?:\/\/[^\s"'<>]+)/i);
  if (httpMatch && httpMatch[1]) {
    return httpMatch[1].replace(/[),.;!?]+$/, '');
  }
  const domainMatch = str.match(
    /([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d+)?\/[^\s"'<>]*)/i
  );
  if (domainMatch && domainMatch[1]) {
    return 'https://' + domainMatch[1].replace(/[),.;!?]+$/, '');
  }
  return str;
}

const SUPPORTED_BRANDS = [
  { name: 'Sộp Pe', logo: '/brands/soppe-logo.svg', color: 'border-orange-200 bg-orange-50/70' },
  { name: 'Tóp Tóp Sốp', logo: '/brands/tiktok.png', color: 'border-slate-300 bg-slate-100/80' },
  { name: 'Là Zá Đà', logo: '/brands/lazada.png', color: 'border-blue-200 bg-blue-50/70' },
  { name: 'Tiki', logo: '/brands/tiki.png', color: 'border-sky-200 bg-sky-50/70' },
  { name: 'Agoda', logo: '/brands/agoda.png', color: 'border-emerald-200 bg-emerald-50/70' },
  { name: 'VeXeRe', logo: '/brands/vexere.png', color: 'border-amber-200 bg-amber-50/70' },
  { name: 'Traveloka', logo: '/brands/traveloka.png', color: 'border-cyan-200 bg-cyan-50/70' },
  { name: 'CellphoneS', logo: '/brands/cellphones.png', color: 'border-red-200 bg-red-50/70' },
  { name: 'Highlands', logo: '/brands/highlands.png', color: 'border-amber-200 bg-amber-50/70' },
  { name: 'The Coffee House', logo: '/brands/thecoffeehouse.png', color: 'border-orange-200 bg-orange-50/70' },
  { name: 'KOKOMI', logo: '/brands/kokomi.png', color: 'border-rose-200 bg-rose-50/70' },
];

function isSupportedUrl(urlStr) {
  try {
    let full = String(urlStr || '').trim();
    if (!full) return false;
    if (!/^https?:\/\//i.test(full)) full = 'https://' + full;
    const u = new URL(full);
    const h = u.hostname.replace(/^www\./, '').toLowerCase();
    // Chấp nhận mọi URL hợp lệ có domain thật để Backend tự động giải nén mọi dạng link rút gọn (bit.ly, bom.so, tinyurl, vn.shp.ee, go.isclix.com...)
    return Boolean(h && h.includes('.') && !/^(localhost|127\.|10\.|192\.168\.)/.test(h));
  } catch {
    return false;
  }
}

export default function LinkConverter({ compact = false, minimal = false, autoFocus = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const inputId = useId();
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const loadingRef = useRef(false);
  const autoConvertedQueryRef = useRef('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const scrollFormAboveKeyboard = () => {
    if (typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const scrollNow = () => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    setTimeout(scrollNow, 160);
    setTimeout(scrollNow, 380);
  };

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      const t = setTimeout(() => {
        inputRef.current?.focus({ preventScroll: false });
      }, 120);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [autoFocus]);

  async function executeConvert(targetUrl, { initialInfo = '' } = {}) {
    if (loadingRef.current) return;
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
      window.navigator.vibrate(35);
    }
    const rawUrl = (targetUrl ?? url ?? '').trim();
    const cleanUrl = extractUrl(rawUrl);

    if (!cleanUrl || !isSupportedUrl(cleanUrl)) {
      setError('Link không thuộc các sàn đối tác được hỗ trợ (Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Tiki, Agoda, Traveloka, VeXeRe, Klook, CellphoneS, Highlands Coffee...). Vui lòng dán đúng link sản phẩm!');
      setResult(null);
      return;
    }

    loadingRef.current = true;
    setLoading(true);
    setError('');
    setInfo(initialInfo);
    setResult(null);
    setCopied(false);
    setImageError(false);
    setIsSaved(false);

    try {
      if (user) {
        const data = await linksApi.convert(cleanUrl);
        setResult(data);
        setInfo(data.info || '');
        inputRef.current?.blur();
      } else {
        // Khách vãng lai / chưa login: Lấy dữ liệu sản phẩm & ước tính tiền hoàn thật
        const data = await publicApi.previewLink(cleanUrl);
        setResult({
          ...data,
          isGuest: true,
          originalUrl: cleanUrl,
        });
        setInfo(data.info || '');
        inputRef.current?.blur();
      }
    } catch (err) {
      setInfo('');
      setError(err.message || 'Không thể kết nối máy chủ phân tích link. Bạn thử lại nhé!');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }

  // Hỗ trợ tự điền & tạo link khi chuyển từ Cashi AI (/links?url=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search || '');
    const queryUrl = params.get('url');
    if (queryUrl && queryUrl !== autoConvertedQueryRef.current && isSupportedUrl(extractUrl(queryUrl))) {
      autoConvertedQueryRef.current = queryUrl;
      const clean = extractUrl(queryUrl);
      setUrl(clean);
      executeConvert(clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  async function handleSaveProduct() {
    if (!user) {
      sessionStorage.setItem('cz_pending_convert_url', result?.originalUrl || url);
      navigate(`/login?redirect=${encodeURIComponent(result?.originalUrl || window.location.pathname)}`);
      return;
    }
    try {
      await apiFetch('/links/saved', {
        method: 'POST',
        body: {
          title: result?.productName || 'Sản phẩm hoàn tiền',
          originalUrl: result?.originalUrl || url,
          convertedUrl: result?.finalUrl || result?.shortUrl || result?.affiliateUrl,
          imageUrl: result?.productImage || null,
          estimatedCashback: result?.estimatedCashback || 0,
        },
      });
      setIsSaved(true);
      if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate([30, 50, 30]);
      }
    } catch (err) {
      setError(err.message || 'Không thể lưu sản phẩm');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    await executeConvert();
  }

  async function handlePaste() {
    setError('');
    setInfo('');
    try {
      if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
        const text = await navigator.clipboard.readText();
        const trimmed = String(text || '').trim();
        if (trimmed) {
          const clean = extractUrl(trimmed);
          setUrl(clean);
          await executeConvert(clean, { initialInfo: 'Đã tự động dán từ bộ nhớ tạm!' });
          return;
        }
        // Clipboard trả về rỗng
        inputRef.current?.focus();
        scrollFormAboveKeyboard();
        setInfo('Bộ nhớ tạm đang trống. Bạn hãy sao chép link sản phẩm trên sàn rồi chạm giữ vào ô trên chọn "Dán" nhé!');
        return;
      }
    } catch {
      // iOS Safari / Zalo / Facebook / TikTok WebView có thể chặn readText
    }
    // Fallback mượt cho mọi máy điện thoại: tự focus ô nhập + đẩy lên trên bàn phím để khách chạm giữ chọn Dán
    inputRef.current?.focus();
    inputRef.current?.select?.();
    scrollFormAboveKeyboard();
    setInfo('Chạm giữ vào ô nhập rồi chọn "Dán" (Paste) — hệ thống sẽ tự động tạo link hoàn tiền ngay!');
  }

  function handleInputPaste(e) {
    const pasted = e.clipboardData?.getData('text');
    if (!pasted || !pasted.trim()) return;
    const clean = extractUrl(pasted);
    if (clean && isSupportedUrl(clean)) {
      e.preventDefault();
      setUrl(clean);
      setError('');
      executeConvert(clean, { initialInfo: 'Đã nhận link vừa dán, đang tạo link hoàn tiền...' });
    }
  }

  async function handleCopyResult() {
    const copyTarget = result?.finalUrl || result?.shortUrl || result?.affiliateUrl;
    if (!copyTarget) return;
    try {
      await navigator.clipboard.writeText(copyTarget);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  }

  return (
    <div className={`w-full min-w-0 max-w-full overflow-hidden ${compact ? '' : 'card shadow-soft border-brand-100 dark:border-slate-800'}`}>
      {!compact && (
        <div className="mb-4 border-b border-brand-50 pb-4 dark:border-slate-800">
          <CashbackStepsAnim />
        </div>
      )}

      {/* Official Partner Brand Logo Bar */}
      {!minimal && (
        <div className={`mb-3.5 rounded-2xl bg-gradient-to-r from-slate-50 via-brand-50/30 to-slate-50 dark:from-slate-900/80 dark:via-brand-950/20 dark:to-slate-900/80 border border-slate-200/80 dark:border-slate-800 ${compact ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2.5'}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center justify-center h-5 w-5 rounded-lg bg-brand-500/15 text-brand-600 font-bold shrink-0">
                <Icon name="link" size={13} />
              </span>
              <h3 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-wide truncate">
                DÁN LINK MUA SẮM & ĐẶT VÉ/PHÒNG
              </h3>
            </div>
            {!compact && (
              <a
                href="/guide"
                className="text-[11px] font-bold text-brand-600 hover:text-brand-700 dark:text-brand-400 shrink-0 flex items-center gap-0.5"
              >
                <span>Hướng dẫn</span>
                <Icon name="chevron-right" size={12} />
              </a>
            )}
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-tight">
            Sao chép link sản phẩm từ <strong className="text-slate-900 dark:text-white">các sàn TMĐT, Tóp Tóp, Là Zá Đà, Tiki, Agoda, VeXeRe...</strong>
          </p>

          {/* Brand Badges Carousel */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none w-full min-w-0">
            {SUPPORTED_BRANDS.map((b) => (
              <div
                key={b.name}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${b.color} dark:border-slate-800 dark:bg-slate-800/80 shrink-0 shadow-2xs hover:scale-105 transition-transform`}
              >
                <img
                  src={b.logo}
                  alt={b.name}
                  className="h-5 w-5 shrink-0 object-contain rounded-md"
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                  {b.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-3 w-full min-w-0 max-w-full">
        <label className="sr-only" htmlFor={inputId}>
          Link sản phẩm
        </label>
        <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row w-full max-w-full">
          <div className="relative min-w-0 flex-1 w-full">
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              className="input w-full font-medium text-sm pl-3.5 pr-24 py-3 border-brand-200 dark:border-slate-700 focus:border-brand-500 shadow-2xs box-border rounded-xl"
              placeholder="Dán link sản phẩm từ sàn TMĐT cần mua..."
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setInfo('');
                setError('');
              }}
              onPaste={handleInputPaste}
              onFocus={scrollFormAboveKeyboard}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="go"
            />
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {url ? (
                <button
                  type="button"
                  onClick={() => {
                    setUrl('');
                    setError('');
                    setInfo('');
                    setResult(null);
                  }}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  title="Xóa link"
                >
                  <Icon name="close" size={13} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={handlePaste}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-500/10 px-2.5 py-1 text-[11px] font-black text-brand-700 transition hover:bg-brand-500/20 dark:bg-brand-500/20 dark:text-brand-300 dark:hover:bg-brand-500/30 border border-brand-500/20"
                title="Dán từ bộ nhớ tạm"
              >
                <Icon name="clipboard" size={12} />
                <span>Dán</span>
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary w-full whitespace-nowrap sm:w-auto sm:min-w-[160px] shadow-md !py-3 font-black text-sm rounded-xl"
            disabled={loading}
          >
            {loading ? (
              <span className="inline-flex items-center justify-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Đang tạo...
              </span>
            ) : (
              'Tạo link hoàn tiền'
            )}
          </button>
        </div>
      </form>

      {info && (
        <div className="mt-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200 font-medium">
          ℹ️ {info}
        </div>
      )}

      {error && (
        <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50/80 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200">
          ⚠️ {error}
        </div>
      )}

      {result && (
        <div className="mt-3 animate-fadeIn rounded-2xl border border-emerald-200 bg-white p-3.5 sm:p-4 shadow-md dark:border-emerald-800/60 dark:bg-slate-900 space-y-3">
          {/* Header Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-400">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
              <span>
                {result.commissionWarning
                  ? 'ℹ️ Đã nhận diện sản phẩm Tóp Tóp Sốp'
                  : result.isGuest
                  ? '✨ Sản phẩm hợp lệ nhận hoàn tiền'
                  : '✅ Sản phẩm hợp lệ nhận hoàn tiền!'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {result.platform === 'tiktok' && !result.commissionWarning && (
                <span className="rounded-lg bg-cyan-500/15 px-2 py-0.5 text-[10px] font-black text-cyan-800 dark:text-cyan-300 border border-cyan-500/30">
                  ⚡ RioHub Official
                </span>
              )}
              {result.platform && (
                <span
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-black uppercase ${
                    result.platform === 'shopee'
                      ? 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-500/25'
                      : result.platform === 'tiktok'
                      ? 'bg-slate-900 text-white dark:bg-slate-800 dark:text-cyan-300'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {result.platform === 'shopee'
                    ? '🛍️ Sộp Pe'
                    : result.platform === 'tiktok'
                    ? '🎵 Tóp Tóp Sốp'
                    : result.platform}
                </span>
              )}
            </div>
          </div>

          {result.commissionWarning && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              ⚠️ {result.commissionWarning}
            </div>
          )}

          {/* Product Info Block (Ảnh + Tên + Giá + Tiền hoàn) */}
          <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 p-3 sm:p-3.5 border border-slate-200/80 dark:border-slate-700/60 space-y-2.5">
            <div className="flex gap-3 items-start">
              {/* Product Image Thumbnail */}
              <div className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 relative flex items-center justify-center shadow-2xs p-1">
                {result.productImage && !imageError ? (
                  <img
                    src={result.productImage}
                    alt={result.productName || 'Sản phẩm'}
                    className="h-full w-full object-cover rounded-lg"
                    onError={(e) => {
                      const cur = e.currentTarget.src || '';
                      if (cur.includes('down-vn.img.susercontent.com')) {
                        e.currentTarget.src = cur.replace('down-vn.img.susercontent.com', 'cf.shopee.vn');
                      } else {
                        setImageError(true);
                      }
                    }}
                  />
                ) : (
                  <img
                    src={result.platform === 'shopee' ? '/brands/soppe-logo.svg' : `/brands/${(result.platform || 'soppe').toLowerCase()}.png`}
                    alt={result.platform || 'Sộp Pe'}
                    className="h-10 w-10 sm:h-12 sm:w-12 object-contain"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.style.display = 'none';
                      if (e.target.parentNode) e.target.parentNode.innerHTML = '🛍️';
                    }}
                  />
                )}
              </div>

              {/* Product Meta */}
              <div className="min-w-0 flex-1 space-y-1">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                  {result.productName || 'Sản phẩm mua sắm hoàn tiền'}
                </h4>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs pt-0.5">
                  {result.productPrice ? (
                    <div className="font-medium text-slate-500 dark:text-slate-400 text-[11px] sm:text-xs">
                      Giá bán: <span className="font-black text-rose-600 dark:text-rose-400">{formatVnd(result.productPrice)}</span>
                      {result.originalPrice && result.originalPrice > result.productPrice ? (
                        <span className="ml-1.5 line-through text-[10px] text-slate-400">
                          {formatVnd(result.originalPrice)}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {result.shopName ? (
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                      🏬 {result.shopName}
                    </div>
                  ) : null}
                </div>

                {(result.rating || result.sales != null || result.isXtra || result.categoryLabel) ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                    {result.isXtra ? (
                      <span className="rounded bg-orange-500/15 px-1.5 py-0.5 font-black text-orange-600 dark:text-orange-400 border border-orange-500/25">
                        🔥 Hoa hồng Xtra
                      </span>
                    ) : null}
                    {result.rating ? (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        ⭐ {Number(result.rating).toFixed(1)}
                      </span>
                    ) : null}
                    {result.sales != null && Number(result.sales) > 0 ? (
                      <span>· Đã bán {Number(result.sales).toLocaleString('vi-VN')}</span>
                    ) : null}
                    {result.categoryLabel && result.categoryLabel !== 'Theo dữ liệu affiliate' ? (
                      <span className="truncate max-w-[160px]">· {result.categoryLabel}</span>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Spacious Highlighted Cashback Row */}
            <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/30 px-3.5 py-2">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Tiền hoàn dự kiến:
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {result.estimatedCashback
                    ? `+${formatVnd(result.estimatedCashback)}`
                    : result.productPrice
                    ? `+${formatVnd(Math.round(result.productPrice * (result.cashbackRate || 0.05)))}`
                    : 'Tự động tính theo giá đơn'}
                </span>
                {(result.cashbackRate || result.commissionRate) ? (
                  <span className="rounded-md bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-black text-emerald-800 dark:text-emerald-300">
                    +{((result.cashbackRate || (result.commissionRate ? result.commissionRate * 0.7 : 0.05)) * 100).toFixed(1).replace(/\.0$/, '')}%
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Price Benchmark & Sale Timing Advisor */}
          {result.priceBenchmark && (
            <PriceBenchmarkCard
              benchmark={result.priceBenchmark}
              cashbackAmount={result.estimatedCashback}
            />
          )}

          {/* Transparent Notice Box (Lưu ý minh bạch từ sàn) */}
          <div className="rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 p-2.5 sm:p-3 text-[11px] leading-relaxed space-y-1">
            <div className="font-black text-amber-900 dark:text-amber-300 flex items-center gap-1">
              <span>💡 Lưu ý để không trượt hoàn tiền:</span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">
              • <b>Đặt trong 20 phút:</b> Sau khi bấm mở ứng dụng sàn, hãy thêm vào giỏ và thanh toán ngay trong vòng 20 phút (không bấm sang link quảng cáo khác).
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              • <b>Tạm tính & Mua nhiều món:</b> Tiền hoàn thực nhận tính theo giá trị đơn sau trừ voucher và được cộng dồn nếu mua nhiều sản phẩm đủ điều kiện.
            </p>
          </div>

          {/* Golden Hour Voucher Booster Strip */}
          <div className="rounded-xl bg-gradient-to-r from-orange-50 via-amber-50/80 to-rose-50 dark:from-orange-950/30 dark:via-amber-950/20 dark:to-rose-950/30 border border-orange-200/70 dark:border-orange-800/40 p-2.5 sm:p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-orange-800 dark:text-orange-300">
                <span>🔥 Khung giờ tung mã hôm nay:</span>
                <span className="font-mono text-[10px] bg-orange-500/15 text-orange-700 dark:text-orange-200 px-1.5 py-0.5 rounded-md">
                  0h · 9h · 12h · 15h · 20h · 21h
                </span>
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">
                Áp mã giảm giá của Sộp Pe vẫn được nhận thêm hoàn tiền từ CashZone!
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                to="/vouchers"
                className="inline-flex items-center gap-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white px-2.5 py-1.5 text-[11px] font-black shadow-2xs transition-colors"
              >
                <span>🎟️ Lấy Mã Giảm Giá</span>
              </Link>
              <Link
                to="/deals"
                className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-orange-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 px-2.5 py-1.5 text-[11px] font-bold transition-colors"
              >
                <span>⚡ Deal Hot</span>
              </Link>
            </div>
          </div>

          {/* ACTION BUTTONS: GUEST vs LOGGED-IN */}
          {result.isGuest ? (
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem('cz_pending_convert_url', result.originalUrl || url);
                  navigate(`/register?redirect=${encodeURIComponent(result.originalUrl || window.location.pathname)}`);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 hover:bg-brand-800 text-white px-5 py-3.5 text-center text-xs sm:text-sm font-black transition-all duration-200 shadow-md active:scale-[0.98] cursor-pointer"
              >
                <span>Đăng ký nhận +{formatVnd(result.estimatedCashback || 20000)} vào ví (Miễn phí)</span>
                <Icon name="arrow-right" size={16} />
              </button>

              <button
                type="button"
                onClick={() => {
                  sessionStorage.setItem('cz_pending_convert_url', result.originalUrl || url);
                  navigate(`/login?redirect=${encodeURIComponent(result.originalUrl || window.location.pathname)}`);
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-center text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs"
              >
                <span>Đã có tài khoản? Đăng nhập để mua nhận hoàn tiền</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {/* PRIMARY ACTION: SLEEK MODERN MUA NGAY BUTTON */}
              <a
                href={result.outboundUrl || result.finalUrl || result.shortUrl || result.affiliateUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  const directUrl = result.outboundUrl || result.affiliateUrl || result.finalUrl || result.shortUrl;
                  const trackUrl = result.shortUrl || result.finalUrl;
                  if (trackUrl && trackUrl.includes('/r/')) {
                    fetch(`${trackUrl}${trackUrl.includes('?') ? '&' : '?'}track=1`, { mode: 'no-cors', keepalive: true }).catch(() => {});
                  }
                  if (window.webkit?.messageHandlers?.cashzoneOpenExternal && directUrl) {
                    e.preventDefault();
                    window.webkit.messageHandlers.cashzoneOpenExternal.postMessage({ url: directUrl });
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3.5 text-center text-sm sm:text-base font-black transition-all duration-200 shadow-md active:scale-[0.98] cursor-pointer"
              >
                <span>Mở ứng dụng {result.platform === 'shopee' ? 'Sộp Pe' : result.platform === 'tiktok' ? 'Tóp Tóp Sốp' : 'Sàn'} mua ngay (Nhận tiền hoàn)</span>
                <Icon name="arrow-right" size={17} />
              </a>

              {/* SECONDARY ACTION: SAVE PRODUCT (WISHLIST) */}
              <button
                type="button"
                onClick={handleSaveProduct}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                  isSaved
                    ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="text-sm">{isSaved ? '❤️' : '🤍'}</span>
                <span>{isSaved ? 'Đã lưu vào danh sách yêu thích' : 'Lưu sản phẩm để mua sau (Yêu thích)'}</span>
              </button>

              {/* TERTIARY ACTION: LINK COPY BAR */}
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Liên kết rút gọn hoàn tiền của bạn:
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
                  <input
                    type="text"
                    readOnly
                    value={result.finalUrl || result.shortUrl || result.affiliateUrl}
                    className="w-full bg-transparent font-mono text-xs text-slate-700 dark:text-slate-300 focus:outline-none px-1"
                  />
                  <button
                    type="button"
                    onClick={handleCopyResult}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                      copied
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200'
                        : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {copied ? '✓ Đã chép' : 'Sao chép link'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
