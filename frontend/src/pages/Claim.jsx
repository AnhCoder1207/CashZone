import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import StatusPill from '../components/StatusPill';
import Thumb from '../components/Thumb';
import { CopyButton, Empty, Field, Fold, Loading, Notice, Page, PageHead, Spinner } from '../components/ui';
import { claimsApi, formatVnd } from '../lib/api';
import { day } from '../lib/format';

const shopName = (platform) => (platform === 'tiktok' ? 'Tóp Tóp Sốp' : 'Sộp Pe');

function OrderList({ items }) {
  return (
    <ul className="divided">
      {items.map((item) => (
        <li key={item.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3.5">
          <Thumb src={item.productImage} platform={item.platform} className="h-12 w-12" />
          <div className="min-w-0">
            <p data-cut className="font-semibold">{item.productName || `Đơn ${shopName(item.platform)}`}</p>
            <p data-cut className="text-sm tabular-nums soft">
              {item.orderId}
              {item.holdUntil && item.status === 'held' ? ` · cộng ví ${day(item.holdUntil)}` : ''}
            </p>
          </div>
          <div className="grid justify-items-end gap-1">
            <span className="money">{Number(item.cashbackAmount) > 0 ? formatVnd(item.cashbackAmount) : 'Đang tính'}</span>
            <StatusPill status={item.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Claim() {
  const { user, refresh } = useAuth();
  const [platform, setPlatform] = useState('shopee');
  const [orderId, setOrderId] = useState('');
  const [claims, setClaims] = useState(null);
  const [track, setTrack] = useState({ code: user?.affSubId || '', hint: '' });
  const [wrong, setWrong] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await claimsApi.mine();
      setClaims(data.claims || []);
      setTrack((now) => ({ code: data.subId || now.code, hint: data.reconcileHint || now.hint }));
    } catch (err) {
      setClaims((now) => now || []);
      setError(err.message || 'Chưa tải được danh sách đơn.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setDone('');
    const code = orderId.trim();
    if (code.length < 4) return setWrong('Mã đơn có ít nhất 4 ký tự. Bạn chép mã trong chi tiết đơn trên sàn nhé.');
    setBusy(true);
    try {
      const result = await claimsApi.create({ orderId: code, platform });
      setDone(result.message || 'Đã nhận mã đơn. CashZone sẽ kiểm tra với sàn.');
      setOrderId('');
      await load();
      return refresh();
    } catch (err) {
      return setWrong(err.message || 'Chưa gửi được mã đơn. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  const found = (claims || []).filter((claim) => claim.auto || claim.source === 'import');
  const sent = (claims || []).filter((claim) => !claim.auto && claim.source !== 'import');

  return (
    <Page>
      <PageHead title="Tìm đơn thiếu" text="Đơn mới mua thường cần vài giờ, chậm nhất khoảng một ngày mới hiện. Quá thời gian đó thì gửi mã đơn ở đây." />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
        <form onSubmit={submit} noValidate className="grid content-start gap-5">
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Bạn mua ở đâu?</legend>
            <div className="grid grid-cols-2 gap-2">
              {['shopee', 'tiktok'].map((id) => (
                <label
                  key={id}
                  className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 font-semibold sm:px-4 ${
                    platform === id ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-900/30' : 'border-slate-300 hover:border-brand-500 dark:border-slate-700'
                  }`}
                >
                  <input type="radio" name="platform" checked={platform === id} onChange={() => setPlatform(id)} />
                  <span data-whole>{shopName(id)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="Mã đơn hàng" hint={`Nằm trong phần Đơn mua, chi tiết đơn của ${shopName(platform)}.`} error={wrong}>
            <input
              className="input !text-lg tabular-nums"
              value={orderId}
              autoComplete="off"
              autoCapitalize="characters"
              aria-invalid={wrong ? 'true' : undefined}
              placeholder={platform === 'tiktok' ? '577012345678901234' : '2612300ABCDEF'}
              onChange={(event) => {
                setOrderId(event.target.value);
                setWrong('');
              }}
            />
          </Field>
          <button type="submit" className="btn-primary btn-tall justify-self-start" disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang gửi' : 'Gửi mã đơn'}
          </button>
          <Notice tone="good">{done}</Notice>
          <Notice tone="bad">{error}</Notice>
        </form>

        <section>
          <h2 className="text-lg font-bold">Xem lại ba điều này trước</h2>
          <ul className="mt-3 border-t hair">
            {[
              ['Mở sàn từ link CashZone', 'Đơn chỉ được ghi khi bạn vào sàn từ link hoàn tiền rồi mới thanh toán.'],
              ['Không bấm link khác giữa chừng', 'Bấm quảng cáo, xem live hoặc mở link của người khác thì sàn tính đơn cho nơi đó.'],
              ['Đơn chưa bị hủy hay trả hàng', 'Đơn hủy hoặc trả không có hoa hồng nên không có tiền hoàn.'],
            ].map(([title, text]) => (
              <li key={title} className="border-b border-slate-200 py-3.5 dark:border-slate-800">
                <h3 className="font-semibold">{title}</h3>
                <p className="soft">{text}</p>
              </li>
            ))}
          </ul>
          {track.code && (
            <Fold title="Mã theo dõi, khi hỗ trợ hỏi tới">
              <div className="flex items-center justify-between gap-3">
                <span data-cut className="font-semibold tabular-nums text-slate-900 dark:text-white">{track.code}</span>
                <CopyButton text={track.code} label="Chép mã" className="btn-secondary shrink-0" />
              </div>
              {track.hint && <p className="mt-2 text-sm">{track.hint}</p>}
            </Fold>
          )}
        </section>
      </div>

      {sent.length > 0 && (
        <section>
          <h2 className="text-lg font-bold">Mã đơn bạn đã gửi</h2>
          <OrderList items={sent} />
        </section>
      )}

      <section>
        <h2 className="text-lg font-bold">Đơn tự tìm thấy{found.length > 0 && `, ${found.length} đơn`}</h2>
        {!claims ? (
          <div className="mt-4">
            <Loading rows={2} />
          </div>
        ) : found.length ? (
          <OrderList items={found} />
        ) : (
          <Empty title="Chưa có đơn nào tự tìm thấy" text="Đơn từ sàn không tới ngay. Nếu vừa mua, bạn quay lại xem sau nhé." />
        )}
      </section>
    </Page>
  );
}
