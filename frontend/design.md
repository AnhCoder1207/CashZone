# CashZone · giao diện mới
Asked for: `/super-designer-renew`, rồi "làm theo đề xuất, thêm luôn 2 chức năng còn thiếu. Giữ nguyên cho anh: Không có, chỉ có số tự tạo".
They come to: người mua hàng online muốn lấy lại một phần tiền. Họ vui khi thấy đơn của mình đi tới đâu và tiền về ví, rồi về ngân hàng.

Tone: khách nghi "có trả thật không" -> rõ ràng, êm, đáng tin; cho thấy đường đi của tiền thay vì hứa (asked: êm dịu hay mạnh mẽ -> làm theo đề xuất A)
Colours: nền trắng, chữ xanh đen, xanh lục của logo cho nút và tiền về, cam chỉ cho điểm cần nhìn (asked: phương án A -> làm theo đề xuất). Hồng đỏ chỉ cho lỗi, xanh dương xám cho thông tin.
Type: Be Vietnam Pro, để trong dự án. Đủ dấu tiếng Việt, cùng chữ với logo. Ba độ đậm 400/600/700.
Pictures: hình vẽ bằng code cho đường đi của đơn, logo sàn có sẵn, video hướng dẫn có sẵn (asked: ảnh chuyển khoản thật -> chưa có, làm theo đề xuất)
Christmas: tắt mặc định, vẫn chọn được trong danh sách chủ đề (asked -> làm theo đề xuất)
Functions agreed: khách tự hủy lệnh rút đang chờ; số liệu thật trên trang chủ (asked -> thêm luôn cả hai)
Homepage numbers: giữ nguyên số tự tạo, số thật bật bằng công tắc trong Admin (said: "Giữ nguyên cho anh Không có, chỉ có số tự tạo")
Taken off (asked -> làm theo đề xuất): popup người mua mẫu, 4,9 sao và 1.280 đánh giá khai với Google, "95%", mức hoàn viết cứng từng sàn, nút Tải App ở các chỗ chính.
Admin: giữ cách sắp xếp, chỉ đổi màu, chữ, nút (asked -> làm theo đề xuất)
Main buttons: Tạo link hoàn tiền (mọi trang), Rút tiền (ví), Báo thiếu đơn (đơn hàng). Còn lại vào danh sách.

What a stranger has to see to believe it, and to want it: ô dán link thử được ngay không cần tài khoản; đơn của mình đi qua từng chặng tới lúc tiền về ngân hàng; điều kiện thật (rút từ bao nhiêu, chờ bao lâu, phí bao nhiêu) đứng ngay dưới ô dán link; không đòi mật khẩu sàn.
The one thing with the best place: ô dán link, rộng, giữa màn đầu, đặt trên đường đi của đơn.
Depth: xa là nền xanh nhạt có ánh sáng từ góc trái trên; giữa là đường đi với bốn vật (gói hàng, phiếu đơn, con dấu, ví tiền) có bóng đổ cùng hướng; gần là ô dán link. Trang chủ rõ, trang làm việc rất nhẹ.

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
| Thành viên | **Mới:** tự hủy lệnh đang chờ | `/withdraw` | tiền về lại ví, lệnh ghi "Đã hủy" | quá hạn hoặc Admin đã giữ lệnh: nói lý do |
| Thành viên | Điểm danh, vòng quay, giftcode, đổi quà | `/rewards`, hai mục: "Điểm danh, quay thưởng" và "Mã thưởng, đổi quà" | tiền cộng vào ví | đã điểm danh, hết lượt |
| Thành viên | Nhiệm vụ, hướng dẫn, nhận thưởng, đua top | `/missions` | tiền cộng vào ví | chưa đủ, chờ duyệt |
| Thành viên | Mời bạn, chép/chia sẻ link, QR, danh sách bạn | `/referrals` | link đã chép | rỗng |
| Thành viên | Sản phẩm đã lưu, báo thiếu đơn, hồ sơ, bảo mật, phiên, FaceID, xóa tài khoản | `/saved` `/claim` `/profile` `/delete-account` | đã lưu/đã gửi | lỗi tại chỗ |
| Tất cả | Mã giảm giá, deal, Highlands, hạng thành viên, hướng dẫn, blog, chính sách | `/vouchers` `/deals` `/highlands` `/membership` `/guide` `/blog` ... | | |
| Tất cả | Đổi màu, sáng/tối, tuyết; Cashi AI; thông báo; thêm vào màn hình chính | nút Giao diện, nút Hỗ trợ (chỉ ngoài khu tài khoản, trong tài khoản mở từ menu), chuông, Tất cả | | |
| Admin | Mọi mục cũ; **mới:** Giữ lệnh trước khi chuyển, số phút khách được hủy, công tắc số liệu thật | `/admin` | | |

## Proposed
| Missing | Why someone would miss it | Owner's answer |
|---|---|---|
| Khách tự hủy lệnh rút đang chờ | gõ sai số tiền hoặc tài khoản phải nhắn Admin | thêm |
| Số liệu thật trên trang chủ | số tự tạo không đúng với dữ liệu | thêm, nhưng giữ số tự tạo đang hiện |

## Facts that appear twice
| Fact | Worked out from | Shown in |
|---|---|---|
| Mức rút tối thiểu, phí chuyển nhanh, số ngày đối soát | `/api/public/config` | trang chủ, rút tiền, hướng dẫn |
| Kênh hỗ trợ | `support.*` trong `/api/public/config` | chân trang, nút hỗ trợ |
| Số dư | `user.balance` | ví, thanh bên, rút tiền |

Thông báo nổi: trên điện thoại nằm trên thanh dưới, màn hình rộng nằm góc dưới bên phải.
Lớp dùng chung trong `src/index.css`: `soft` (chữ phụ), `leaf` (chữ xanh), `hair` (viền), `divided` (danh sách kẻ dòng), `well`, `spread`, `line-pair`, `field-label`, `panel-title`, `form-part`, `overlay`, `reach` (chỗ chạm 44px trên màn cảm ứng).
