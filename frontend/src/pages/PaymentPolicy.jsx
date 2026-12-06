import { Link } from 'react-router-dom';

export default function PaymentPolicy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 prose-blog">
      <p className="text-xs text-slate-400 mb-2">Cập nhật: 06/08/2026</p>
      <h1 className="text-3xl font-extrabold mb-6">Chính sách thanh toán</h1>

      <h2>1. Quy định chung về thanh toán và rút tiền</h2>
      <p>
        CashZone là nền tảng tiếp thị liên kết (Affiliate Marketing) cung cấp công cụ tạo link và ghi nhận hoa hồng (hoàn tiền) cho người dùng.
        Tiền hoàn (Cashback) trên hệ thống được tính bằng Việt Nam Đồng (VND). Khách hàng có thể sử dụng số dư này để rút về tài khoản ngân hàng hoặc ví điện tử hợp lệ.
      </p>

      <h2>2. Hạn mức và điều kiện rút tiền</h2>
      <ul>
        <li><b>Hạn mức tối thiểu:</b> Người dùng có thể yêu cầu rút tiền khi số dư "Khả dụng" đạt từ 20,000 VND trở lên.</li>
        <li><b>Xác thực tài khoản:</b> Yêu cầu rút tiền chỉ được xử lý khi người dùng đã cập nhật đầy đủ và chính xác thông tin Tài khoản ngân hàng hoặc Ví MoMo trùng khớp với thông tin đã đăng ký.</li>
      </ul>

      <h2>3. Thời gian xử lý</h2>
      <p>
        Các yêu cầu rút tiền hợp lệ sẽ được hệ thống kiểm tra, đối soát với đối tác (Sộp Pe, TikTok...) và tiến hành chi trả trong khoảng thời gian từ <b>1 đến 3 ngày làm việc</b> (không tính Thứ Bảy, Chủ Nhật và ngày lễ).
      </p>

      <h2>4. Các trường hợp từ chối thanh toán</h2>
      <p>Chúng tôi có quyền từ chối hoặc tạm hoãn thanh toán trong các trường hợp sau:</p>
      <ul>
        <li>Phát hiện dấu hiệu gian lận, lạm dụng mã giảm giá, hoặc gian lận hệ thống bot.</li>
        <li>Thông tin nhận tiền (STK, Ví điện tử) cung cấp sai, không chính chủ.</li>
        <li>Đơn hàng chưa được các đối tác (Sàn TMĐT) thanh toán hoa hồng cho hệ thống CashZone.</li>
      </ul>

      <h2>5. Trách nhiệm về thuế</h2>
      <p>
        Theo quy định của pháp luật Việt Nam, các khoản thu nhập từ tiếp thị liên kết có thể phải chịu thuế Thu nhập cá nhân (TNCN).
        Trong trường hợp khoản thanh toán vượt quá mức quy định (2.000.000 VNĐ/lần chi trả), hệ thống đối tác hoặc CashZone có quyền khấu trừ 10% thuế TNCN trước khi thanh toán để nộp ngân sách nhà nước theo đúng pháp luật.
      </p>

      <h2>6. Hỗ trợ</h2>
      <p>
        Nếu gặp bất kỳ vấn đề nào về thanh toán, vui lòng liên hệ bộ phận hỗ trợ khách hàng.
      </p>
    </div>
  );
}
