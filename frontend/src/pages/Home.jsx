import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import Journey from '../components/Journey';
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
    publicApi.stats().then(setStats).catch(() => {});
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
      <section className="scene">
        <div data-frame className="pb-14 pt-10 sm:pb-16 sm:pt-16">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-[2.1rem] font-bold leading-[1.15] sm:text-[3.4rem]">Dán link trước khi mua, nhận lại một phần tiền</h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700 dark:text-slate-200">
              Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản.
            </p>
          </div>
          <div id="tao-link" className="mx-auto mt-8 max-w-4xl">
            <LinkConverter />
          </div>
          <Journey steps={steps} className="mt-12 sm:mt-16" />
        </div>
      </section>

      <section className="bg-brand-950 text-white" aria-label="CashZone đến nay">
        <dl data-frame className="grid divide-white/15 py-8 max-sm:divide-y sm:grid-cols-3 sm:divide-x sm:py-12">
          {[
            ['Thành viên', stats ? Number(stats.members || 0).toLocaleString('vi-VN') : '–'],
            ['Lượt tạo link', stats ? Number(stats.clicks || 0).toLocaleString('vi-VN') : '–'],
            ['Đã hoàn tiền', stats ? compactMoney(stats.paidCashback) : '–'],
          ].map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-3 sm:flex-col-reverse sm:justify-start sm:gap-1 sm:px-8 sm:py-0 sm:first:pl-0">
              <dt className="text-brand-200">{label}</dt>
              <dd className="money text-2xl sm:text-4xl">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section data-frame className="grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-24">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">Biết trước điều kiện, rồi mới mua</h2>
          <p className="mt-3 soft">
            CashZone không giữ tiền của bạn, không bán gói thành viên và không hỏi mật khẩu sàn. Bốn con số bên cạnh là tất cả những gì cần nhớ.
          </p>
          <Link to="/payment-policy" className="mt-4 inline-block font-semibold text-brand-700 underline underline-offset-4 dark:text-brand-300">
            Đọc chính sách thanh toán
          </Link>
        </div>
        <dl className="grid content-start sm:grid-cols-2">
          {rules.map((rule) => (
            <div key={rule.label} className="border-t border-slate-300 py-5 dark:border-slate-700 sm:mr-8">
              <dt className="soft">{rule.label}</dt>
              <dd>
                <span className="money mt-1 block text-3xl leaf">{rule.value}</span>
                <span className="mt-1 block soft">{rule.text}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-slate-200 bg-slate-50 py-16 dark:border-slate-800 dark:bg-slate-950 lg:py-20">
        <div data-frame>
          <h2 className="text-2xl font-bold sm:text-3xl">Mua ở đâu thì được hoàn tiền</h2>
          <p className="mb-6 mt-2 soft">Mức hoàn khác nhau theo từng món, dán link là thấy số dự kiến.</p>
          <MerchantGrid />
        </div>
      </section>

      <section data-frame className="py-16 lg:py-20">
        <h2 className="text-2xl font-bold sm:text-3xl">Giảm thêm trước khi được hoàn</h2>
        <ul className="mt-6 grid gap-x-12 md:grid-cols-2">
          {MORE.map((item) => (
            <li key={item.to} className="border-t hair">
              <Link to={item.to} className="group flex items-center gap-4 py-5 no-underline">
                <Icon name={item.icon} size={26} className="shrink-0 leaf" />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-semibold group-hover:text-brand-700 dark:group-hover:text-brand-300">{item.title}</span>
                  <span className="block soft">{item.text}</span>
                </span>
                <Icon name="chevron-right" size={22} className="shrink-0 text-slate-500" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t hair">
        <div data-frame className="grid gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:py-20">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Hỏi trước khi thử</h2>
            {channels.length > 0 && (
              <>
                <p className="mt-3 soft">Chưa thấy câu của bạn? Nhắn cho CashZone:</p>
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
