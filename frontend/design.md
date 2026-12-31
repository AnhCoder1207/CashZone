# CashZone · Mua sắm và hoàn tiền
Asked for: (said: /super-designer-renew)
They come to: Khách xem tiền hoàn cho món định mua. Thành viên tạo link, theo dõi đơn và rút tiền. Nhân viên vận hành hệ thống như trước.

Tone: (from: CashZone, hoàn tiền đa sàn) Mua sắm vui và nhanh ở đầu trang, thông tin ví và đối soát rõ ràng khi cần so sánh.
Colours: (asked: giữ logo, xanh lục, nền bạc hà, vàng đồng → Theo đề xuất) Chữ xanh đen tương phản. Giữ bộ chọn màu và nền tối.
Type: (from: bộ chữ của CashZone) Be Vietnam Pro tại máy, nét tròn và rõ dấu tiếng Việt, tiêu đề đậm và các con số thẳng hàng.
Pictures: (asked: minh họa riêng cho tiền hoàn → Theo đề xuất) Túi mua sắm xanh, đồng xu vàng, thẻ ưu đãi. Giữ trọn túi trên điện thoại. Logo sàn và hình hành trình sẵn có.
Functions agreed: (asked: chức năng → Giữ các chức năng hiện tại) (said: Đổi cả bố cục Admin) Đổi trang chủ, phần dùng chung, điều hướng và bảng tổng quan quản trị. Giữ dữ liệu, logo và công tắc số liệu.
Main buttons: Xem tiền hoàn và Dán tại chỗ. Giữ Tạo link ở thanh dưới, Rút tiền ở ví, Báo thiếu đơn ở đơn hàng.

What a stranger has to see to believe it, and to want it: Ô dán link dùng được ngay khi chưa đăng nhập, kết quả đúng món và danh sách sàn. Mức rút, phí và thời gian chờ đi cùng hành trình đơn.
The one thing with the best place: (asked: đưa ô dán link và danh sách sàn lên đầu → Theo đề xuất) Đặt ô bên trái trên màn hình rộng và trước danh sách sàn trên điện thoại.
Depth: Nền sáng bạc hà, quỹ đạo đồng xu phía sau túi, ô dán link trắng và số liệu ở tiền cảnh.

Parts: Button/.btn-*, .input, .card, PageHeader, Section, StatusPill, Money, Journey (đường đi, dùng ở trang chủ, chi tiết đơn, hướng dẫn), Tabs, EmptyState, Dialog, Menu, Notice, SupportLinks, Logo.
Groups: Hoàn tiền (Tổng quan, Tạo link, Đơn hàng, Rút tiền) · Ưu đãi (Mã giảm giá, Deal, Highlands, Đã lưu) · Nhận thưởng (Điểm danh, Nhiệm vụ, Mời bạn, Hạng thành viên) · Hỗ trợ (Tìm đơn thiếu, Hướng dẫn, Bot Telegram, Blog). Hồ sơ, Quản trị, Đăng xuất đứng riêng ở cuối.
Narrow screen: thanh bên thành thanh dưới 5 mục + "Thêm"; bảng thành thẻ; bộ lọc gập vào nút "Bộ lọc".

## Functions
| Who | Does | Where | Ends with | When it goes wrong |
|---|---|---|---|---|
| Khách | Dán link, xem tiền hoàn ước tính | `/`, tấm dán nhanh | thẻ sản phẩm có tiền hoàn, nút đăng ký | link sai: nói rõ cần dán link nào |
| Khách | Đăng ký, đăng nhập, Google, quên/đặt lại mật khẩu, xác thực email, OTP | `/register` `/login` `/forgot-password` `/reset-password` `/verify-email` `/auth/callback` | vào ví, link dán dở được tạo tiếp | lỗi đứng dưới ô sai |
| Thành viên | Tạo link, mở sàn, lưu sản phẩm, sao chép link, so giá | `/links` `/dashboard` tấm dán nhanh | mở sàn qua link theo dõi | như trên |
| Thành viên | Xem số dư, biến động, lịch sử rút, link gần đây | `/dashboard` (`/wallet` về đây) | danh sách theo tab | rỗng: câu giải thích và nút |
| Thành viên | Xem đơn, tìm, lọc sàn/ngày/trạng thái, chép mã, mua lại, làm mới | `/orders` | đơn với chặng hiện tại | rỗng, không tìm thấy: bỏ lọc |
| Thành viên | Rút về ngân hàng hoặc MoMo, thường hoặc nhanh, OTP, lưu tài khoản | `/withdraw` | lệnh trong lịch sử | chưa đủ mức, thiếu OTP, sai tài khoản |
| Thành viên | tự hủy lệnh đang chờ | `/withdraw` | tiền về lại ví, lệnh ghi "Đã hủy" | quá hạn hoặc Admin đã giữ lệnh: nói lý do |
| Thành viên | Điểm danh, vòng quay, giftcode, đổi quà | `/rewards`, hai mục: "Điểm danh, quay thưởng" và "Mã thưởng, đổi quà" | tiền cộng vào ví | đã điểm danh, hết lượt |
| Thành viên | Nhiệm vụ, hướng dẫn, nhận thưởng, đua top | `/missions` | tiền cộng vào ví | chưa đủ, chờ duyệt |
| Thành viên | Mời bạn, chép/chia sẻ link, QR, danh sách bạn | `/referrals` | link đã chép | rỗng |
| Thành viên | Sản phẩm đã lưu, báo thiếu đơn, hồ sơ, bảo mật, phiên, FaceID, xóa tài khoản | `/saved` `/claim` `/profile` `/delete-account` | đã lưu/đã gửi | lỗi tại chỗ |
| Tất cả | Mã giảm giá, deal, Highlands, hạng thành viên, hướng dẫn, blog, chính sách | `/vouchers` `/deals` `/highlands` `/membership` `/guide` `/blog` ... | | |
| Tất cả | Đổi màu, sáng/tối, tuyết; Cashi AI; thông báo; thêm vào màn hình chính | nút Giao diện, nút Hỗ trợ (chỉ ngoài khu tài khoản, trong tài khoản mở từ menu), chuông, Tất cả | | |
| Admin | Mọi mục cũ; Giữ lệnh trước khi chuyển, số phút khách được hủy, công tắc số liệu thật | `/admin` | | |

| Khách | Lọc sàn, tìm tên không dấu, mở link hoặc voucher, xem số liệu, điều kiện rút và hỏi đáp | / | Xem sàn, chuyển đến đăng ký hoặc mở sàn theo tài khoản | Giải thích khi tìm rỗng hoặc mở lỗi |
| Tất cả | Giới thiệu, cài app, điều khoản, quyền riêng tư, cookie, giao hàng, thanh toán, đổi trả và xóa tài khoản | Chân trang, menu, liên kết cũ | Đọc tài liệu hoặc liên hệ hỗ trợ | Các kênh phụ thuộc cấu hình |
| Admin | Tổng quan, thành viên, nhật ký số dư và click, đơn và đối soát, rút tiền, chiến dịch email, thông báo, quà, voucher, mã thưởng, nhiệm vụ, blog, banner, bot, nhân sự, phân quyền và cài đặt | /admin | Các nhóm và quyền giữ nguyên | Kiểm tra theo vai trò hiện tại |

## Proposed
| Missing | Why someone would miss it | Owner's answer |
|---|---|---|
| Thử bằng link mẫu | Khách chưa sao chép link sẽ cần quay lại sàn | Giữ các chức năng hiện tại |

## Facts that appear twice
| Fact | Worked out from | Shown in |
|---|---|---|
| Mức rút tối thiểu, phí chuyển nhanh, số ngày đối soát | `/api/public/config` | trang chủ, rút tiền, hướng dẫn |
| Kênh hỗ trợ | `support.*` trong `/api/public/config` | chân trang, nút hỗ trợ |
| Số dư | `user.balance` | ví, thanh bên, rút tiền |

Thông báo nổi: trên điện thoại nằm trên thanh dưới, màn hình rộng nằm góc dưới bên phải.
Lớp dùng chung trong `src/index.css`: `soft` (chữ phụ), `leaf` (chữ xanh), `hair` (viền), `divided` (danh sách kẻ dòng), `well`, `spread`, `line-pair`, `field-label`, `panel-title`, `form-part`, `overlay`, `reach` (chỗ chạm 44px trên màn cảm ứng).

## Minh họa
Công cụ imagegen tích hợp. Tệp public/cashback-bag.webp. Câu lệnh tạo ảnh

> A premium bespoke 3D editorial illustration asset for the hero of CashZone, a Vietnamese cashback shopping website. Wide-ish 5:4 composition. Real transparent alpha, isolated objects, absolutely no background. A playful, tactile, chunky emerald green shopping bag floating and tilting slightly clockwise in three-quarter view, showing its darker right side, rounded corners, bright mint highlights, thick tubular mint green curved handles. The front bears a large raised glossy pure white symbol made of two curved chasing arrows in a circle (cashback). A small rich tangerine rounded price tag with white % dangles on the upper right of the bag from a thin orange thread. Three big shiny metallic golden coins with a raised five-point star stamped on the face and ridged edges playfully orbit the bag, one floats at the top right, one left midway, one bottom right in front. A couple of small four-point golden glints. Whimsical sophisticated dimensional design, like a high end designer vinyl toy, Cinema 4D Octane render, soft studio lighting from upper left with gorgeous smooth gradients and ambient occlusion, vivid saturated colors. Tight cohesive composition filling canvas, bag is large and dominant, all elements fully visible with small clear margin around, no cutoffs. No ground, no platform, no text, no letters, no numbers, no watermark, no cards, no GUI, no people.

## Thay đổi vị trí
Ô dán link và minh họa cùng hàng trên máy tính. Bộ lọc, tìm và sàn lên ngay sau phần mở đầu. Khi API không trả thống kê, ba lối tắt dẫn đến hướng dẫn và ưu đãi. Khi API đánh dấu displayOnly, chỉ rõ số liệu minh họa.
Admin dùng menu chung cho máy tính và điện thoại. Ba hàng chờ ở đầu vùng làm việc. Chỉ số chi trả bên cạnh biểu đồ, số liệu truy cập ở dưới. Trợ lý AI chuyển từ nút nổi sang cạnh nút sao lưu. Chuyển các ô chọn ngày tùy chỉnh sang cùng một thành phần, truyền ngày cho API thống kê đã có.
