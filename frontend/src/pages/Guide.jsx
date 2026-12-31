import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { JourneyThing } from '../components/Journey';
import LinkConverter from '../components/LinkConverter';
import { CopyButton, Fold, Modal, Notice, Page, PageHead } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { telegramApi } from '../lib/api';
import { GUIDES } from '../lib/guides';
import { PHONE_QUESTIONS, PhoneGuide } from './EarnCampaigns';
import useConfig, { terms } from '../lib/useConfig';

const THINGS = ['parcel', 'slip', 'stamp', 'wallet'];

function Steps({ steps, after, children }) {
  return (
    <div className={`grid gap-8 ${children ? 'lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-12' : ''}`}>
      <div className="grid content-start gap-10">
      <ol className="grid content-start gap-x-10 sm:grid-cols-2">
        {steps.map(([title, text], index) => (
          <li key={title} className="flex items-center gap-4 border-b border-slate-200 py-5 dark:border-slate-800">
            <JourneyThing name={THINGS[index % 4]} className="w-24 shrink-0 sm:w-28" />
            <div className="min-w-0">
              <h2 className="text-lg font-bold">
                {index + 1}. {title}
              </h2>
              <p className="mt-1 soft">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      {after}
      </div>
      {children}
    </div>
  );
}

function Advice({ dos, donts }) {
  return (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
      {[
        ['Nên làm', 'check', dos, 'leaf'],
        ['Dễ làm mất đơn', 'x', donts, 'text-rose-700 dark:text-rose-300'],
      ].map(([title, icon, list, tone]) => (
        <section key={title}>
          <h2 className="text-lg font-bold">{title}</h2>
          <ul className="mt-2 grid gap-2.5">
            {list.map((text) => (
              <li key={text} className="flex gap-3">
                <Icon name={icon} size={20} className={`mt-0.5 shrink-0 ${tone}`} />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Questions({ list, days }) {
  return (
    <section>
      <h2 className="text-lg font-bold">Câu hỏi hay gặp</h2>
      <div className="mt-2">
        {list.map(([question, answer]) => (
          <Fold key={question} title={question}>
            {typeof answer === 'function' ? answer(days) : answer}
          </Fold>
        ))}
      </div>
    </section>
  );
}

function ShopGuide({ guide, days }) {
  const next = guide.link ? (
    <div>
      <Link to={guide.link[0]} className="btn-primary btn-tall no-underline">
        {guide.link[1]}
      </Link>
    </div>
  ) : (
    <section>
      <h2 className="mb-3 text-lg font-bold">Thử với món bạn đang xem</h2>
      <LinkConverter />
    </section>
  );
  return (
    <>
      <Steps steps={guide.stepsFor(days)} after={next}>
        {guide.video && (
          <figure className="mx-auto w-full max-w-[19rem]">
            <div className="aspect-[9/16] overflow-hidden rounded-2xl bg-slate-900">
              <iframe
                src={guide.video}
                title={`Video cách mua ${guide.name} có hoàn tiền`}
                className="h-full w-full border-0"
                loading="lazy"
                allow="encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
            <figcaption className="mt-2 text-center text-sm soft">Xem làm thật trên điện thoại</figcaption>
          </figure>
        )}
      </Steps>
      <Advice dos={guide.dos} donts={guide.donts} />
      <Questions list={guide.faqs} days={days} />
    </>
  );
}

function TelegramGuide({ config }) {
  const { user } = useAuth();
  const [code, setCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bot = String(config?.support?.telegramBot || '').replace(/^(https?:\/\/)?(t\.me\/)?@?/, '');

  async function connect() {
    setBusy(true);
    setError('');
    try {
      setCode(await telegramApi.bindCode());
    } catch (err) {
      setError(err.message || 'Chưa tạo được mã liên kết. Bạn thử lại nhé.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Steps
        steps={[
          ['Nối tài khoản', 'Bấm nút Nối Telegram bên dưới, bot mở ra thì bấm Start. Chỉ cần làm một lần.'],
          ['Gửi link món hàng', 'Dán link sản phẩm vào khung chat với bot như gửi tin nhắn cho bạn bè.'],
          ['Mở link bot trả về', 'Bấm link đó để sang ứng dụng của sàn rồi đặt hàng luôn.'],
          ['Nhận tiền hoàn', 'Đơn được ghi vào đúng ví của bạn. Bot nhắn khi có đơn mới và khi tiền được duyệt.'],
        ]}
      />
      <div>
        <Notice tone="bad" className="mb-4">{error}</Notice>
        {user ? (
          <button type="button" className="btn-primary btn-tall" onClick={connect} disabled={busy}>
            <Icon name="bot" size={20} />
            {busy ? 'Đang tạo mã' : 'Nối Telegram'}
          </button>
        ) : (
          <Link to="/login" state={{ from: '/guide?tab=telegram' }} className="btn-primary btn-tall no-underline">
            Đăng nhập để nối Telegram
          </Link>
        )}
        {bot && (
          <p className="mt-3 soft">
            Tên bot trên Telegram:{' '}
            <a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">
              @{bot}
            </a>
          </p>
        )}
      </div>
      <Advice
        dos={['Mở link bot trả về ngay khi bạn sẵn sàng mua.', 'Bật thông báo Telegram để biết khi có đơn mới và khi tiền được duyệt.']}
        donts={['Dùng lại link cũ đã tạo cho món hàng khác.', 'Gửi mã liên kết cho người khác. Ai có mã sẽ nối được vào ví của bạn.']}
      />
      <Modal open={Boolean(code)} onClose={() => setCode(null)} title="Nối Telegram">
        {code && (
          <>
            <p>Mở bot rồi bấm Start. Nếu bot hỏi mã, gửi dòng dưới đây.</p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-slate-100 py-2 pl-4 pr-2 dark:bg-slate-800">
              <strong className="min-w-0 break-all tabular-nums">/start BIND_{code.code}</strong>
              <CopyButton text={`/start BIND_${code.code}`} label="Chép" />
            </div>
            {code.startLink && (
              <a href={code.startLink} target="_blank" rel="noreferrer" className="btn-primary btn-tall mt-4 w-full no-underline">
                Mở bot Telegram
              </a>
            )}
            <p className="mt-4 text-sm soft">Mã dùng một lần, hết hạn sau 10 phút.</p>
          </>
        )}
      </Modal>
    </>
  );
}

const EXTRA = [
  { id: 'telegram', name: 'Bot Telegram', icon: 'bot' },
  { id: 'app', name: 'Màn hình chính', icon: 'smartphone' },
];

const HEADS = {
  telegram: ['Tạo link hoàn tiền ngay trong Telegram', 'Gửi link món hàng cho bot, nhận lại link hoàn tiền gắn với ví của bạn.'],
  app: ['Thêm CashZone vào màn hình chính', 'Mở CashZone bằng một lần chạm như một ứng dụng, không cần tải từ kho ứng dụng.'],
};

export default function Guide() {
  const config = useConfig();
  const { holdDays } = terms(config);
  const [params, setParams] = useSearchParams();
  const asked = (params.get('platform') || params.get('brand') || params.get('tab') || '').toLowerCase();
  const all = [...GUIDES, ...EXTRA];
  const id = all.some((item) => item.id === asked) ? asked : 'shopee';
  const guide = GUIDES.find((item) => item.id === id);
  const [title, text] = HEADS[id] || [
    `Mua ${guide.name} để được hoàn tiền`,
    'Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt hàng.',
  ];

  return (
    <Page>
      <PageHead title={title} text={text} />
      <nav aria-label="Chọn nơi mua" className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-2 pb-1 sm:flex-wrap">
          {all.map((item) => (
            <li key={item.id} className="shrink-0">
              <button type="button" className="chip" aria-pressed={item.id === id} onClick={() => setParams(EXTRA.includes(item) ? { tab: item.id } : { platform: item.id }, { replace: true })}>
                {item.logo ? <img src={item.logo} alt="" className="h-6 w-6 rounded bg-white object-contain" /> : <Icon name={item.icon} size={18} />}
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {id === 'telegram' && <TelegramGuide config={config} />}
      {id === 'app' && (
        <>
          <PhoneGuide />
          <Questions list={PHONE_QUESTIONS} />
        </>
      )}
      {guide && <ShopGuide key={id} guide={guide} days={holdDays} />}
    </Page>
  );
}
