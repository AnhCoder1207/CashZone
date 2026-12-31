import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import Journey from '../components/Journey';
import CashbackArt from '../components/CashbackArt';
import './Home.css';
import LinkConverter from '../components/LinkConverter';
import MerchantGrid from '../components/MerchantGrid';
import { Fold } from '../components/ui';
import { openLinkBox } from '../components/nav';
import useConfig, { supportChannels, terms } from '../lib/useConfig';
import { formatVnd, publicApi } from '../lib/api';
import { setPageSeo } from '../utils/seo';

function compactMoney(value) {
  const amount = Number(value || 0);
  const short = (n) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
  if (amount >= 1e9) return `${short(amount / 1e9)} tỷ`;
  if (amount >= 1e6) return `${short(amount / 1e6)} triệu`;
  return formatVnd(amount);
}

const MORE = [
  { to: '/vouchers', icon: 'tag', title: 'Mã giảm giá', text: 'Lấy mã trước, dán link sau. Dùng mã của sàn vẫn được hoàn tiền.' },
  { to: '/deals', icon: 'flame', title: 'Deal giá thấp', text: 'Món đang giảm sâu theo khung giờ, lọc theo giá và mức giảm.' },
  { to: '/highlands', icon: 'coffee', title: 'Voucher Highlands', text: 'Mã QR đưa tại quầy khi gọi đồ uống.' },
  { to: '/guide?tab=telegram', icon: 'bot', title: 'Bot Telegram', text: 'Gửi link cho bot, nhận lại link hoàn tiền ngay trong khung chat.' },
];

export default function Home() {
  const config = useConfig();
  const [stats, setStats] = useState(null);
  const { minWithdraw, holdDays, fastFee, fastMin, fastEnabled } = terms(config);
  const least = formatVnd(minWithdraw);

  useEffect(() => {
    setPageSeo({
      title: 'Hoàn tiền khi mua hàng online',
      description: 'Dán link sản phẩm, mua như bình thường trên sàn và nhận lại một phần tiền vào ví. Rút về ngân hàng hoặc MoMo.',
      canonical: '/',
    });
    publicApi.stats().then(setStats).catch(() => setStats(false));
  }, []);

  const steps = [
    { thing: 'parcel', title: 'Bạn mua hàng', text: 'Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên.' },
    { thing: 'slip', title: 'Đơn được ghi nhận', text: 'Đơn hiện trong tài khoản, thường trong vòng 24 giờ, kèm số tiền tạm tính.' },
    { thing: 'stamp', title: 'Sàn đối soát', text: `Khoảng ${holdDays} ngày sau khi nhận hàng, sàn xác nhận đơn không bị trả.` },
    { thing: 'wallet', title: 'Tiền về ví', text: `Đủ ${least} là rút được về ngân hàng hoặc MoMo.` },
  ];

  const rules = [
    { label: 'Rút từ', value: least, text: 'về ngân hàng hoặc ví MoMo' },
    { label: 'Phí rút thường', value: '0đ', text: 'nhận sau 1 đến 3 ngày làm việc' },
    fastEnabled && { label: 'Phí chuyển nhanh', value: formatVnd(fastFee), text: `cho lệnh từ ${formatVnd(fastMin)}` },
    { label: 'Chờ đối soát', value: `${holdDays} ngày`, text: 'tính từ khi bạn nhận hàng' },
  ].filter(Boolean);

  const faqs = [
    ['CashZone có cần mật khẩu tài khoản Sộp Pe của tôi không?', 'Không. Bạn chỉ dán link sản phẩm. CashZone không hỏi mật khẩu sàn và không yêu cầu nạp tiền.'],
    ['Mua qua CashZone có đắt hơn không?', 'Không. Giá bán, mã giảm giá và phí giao hàng giữ như khi bạn tự vào sàn. Tiền hoàn lấy từ hoa hồng sàn trả cho nơi giới thiệu, CashZone chia lại cho bạn.'],
    ['Tôi được hoàn bao nhiêu?', 'Mỗi món một khác, tùy ngành hàng và chương trình của sàn. Dán link vào ô ở đầu trang là thấy số dự kiến của đúng món đó. Số cuối cùng tính theo giá trị đơn sau khi trừ mã giảm.'],
    ['Bao lâu thì rút được tiền?', `Đơn thường hiện sau vài giờ, chậm nhất khoảng 24 giờ. Khoảng ${holdDays} ngày sau khi bạn nhận hàng, tiền chuyển sang số dư rút được. Rút thường không mất phí${fastEnabled ? `, chuyển nhanh phí ${formatVnd(fastFee)}` : ''}.`],
    ['Khi nào thì không được hoàn?', 'Khi đơn bị hủy hoặc trả hàng, khi bạn chuyển sang link quảng cáo khác trước lúc thanh toán, hoặc trình duyệt chặn theo dõi. Nếu đã mua đúng cách mà chưa thấy đơn, gửi mã đơn ở mục Tìm đơn thiếu.'],
  ];

  const channels = supportChannels(config?.support).filter((channel) => channel.id !== 'bot');

  return (
    <>
      <section className="scene home-hero">
        <div data-frame>
          <div className="hero-layout">
            <div className="hero-heading">
              <h1>
                Mua sắm online,<br />
                <span>nhận tiền hoàn
                  <svg aria-hidden="true" viewBox="0 0 240 15" fill="currentColor" preserveAspectRatio="none">
                    <path d="M2 12Q94 -8 232 7Q245 11 234 13Q120 6 5 15Q-2 15 2 12" />
                  </svg>
                </span>
              </h1>
              <p className="soft">Dán link sản phẩm để xem số tiền được hoàn. Mua hàng trên sàn như bình thường và nhận tiền về ví CashZone.</p>
            </div>
            <CashbackArt />
            <div id="tao-link">
              <LinkConverter />
              <p className="mt-4 flex items-center gap-2 text-sm soft max-md:justify-center">
                <Icon name="shield-check" size={18} className="leaf" />
                Không cần đăng nhập để xem tiền hoàn
              </p>
            </div>
          </div>
          {stats === false ? (
            <nav className="home-shortcuts" aria-label="Mua sắm cùng CashZone">
              {[{ to: '/guide', icon: 'guide', title: 'Hướng dẫn' }, ...MORE.slice(0, 2)].map((item) => (
                <Link key={item.to} to={item.to}>
                  <span><Icon name={item.icon} size={24} /></span>
                  {item.title}
                  <Icon name="chevron-right" size={17} className="hidden soft md:block" />
                </Link>
              ))}
            </nav>
          ) : (
            <dl className="home-totals" aria-label="CashZone đến nay">
              {[
                ['users', 'Thành viên', stats && Number(stats.members || 0).toLocaleString('vi-VN')],
                ['link', 'Lượt tạo link', stats && Number(stats.clicks || 0).toLocaleString('vi-VN')],
                ['wallet', 'Đã hoàn tiền', stats && compactMoney(stats.paidCashback)],
              ].map(([icon, label, value]) => (
                <div key={icon}>
                  <dt><span><Icon name={icon} size={26} /></span>{label}</dt>
                  <dd className="money">{value ?? '–'}</dd>
                </div>
              ))}
            </dl>
          )}
          {stats?.displayOnly && <p className="sample-note mt-3 text-center text-xs soft">Số liệu minh họa</p>}
        </div>
      </section>

      <section data-frame className="py-10 lg:py-14">
        <MerchantGrid />
      </section>

      <section className="bg-[var(--page-ground)]">
        <div data-frame className="py-12 lg:py-16">
          <h2 className="home-title">Từ đơn hàng đến ví CashZone</h2>
          <Journey steps={steps} className="mt-8" />
        </div>
      </section>

      <section data-frame className="py-12 lg:py-16">
        <div className="spread">
          <h2 className="home-title">Điều kiện rút tiền</h2>
          <Link to="/payment-policy" className="reach inline-flex items-center gap-2 font-semibold leaf">
            Chính sách thanh toán <Icon name="arrow-right" size={18} />
          </Link>
        </div>
        <dl className="scene mt-6 grid gap-6 rounded-3xl p-6 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none lg:p-8">
          {rules.map((rule) => (
            <div key={rule.label}>
              <dt className="text-sm font-semibold soft">{rule.label}</dt>
              <dd>
                <span className="money my-1.5 block text-2xl leaf sm:text-3xl">{rule.value}</span>
                <span className="text-sm soft">{rule.text}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 flex items-start gap-2 text-sm soft">
          <Icon name="shield-check" size={18} className="leaf" />
          CashZone không yêu cầu nạp tiền, mua gói thành viên hay cung cấp mật khẩu sàn.
        </p>
      </section>

      <section data-frame className="pb-14 lg:pb-20">
        <h2 className="home-title">Ưu đãi và tiện ích</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MORE.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className="card group block h-full no-underline transition hover:border-brand-400 hover:shadow-soft">
                <span className="spread">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--soft)] leaf">
                    <Icon name={item.icon} size={24} />
                  </span>
                  <Icon name="arrow-right" size={20} className="soft group-hover:translate-x-1" />
                </span>
                <span className="mb-2 mt-4 block text-lg font-bold">{item.title}</span>
                <span className="text-sm soft">{item.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t hair">
        <div data-frame className="grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-20">
          <div>
            <h2 className="home-title">Câu hỏi thường gặp</h2>
            {channels.length > 0 && (
              <>
                <p className="mt-3 soft">Bạn cũng có thể nhắn trực tiếp cho CashZone.</p>
                <ul className="mt-2">
                  {channels.map((channel) => (
                    <li key={channel.id}>
                      <a href={channel.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2.5 font-semibold text-brand-700 no-underline hover:underline dark:text-brand-300">
                        <Icon name={channel.icon} size={19} />
                        {channel.id === 'email' ? channel.note : channel.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div className="border-t hair">
            {faqs.map(([question, answer], index) => (
              <Fold key={question} title={question} open={index === 0}>
                {answer}
              </Fold>
            ))}
          </div>
        </div>
      </section>

      <section className="scene">
        <div data-frame className="flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Đang định mua món gì?</h2>
            <p className="mt-2 text-lg text-slate-700 dark:text-slate-200">Dán link thử trước. Thấy số tiền rồi hãy tạo tài khoản.</p>
          </div>
          <button type="button" className="btn-primary btn-tall" onClick={openLinkBox}>
            Dán link sản phẩm
          </button>
        </div>
      </section>
    </>
  );
}
