# Everything that was found, in one list
Fill in the part by hand first. Then group by cause, fix it all in one go, shared parts before single pages, and only then run `sd final`.

## Found by the computer (15:32)
- [ ] `runtime-console-network` / desktop, / mobile, /highlands desktop, /highlands mobile, /guide desktop, /guide mobile: consoleErrors=22, failedRequests=11 [Access to fetch at 'http://127.0.0.1:4000/api/public/config' from origin 'http://localhost:5192' has been blocked by CORS policy: Response t]. Bọc `e.target instanceof Element` trước khi gọi `.closest()`, kiểm tra URL Googl (and 1 more like it)
- [ ] `fps-or-frame-jank` / mobile: avgFps=54.2 (yêu cầu >=55.0), p95=33.4ms, max=50.1ms, khung>50ms=2. Chỉ animate GPU `transform`/`opacity`/`clip-path`, loại bỏ `transition-all` / layout read-write xen kẽ trong rAF.

## Decide once, then go on
Each needs one decision, not an investigation. Right as it is? Leave it.
- `fps-or-frame-jank` /guide mobile: avgFps=54.4 (yêu cầu >=55.0), p95=33.3ms, max=66.6ms, khung>50ms=1. Chỉ animate GPU `transform`/`opacity`/`clip-path`, loại bỏ `transition-all` / layout read-write xen kẽ trong rAF.
- `tab-click-failed` chrome:Deal giá thấp > Yêu thích: Could not navigate to 'Deal giá thấp > Yêu thích' at 390px
- `tab-click-failed` chrome:Deal giá thấp > Đã ẩn: Could not navigate to 'Deal giá thấp > Đã ẩn' at 390px

## By hand
By: Codex (myself) · kiểm tra cục bộ, tài khoản và số liệu thử bằng Playwright
Walk through every function on a desktop and a phone size, once right and once wrong, and look at the four pictures.
| Function | Desktop and phone | The wrong turn |
|---|---|---|
| Khách / Dán link, xem tiền hoàn ước tính | Chromium và WebKit, 1440 và 390, phản hồi API mô phỏng | Link sai, xóa kết quả |
| Khách / Đăng ký, đăng nhập, Google, quên/đặt lại mật khẩu, xác thực email, OTP | Chuyển đăng ký từ Agoda, đăng nhập thành viên và quản trị với SQLite tạm | Biểu mẫu trống có báo lỗi. Chưa gửi OTP hoặc thử Google |
| Thành viên / Tạo link, mở sàn, lưu sản phẩm, sao chép link, so giá | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Xem số dư, biến động, lịch sử rút, link gần đây | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Xem đơn, tìm, lọc sàn/ngày/trạng thái, chép mã, mua lại, làm mới | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Rút về ngân hàng hoặc MoMo, thường hoặc nhanh, OTP, lưu tài khoản | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / tự hủy lệnh đang chờ | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Điểm danh, vòng quay, giftcode, đổi quà | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Nhiệm vụ, hướng dẫn, nhận thưởng, đua top | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Mời bạn, chép/chia sẻ link, QR, danh sách bạn | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Thành viên / Sản phẩm đã lưu, báo thiếu đơn, hồ sơ, bảo mật, phiên, FaceID, xóa tài khoản | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Tất cả / Mã giảm giá, deal, Highlands, hạng thành viên, hướng dẫn, blog, chính sách | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Tất cả / Đổi màu, sáng/tối, tuyết; Cashi AI; thông báo; thêm vào màn hình chính | Đã đổi nền sáng/tối trên Chromium và WebKit | Chưa kiểm tra trọn luồng |
| Admin / Mọi mục cũ; Giữ lệnh trước khi chuyển, số phút khách được hủy, công tắc số liệu thật | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Khách / Lọc sàn, tìm tên không dấu, mở link hoặc voucher, xem số liệu, điều kiện rút và hỏi đáp | Lọc vé và phòng, tìm Agoda, giữ link khi chuyển đăng ký | Tìm không có kết quả |
| Tất cả / Giới thiệu, cài app, điều khoản, quyền riêng tư, cookie, giao hàng, thanh toán, đổi trả và xóa tài khoản | Kiểm tra hiển thị bằng dữ liệu cục bộ | Chưa kiểm tra trọn luồng |
| Admin / Tổng quan, thành viên, nhật ký số dư và click, đơn và đối soát, rút tiền, chiến dịch email, thông báo, quà, voucher, mã thưởng, nhiệm vụ, blog, banner, bot, nhân sự, phân quyền và cài đặt | Mở 20 mục với API SQLite tạm. Thử menu, ngày, trợ lý và ba hàng chờ trên Chromium và WebKit | Tài khoản thường được trả về ví |
Found on the way, one line each, `- [ ] what I did, what I saw, what I expected`:

- [x] Trợ lý AI che số tiền trên màn hình nhỏ.
- [x] Bộ lọc tùy chỉnh thiếu xử lý ngày. Chuyển sang bộ điều khiển chung và kiểm tra tham số.
- [x] Các bảng gần đây và chú giải biểu đồ thiếu chỗ khi màn hình nhỏ.
- [x] Khi API thống kê công khai không khả dụng, cần có nội dung hữu ích thay hàng số trống.

### Kiểm tra độc lập · 31/12/2026

By: Codex, người đánh giá độc lập. Tôi không tham gia thiết kế hay xây dựng CashZone.

Tôi mở trang công khai tại `http://localhost:5173/`, đích của liên kết được gửi. Địa chỉ hiển thị `127.0.0.1:4300` không phản hồi. Tôi thử tài khoản và thay đổi dữ liệu trên bản cục bộ `localhost:5192` dùng SQLite tạm. Tôi dùng Playwright với Chromium ở 1440 × 900 và 390 × 844 có mô phỏng cảm ứng.

**Đối chiếu bốn ảnh**

- `1-first` cho thấy ngay việc dán link để xem tiền hoàn. [Ở bản đang chạy rộng 390 px](independent/trang-chu-390.png), dòng “Số liệu minh họa” hiện đủ phía trên thanh điều hướng.
- `2-pages` giữ cùng màu xanh, nền bạc hà và cách đặt nút từ trang chủ tới Đăng nhập và Hướng dẫn. Trang mã giảm giá chuyển sang danh sách nhiều thông tin hơn, vẫn phân biệt được mức giảm và giá trị đơn tối thiểu.
- `4-sizes` cho thấy các bước mua hàng và ô dán link chuyển thành một cột trên điện thoại. Ở 320 × 568 và 844 × 390, cần cuộn để thấy trọn nút xem tiền hoàn.
- `3-moves` cho thấy số liệu thay dấu gạch khi tải xong, làm phần chọn sàn dịch xuống. Không thấy mép ảnh bị cắt khi chuyển động trong các khung được cung cấp.

| Chức năng | Thao tác trên máy tính và điện thoại mô phỏng | Tình huống sai hoặc giới hạn |
|---|---|---|
| Khách, tra cứu và mở sàn | Lọc Vé và phòng, tìm không dấu, chọn Agoda, chuyển từ đăng ký sang đăng nhập vẫn giữ đích. Mở hỏi đáp và đọc điều kiện rút. | Từ khóa lạ, tên sàn phổ biến và link sai. Chưa xác minh ước tính cho sản phẩm thật. |
| Tài khoản | Đăng nhập thành viên và quản trị thử. Mở đăng ký, quên mật khẩu, đặt lại và xác minh. | Gửi biểu mẫu trống, mở trang xác minh và đặt lại thiếu dữ liệu. Chưa hoàn tất đăng ký, Google hay OTP. |
| Ví, link và món đã lưu | Kiểm tra ba thẻ ở ví trống, sau điểm danh và sau khi hủy lệnh. Mở Link đã tạo và Sản phẩm đã lưu. | Dán sai link. Chưa kiểm tra lưu, chép, so giá và mua trên sàn với sản phẩm thực. |
| Đơn và báo thiếu | Tìm trong ba đơn mẫu, chép mã, đổi trạng thái và ngày. | Tìm không khớp, nhập khoảng ngày ngược, gửi mã thiếu ký tự. Chưa mua lại hay đối soát với sàn. |
| Rút tiền và hủy lệnh | Thử ngân hàng và MoMo tới bước xác nhận. Hủy lệnh mẫu số 1 trên điện thoại, kiểm tra số dư và màn hình quản trị sau tải lại. | Thiếu số dư, sai số MoMo, thiếu OTP. Lệnh số 2 được chỉnh về quá hạn để thử. Chưa thử giữ lệnh, chuyển tiền, rút nhanh hay lưu tài khoản nhận tiền qua OTP. |
| Điểm danh, mã thưởng, quà | Điểm danh nhận 500đ. Đổi mã mẫu cộng 10.000đ, tải lại thấy khoản cộng trong ví. | Điểm danh lần hai, mã sai, mã đã hết lượt, vòng quay chưa đủ ngày, danh mục quà trống. |
| Nhiệm vụ và bảng xếp hạng | Xem hướng dẫn cài đặt, đổi bộ lọc và mở bảng tháng. Điện thoại nhận 3.000đ cho nhiệm vụ rút lần đầu, ví tăng từ 85.500đ lên 88.500đ. | Chưa đạt, chưa có thưởng chờ duyệt, bảng xếp hạng trống. |
| Mời bạn | Chép link, đổi lời mời, kiểm tra phép tính mặc định 200.000đ + 50.000đ = 250.000đ. | Danh sách bạn trống. Chưa quét QR bằng máy khác hay gửi lời mời. |
| Hồ sơ, phiên và bảo mật | Sửa, lưu, tải lại hồ sơ. Điện thoại mở phần đăng xuất các máy khác và thử bật sinh trắc học. | Sai số MoMo, ngày sinh tương lai, máy thiếu sinh trắc học. Chưa thu hồi phiên hay xóa tài khoản. |
| Ưu đãi và hướng dẫn | Tìm mã, mở điều kiện Highlands, tìm món, mở Yêu thích và Đã ẩn, chuyển hướng dẫn Agoda và cài app. Xem hạng và blog. | Mã, món và đồ uống không khớp. Chưa lấy mã qua Zalo hay mua hàng. |
| Giao diện và hỗ trợ | Đổi màu, nền, tuyết, xem hướng dẫn iPhone và Android. Mở Cashi và liên hệ hỗ trợ. Kiểm tra chuông khi khách hủy lệnh. | Chưa gửi tin, cài ứng dụng hay kiểm tra trả lời trực tuyến. |
| Thông tin và chính sách | Mở Giới thiệu, điều khoản, bảo mật, cookie, thanh toán, giao nhận, đổi trả và yêu cầu xóa tài khoản. | Kiểm tra các địa chỉ liên hệ hiển thị, không liên lạc bên ngoài. |
| Quản trị | Mở tổng quan, thành viên, hai nhật ký, đơn, đối soát, rút tiền, email, thông báo, quà, voucher, mã thưởng, nhiệm vụ, bài viết, chuyên mục, banner, hai bot, nhân sự và cài đặt. | Tài khoản thường vào `/admin` được đưa về ví. Kiểm tra danh sách rút đang mở và sau khi tải lại. Chưa gửi chiến dịch, đồng bộ ngoài, đổi quyền hay lưu cấu hình. |

**Lỗi cần xử lý, theo mức ảnh hưởng**

- [x] Mở hàng chờ rút trên máy quản trị rồi [hủy lệnh số 1 trên điện thoại](independent/huy-lenh.png). Khách nhận lại 20.000đ và chuông quản trị tăng từ 3 lên 4, nhưng [danh sách đang mở](independent/quan-tri-sau-huy.png) vẫn đếm hai lệnh và hiện “Chuyển tiền” cho lệnh đã hủy. [Tải lại](independent/quan-tri-tai-lai.png) mới còn một lệnh chờ. Khi nhận thông báo hủy, danh sách cần bỏ ngay thao tác chuyển cho lệnh đó và cập nhật số đếm. Chưa thử chuyển tiền.
- [x] Mở [Nhắn người hỗ trợ](independent/ho-tro.png) và kiểm tra liên kết ở chân trang. Telegram trỏ tới `YourCashback_bot`, Zalo tới `g/your_zalo_group`, Facebook tới `your.fanpage`. Người cần trợ giúp về tài khoản phải thấy kênh CashZone đã xác nhận hoặc thông báo kênh chưa được thiết lập.
- [x] Với ví 88.500đ, bấm [“Tất cả”](independent/rut-tat-ca.png) chỉ điền 88.000đ, còn 500đ. Với 110.500đ cũng dư 500đ dù nhập tay đủ số tiền thì bản xem trước cho số dư 0đ. Nút cần điền toàn bộ số rút được hoặc giải thích quy tắc làm tròn.
- [x] Sau ngày đầu nhận 500đ, mở [Điểm danh và quà](independent/diem-danh.png). Ô ngày 2 ghi 1.000đ nhưng bên dưới hẹn “Ngày mai nhận 1.500đ”. Lời hẹn phải khớp với mức thưởng ngày kế tiếp.
- [x] Tải lại [lịch sử rút sau khi hết hạn](independent/het-han.png) với lệnh số 2 đã gửi 20 phút trước, hạn hủy 15 phút. Dòng “Chờ chuyển” mất nút hủy mà không nêu lý do. Cần ghi đã hết thời gian tự hủy ngay tại lệnh.
- [x] Mở Hồ sơ, xóa cả ngày, tháng và năm sinh bằng phím Delete rồi lưu. Trang báo [“Đã lưu”](independent/xoa-ngay.png) nhưng [tải lại vẫn thấy 01/01/1999](independent/xoa-ngay-tai-lai.png). Trường cần giữ trống sau khi lưu hoặc báo rõ vì sao không thể xóa.
- [x] Mở [điều kiện voucher Highlands](independent/highlands.png) giảm 5% bánh trung thu. Tiêu đề nói 5–10 cái, nội dung yêu cầu 5–10 hộp và danh sách cửa hàng loại trừ dừng giữa “Linh Đàm (H”. Trước khi lấy mã, khách cần biết chính xác đơn vị tính và đầy đủ các địa điểm bị loại trừ.
- [x] Chọn Tất cả trong Sàn hoàn tiền, gõ [“shopee”](independent/tim-shopee.png) hoặc “lazada” thì trang báo chưa có sàn. Gõ “sop pe” lại tìm được. Cả tên thương hiệu lẫn tên đang hiển thị cần dẫn đến cùng một sàn.
- [x] Nhập ngày sinh 01/01/2041 rồi lưu trong năm 2026. Trang báo thành công và [vẫn hiển thị ngày tương lai sau khi tải lại](independent/ngay-sinh.png). Cần báo lỗi ngay dưới ô ngày sinh và giữ giá trị hợp lệ trước đó.

### Kiểm tra sau khi sửa · 31/12/2026

- [x] Xem bốn bộ ảnh. Tiêu đề dài của Highlands bị cắt trên hai cỡ màn hình. Đã bỏ giới hạn dòng và giữ chỗ trong lúc tải.
- [x] Chromium trên localhost với SQLite tạm, khách 390 px hủy lệnh khi Admin 1540 px đang mở. Khi nhận thông báo, số lệnh chờ giảm từ 3 còn 2, lệnh vừa hủy mất nút chuyển tiền. Ví và lịch sử phân biệt lệnh quá hạn với lệnh đã giữ.
- [x] Thử nút Tất cả với 88.500đ, kiểm tra lời hẹn 1.000đ sau ngày 1, tìm shopee, sop pe, lazada và từ khóa không khớp. Kiểm tra liên hệ, voucher 5% đã đồng bộ lại và đọc đến điều kiện nghỉ lễ trên điện thoại.
- [x] Thử xóa ngày sinh, nhập 29/02/2000, từ chối năm 2041 và kiểm tra giá trị sau khi tải lại. Kiểm tra thông báo lỗi trong cửa sổ sửa thành viên của Admin.
- [x] 15 ca kiểm thử Node đạt, gồm cuộc đua giữa thao tác giữ và hủy lệnh trên SQLite. Không gửi tiền, OTP hay tin nhắn ra bên ngoài.

- [x] Sau lượt cuối thứ nhất, đổi vùng giữ chỗ Highlands sang đơn vị svh để tính cả thanh công cụ trên Safari. WebKit và Chromium 390 px đều chọn được hai thẻ Yêu thích và Đã ẩn. Tab mặc định và menu gộp trên điện thoại là chủ đích.
- [x] Không cần yêu cầu đồng bộ thủ công, hàng chờ tự cập nhật sau khi hủy, giữ bộ lọc đang chờ. Nút Tất cả rút được đủ 110.500đ trên bản xem trước. API kiểm tra ngày ở cả hai vai trò, loại ngày không có thật, giữ nguyên ngày cũ khi không gửi trường. Đã kiểm tra thưởng ngày 1, 6 và 7.
- [x] Cấu hình giả lập có kênh mẫu và kênh hợp lệ cùng lúc chỉ hiện kênh hợp lệ. Cấu hình chỉ có kênh mẫu hiện thông báo chưa thiết lập.

### Cài đặt hệ thống · 31/12/2026

- [x] Người dùng phản ánh bố cục lộn xộn. Trong [ảnh trước khi sửa](settings-before.png), biểu tượng đứng trên một hàng riêng và tên mục bị căn giữa, khó nhận ra mục đang chọn. Đã căn biểu tượng và chữ theo hàng, gom 14 mục thành bốn nhóm và đánh dấu mục hiện tại.
- [x] Nút lưu lặp lại, thẻ màu nhiều chữ, danh sách mục trên điện thoại phải kéo ngang. Đã dùng thanh lưu cố định khi cuộn biểu mẫu, nút màu ngắn và menu chọn mục cho màn hình hẹp.
- [x] Sửa tràn ở Sộp Pe và Highlands trên màn hình 320 px. Thử 14 mục với Chromium ở 320, 390, 768, 960, 1280, 1920 px và WebKit ở 1366 px. Đã mở menu và chọn mục cuối trên WebKit 390 px.
- [x] SQLite tạm, chuyển mục và quay lại vẫn giữ dữ liệu vừa nhập, đổi màu xem trước, lưu tên website trả HTTP 200, tải lại giữ đúng tên. Không thay đổi dữ liệu thật, không kiểm thử đồng bộ đối tác hay gửi tin.
- Ảnh sau khi sửa trên [máy tính](settings-desktop.png), [điện thoại](settings-mobile.png), [menu](settings-menu.png) và [nền tối](settings-dark.png).

## Left open

**Kết quả kiểm tra bổ sung sau lượt cuối**

- Báo cáo tự động còn 7 cảnh báo. Sáu cảnh báo mạng của trang chủ, Highlands và Hướng dẫn trên hai cỡ màn hình xảy ra khi máy chủ thử khóa 127.0.0.1 trong 15 phút. Phản hồi OPTIONS là HTTP 403 trước bước CORS. Đã kiểm tra lại ba trang trên máy chủ thử sạch, giữ nguyên giới hạn truy cập. Chromium và WebKit ở 390 và 1440 px ghi nhận 108 phản hồi API, không có lỗi HTTP, yêu cầu thất bại hay tràn ngang.
- Trang chủ trên di động đạt 54,2 khung hình/giây, thấp hơn mốc 55 của công cụ. Lượt trước trang Hướng dẫn đạt 54,4. Chưa đo trên máy thật.

**Phần kiểm tra độc lập còn để ngỏ**

- 45/49 ca kiểm thử backend đạt. Bốn ca TikTok còn đòi AccessTrade v2 và cũng lỗi khi chạy riêng từ HEAD trong thư mục tạm.

- Đã kiểm tra đồng thời giữ và hủy bằng kiểm thử tự động. Các lệnh trên trình duyệt được tạo trực tiếp trong dữ liệu tạm, nên không thể dùng chúng để kết luận về bước tạo lệnh bằng OTP hay bút toán ghi nợ ban đầu.
- Cần môi trường thử có sản phẩm, kênh hỗ trợ và dịch vụ xác thực đã cấu hình để kiểm tra trọn luồng qua các dịch vụ bên ngoài.
- Đã kiểm tra trên Chromium và WebKit mô phỏng điện thoại. Chưa kiểm tra bàn phím, sinh trắc học hay cài đặt trên thiết bị thật.

What stays, and why. It goes into the report.

Kết quả kiểm tra lần cuối dùng máy chủ thử tại localhost:5192. Các mục Đăng nhập và Hướng dẫn trên di động nằm trong Tất cả. Hai thẻ Yêu thích và Đã ẩn đã được bấm thử trực tiếp trên Chromium và WebKit. Chưa chạy luồng ghi dữ liệu thật, rút tiền, OTP và ứng dụng gốc. API public/stats báo HTTP 403 trong lần thử từ máy này.
