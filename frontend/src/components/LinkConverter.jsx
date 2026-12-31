import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { linksApi, publicApi, apiFetch, formatVnd } from '../lib/api';
import { getFrontendBrand } from '../lib/brandConfig';
import Icon from './Icon';
import PriceHistory from './PriceBenchmarkCard';
import Thumb from './Thumb';
import { openTipsAgain } from './TipsModal';
import { CopyButton, Notice, Spinner } from './ui';

export function extractUrl(text) {
  if (!text) return '';
  const str = String(text).trim();
  const http = str.match(/(https?:\/\/[^\s"'<>]+)/i);
  if (http) return http[1].replace(/[),.;!?]+$/, '');
  const domain = str.match(/([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d+)?\/[^\s"'<>]*)/i);
  if (domain) return `https://${domain[1].replace(/[),.;!?]+$/, '')}`;
  return str;
}

function isSupportedUrl(value) {
  try {
    let full = String(value || '').trim();
    if (!full) return false;
    if (!/^https?:\/\//i.test(full)) full = `https://${full}`;
    const host = new URL(full).hostname.replace(/^www\./, '').toLowerCase();
    // Mọi địa chỉ có tên miền thật đều được nhận: máy chủ tự mở các link rút gọn (bit.ly, vn.shp.ee, ...)
    return Boolean(host && host.includes('.') && !/^(localhost|127\.|10\.|192\.168\.)/.test(host));
  } catch {
    return false;
  }
}

const buzz = (pattern) => window.navigator?.vibrate?.(pattern);

/** Mở sàn qua link theo dõi: ghi lượt bấm và trong ứng dụng iOS thì mở thẳng ứng dụng sàn. */
export function openTracked(event, result) {
  const direct = result.outboundUrl || result.affiliateUrl || result.finalUrl || result.shortUrl;
  const track = result.shortUrl || result.finalUrl;
  if (track && track.includes('/r/')) {
    fetch(`${track}${track.includes('?') ? '&' : '?'}track=1`, { mode: 'no-cors', keepalive: true }).catch(() => {});
  }
  if (window.webkit?.messageHandlers?.cashzoneOpenExternal && direct) {
    event.preventDefault();
    window.webkit.messageHandlers.cashzoneOpenExternal.postMessage({ url: direct });
  }
}

function Result({ result, url, onError }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const brand = getFrontendBrand(result.platform);
  const link = result.finalUrl || result.shortUrl || result.affiliateUrl;
  const back = result.estimatedCashback || (result.productPrice && result.cashbackRate ? Math.round(result.productPrice * result.cashbackRate) : 0);
  const facts = [
    result.shopName,
    result.rating ? `${Number(result.rating).toFixed(1)} sao` : '',
    Number(result.sales) > 0 ? `đã bán ${Number(result.sales).toLocaleString('vi-VN')}` : '',
  ].filter(Boolean);

  function goto(path) {
    sessionStorage.setItem('cz_pending_convert_url', result.originalUrl || url);
    navigate(`${path}?redirect=${encodeURIComponent(result.originalUrl || window.location.pathname)}`);
  }

  async function save() {
    if (!user) return goto('/login');
    try {
      await apiFetch('/links/saved', {
        method: 'POST',
        body: {
          title: result.productName || 'Sản phẩm hoàn tiền',
          originalUrl: result.originalUrl || url,
          convertedUrl: link,
          imageUrl: result.productImage || null,
          estimatedCashback: result.estimatedCashback || 0,
        },
      });
      setSaved(true);
      return buzz([30, 50, 30]);
    } catch (error) {
      return onError(error.message || 'Chưa lưu được sản phẩm. Bạn thử lại nhé.');
    }
  }

  return (
    <article className="mt-4 rounded-2xl border border-slate-200 bg-[var(--ground)] p-4 text-left shadow-soft animate-rise dark:border-slate-700 sm:p-5">
      {result.commissionWarning && (
        <Notice tone="warn" className="mb-4">
          {result.commissionWarning}
        </Notice>
      )}
      <div className="flex gap-4">
        <Thumb src={result.productImage} platform={result.platform} className="h-24 w-24 sm:h-32 sm:w-32" />
        <div className="min-w-0 flex-1">
          <h3 data-cut="2" className="text-base font-semibold sm:text-lg">
            {result.productName || `Sản phẩm trên ${brand.name}`}
          </h3>
          {facts.length > 0 && (
            <p data-cut className="mt-1 text-sm soft">
              {facts.join(' · ')}
            </p>
          )}
          <dl className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
            <div>
              <dt className="text-sm soft">Hoàn dự kiến</dt>
              <dd className="money text-2xl leaf sm:text-3xl">{back ? formatVnd(back) : 'Tính theo giá đơn'}</dd>
            </div>
            {result.productPrice > 0 && (
              <div>
                <dt className="text-sm soft">Giá bán</dt>
                <dd className="money text-lg">
                  {formatVnd(result.productPrice)}
                  {result.originalPrice > result.productPrice && (
                    <s className="ml-2 text-sm font-normal soft">{formatVnd(result.originalPrice)}</s>
                  )}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>

      <PriceHistory benchmark={result.priceBenchmark} />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {result.isGuest ? (
          <>
            <button type="button" className="btn-primary btn-tall w-full sm:w-auto" onClick={() => goto('/register')}>
              {back ? `Tạo tài khoản để nhận ${formatVnd(back)}` : 'Tạo tài khoản để nhận hoàn tiền'}
            </button>
            <button type="button" className="btn-quiet btn-tall w-full sm:w-auto" onClick={() => goto('/login')}>
              Tôi đã có tài khoản
            </button>
          </>
        ) : (
          <>
            <a
              href={result.outboundUrl || link}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => openTracked(event, result)}
              className="btn-primary btn-tall w-full no-underline sm:w-auto"
            >
              Mở {brand.name === 'Đối Tác' ? 'sàn' : brand.name} để mua
              <Icon name="external-link" size={18} />
            </a>
            <button type="button" className="btn-secondary btn-tall flex-1 sm:flex-none" aria-pressed={saved} onClick={save} disabled={saved}>
              <Icon name={saved ? 'check' : 'bookmark'} size={18} />
              {saved ? 'Đã lưu' : 'Lưu'}
            </button>
            <CopyButton text={link} label="Chép link" className="btn-secondary btn-tall flex-1 sm:flex-none" />
          </>
        )}
      </div>

      <p className="mt-3 text-sm soft">
        {result.isGuest ? 'Miễn phí. Link này sẽ được giữ lại và tạo ngay khi bạn đăng nhập. ' : 'Thêm vào giỏ và thanh toán trong 20 phút sau khi mở sàn. '}
        Số thật tính theo giá trị đơn sau khi trừ mã giảm.{' '}
        <button type="button" className="!p-0 font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300" onClick={openTipsAgain}>
          Cách để không mất tiền hoàn
        </button>
        {!result.isGuest && (
          <>
            {' · '}
            <Link to="/vouchers" className="font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
              Tìm mã giảm giá
            </Link>
          </>
        )}
      </p>
    </article>
  );
}

export default function LinkConverter({ autoFocus = false }) {
  const { user } = useAuth();
  const location = useLocation();
  const inputId = useId();
  const inputRef = useRef(null);
  const formRef = useRef(null);
  const busy = useRef(false);
  const doneQuery = useRef('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [result, setResult] = useState(null);

  // Trên điện thoại, bàn phím không được che ô dán link
  const aboveKeyboard = () => {
    if (window.innerWidth >= 1024) return;
    const scroll = () => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(scroll, 160);
    setTimeout(scroll, 380);
  };

  useEffect(() => {
    if (!autoFocus) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  async function convert(target, note = '') {
    if (busy.current) return;
    buzz(35);
    const clean = extractUrl((target ?? url ?? '').trim());
    if (!clean || !isSupportedUrl(clean)) {
      setResult(null);
      setInfo('');
      setError(
        clean
          ? 'Đây chưa phải link sản phẩm. Mở món hàng trên sàn, bấm Chia sẻ, chọn Sao chép liên kết rồi dán lại vào đây.'
          : 'Dán link món hàng bạn muốn mua vào ô này.'
      );
      inputRef.current?.focus();
      return;
    }
    busy.current = true;
    setLoading(true);
    setError('');
    setInfo(note);
    setResult(null);
    try {
      const data = user ? await linksApi.convert(clean) : { ...(await publicApi.previewLink(clean)), isGuest: true, originalUrl: clean };
      setResult(data);
      setInfo(data.info && data.info !== data.commissionWarning ? data.info : '');
      inputRef.current?.blur();
      window.dispatchEvent(new Event('links-updated'));
    } catch (err) {
      setInfo('');
      setError(err.message || 'Chưa đọc được link này. Bạn thử lại nhé.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  // Trợ lý và trang khác mở /links?url=... thì tạo link luôn
  useEffect(() => {
    const query = new URLSearchParams(location.search || '').get('url');
    if (query && query !== doneQuery.current && isSupportedUrl(extractUrl(query))) {
      doneQuery.current = query;
      const clean = extractUrl(query);
      setUrl(clean);
      convert(clean);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  async function paste() {
    setError('');
    setInfo('');
    try {
      if (typeof navigator.clipboard?.readText === 'function') {
        const text = (await navigator.clipboard.readText()).trim();
        if (text) {
          const clean = extractUrl(text);
          setUrl(clean);
          await convert(clean);
          return;
        }
        inputRef.current?.focus();
        aboveKeyboard();
        setInfo('Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé.');
        return;
      }
    } catch {
      // Safari trên iPhone và trình duyệt trong Zalo, Facebook có thể chặn đọc bộ nhớ tạm
    }
    inputRef.current?.focus();
    inputRef.current?.select?.();
    aboveKeyboard();
    setInfo('Chạm giữ vào ô rồi chọn Dán. Link được tạo ngay sau đó.');
  }

  function pasted(event) {
    const clean = extractUrl(event.clipboardData?.getData('text') || '');
    if (clean && isSupportedUrl(clean)) {
      event.preventDefault();
      setUrl(clean);
      convert(clean);
    }
  }

  return (
    <div className="w-full min-w-0">
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          convert();
        }}
        className="flex flex-col gap-2 rounded-2xl border border-slate-300 bg-[var(--ground)] p-2 shadow-float transition-colors focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-500/25 dark:border-slate-600 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center">
          <Icon name="link" size={22} className="ml-2 shrink-0 leaf" />
          <label className="sr-only" htmlFor={inputId}>
            Link sản phẩm
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="url"
            className="min-w-0 flex-1 !border-0 !bg-transparent !px-3 !shadow-none !outline-none"
            style={{ minHeight: '3rem' }}
            placeholder="Dán link sản phẩm vào đây"
            value={url}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${inputId}-error` : undefined}
            onChange={(event) => {
              setUrl(event.target.value);
              setInfo('');
              setError('');
            }}
            onPaste={pasted}
            onFocus={aboveKeyboard}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
          />
          {url ? (
            <button
              type="button"
              className="icon-button"
              aria-label="Xóa link"
              onClick={() => {
                setUrl('');
                setError('');
                setInfo('');
                setResult(null);
                inputRef.current?.focus();
              }}
            >
              <Icon name="x" size={18} />
            </button>
          ) : (
            <button type="button" className="btn-quiet" onClick={paste}>
              Dán
            </button>
          )}
        </div>
        <button type="submit" className="btn-primary btn-tall sm:min-w-[11.5rem]" disabled={loading}>
          {loading ? (
            <>
              <Spinner />
              Đang đọc link
            </>
          ) : (
            'Xem tiền hoàn'
          )}
        </button>
      </form>

      {error && (
        <p id={`${inputId}-error`} role="alert" className="mt-3 flex items-start gap-2 text-left text-rose-700 dark:text-rose-300">
          <Icon name="alert-circle" size={20} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
      {info && !error && (
        <p role="status" className="mt-3 flex items-start gap-2 text-left text-slate-700 dark:text-slate-200">
          <Icon name="info" size={20} className="mt-0.5 shrink-0" />
          {info}
        </p>
      )}
      {result && <Result key={result.finalUrl || result.originalUrl || url} result={result} url={url} onError={setError} />}
    </div>
  );
}
