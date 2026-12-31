import { Link } from 'react-router-dom';
import useConfig, { supportChannels } from '../lib/useConfig';
import Icon from './Icon';
import Logo from './Logo';

const COLUMNS = [
  {
    title: 'Mua sắm',
    links: [
      ['/guide', 'Cách nhận hoàn tiền'],
      ['/vouchers', 'Mã giảm giá'],
      ['/deals', 'Deal giá thấp'],
      ['/highlands', 'Voucher Highlands'],
      ['/blog', 'Mẹo mua sắm'],
    ],
  },
  {
    title: 'Chính sách',
    links: [
      ['/about', 'Về CashZone'],
      ['/terms', 'Điều khoản sử dụng'],
      ['/privacy', 'Bảo mật dữ liệu'],
      ['/cookies', 'Cookie'],
      ['/payment-policy', 'Thanh toán'],
      ['/shipping-policy', 'Giao nhận'],
      ['/return-policy', 'Bảo hành, đổi trả'],
    ],
  },
];

export default function SiteFooter() {
  const config = useConfig();
  const channels = supportChannels(config?.support);
  return (
    <footer className="mt-auto bg-brand-950 text-brand-100">
      <div data-frame className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
        <div>
          <Logo size="lg" dark />
          <p className="mt-4 max-w-sm">
            Dán link sản phẩm, mua như bình thường, nhận lại một phần tiền sau khi sàn đối soát đơn.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="font-semibold text-white">{column.title}</h2>
            <ul className="mt-3">
              {column.links.map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="reach inline-block py-1.5 no-underline hover:text-white hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="font-semibold text-white">Hỗ trợ</h2>
          <ul className="mt-3">
            {channels.map((channel) => (
              <li key={channel.id}>
                <a href={channel.href} target="_blank" rel="noreferrer" className="reach inline-flex max-w-full items-center gap-2.5 py-1.5 no-underline hover:text-white">
                  <Icon name={channel.icon} size={18} className="shrink-0" />
                  <span data-cut={channel.id === 'email' ? '' : '2'}>{channel.id === 'email' ? channel.note : channel.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div data-frame className="grid gap-3 border-t border-white/15 py-6 text-sm leading-relaxed">
        <p>
          CashZone.vn là trang hoàn tiền độc lập, hoạt động theo mô hình tiếp thị liên kết. CashZone.vn không thuộc sở hữu, không được vận hành và không đại
          diện cho Sộp Pe, SEA Group hay bất kỳ sàn thương mại điện tử nào. Mọi nhãn hiệu được nhắc tới thuộc về chủ sở hữu của chúng. CashZone không bao giờ
          hỏi mật khẩu tài khoản sàn của bạn.
        </p>
        <p lang="en">
          CashZone.vn is an independent consumer cashback and affiliate publisher platform. It is not affiliated with, endorsed by, sponsored by, or operated by
          Sộp Pe, SEA Group, or any third-party marketplace. Product links are processed only through public affiliate programs. We never request or store
          marketplace login credentials.
        </p>
        <p>© {new Date().getFullYear()} CashZone.vn</p>
      </div>
    </footer>
  );
}
