import { Link } from 'react-router-dom';

export default function Terms() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 prose-blog">
        <p className="text-xs text-slate-400 mb-2">Cập nhật: 16/07/2026</p>
        <h1 className="text-3xl font-extrabold mb-6 text-slate-900 dark:text-white">Điều khoản sử dụng</h1>

      <h2>1. Giới thiệu &amp; chấp nhận</h2>
      <p>
        Bằng việc truy cập hoặc sử dụng website/app CashZone (&quot;Dịch vụ&quot;), bạn
        đồng ý với Điều khoản này và{' '}
        <Link to="/privacy" className="font-semibold text-brand-700">
          Chính sách bảo mật
        </Link>
        . Nếu không đồng ý, vui lòng ngừng sử dụng.
      </p>

      <h2>2. Mô tả dịch vụ</h2>
      <p>
        CashZone giúp bạn tạo link hoàn tiền cho sản phẩm, theo dõi đơn được đối tác ghi
        nhận và chia sẻ một phần hoa hồng affiliate dưới dạng tiền hoàn. Tài khoản
        Hệ thống cũng cho phép theo dõi số dư cashback, mời bạn bè và gửi yêu cầu rút
        tiền. Số dư này chỉ ghi nhận tiền hoàn và không phải ví điện tử.
        CashZone <b>không phải</b> Sộp Pe, tổ chức tín dụng hoặc đơn vị cung cấp ví điện tử.
      </p>

      <h2>3. Tài khoản</h2>
      <ul>
        <li>Bạn phải cung cấp thông tin chính xác khi đăng ký.</li>
        <li>Bạn chịu trách nhiệm bảo mật mật khẩu và mọi hoạt động trên tài khoản.</li>
        <li>
          Chúng tôi có quyền tạm khóa / chấm dứt tài khoản nếu phát hiện gian lận,
          spam, lạm dụng hệ thống giới thiệu hoặc vi phạm điều khoản Sộp Pe Affiliate.
        </li>
      </ul>

      <h2>4. Điều kiện nhận hoàn tiền</h2>
      <ul>
        <li>
          Đơn phải được mua qua link hoàn tiền và được đối tác ghi nhận là đơn hợp lệ.
        </li>
        <li>Đơn hủy, trả hàng, chargeback hoặc không hợp lệ sẽ không được hoàn / bị thu hồi.</li>
        <li>
          CashZone có thể từ chối yêu cầu báo thiếu đơn nếu dữ liệu không khớp kết quả đối
          soát, thiếu thông tin cần thiết hoặc có dấu hiệu gian lận.
        </li>
        <li>
          Tỷ lệ chia sẻ hoa hồng, thời gian chờ đối soát và mức rút tối thiểu có thể
          thay đổi theo từng thời kỳ và sẽ được hiển thị trên dịch vụ.
        </li>
      </ul>

      <h2>5. Đối soát &amp; rút tiền</h2>
      <p>
        Tiền hoàn có thể ở trạng thái chờ trong thời gian đối tác kiểm tra đơn. Khi
        chuyển sang số dư khả dụng và đạt mức tối thiểu, bạn có thể gửi yêu cầu rút
        qua ngân hàng hoặc MoMo. Thời gian xử lý thường là 1–3 ngày làm việc nhưng có
        thể thay đổi theo từng trường hợp.
      </p>

      <h2>6. Chương trình giới thiệu bạn bè</h2>
      <p>
        Thưởng giới thiệu chỉ được tính trên giao dịch hợp lệ của thành viên được mời
        sau khi tiền hoàn đủ điều kiện. Mức thưởng có thể được điều chỉnh. Không được
        spam, tạo đơn ảo hoặc lập tài khoản giả để nhận thưởng.
      </p>

      <h2>7. Hành vi bị cấm</h2>
      <ul>
        <li>Tạo lượt mở ảo, dùng bot gian lận, tự giới thiệu nhiều tài khoản hoặc can thiệp cookie.</li>
        <li>Can thiệp hệ thống, reverse engineering trái phép, tấn công DDoS.</li>
        <li>Sử dụng Dịch vụ cho mục đích bất hợp pháp theo pháp luật Việt Nam.</li>
      </ul>

      <h2>8. Sở hữu trí tuệ</h2>
      <p>
        Logo, giao diện, mã nguồn và nội dung CashZone thuộc quyền của chủ sở hữu
        Dịch vụ (trừ thương hiệu/sản phẩm bên thứ ba như Sộp Pe).
      </p>

      <h2>9. Giới hạn trách nhiệm</h2>
      <p>
        Dịch vụ cung cấp &quot;nguyên trạng&quot;. Chúng tôi không chịu trách nhiệm cho thiệt
        hại gián tiếp, mất dữ liệu, gián đoạn do Sộp Pe, nhà mạng, hosting hoặc hành
        vi của người dùng. Tổng trách nhiệm (nếu có) không vượt quá số tiền cashback
        đã ghi nhận hợp lệ chưa rút của bạn trong 30 ngày gần nhất.
      </p>

      <h2>10. Thay đổi điều khoản</h2>
      <p>
        Chúng tôi có thể cập nhật Điều khoản; phiên bản mới có hiệu lực khi đăng tải.
        Việc tiếp tục sử dụng đồng nghĩa chấp nhận thay đổi.
      </p>

      <h2>11. Luật áp dụng</h2>
      <p>
        Điều khoản này được điều chỉnh bởi pháp luật Việt Nam. Tranh chấp ưu tiên
        thương lượng; nếu không được, giải quyết tại tòa án có thẩm quyền tại Việt Nam.
      </p>

      <h2>12. Liên hệ</h2>
      <p>
        Email hỗ trợ: <a href="mailto:hotro@cashzone.vn">hotro@cashzone.vn</a>. Xem thêm{' '}
        <Link to="/privacy" className="font-semibold text-brand-700">
          Bảo mật
        </Link>{' '}
        ·{' '}
        <Link to="/cookies" className="font-semibold text-brand-700 dark:text-brand-300">
          Cookie
        </Link>
        .
      </p>
      </div>
    </div>
  );
}
