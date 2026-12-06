import SeoHead from '../components/SeoHead';

export default function About() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <SeoHead 
        title="Về CashZone.vn - Nền Tảng Hoàn Tiền Mua Sắm Số 1"
        description="Tìm hiểu về CashZone.vn - nền tảng hoàn tiền (Cashback) khi mua sắm trên Sộp Pe, Tóp Tóp Sốp. Lưu ý: Không liên quan đến tính năng Cash Zone của sàn giao dịch Binance."
      />
      
      <div className="prose prose-slate dark:prose-invert mx-auto max-w-none prose-headings:font-black prose-headings:text-slate-900 dark:prose-headings:text-white prose-p:text-slate-700 dark:prose-p:text-slate-300 prose-li:text-slate-700 dark:prose-li:text-slate-300 prose-a:text-brand-600 dark:prose-a:text-brand-400">
        <h1 className="text-3xl font-black md:text-4xl">Về CashZone.vn</h1>
        <p className="lead text-lg text-slate-600 dark:text-slate-300">
          CashZone.vn ra đời với sứ mệnh mang lại giá trị gia tăng thực tế cho hàng triệu người tiêu dùng Việt Nam mỗi khi mua sắm trực tuyến.
        </p>

        <div className="not-prose my-8 rounded-2xl bg-amber-50 p-6 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800/60 space-y-3 shadow-xs">
          <h2 className="text-amber-950 dark:text-amber-200 text-lg sm:text-xl font-black">⚠️ Tuyên bố Miễn trừ Trách nhiệm Thương hiệu (Trademark &amp; Non-Affiliation Disclaimer)</h2>
          <p className="text-sm leading-relaxed text-amber-950 dark:text-amber-100">
            <strong>CashZone.vn</strong> là nền tảng hoàn tiền tiêu dùng hoạt động độc lập theo mô hình Tiếp thị liên kết (Independent Affiliate Marketing Publisher) tại Việt Nam.
          </p>
          <p className="text-sm leading-relaxed text-amber-950 dark:text-amber-100">
            1. <strong>Độc lập với các Sàn TMĐT (Sộp Pe / SEA Group, Tóp Tóp Sốp, Là Zá Đà...):</strong> CashZone.vn <strong>KHÔNG thuộc sở hữu, không được vận hành, không được tài trợ hay đại diện chính thức</strong> cho Sộp Pe, SEA Group hay bất kỳ sàn thương mại điện tử bên thứ ba nào. Chúng tôi tuyệt đối không yêu cầu người dùng cung cấp mật khẩu tài khoản sàn TMĐT.
          </p>
          <p className="text-sm leading-relaxed text-amber-950 dark:text-amber-100">
            2. <strong>Độc lập với Binance P2P:</strong> Chúng tôi <strong>KHÔNG CÓ BẤT KỲ MỐI LIÊN HỆ NÀO</strong> với tính năng <strong>&ldquo;Cash Zone&rdquo;</strong> của sàn giao dịch Binance và không hoạt động trong lĩnh vực tiền mã hóa (crypto).
          </p>
          <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-300 pt-1 border-t border-amber-200/80 dark:border-amber-800/50">
            <em>English Notice: CashZone.vn operates strictly as an independent affiliate cashback publisher. CashZone.vn is not affiliated with, endorsed by, or operated by Sộp Pe, SEA Group, or any third-party e-commerce platform. All trademarks belong to their respective owners.</em>
          </p>
        </div>

        <h2>CashZone.vn Hoạt Động Như Thế Nào?</h2>
        <p>
          Bản chất của CashZone.vn là hệ thống <strong>Tiếp thị liên kết (Affiliate)</strong>. Chúng tôi là đối tác chính thức của các sàn thương mại điện tử lớn tại Việt Nam như Sộp Pe, Tóp Tóp Sốp.
        </p>
        <p>
          Khi bạn lấy link sản phẩm từ Sộp Pe và đi qua CashZone, hệ thống sẽ gắn một mã giới thiệu của chúng tôi vào link đó. Khi bạn mua hàng thành công, Sộp Pe sẽ trả cho CashZone một khoản tiền gọi là Hoa hồng tiếp thị.
        </p>
        <p>
          Thay vì giữ lại toàn bộ số tiền này như các nền tảng khác, <strong>CashZone trích lại phần lớn (lên đến 90%) để hoàn trả lại cho bạn</strong> (hoàn tiền).
        </p>

        <h2>Lời Cam Kết 3 KHÔNG</h2>
        <ul>
          <li>❌ <strong>Không Đa Cấp:</strong> Tiền hoàn lại cho bạn được trích từ ngân sách quảng cáo của Sộp Pe / Tóp Tóp Sốp, hoàn toàn không lấy tiền của người dùng này trả cho người dùng khác.</li>
          <li>❌ <strong>Không Thu Phí:</strong> Việc đăng ký tài khoản và sử dụng CashZone.vn là miễn phí 100% trọn đời.</li>
          <li>❌ <strong>Không Đội Giá:</strong> Giá trị đơn hàng, mã giảm giá, voucher freeship của bạn trên Sộp Pe vẫn được giữ nguyên không thay đổi.</li>
        </ul>

        <h2>Tầm Nhìn & Sứ Mệnh</h2>
        <p>
          Trong 5 năm tới, CashZone.vn định hướng trở thành tiện ích mua sắm không thể thiếu của người Việt, đồng hành cùng bạn trên mọi nền tảng để đảm bảo mỗi đồng tiền bạn tiêu ra đều mang lại lợi ích tối đa.
        </p>
      </div>
    </div>
  );
}
