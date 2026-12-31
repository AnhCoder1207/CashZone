import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import UserAvatar from '../components/UserAvatar';
import { Chips, CopyButton, Empty, Field, Loading, Notice, Page, PageHead } from '../components/ui';
import { formatVnd, walletApi } from '../lib/api';
import { safeCopyText } from '../lib/clipboard';
import { day } from '../lib/format';
import { getFrontendBrand } from '../lib/brandConfig';
import useConfig from '../lib/useConfig';

const [SHOPEE, LAZADA, TIKTOK] = ['shopee', 'lazada', 'tiktok'].map((id) => getFrontendBrand(id).name);

const MESSAGES = [
  {
    id: 'chat',
    label: 'Nhắn bạn thân',
    text: (link) =>
      `Bạn hay mua ${SHOPEE} với ${TIKTOK} đúng không? Trước khi thanh toán, copy link món hàng dán vào CashZone rồi mua qua link đó là được hoàn lại một phần tiền. Mình đang dùng, đăng ký ở đây nhé: ${link}`,
  },
  {
    id: 'comment',
    label: 'Bình luận',
    text: (link) => `Trước khi chốt đơn, mọi người dán link món hàng vào CashZone xem được hoàn bao nhiêu rồi hãy mua. Đăng ký miễn phí: ${link}`,
  },
  {
    id: 'post',
    label: 'Bài đăng',
    text: (link, code) =>
      `Mẹo nhỏ khi mua hàng online\n\nÁp mã giảm giá của sàn xong vẫn có thể nhận thêm tiền hoàn. Cách làm:\n1. Copy link món hàng trên ${SHOPEE}, ${LAZADA} hoặc ${TIKTOK}.\n2. Dán vào CashZone để xem số tiền hoàn.\n3. Mua qua link CashZone vừa tạo. Hết hạn đổi trả thì tiền vào ví, rút về ngân hàng hoặc MoMo.\n\nĐăng ký: ${link}\nMã giới thiệu: ${code}`,
  },
  {
    id: 'caption',
    label: 'Chú thích video',
    text: (link) => `Dán link món hàng vào CashZone trước khi mua để nhận tiền hoàn. Link đăng ký: ${link}`,
  },
  {
    id: 'group',
    label: 'Nhóm công ty',
    text: (link) =>
      `Cả phòng mình hay đặt đồ chung, từ giờ dán link qua CashZone trước khi đặt nhé. Mỗi đơn hợp lệ được hoàn một phần tiền, gom lại đủ mua cà phê cho cả nhóm. Đăng ký ở đây: ${link}`,
  },
];

function ShareTexts({ link, code }) {
  const [pick, setPick] = useState('chat');
  const original = MESSAGES.find((item) => item.id === pick).text(link, code);
  const [text, setText] = useState(original);
  useEffect(() => setText(original), [original]);
  return (
    <section>
      <h2 className="text-lg font-bold">Lời mời viết sẵn</h2>
      <p className="mt-0.5 soft">Đã có link của bạn. Sửa theo giọng của mình rồi chép.</p>
      <div className="mt-3">
        <Chips label="Chọn lời mời" value={pick} onChange={setPick} items={MESSAGES} />
      </div>
      <textarea className="input mt-3" rows={8} value={text} aria-label="Nội dung lời mời" onChange={(event) => setText(event.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        <CopyButton text={text} label="Chép lời mời" />
        {text !== original && (
          <button type="button" className="btn-quiet" onClick={() => setText(original)}>
            Trả về mẫu ban đầu
          </button>
        )}
      </div>
    </section>
  );
}

function Estimate({ f1, f2 }) {
  const [friends, setFriends] = useState(10);
  const [monthly, setMonthly] = useState(100000);
  const [second, setSecond] = useState(5);
  const direct = Math.round(friends * monthly * f1);
  const extended = Math.round(second * monthly * f2);
  return (
    <section>
      <h2 className="text-lg font-bold">Thử tính tiền thưởng</h2>
      <p className="mt-0.5 soft">Thưởng tính trên tiền hoàn bạn bè nhận được, họ không bị trừ gì.</p>
      <div className="mt-5 grid gap-5">
        {[
          ['Số bạn bạn mời', friends, setFriends, 1, 100, 1, `${friends} người`],
          ['Số người các bạn ấy mời tiếp', second, setSecond, 0, 100, 1, `${second} người`],
          ['Tiền hoàn mỗi người nhận một tháng', monthly, setMonthly, 10000, 500000, 10000, formatVnd(monthly)],
        ].map(([label, value, set, min, max, step, shown]) => (
          <label key={label} className="block">
            <span className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-semibold">{label}</span>
              <span className="money">{shown}</span>
            </span>
            <input type="range" className="mt-2 w-full accent-brand-600" min={min} max={max} step={step} value={value} onChange={(event) => set(Number(event.target.value))} />
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <p className="text-sm soft">
          Bạn mời: <span className="money">{formatVnd(direct)}</span>
          <br />
          Người mời tiếp: <span className="money">{formatVnd(extended)}</span>
        </p>
        <p className="text-right">
          <span className="block text-sm soft">Ước tính một tháng</span>
          <span className="money text-2xl leaf">{formatVnd(direct + extended)}</span>
        </p>
      </div>
    </section>
  );
}

export default function Referrals() {
  const { user } = useAuth();
  const config = useConfig();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    walletApi
      .referrals()
      .then(setData)
      .catch((err) => {
        setData({ f1: [] });
        setError(err.message || 'Chưa tải được danh sách bạn bè.');
      });
  }, []);

  const code = data?.referralCode || user?.referralCode || '';
  const link = `${window.location.origin}/register${code ? `?ref=${code}` : ''}`;
  const f1 = Number(config?.f1Rate ?? 0.2);
  const f2 = Number(config?.f2Rate ?? 0.1);
  const pct = (rate) => `${Math.round(rate * 1000) / 10}%`.replace('.', ',');
  const friends = data?.f1 || [];
  const second = friends.reduce((sum, friend) => sum + Number(friend.f2Count || 0), 0);
  const campaign = config?.growth?.referralCampaign;
  const first = config?.growth?.f1;
  const goal = Number(campaign?.targetFriends) || 0;

  async function share() {
    if (navigator.share) {
      try {
        return await navigator.share({ title: 'CashZone, hoàn tiền khi mua sắm', text: 'Dán link món hàng vào CashZone trước khi mua để nhận tiền hoàn.', url: link });
      } catch (err) {
        if (err?.name === 'AbortError') return undefined;
      }
    }
    return (await safeCopyText(link)) && window.kit.say('Đã chép link mời');
  }

  return (
    <Page>
      <PageHead title="Mời bạn bè" text={`Bạn của bạn nhận tiền hoàn, bạn nhận thêm ${pct(f1)} trên số đó, đơn nào cũng tính.`} />

      <section className="scene rounded-2xl p-5 sm:p-8">
        <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_12rem] lg:gap-14">
          <div className="min-w-0">
            <Field label="Link mời của bạn">
              <input readOnly className="input !text-lg font-semibold" style={{ minHeight: '3.5rem' }} value={code ? link : 'Đang tải link'} onFocus={(event) => event.target.select()} />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <CopyButton text={link} label="Chép link mời" className="btn-primary btn-tall" />
              <button type="button" className="btn-secondary btn-tall" onClick={share} disabled={!code}>
                <Icon name="share" size={18} />
                Chia sẻ
              </button>
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-2 text-slate-700 dark:text-slate-200">
              Hoặc đọc mã
              <strong className="text-xl tabular-nums">{code || '…'}</strong>
              <CopyButton text={code} label="" name="Chép mã giới thiệu" className="icon-button" />
            </p>
          </div>
          {code && (
            <figure className="justify-self-center text-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=8&data=${encodeURIComponent(link)}`}
                alt="Mã QR mở trang đăng ký có sẵn mã giới thiệu của bạn"
                width="192"
                height="192"
                className="h-48 w-48 rounded-xl bg-white"
              />
              <figcaption className="mt-2 text-sm text-slate-700 dark:text-slate-200">Đưa máy cho bạn quét</figcaption>
            </figure>
          )}
        </div>
      </section>

      <Notice tone="bad">{error}</Notice>

      <section className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {goal > 0 && (
          <div>
            <h2 className="text-lg font-bold">
              Mời đủ {goal} bạn, nhận {formatVnd(campaign.hookAmount)}
            </h2>
            <p className="mt-1 soft">{campaign.ruleText}</p>
            <ol className="mt-4 flex flex-wrap gap-2" aria-label={`Đã mời ${friends.length} trên ${goal} bạn`}>
              {Array.from({ length: Math.min(goal, 20) }, (_, index) => (
                <li
                  key={index}
                  className={`grid h-11 w-11 place-items-center rounded-full border-2 ${
                    index < friends.length ? 'border-brand-600 bg-brand-600 text-white' : 'border-dashed border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon name={index < friends.length ? 'check' : 'user'} size={20} />
                </li>
              ))}
            </ol>
            <p className="mt-3 text-sm soft">
              {friends.length >= goal ? 'Bạn đã đủ người. Mở trang Nhiệm vụ để gửi yêu cầu nhận thưởng.' : `Còn ${goal - friends.length} bạn nữa.`}
            </p>
          </div>
        )}
        <dl className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          <div className="line-pair">
            <dt>Đơn của bạn bạn mời</dt>
            <dd className="money text-xl">+{pct(f1)}</dd>
          </div>
          <div className="line-pair">
            <dt>Đơn của người bạn ấy mời tiếp</dt>
            <dd className="money text-xl">+{pct(f2)}</dd>
          </div>
          {first?.enabled && (
            <>
              <div className="line-pair">
                <dt>Bạn nhận khi bạn mới có đơn đầu tiên</dt>
                <dd className="money text-xl">{formatVnd(first.referrerBonus)}</dd>
              </div>
              <div className="line-pair">
                <dt>Bạn mới nhận cho đơn đầu tiên</dt>
                <dd className="money text-xl">{formatVnd(first.newuserBonus)}</dd>
              </div>
            </>
          )}
        </dl>
      </section>

      <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <ShareTexts link={link} code={code} />
        <Estimate f1={f1} f2={f2} />
      </div>

      <section>
        <h2 className="text-lg font-bold">{friends.length ? `${friends.length} người đã tham gia` : 'Bạn bè đã tham gia'}</h2>
        {second > 0 && <p className="mt-0.5 soft">Các bạn ấy mời thêm {second} người.</p>}
        {!data ? (
          <div className="mt-4">
            <Loading rows={3} />
          </div>
        ) : friends.length ? (
          <ul className="mt-3 grid gap-x-12 border-t hair md:grid-cols-2">
            {friends.map((friend) => (
              <li key={friend.id} className="flex items-center gap-3 border-b border-slate-200 py-3 dark:border-slate-800">
                <UserAvatar name={friend.name} size="md" showBadge={false} />
                <span className="min-w-0 flex-1">
                  <span data-cut className="font-semibold">{friend.name || 'Thành viên CashZone'}</span>
                  <span className="block text-sm soft">tham gia {day(friend.joinedAt)}</span>
                </span>
                <span className="shrink-0 text-sm">{friend.f2Count > 0 ? `mời thêm ${friend.f2Count}` : 'chưa mời ai'}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="users" title="Chưa có ai đăng ký từ link của bạn" text="Gửi link cho người hay mua hàng online nhất mà bạn biết." />
        )}
      </section>
    </Page>
  );
}
