import { Link } from 'react-router-dom';

export default function ShippingPolicy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 prose-blog">
      <p className="text-xs text-slate-400 mb-2">Cập nhật: 06/08/2026</p>
      <h1 className="text-3xl font-extrabold mb-6">Chính sách vận chuyển và giao nhận</h1>

      <h2>1. Giới thiệu chung</h2>
      <p>
        CashZone hoạt động dưới hình thức nền tảng tiếp thị liên kết (Affiliate Marketing) và cung cấp dịch vụ hoàn tiền.
        Chúng tôi <b>không trực tiếp bán hàng</b>, không sở hữu sản phẩm, và không trực tiếp thực hiện việc giao nhận hàng hóa.
      </p>

      <h2>2. Quy trình mua hàng và giao nhận</h2>
      <p>
        Khi khách hàng nhấp vào đường link hoàn tiền từ CashZone, khách hàng sẽ được chuyển hướng đến các trang thương mại điện tử đối tác (ví dụ: Sộp Pe, Tóp Tóp Sốp, Lazada...).
      </p>
      <ul>
        <li><b>Bên giao hàng:</b> Toàn bộ quy trình đóng gói, vận chuyển và giao nhận hàng hóa sẽ do <b>đối tác thương mại điện tử</b> (nơi khách hàng mua hàng) hoặc người bán trên các sàn đó chịu trách nhiệm.</li>
        <li><b>Thời gian giao hàng:</b> Phụ thuộc vào chính sách vận chuyển của từng sàn và đơn vị vận chuyển mà khách hàng lựa chọn khi đặt hàng.</li>
        <li><b>Phí vận chuyển:</b> Áp dụng theo quy định của nhà cung cấp và sàn thương mại điện tử tại thời điểm đặt hàng.</li>
      </ul>

      <h2>3. Trách nhiệm của CashZone</h2>
      <p>
        Do CashZone không can thiệp vào quá trình giao nhận hàng hóa, chúng tôi:
      </p>
      <ul>
        <li>Không chịu trách nhiệm cho các vấn đề liên quan đến việc giao hàng chậm trễ, thất lạc, hoặc hư hỏng hàng hóa trong quá trình vận chuyển.</li>
        <li>Khuyến khích khách hàng trực tiếp liên hệ với tổng đài chăm sóc khách hàng của Sộp Pe, Tóp Tóp Sốp... hoặc người bán để giải quyết các khiếu nại về vận chuyển.</li>
      </ul>

      <h2>4. Lưu ý về việc ghi nhận hoàn tiền (Cashback)</h2>
      <p>
        Tiền hoàn (Cashback) chỉ được ghi nhận thành công và chuyển trạng thái "Khả dụng" khi đơn hàng của quý khách <b>đã được giao thành công</b> và không phát sinh yêu cầu Đổi/Trả hàng trong thời gian quy định của sàn.
      </p>
    </div>
  );
}
