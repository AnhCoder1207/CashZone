import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, formatVnd } from '../lib/api';
import Icon from './Icon';
import { CopyButton, Field, Modal, Notice, SectionHead } from './ui';

const BANKS = [
  {
    key: 'vpbank',
    name: 'Mở tài khoản VPBank NEO',
    code: 'AT5',
    bonus: 70000,
    url: 'https://shorten.asia/gJMyvk3w',
    who: 'Khách hàng mới của VPBank, đăng ký trực tuyến, không mất phí mở tài khoản.',
    steps: [
      'Bấm Mở tài khoản để sang trang của VPBank.',
      'Tải VPBank NEO từ trang đó về điện thoại.',
      'Điền thông tin, nhập mã giới thiệu AT5, chụp căn cước và khuôn mặt.',
      'Chuyển khoản hoặc thanh toán từ 10.000đ trong hai ngày khác nhau, cùng tháng mở tài khoản.',
      'Quay lại đây, bấm Báo đã mở xong và gửi ảnh chụp màn hình.',
    ],
    notes: ['Nhập đúng mã AT5 khi đăng ký.', 'Giữ ít nhất 5.000đ trong tài khoản suốt 30 ngày kể từ ngày mở.'],
  },
  {
    key: 'mbbank',
    name: 'Mở tài khoản MBBank',
    code: 'MBAT33',
    bonus: 60000,
    url: 'https://play.google.com/store/apps/details?id=com.mbmobile',
    who: 'Người Việt Nam từ 15 đến 65 tuổi, có căn cước gắn chip và điện thoại đọc được NFC.',
    steps: [
      'Tải ứng dụng MBBank và chọn Tạo tài khoản.',
      'Điền số căn cước, số điện thoại và mã người giới thiệu MBAT33.',
      'Chọn số tài khoản bạn thích, không mất phí.',
      'Quét chip căn cước, quay khuôn mặt và nhập mã OTP.',
      'Quay lại đây, bấm Báo đã mở xong và gửi ảnh chụp màn hình.',
    ],
    notes: ['Nhập đúng mã MBAT33 khi đăng ký.', 'Giữ nguyên ảnh đại diện mặc định của ứng dụng cho tới khi được cộng thưởng.'],
  },
];

function shrink(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const ratio = Math.min(1, 1100 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * ratio);
      canvas.height = Math.round(image.height * ratio);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(image.src);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    image.onerror = () => reject(new Error('Không đọc được ảnh này. Bạn chọn ảnh JPG hoặc PNG.'));
    image.src = URL.createObjectURL(file);
  });
}

function Report({ bank, onClose }) {
  const { refresh } = useAuth();
  const [account, setAccount] = useState('');
  const [note, setNote] = useState('');
  const [proof, setProof] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function choose(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    if (file.size > 5 * 1024 * 1024) return setError('Ảnh lớn hơn 5 MB. Bạn chọn ảnh nhẹ hơn.');
    try {
      setProof(await shrink(file));
    } catch (err) {
      setError(err.message);
    }
    return undefined;
  }

  async function send(event) {
    event.preventDefault();
    const number = account.trim();
    if (number.length < 4) return setError('Nhập số điện thoại đăng ký hoặc số tài khoản vừa mở.');
    setBusy(true);
    setError('');
    try {
      const tail = number.replace(/[^a-zA-Z0-9]/g, '').slice(-12);
      await api('/claims', {
        method: 'POST',
        body: {
          orderId: `BANK_${bank.key.toUpperCase()}_${tail}_${Date.now().toString(36).slice(-4).toUpperCase()}`,
          orderAmount: bank.bonus,
          productName: `[Chiến Dịch Ngân Hàng] ${bank.name}`,
          claimNote: `Mã GT: ${bank.code} | SĐT/STK: ${number} | ${note.trim()}`,
          platform: 'bank',
          campaignKey: bank.key,
          proofImage: proof || null,
        },
      });
      setDone(true);
      refresh?.();
    } catch (err) {
      setError(err.message || 'Chưa gửi được. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  if (done) {
    return (
      <Modal open onClose={onClose} title="Đã nhận báo cáo">
        <p>
          CashZone sẽ đối chiếu với ngân hàng rồi cộng <span className="money">{formatVnd(bank.bonus)}</span> vào ví. Bạn theo dõi trong mục Đơn hàng.
        </p>
      </Modal>
    );
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Báo đã mở xong"
      foot={
        <button type="submit" form="bank-report" className="btn-primary" disabled={busy}>
          {busy ? 'Đang gửi' : 'Gửi báo cáo'}
        </button>
      }
    >
      <form id="bank-report" noValidate onSubmit={send} className="grid gap-5">
        <Notice tone="bad">{error}</Notice>
        <Field label="Số điện thoại đăng ký hoặc số tài khoản">
          <input className="input" type="text" value={account} onChange={(event) => setAccount(event.target.value)} />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Ảnh chụp màn hình</span>
          {proof && <img src={proof} alt="Ảnh bạn vừa chọn" className="mb-3 max-h-48 rounded-xl border border-slate-200 dark:border-slate-700" />}
          <label className="btn-secondary cursor-pointer focus-within:ring-4 focus-within:ring-brand-500/30">
            <Icon name="image" size={18} />
            {proof ? 'Chọn ảnh khác' : 'Chọn ảnh'}
            <input type="file" accept="image/*" className="sr-only" onChange={choose} />
          </label>
        </div>
        <Field label="Ghi chú, nếu cần">
          <input className="input" type="text" value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}

export default function BankCampaigns() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const partner = (params.get('partner') || '').toLowerCase().trim();
  const [report, setReport] = useState(null);

  useEffect(() => {
    if (partner) document.getElementById(`partner-${partner}`)?.scrollIntoView({ block: 'center' });
  }, [partner]);

  return (
    <section>
      <SectionHead title="Mở tài khoản ngân hàng, nhận thưởng" text="Thưởng được cộng sau khi ngân hàng xác nhận." />
      <ul className="mt-5 grid gap-5 lg:grid-cols-2">
        {BANKS.map((bank) => (
          <li key={bank.key} id={`partner-${bank.key}`} className="card flex flex-col p-5">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-bold">{bank.name}</h3>
              <span className="money text-xl leaf">+{formatVnd(bank.bonus)}</span>
            </div>
            <p className="mt-1 soft">{bank.who}</p>
            <ol className="mt-4 grid gap-2.5">
              {bank.steps.map((text, index) => (
                <li key={text} className="flex gap-3">
                  <span className="w-4 shrink-0 font-bold tabular-nums leaf">{index + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
            <ul className="mt-4 grid gap-1.5 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
              {bank.notes.map((text) => (
                <li key={text} className="flex gap-2">
                  <Icon name="alert-circle" size={17} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap gap-2 pt-5">
              <a href={bank.url} target="_blank" rel="noreferrer" className="btn-primary no-underline">
                Mở tài khoản
              </a>
              <CopyButton text={bank.code} label={`Mã ${bank.code}`} />
              {user ? (
                <button type="button" className="btn-quiet" onClick={() => setReport(bank)}>
                  Báo đã mở xong
                </button>
              ) : (
                <Link to="/login" state={{ from: '/earn' }} className="btn-quiet no-underline">
                  Đăng nhập để báo
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
      {report && <Report bank={report} onClose={() => setReport(null)} />}
    </section>
  );
}
