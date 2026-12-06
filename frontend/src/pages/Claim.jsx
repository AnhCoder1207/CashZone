import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import StatusPill from '../components/StatusPill';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { useAuth } from '../context/AuthContext';
import { claimsApi, formatVnd } from '../lib/api';

export default function Claim() {
  const { user, refresh } = useAuth();
  const [orderId, setOrderId] = useState('');
  const [platform, setPlatform] = useState('shopee');
  const [claims, setClaims] = useState([]);
  const [trackingCode, setTrackingCode] = useState(user?.affSubId || '');
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load() {
    setPageLoading(true);
    try {
      const data = await claimsApi.mine();
      setClaims(data.claims || []);
      if (data.subId) setTrackingCode(data.subId);
      if (data.reconcileHint) setHint(data.reconcileHint);
    } catch (err) {
      setError(err.message);
    } finally {
      setPageLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      const result = await claimsApi.create({
        orderId: orderId.trim(),
        platform,
      });
      setMessage(result.message || 'CashZone đã nhận mã đơn và sẽ kiểm tra giúp bạn.');
      setOrderId('');
      await load();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function copyTrackingCode() {
    if (!trackingCode) return;
    try {
      await navigator.clipboard?.writeText(trackingCode);
    } catch {
      /* ignore clipboard permission denial */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  const autoOrders = claims.filter((claim) => claim.auto || claim.source === 'import');
  const missingOrders = claims.filter((claim) => !claim.auto && claim.source !== 'import');

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      <WorkspacePageHeader
        icon="claim"
        eyebrow="Tra cứu đơn"
        title="Chưa thấy đơn? Kiểm tra ở đây"
        description="Phần lớn đơn sẽ tự xuất hiện sau khi hệ thống đồng bộ dữ liệu từ sàn. Chỉ báo thiếu khi bạn đã chờ đủ lâu."
      />

      <section className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-[22px] border border-brand-200 bg-brand-50 p-5 dark:border-brand-800 dark:bg-brand-900/20 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Icon name="activity" size={19} />
            </span>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
                Trước khi báo thiếu
              </div>
              <h2 className="mt-1 text-xl font-black text-ink dark:text-white">
                Đơn mới mua chưa hiện ngay là bình thường
              </h2>
            </div>
          </div>
          <ol className="mt-5 space-y-3 text-sm leading-6 text-slate-700 dark:text-slate-200">
            <CheckItem text="Kiểm tra bạn đã mở đúng sàn từ link hoàn tiền trước khi thanh toán." />
            <CheckItem text="Chờ sàn thương mại điện tử gửi dữ liệu đối soát tự động; việc này có thể mất vài giờ đến 1 ngày." />
            <CheckItem text="Giữ lại mã đơn hàng để CashZone tìm đúng giao dịch khi cần." />
          </ol>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/links" className="btn-primary !px-4 !py-2.5 text-sm">
              Tạo link hoàn tiền mới
            </Link>
            <Link to="/orders" className="btn-secondary !px-4 !py-2.5 text-sm">
              Xem tất cả đơn
            </Link>
          </div>
        </div>

        <div className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
              <Icon name="shield" size={20} />
            </span>
            <div>
              <div className="font-black text-ink dark:text-white">
                CashZone đang theo dõi đơn cho tài khoản này
              </div>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Mỗi link hoàn tiền đều được gắn tự động để đơn quay về đúng tài khoản của bạn.
                Bạn không cần nhập thêm mã khi mua hàng.
              </p>
            </div>
          </div>

          <details className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-950 dark:text-slate-400">
            <summary className="cursor-pointer font-bold text-slate-600 dark:text-slate-300">
              Thông tin kỹ thuật khi cần hỗ trợ
            </summary>
            <div className="mt-2 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1.5 leading-5">
                <p className="break-all">Mã theo dõi: {trackingCode || '—'}</p>
                {hint && <p>{hint}</p>}
              </div>
              <button
                type="button"
                onClick={copyTrackingCode}
                disabled={!trackingCode}
                className="btn-secondary shrink-0 !px-3 !py-2 text-xs"
              >
                {copied ? 'Đã copy' : 'Copy mã'}
              </button>
            </div>
          </details>
        </div>
      </section>

      {message && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-800 dark:bg-brand-900/25 dark:text-brand-200">
          {message}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
          {error}
        </div>
      )}

      <section className="rounded-[22px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="text-lg font-black text-ink dark:text-white">
              Đơn hệ thống đã tìm thấy
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Các đơn này được ghép tự động với tài khoản của bạn.
            </p>
          </div>
          <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-black text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
            {autoOrders.length} đơn
          </span>
        </div>

        {pageLoading ? (
          <div className="space-y-3 p-4 sm:p-5">
            {[0, 1].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : autoOrders.length === 0 ? (
          <div className="flex min-h-44 flex-col items-center justify-center px-5 py-8 text-center">
            <Icon name="orders" size={22} className="text-slate-300" />
            <div className="mt-3 text-sm font-black text-slate-600 dark:text-slate-300">
              Chưa có đơn nào được tìm thấy
            </div>
            <p className="mt-1 max-w-md text-xs leading-5 text-slate-400">
              Nếu bạn vừa mua, hãy quay lại kiểm tra sau. Dữ liệu đối soát không đến
              ngay lập tức.
            </p>
          </div>
        ) : (
          <OrderList items={autoOrders} />
        )}
      </section>

      <section className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-black text-ink dark:text-white">
              Vẫn chưa thấy đơn sau vài ngày?
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Chọn đúng sàn và gửi mã đơn, CashZone sẽ dùng mã theo dõi để kiểm tra.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary shrink-0 !py-2.5 text-sm"
            onClick={() => setShowForm((value) => !value)}
          >
            {showForm ? 'Đóng biểu mẫu' : 'Báo đơn chưa thấy'}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={submit}
            className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800"
          >
            <label htmlFor="missing-order-id" className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
              Sàn và mã đơn hàng
            </label>
            <div className="grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
              <select
                className="input"
                value={platform}
                onChange={(event) => setPlatform(event.target.value)}
                aria-label="Chọn sàn"
              >
                <option value="shopee">Sộp Pe</option>
                <option value="tiktok">Tóp Tóp Sốp</option>
              </select>
              <input
                id="missing-order-id"
                className="input min-w-0 flex-1 font-mono text-base"
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                placeholder={`Mã đơn ${platformName(platform)}`}
                required
              />
              <button className="btn-primary shrink-0 sm:min-w-[180px]" disabled={loading}>
                {loading ? 'Đang gửi...' : 'Gửi kiểm tra'}
              </button>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Bạn tìm mã này trong phần đơn mua/chi tiết đơn của {platformName(platform)}.
            </p>
          </form>
        )}

        {missingOrders.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="mb-3 text-sm font-black text-slate-700 dark:text-slate-200">
              Yêu cầu bạn đã gửi
            </div>
            <OrderList items={missingOrders} />
          </div>
        )}
      </section>
    </div>
  );
}

function CheckItem({ text }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm dark:bg-slate-900 dark:text-brand-300">
        <Icon name="check" size={13} strokeWidth={2.4} />
      </span>
      {text}
    </li>
  );
}

function OrderList({ items }) {
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((item) => (
        <article key={item.id} className="flex min-w-0 items-start gap-3 p-4 sm:p-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
            <Icon name="orders" size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="truncate font-mono text-sm font-black text-ink dark:text-white">
                  #{item.orderId}
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-500">
                  {item.productName || `Đơn ${platformName(item.platform)}`}
                </div>
              </div>
              <StatusPill status={item.status} className="w-fit" />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="font-bold text-slate-600 dark:text-slate-300">
                {platformName(item.platform)}
              </span>
              {Number(item.orderAmount) > 0 && (
                <span>Giá trị {formatVnd(item.orderAmount)}</span>
              )}
              <span>
                Tiền hoàn{' '}
                <strong className="text-brand-700 dark:text-brand-300">
                  {formatVnd(item.cashbackAmount)}
                </strong>
              </span>
              {item.holdUntil && item.status === 'held' && (
                <span>Dự kiến {new Date(item.holdUntil).toLocaleDateString('vi-VN')}</span>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function platformName(value) {
  return value === 'tiktok' ? 'Tóp Tóp Sốp' : 'Sộp Pe';
}
