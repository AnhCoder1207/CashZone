import { Link } from 'react-router-dom';
import Journey from '../components/Journey';
import SeoHead from '../components/SeoHead';
import { useAuth } from '../context/AuthContext';
import { getFrontendBrand } from '../lib/brandConfig';
import useConfig from '../lib/useConfig';

const [SHOPEE, TIKTOK] = ['shopee', 'tiktok'].map((id) => getFrontendBrand(id).name);

export default function About() {
  const { user } = useAuth();
  const share = Number(useConfig()?.cashbackShare);
  return (
    <div data-frame className="grid gap-14 py-10 lg:gap-20 lg:py-16">
      <SeoHead
        title="Về CashZone, nền tảng hoàn tiền khi mua sắm"
        description="CashZone hoàn lại một phần hoa hồng khi bạn mua sắm trực tuyến. Hoạt động độc lập, không liên quan đến tính năng Cash Zone của sàn giao dịch Binance."
      />
      <header className="max-w-4xl">
        <h1 className="text-3xl font-bold sm:text-5xl">Người mua cũng nên có phần trong tiền quảng cáo</h1>
        <p className="mt-4 text-lg soft">
          Các sàn trả tiền cho nơi giới thiệu khách hàng. CashZone nhận khoản đó rồi chia lại cho chính người đã mua.
        </p>
      </header>

      <Journey
        steps={[
          { thing: 'parcel', title: 'Bạn mua qua CashZone', text: `Link hoàn tiền dẫn bạn tới ${SHOPEE}, ${TIKTOK} hoặc nơi bán khác. Giá món hàng không đổi.` },
          { thing: 'slip', title: 'Sàn trả hoa hồng', text: 'Khoản này lấy từ ngân sách quảng cáo của sàn và người bán.' },
          { thing: 'stamp', title: 'Đơn được xác nhận', text: 'Khi hết hạn đổi trả, sàn xác nhận đơn thành công.' },
          {
            thing: 'wallet',
            title: 'Bạn nhận phần của mình',
            text: share > 0 && share <= 1 ? `CashZone chia lại ${Math.round(share * 100)}% hoa hồng vào ví của bạn.` : 'CashZone chia lại phần lớn hoa hồng vào ví của bạn.',
          },
        ]}
      />

      <section className="grid gap-x-12 gap-y-6 md:grid-cols-3">
        {[
          ['Không đa cấp', 'Tiền hoàn đến từ hoa hồng của sàn, không lấy của người dùng này trả cho người dùng khác.'],
          ['Không thu phí', 'Mở tài khoản và dùng CashZone không mất tiền.'],
          ['Không đội giá', 'Giá món hàng, mã giảm giá và miễn phí vận chuyển giữ nguyên như khi bạn mua thẳng.'],
        ].map(([title, text]) => (
          <div key={title} className="border-t-2 border-brand-600 pt-4 dark:border-brand-400">
            <h2 className="text-lg font-bold">{title}</h2>
            <p className="mt-1 soft">{text}</p>
          </div>
        ))}
      </section>

      <section className="max-w-3xl">
        <h2 className="text-lg font-bold">CashZone hoạt động độc lập</h2>
        <p className="mt-2">
          CashZone là bên làm tiếp thị liên kết độc lập tại Việt Nam. CashZone không thuộc sở hữu, không do {SHOPEE}, SEA Group hay sàn thương mại điện tử nào điều hành hoặc bảo trợ. Tên và logo của các sàn thuộc về chủ sở hữu của họ.
        </p>
        <p className="mt-3">CashZone không liên quan đến tính năng “Cash Zone” của sàn giao dịch Binance và không hoạt động trong lĩnh vực tiền mã hóa.</p>
        <p lang="en" className="mt-3 text-sm soft">
          CashZone.vn operates strictly as an independent affiliate cashback publisher. CashZone.vn is not affiliated with, endorsed by, or operated by Shopee, SEA Group, or any third-party e-commerce platform. All trademarks belong to their respective owners.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to={user ? '/links' : '/register'} className="btn-primary btn-tall no-underline">
          {user ? 'Tạo link hoàn tiền' : 'Tạo tài khoản miễn phí'}
        </Link>
        <Link to="/guide" className="btn-secondary btn-tall no-underline">
          Xem hướng dẫn
        </Link>
      </div>
    </div>
  );
}
