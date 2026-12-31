import { useEffect, useState } from 'react';
import { formatVnd } from '../lib/api';
import { CopyButton, Field, Modal } from './ui';

function Row({ label, value, copy }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-2.5 last:border-0 dark:border-slate-800">
      <div className="min-w-0">
        <dt className="text-sm soft">{label}</dt>
        <dd className="break-words font-semibold">{value}</dd>
      </div>
      {copy && <CopyButton text={String(copy)} label="Chép" done="Đã chép" className="btn-secondary shrink-0" />}
    </div>
  );
}

/** Màn chuyển tiền cho một lệnh rút. Lệnh đã được giữ trước khi mở màn này. */
export default function WithdrawalQrModal({ withdrawal, onClose, onConfirm }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const id = withdrawal?.id;
  useEffect(() => {
    setNote('');
    setBusy(false);
  }, [id]);
  if (!withdrawal) return null;

  const bank = withdrawal.method === 'bank';
  const gift = withdrawal.method === 'store';
  const amount = Number(withdrawal.amount || 0) - Number(withdrawal.fee || 0);
  const memo = withdrawal.memo || `CashZone CT ${withdrawal.id}`;
  const account = bank ? withdrawal.bankAccount : withdrawal.momoPhone;
  const shortBank = String(withdrawal.bankName || '').split('-')[0].trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const line = `${bank ? `${shortBank} ` : ''}${account} ${amount} ${memo}`;

  async function confirm() {
    setBusy(true);
    await onConfirm({ ...withdrawal, note: note.trim() || 'Đã duyệt thủ công' });
    setBusy(false);
  }

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={`${gift ? 'Giao quà' : 'Chuyển tiền'} cho lệnh #${withdrawal.id}`}
      foot={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Chưa xong
          </button>
          <button type="button" className="btn-primary" disabled={busy} onClick={confirm}>
            {busy ? 'Đang lưu' : gift ? 'Tôi đã giao xong' : 'Tôi đã chuyển xong'}
          </button>
        </>
      }
    >
      <div className={`grid gap-8 ${bank && withdrawal.vietqrUrl ? 'md:grid-cols-[17rem_minmax(0,1fr)]' : ''}`}>
        {bank && withdrawal.vietqrUrl && (
          <figure className="text-center">
            <img src={withdrawal.vietqrUrl} alt="Mã VietQR để chuyển tiền" className="mx-auto w-full max-w-[17rem] rounded-xl bg-white p-2" />
            <figcaption className="mt-2 text-sm soft">Quét bằng ứng dụng ngân hàng, số tiền đã điền sẵn.</figcaption>
          </figure>
        )}
        <div className="min-w-0">
          <p className="money text-3xl leaf">{formatVnd(amount)}</p>
          {Number(withdrawal.fee) > 0 && <p className="mt-1 text-sm soft">Đã trừ phí rút nhanh {formatVnd(withdrawal.fee)}.</p>}
          <dl className="mt-3">
            <Row label="Người nhận" value={bank ? withdrawal.bankHolder : withdrawal.userName} />
            {gift ? (
              <Row label="Quà đã đổi" value={withdrawal.bankName} />
            ) : (
              <>
                <Row label={bank ? withdrawal.bankName || 'Ngân hàng' : 'Ví MoMo'} value={account} copy={account} />
                <Row label="Số tiền" value={formatVnd(amount)} copy={amount} />
                <Row label="Nội dung" value={memo} copy={memo} />
              </>
            )}
          </dl>
          {!gift && (
            <div className="mt-3">
              <CopyButton text={line} label="Chép tất cả thành một dòng" className="btn-quiet" />
            </div>
          )}
          <div className="mt-5">
            <Field label="Ghi chú" hint="Ví dụ mã giao dịch của ngân hàng. Để trống cũng được.">
              <input className="input" type="text" maxLength={200} value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </div>
        </div>
      </div>
    </Modal>
  );
}
