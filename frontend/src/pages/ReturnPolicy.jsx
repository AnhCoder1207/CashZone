import { Link } from 'react-router-dom';

export default function ReturnPolicy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 prose-blog">
      <p className="text-xs text-slate-400 mb-2">Cập nhật: 06/08/2026</p>
      <h1 className="text-3xl font-extrabold mb-6">Chính sách bảo hành và đổi trả</h1>

      <h2>1. Giới thiệu</h2>
      <p>
        CashZone là nền tảng tiếp thị liên kết (Affiliate), đóng vai trò cầu nối giúp khách hàng mua sắm tại các trang thương mại điện tử (Sộp Pe, Tóp Tóp, Lazada...) và nhận lại tiền hoàn (Cashback).
        Chúng tôi <b>không trực tiếp bán, sản xuất hoặc phân phối sản phẩm</b>.
      </p>

      <h2>2. Chính sách bảo hành và đổi trả hàng hóa</h2>
      <p>
        Mọi yêu cầu liên quan đến <b>Bảo hành</b>, <b>Đổi hàng</b>, <b>Trả hàng và Hoàn tiền</b> cho sản phẩm bị lỗi, hỏng hóc hoặc không đúng mô tả đều tuân theo chính sách của nền tảng thương mại điện tử nơi quý khách đặt hàng.
      </p>
      <ul>
        <li><b>Với đơn hàng Sộp Pe:</b> Quý khách vui lòng yêu cầu "Trả hàng/Hoàn tiền" trực tiếp trên ứng dụng Sộp Pe trong thời gian quy định (thường là 3-15 ngày tùy loại shop).</li>
        <li><b>Với đơn hàng Tóp Tóp Sốp:</b> Quý khách thực hiện khiếu nại và trả hàng ngay trong mục Quản lý đơn hàng trên ứng dụng TikTok.</li>
      </ul>
      <p>CashZone không có thẩm quyền giải quyết các tranh chấp về chất lượng sản phẩm giữa người mua và người bán.</p>

      <h2>3. Quy định về Hoàn tiền Cashback khi Đổi/Trả hàng</h2>
      <p>Việc đổi/trả hàng sẽ ảnh hưởng trực tiếp đến khoản tiền hoàn (Cashback) trên hệ thống CashZone như sau:</p>
      <ul>
        <li><b>Hủy đơn hàng:</b> Nếu đơn hàng bị hủy bởi người mua hoặc người bán, hoa hồng hoàn tiền của đơn hàng đó trên CashZone sẽ bị hệ thống đối tác hủy bỏ (trạng thái: Đã Hủy).</li>
        <li><b>Trả hàng/Hoàn tiền toàn phần:</b> Nếu quý khách trả lại hàng và nhận lại tiền, tiền hoàn Cashback tương ứng cũng sẽ bị hủy.</li>
        <li><b>Trả hàng một phần:</b> Nếu quý khách mua nhiều sản phẩm nhưng chỉ trả lại 1 sản phẩm, tiền hoàn Cashback sẽ được tính toán lại dựa trên giá trị thực tế của các sản phẩm quý khách giữ lại thành công.</li>
      </ul>

      <h2>4. Hỗ trợ đối soát</h2>
      <p>
        Nếu quý khách đã nhận hàng thành công, không đổi trả nhưng đơn hàng bị đối tác từ chối hoa hồng sai quy định, quý khách có thể gửi Yêu cầu khiếu nại đơn hàng (Missing Claim) trực tiếp trên mục "Báo thiếu đơn" của CashZone để được chúng tôi hỗ trợ làm việc với sàn.
      </p>
    </div>
  );
}
