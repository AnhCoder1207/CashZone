# What http://localhost:5192 really does

FAIL 0 · LOOK 6

Opened in: Chrome, an app window (WebView, imitated), Safari's engine (WebKit).
Not covered by any of this: a real iPhone (its keyboard, its moving address bar, its speed) and the real app.

## LOOK: a person decides
| Where | What | Finding |
|---|---|---|
| / phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| / desktop | `chosen-before-you` x1 | already set when the page opens: Tất cả |
| /highlands phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /highlands desktop | `chosen-before-you` x1 | already set when the page opens: Tất cả |
| /guide phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /guide desktop | `chosen-before-you` x1 | already set when the page opens: Sộp Pe |

## Pressed, and what the page answered
Read this next to every promise on the page. Does the page do what it says, and did it decide anything for the visitor?

### / (desktop 24 of 55 controls, phone 10 of 52)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Trang chủ | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Mã giảm giá | goes to /vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:31:06 · Đang định mua món nào? |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to /login. Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Email hoặc số điện thoại · Mật khẩu · Quên mật khẩu? · Chưa có tài khoản? |
| Tạo tài khoản | goes to /register. Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Email · Số điện thoại · Mật khẩu |
| Link sản phẩm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Tất cả | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Tìm tên sàn | Chưa có sàn này trong danh sách. Bạn cứ dán link vào ô phía trên, Cash |
| Sộp Pe Dán link sản phẩm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Chính sách thanh toán | goes to /payment-policy. Chính sách bảo mật · Chính sách cookie · Vận chuyển và giao nhận · Bảo hành và đổi trả · Cập nhật ngày · 06/08/2026 |
| Mã giảm giá Lấy mã trước, dán link sau. Dùng mã của sàn vẫn  | goes to /vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:30:48 · Đang định mua món nào? |
| hotro@cashzone.vn | hands over to the mailto app |
| CashZone có cần mật khẩu tài khoản Sộp Pe của tôi không? | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Dán link sản phẩm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Cách nhận hoàn tiền | goes to /guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Màn hình chính · 1 · . · Sao chép link |
| hotro@cashzone.vn | hands over to the mailto app |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Deal giá thấp | goes to /deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 20:00, còn · 04:30:40 · Bộ lọc · Yêu thích · Đã ẩn |
| Mua sắm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Tóp Tóp Sốp Dán link sản phẩm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |

### /highlands (desktop 24 of 56 controls, phone 10 of 53)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5192/. Mua sắm online, · nhận tiền hoàn · Dán link sản phẩm để xem số tiền được hoàn. Mua hàng trên sàn như bình · Dán · Xem tiền hoàn · Không cần đăng nhập để xem tiền hoàn |
| Trang chủ | goes to http://localhost:5192/. Mua sắm online, · nhận tiền hoàn · Dán link sản phẩm để xem số tiền được hoàn. Mua hàng trên sàn như bình · Dán · Xem tiền hoàn · Không cần đăng nhập để xem tiền hoàn |
| Mã giảm giá | goes to http://localhost:5192/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:31:08 · Đang định mua món nào? |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5192/login. Mua sắm online, · nhận tiền hoàn · Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Email hoặc số điện thoại · Mật khẩu · Quên mật khẩu? |
| Tạo tài khoản | goes to http://localhost:5192/register. Mua sắm online, · nhận tiền hoàn · Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Email |
| Tất cả | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Tìm tên đồ uống | Không có voucher nào khớp · Thử tên khác hoặc chọn mục Tất cả. |
| Xem điều kiện | Điều kiện dùng · Giảm 5% cho đơn hàng mua từ 5 –10 hộp Bánh Trung Thu · Sản phẩm áp dụng: hộp Bánh Trung Thu Highlands · Áp dụng khi khách hàng mua từ 5- 10 hộp Bánh Trung Thu trên cùng 01 ho · Áp dụng tại tất cả các cửa hàng Highlands Coffee trên toàn quốc, ngoại · Áp dụng khi khách hàng xuất trình hình ảnh khuyến mãi tại cửa hàng. |
| Lấy mã | Không kết nối được máy chủ. Thử: (1) F5 sau 30s nếu API Render đang sl |
| Cách nhận hoàn tiền | goes to http://localhost:5192/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| hotro@cashzone.vn | hands over to the mailto app |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Deal giá thấp | goes to http://localhost:5192/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 20:00, còn · 04:30:54 · Bộ lọc · Yêu thích · Đã ẩn |
| Trà và Freeze | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Xem điều kiện | Điều kiện dùng · Sản phẩm mua áp dụng: Trà/Freeze/MatchaĐI · Sản phẩm tặng áp dụng: PhinĐI Choco/PhinĐI Kem Sữa/Phin Đen Đá/ Bạc Xỉ · Không áp dụng cho các sản phẩm: Trà Sen Vàng Cốm Non · Không áp dụng các sản phẩm thời vụ, theo mùa, các sản phẩm mới · Áp dụng tại tất cả các cửa hàng Highlands Coffee trên toàn quốc ngoại  |
| Lấy mã | Không kết nối được máy chủ. Thử: (1) F5 sau 30s nếu API Render đang sl |
| Mã giảm giá | goes to http://localhost:5192/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:30:48 · Đang định mua món nào? |
| Hướng dẫn | goes to http://localhost:5192/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Cà phê và Phin | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 |
| Xem điều kiện | Điều kiện dùng · Sản phẩm áp dụng: Cà Phê Truyền Thống/Trà/Freeze/PhinĐI/MatchaĐI/Cà ph · Không áp dụng cho các sản phẩm: PhinĐI Matcha Dâu,Trà Sen Vàng Cốm Non · Không áp dụng các sản phẩm thời vụ, theo mùa, các sản phẩm mới · Áp dụng tại tất cả các cửa hàng Highlands Coffee trên toàn quốc ngoại  · Khách hàng có thể trả thêm tiền để nâng cỡ hoặc mua thêm topping. |
| Lấy mã | Không kết nối được máy chủ. Thử: (1) F5 sau 30s nếu API Render đang sl |
| Deal giá thấp | goes to http://localhost:5192/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 20:00, còn · 04:30:42 · Bộ lọc · Yêu thích · Đã ẩn |

### /guide (desktop 23 of 41 controls, phone 10 of 38)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5192/. Mua sắm online, · nhận tiền hoàn · Dán link sản phẩm để xem số tiền được hoàn. Mua hàng trên sàn như bình · Không cần đăng nhập để xem tiền hoàn · 8.859 · 130.020 |
| Trang chủ | goes to http://localhost:5192/. Mua sắm online, · nhận tiền hoàn · Dán link sản phẩm để xem số tiền được hoàn. Mua hàng trên sàn như bình · Không cần đăng nhập để xem tiền hoàn · 8.859 · 130.020 |
| Mã giảm giá | goes to http://localhost:5192/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:31:08 · Đang định mua món nào? |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5192/login. Mua sắm online, · nhận tiền hoàn · Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Email hoặc số điện thoại · Mật khẩu · Quên mật khẩu? |
| Tạo tài khoản | goes to http://localhost:5192/register. Mua sắm online, · nhận tiền hoàn · Theo dõi đơn hàng và rút tiền về ngân hàng hoặc MoMo. · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Email |
| Sộp Pe | goes to ?platform=shopee. goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 · goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| Link sản phẩm | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 · goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Mua xong bao lâu thì thấy đơn? | Sàn thường gửi dữ liệu về sau 15 đến 60 phút kể từ lúc bạn thanh toán  |
| Cách nhận hoàn tiền | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 · goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| hotro@cashzone.vn | hands over to the mailto app |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Deal giá thấp | goes to http://localhost:5192/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 20:00, còn · 04:30:53 · Bộ lọc · Tất cả · Yêu thích |
| Tóp Tóp Sốp | goes to ?platform=tiktok. Mua Tóp Tóp Sốp để được hoàn tiền · Bấm mở sàn từ CashZone, chọn Mua ngay và thanh toán luôn trong lần mở  |
| Có mất mã giảm giá của sàn không? | Không. Bạn vẫn áp mã giảm giá và miễn phí vận chuyển như thường, tiền  |
| Mã giảm giá | goes to http://localhost:5192/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 20:00 · , còn · 04:30:48 · Đang định mua món nào? |
| Hướng dẫn | goes to 127.0.0.1:4000 · goes to 127.0.0.1:4000 · goes to jnn-pa.googleapis.com |
| Là Zá Đà | goes to ?platform=lazada. Mua Là Zá Đà để được hoàn tiền · Mở sàn qua link vừa tạo và thanh toán trong vòng 30 phút. · Tạo link mới cho mỗi món hàng. · Mua ngay trong lần mở từ CashZone. · Thoát ứng dụng giữa chừng rồi mở lại từ biểu tượng. · Bấm quảng cáo khác trong lúc đặt hàng. |
| Khi nào rút được tiền? | Sau khi bạn nhận hàng và hết thời gian đối soát, khoảng 7 ngày. Trước  |
| Deal giá thấp | goes to http://localhost:5192/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 20:00, còn · 04:30:43 · Bộ lọc · Tất cả · Yêu thích |
