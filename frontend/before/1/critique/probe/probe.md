# What http://localhost:5190/ really does

FAIL 58 · LOOK 125

Opened in: Chrome, an app window (WebView, imitated), Safari's engine (WebKit).
Not covered by any of this: a real iPhone (its keyboard, its moving address bar, its speed) and the real app.

## FAIL: fix the cause, then every place like it
| Where | What | Finding |
|---|---|---|
| / desktop | `focus-not-visible` x1 | moving with the Tab key shows nothing on: Link sản phẩm |
| /dashboard desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /orders desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /orders 1024 to 1040px | `no-room-side-by-side` x2 | "Áo thun cotton form rộng uni" and "27/12/2026 Chờ cộng ví Sàn đ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting<br>"Nồi chiên không dầu 6 lít Là" and "25/12/2026 Chờ cộng ví Sàn đ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting |
| /orders 1040px | `no-room-side-by-side` x1 | "Son dưỡng có màu Tóp Tóp Sốp" and "10/12/2026 Không được duyệt ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting |
| /orders 1024 to 1025px | `no-room-side-by-side` x1 | "Kem chống nắng dưỡng ẩm 60ml" and "30/12/2026 Chờ duyệt Sàn đã ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting |
| /orders phone | `too-small-for-a-thumb` x7 | "Kem chống nắng dưỡng ẩm 60ml": 80x18px<br>"Áo thun cotton form rộng unisex màu be, vải dày 250gsm, bảng": 80x42px<br>"Nồi chiên không dầu 6 lít": 80x18px<br>"Bình giữ nhiệt 750ml": 80x18px<br>"Tai nghe không dây": 80x18px<br>"Son dưỡng có màu": 80x18px<br>"Giày chạy bộ nữ": 80x18px |
| /withdraw desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /links desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /claim desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /saved desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /missions desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /rewards desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /referrals desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /membership desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /profile desktop | `control-without-name` x1 | 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label |
| /admin phone | `words-leave-their-box` x4 | "Hôm nay" sticks out by 4px<br>"7 ngày" sticks out by 4px<br>"30 ngày" sticks out by 4px<br>"1 năm" sticks out by 4px |
| /admin 358 to 360px | `touches-the-edge` x1 | 1 năm: no distance to the side of the window, the rest of the page has one. Something overrides the shared page frame |
| /admin phone | `buttons-fall-to-another-line` x1 | 3 buttons on 2 lines: Đồng Bộ AutoBlog, Cào Từ Khóa Mới, Quản lý bài viết: keep the main ones out, the rest in one list (data-tools) (also at 1536px, 1278px, 769px) |
| /admin phone | `button-words-break` x7 | "Đơn chờ duyệt 2": words of a button stay on one line (also at 360px, 358px, 320px)<br>"Đang đối soát 2": words of a button stay on one line (also at 360px, 358px, 320px)<br>"Chờ chuyển tiền 0": words of a button stay on one line (also at 360px, 358px, 320px)<br>"Hôm nay": words of a button stay on one line (also at 360px, 358px, 320px)<br>"7 ngày": words of a button stay on one line (also at 360px, 358px, 320px)<br>"30 ngày": words of a button stay on one line (also at 360px, 358px, 320px)<br>"Toàn thời gian": words of a button stay on one line (also at 360px, 358px, 320px) |
| /admin phone | `short-value-breaks` x3 | "Lượt Xem": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px)<br>"Số Đơn Hàng": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px)<br>"Hoàn Tiền": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px) |
| /admin desktop | `bad-answer` x1 | "Hôm nay": something changes, but outside the screen |
| /admin desktop | `dead-control` x1 | "Hôm nay": nothing happens |
| /admin phone | `too-small-for-a-thumb` x17 | "Hôm nay": 80x40px<br>"Hôm qua": 80x40px<br>"7 ngày qua": 80x40px<br>"Tháng này": 80x40px<br>"Toàn thời gian": 80x40px<br>"Tùy chỉnh": 80x40px<br>"(unnamed g)" (in a drawing): 4x1px<br>"Đồng Bộ AutoBlog": 80x39px (+9 more) |

## LOOK: a person decides
| Where | What | Finding |
|---|---|---|
| / desktop | `uneven` x1 | controls in one row, 48/40px high: Link sản phẩm, Dán: same row, same size (also at 1536px, 1366px, 1280px) |
| / phone | `uneven` x1 | controls in one row, 48/44px high: Link sản phẩm, Dán: same row, same size |
| / 1920px | `uneven` x1 | controls in one row, 52/43px high: Link sản phẩm, Dán: same row, same size |
| / desktop | `silent-control` x1 | reacts without words: "CashZone có cần mật khẩu tài khoản Sộp Pe của tôi không?" · "Mua sắm" |
| / phone | `silent-control` x1 | reacts without words: "Tạo link" |
| / phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| / phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| / phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| / desktop | `chosen-before-you` x1 | already set when the page opens: Tất cả |
| /deals desktop | `page-jumps-while-loading` x1 | layout shift 0.21 (0.1 is the limit): give pictures and late parts their size beforehand |
| /deals desktop | `uneven` x1 | controls in one row, 44/40px high: Bộ lọc, Tải lại danh sách deal: same row, same size (also at 1536px, 1366px, 1280px) |
| /deals 1920px | `uneven` x1 | controls in one row, 48/43px high: Bộ lọc, Tải lại danh sách deal: same row, same size |
| /deals desktop | `silent-control` x1 | reacts without words: "Tải lại danh sách deal" · "Mở hỗ trợ" · "Việc khác với [ƯU ĐÃI] Nước Xả Vải DOWNY Tinh Dầu Thiên Nhiê" · "Mua" |
| /deals phone | `silent-control` x1 | reacts without words: "Bộ lọc" · "Tải lại danh sách deal" |
| /deals phone | `missing-on-phone` x1 | 2 text(s) exist on desktop only: Hướng dẫn · Đăng nhập |
| /deals phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /deals phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /vouchers desktop | `silent-control` x1 | reacts without words: "Tải lại danh sách mã" · "Toàn sàn (3)" |
| /vouchers phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /vouchers phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /vouchers phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /vouchers desktop | `chosen-before-you` x1 | already set when the page opens: Còn lượt (3) |
| /highlands desktop | `page-jumps-while-loading` x1 | layout shift 0.19 (0.1 is the limit): give pictures and late parts their size beforehand |
| /highlands desktop | `silent-control` x1 | reacts without words: "Trà và Freeze" · "Xem điều kiện" |
| /highlands phone | `silent-control` x1 | reacts without words: "Bánh và combo" · "Xem điều kiện" |
| /highlands phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /highlands phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /highlands phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /highlands desktop | `chosen-before-you` x1 | already set when the page opens: Tất cả |
| /guide desktop | `page-jumps-while-loading` x1 | layout shift 0.18 (0.1 is the limit): give pictures and late parts their size beforehand |
| /guide desktop | `uneven` x1 | controls in one row, 48/40px high: Link sản phẩm, Dán: same row, same size (also at 1536px, 1366px, 1280px) |
| /guide phone | `uneven` x1 | controls in one row, 48/44px high: Link sản phẩm, Dán: same row, same size |
| /guide 1920px | `uneven` x1 | controls in one row, 52/43px high: Link sản phẩm, Dán: same row, same size |
| /guide phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /guide phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /guide phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /guide desktop | `chosen-before-you` x1 | already set when the page opens: Sộp Pe |
| /blog desktop | `silent-control` x1 | reacts without words: "Mở hỗ trợ" |
| /blog phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /blog phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /blog phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /about desktop | `page-jumps-while-loading` x1 | layout shift 0.17 (0.1 is the limit): give pictures and late parts their size beforehand |
| /about desktop | `silent-control` x1 | reacts without words: "Mở hỗ trợ" |
| /about phone | `missing-on-phone` x1 | 3 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập |
| /about phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /about phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /login desktop | `silent-control` x1 | reacts without words: "Hiện mật khẩu" · "Mở hỗ trợ" |
| /login phone | `silent-control` x1 | reacts without words: "Hiện mật khẩu" |
| /login phone | `missing-on-phone` x1 | 10 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Shop xác nhận đơn · Bạn theo dõi từng bước · Tiền về ví · Rút về ngân hàng hoặc MoMo |
| /login phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /login phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'getItem') |
| /register desktop | `silent-control` x1 | reacts without words: "Hiện mật khẩu" · "chính sách bảo mật" |
| /register phone | `silent-control` x1 | reacts without words: "Hiện mật khẩu" |
| /register phone | `missing-on-phone` x1 | 11 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Kết quả của 1 + 8 · Shop xác nhận đơn · Bạn theo dõi từng bước · Tiền về ví · Rút về ngân hàng hoặc MoMo |
| /register phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /register phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /forgot-password desktop | `silent-control` x1 | reacts without words: "Mở hỗ trợ" |
| /forgot-password phone | `missing-on-phone` x1 | 11 text(s) exist on desktop only: Hướng dẫn · Xem thêm · Đăng nhập · Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Shop xác nhận đơn · Bạn theo dõi từng bước · Tiền về ví · Rút về ngân hàng hoặc MoMo |
| /forgot-password phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window · mailto: links |
| /forgot-password phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'removeItem') |
| /dashboard desktop | `uneven` x1 | controls in one row, 48/40px high: Link sản phẩm, Dán: same row, same size (also at 1536px, 1366px, 1280px) |
| /dashboard phone | `uneven` x1 | controls in one row, 48/44px high: Link sản phẩm, Dán: same row, same size |
| /dashboard 1920px | `uneven` x1 | controls in one row, 52/43px high: Link sản phẩm, Dán: same row, same size |
| /dashboard desktop | `silent-control` x1 | reacts without words: "Tạo link hoàn tiền" · "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /dashboard phone | `missing-on-phone` x1 | 16 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh · Mời bạn bè |
| /dashboard phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /orders desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Nhận thưởng" · "Chờ duyệt 3" |
| /orders phone | `silent-control` x1 | reacts without words: "Đã cộng ví 3" |
| /orders phone | `missing-on-phone` x1 | 18 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /orders phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window |
| /orders phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /withdraw desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /withdraw phone | `silent-control` x1 | reacts without words: "20.000đ" |
| /withdraw phone | `missing-on-phone` x1 | 16 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh · Mời bạn bè |
| /withdraw phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /links desktop | `uneven` x1 | controls in one row, 48/40px high: Link sản phẩm, Dán: same row, same size (also at 1536px, 1366px, 1280px) |
| /links phone | `uneven` x1 | controls in one row, 48/44px high: Link sản phẩm, Dán: same row, same size |
| /links 1920px | `uneven` x1 | controls in one row, 52/43px high: Link sản phẩm, Dán: same row, same size |
| /links desktop | `silent-control` x1 | reacts without words: "Tạo link hoàn tiền" · "Hoàn tiền" · "Việc khác với link này" · "Nhận thưởng" |
| /links phone | `silent-control` x1 | reacts without words: "Tạo link" |
| /links phone | `missing-on-phone` x1 | 16 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh · Mời bạn bè |
| /links phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window |
| /links phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /claim desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" · "Trợ giúp" |
| /claim phone | `missing-on-phone` x1 | 20 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /claim phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /claim desktop | `chosen-before-you` x1 | already set when the page opens: Sộp Pe |
| /saved desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /saved phone | `missing-on-phone` x1 | 15 text(s) exist on desktop only: Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Nhận thưởng · Điểm danh · Mời bạn bè · Hạng thành viên |
| /saved phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /missions desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Đang làm" · "Nhận thưởng" · "Đã nhận" |
| /missions phone | `missing-on-phone` x1 | 17 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /missions phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /missions desktop | `chosen-before-you` x1 | already set when the page opens: Tất cả |
| /rewards desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /rewards phone | `missing-on-phone` x1 | 17 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /rewards phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /referrals desktop | `page-jumps-while-loading` x1 | layout shift 0.15 (0.1 is the limit): give pictures and late parts their size beforehand |
| /referrals desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Bình luận" · "Nhận thưởng" · "Bài đăng" |
| /referrals phone | `silent-control` x1 | reacts without words: "Chú thích video" · "Nhóm công ty" |
| /referrals phone | `missing-on-phone` x1 | 16 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /referrals phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /referrals desktop | `chosen-before-you` x1 | already set when the page opens: Nhắn bạn thân · Link mời của bạn = http://localhost:5190/re · Nội dung lời mời = Bạn hay mua Sộp Pe với T |
| /membership desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /membership phone | `missing-on-phone` x1 | 16 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /membership phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /profile desktop | `uneven` x1 | controls in one row, 80/68px high: Đổi ảnh đại diện, Hạng Chuyên Gia còn 1.457.400đ: same row, same size (also at 1536px, 1366px, 1280px) |
| /profile 1920px | `uneven` x1 | controls in one row, 87/74px high: Đổi ảnh đại diện, Hạng Chuyên Gia còn 1.457.400đ: same row, same size |
| /profile desktop | `silent-control` x1 | reacts without words: "Hoàn tiền" · "Ưu đãi" · "Nhận thưởng" |
| /profile phone | `missing-on-phone` x1 | 15 text(s) exist on desktop only: Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Rút tiền · Link đã tạo · Ưu đãi · Mã giảm giá · Deal giá thấp · Voucher Highlands · Sản phẩm đã lưu · Nhận thưởng · Điểm danh |
| /profile phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /profile desktop | `chosen-before-you` x1 | already set when the page opens: Họ và tên = Nguyễn Minh Anh · Số điện thoại = 0901234567 · Số tài khoản = 0123456789 · Tên chủ tài khoảnViết không dấu, đúng như trên thẻ. = NGUYEN MINH ANH |
| /admin phone | `uneven` x1 | controls in one row, 71/44px high: Khách hủy lệnh rút Lệnh #7 (50, Đóng thông báo: same row, same size |
| /admin 320px | `uneven` x1 | controls in one row, 52/52/50/72px high: Hôm nay, 7 ngày, 30 ngày, Toàn thời gian: same row, same size |
| /admin phone | `covered-control` x5 | "(unnamed g)" (in a drawing): something lies on top of its centre<br>"(unnamed g)" (in a drawing): something lies on top of its centre<br>"(unnamed g)" (in a drawing): something lies on top of its centre<br>"2026-12-252026-12-272026-12-31020k40k60k80k" (in a drawing): something lies on top of its centre<br>"Trợ Lý Admin Ops AI": something lies on top of its centre |
| /admin desktop | `silent-control` x1 | reacts without words: "Đóng thông báo" · "Nhật ký" · "Doanh thu chưa ghi nhận (VNĐ) Doanh thu hoa hồng Sộp Pe (VNĐ" · "Hôm nay" · "Cách nhận hoàn tiền Sộp Pe 3 bước" · "Xem tất cả" |
| /admin phone | `silent-control` x1 | reacts without words: "(unnamed g)" (in a drawing) · "2026-12-252026-12-272026-12-31020k40k60k80k" (in a drawing) · "Đóng thông báo" |
| /admin phone | `missing-on-phone` x1 | 20 text(s) exist on desktop only: Về trang khách · Quản lý thành viên · Nhật ký · Biến động số dư · Lịch sử click · Quản lý đơn hàng · Đơn hàng hoàn tiền · Đối soát tự động · Quản lý rút tiền · Email và chiến dịch · Gửi thông báo · Quản lý quà tặng |
| /admin phone inside an app | `ask-the-app` x1 | works only if the app allows it, so try it in the real app: links that open a new window |
| /admin phone inside an app | `needs-storage` x1 | with storage switched off the page reports: Cannot read properties of null (reading 'setItem') |
| /admin desktop and phone | `not-pressed` x1 | time ran out before 9 control(s): Trợ Lý Admin Ops AI · Đang đối soát 2 · Quản lý thành viên · Lịch sử click · CashZone, về ví của tôi · Về trang khách · Giao diện · 7 · Sao lưu ngay. Run this route alone |

## Pressed, and what the page answered
Read this next to every promise on the page. Does the page do what it says, and did it decide anything for the visitor?

### / (desktop 24 of 62 controls, phone 10 of 59)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | reacts |
| Trang chủ | reacts |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to /login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to /register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Link sản phẩm | reacts |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Đọc chính sách thanh toán | goes to /payment-policy. Chính sách bảo mật · Chính sách cookie · Vận chuyển và giao nhận · Bảo hành và đổi trả · Chính sách thanh toán · Cập nhật ngày |
| Tất cả | reacts |
| Tìm tên sàn | Chưa có sàn này trong danh sách. Bạn cứ dán link vào ô phía trên, Cash |
| Sộp Pe Dán link sản phẩm | reacts |
| Mã giảm giá Lấy mã trước, dán link sau. Dùng mã của sàn vẫn  | goes to /vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:50:38 · Đang định mua món nào? |
| Telegram | goes to t.me |
| CashZone có cần mật khẩu tài khoản Sộp Pe của tôi không? | reacts without words |
| Dán link sản phẩm | reacts |
| Cách nhận hoàn tiền | goes to /guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Màn hình chính · 1 · . · Sao chép link |
| Telegram | goes to t.me |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Mã giảm giá | goes to /vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:50:31 · Đang định mua món nào? |
| Mua sắm | reacts without words |
| Tóp Tóp Sốp Dán link sản phẩm | reacts |
| Deal giá thấp Món đang giảm sâu theo khung giờ, lọc theo giá | goes to /deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:50:29 · Bộ lọc · Yêu thích · Đã ẩn |

### /deals (desktop 24 of 155 controls, phone 10 of 152)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Tìm tên món | Không có món nào khớp · Bớt một điều kiện lọc hoặc thử từ khác. · Bỏ hết điều kiện lọc |
| Sắp xếpMới cập nhậtGiảm nhiều nhấtGiá từ thấpGiá từ caoTheo  | 6.060đ · 89 · 55.700đ · Máy đo nhiệt độ nước Nhiệt kế nước tắm LED dễ dàng lắp đặt và sử dụng  · 382.500đ · 75 |
| Bộ lọc | Chỉ xem giá · 1.000đ · 9.000đ · 29.000đ · Bỏ bớt giá · Bỏ 1.000đ |
| Tải lại danh sách deal | reacts without words |
| Tất cả | reacts |
| Mở Thức ăn hạt giảm nôn trớ - hỗ trợ ăn ngon cho mèo mọi lứa | Nhận hoàn tiền cho món này? · Đăng nhập trước khi mua thì đơn này được ghi vào ví của bạn. Mua trước · Mở không hoàn tiền |
| Việc khác với Thức ăn hạt giảm nôn trớ - hỗ trợ ăn ngon cho  | Thêm vào yêu thích · Ẩn món này · Chỉ xem shop này |
| Mua | Nhận hoàn tiền cho món này? · Đăng nhập trước khi mua thì đơn này được ghi vào ví của bạn. Mua trước · Mở không hoàn tiền |
| Xem thêm 40 món | 275.213đ · 407.000đ · 3 / 9 / 12H Hẹn Giờ Full Spectrum Lấp Đầy Đèn LED Cây Trồng Đèn Cho Câ · 02:00, 31/12 · đã bán 0/207 · 12.957.580đ · 13.900.000đ |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · Đang định mua món nào? · Dán link |
| Yêu thích | Chưa có món yêu thích nào · Mở dấu ba chấm trên ảnh món hàng rồi chọn Thêm vào yêu thích. |
| Mở [ƯU ĐÃI] Nước Xả Vải DOWNY Tinh Dầu Thiên Nhiên/ Nước Hoa | Nhận hoàn tiền cho món này? · Đăng nhập trước khi mua thì đơn này được ghi vào ví của bạn. Mua trước · Mở không hoàn tiền |
| Việc khác với [ƯU ĐÃI] Nước Xả Vải DOWNY Tinh Dầu Thiên Nhiê | reacts without words |
| Mua | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · Đang định mua món nào? · Dán link |

### /vouchers (desktop 24 of 45 controls, phone 11 of 42)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Đang định mua món nào? | Chọn món này |
| Dán link | Chưa có gì để dán. |
| Còn lượt (3) | reacts |
| Tìm theo mã hoặc tên shop | Không có mã nào khớp · Thử tên shop hoặc vài chữ đầu của mã. |
| Tải lại danh sách mã | reacts without words |
| Chép mã THUDAI và mở Sộp Pe | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://shopee.vn/ · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Kho mã toàn sàn Lưu mã trước các khung 0h, 9h, 12h, 15h, 20h | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://shopee.vn/m/ma-giam-gia · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Vì sao mã báo không dùng được? | Sàn giới hạn lượt theo khung giờ, theo tài khoản và theo loại hàng. Th |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Tóp Tóp Sốp · Là Zá Đà · Tiki · CellphoneS |
| Telegram | goes to t.me |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Mã giảm giá | reacts |
| Toàn sàn (3) | reacts without words |
| Chép mã THUMA20 và mở Sộp Pe | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://shopee.vn/ · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Miễn phí vận chuyển Mã giảm phí giao hàng của Sộp Pe | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://shopee.vn/m/mien-phi-van-chuyen · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Dùng mã rồi có mất tiền hoàn không? | Không. Tiền hoàn vẫn được ghi, tính trên số tiền bạn trả sau khi trừ m |
| Mã giảm giá | reacts |
| Zalo | goes to zalo.me |

### /highlands (desktop 24 of 60 controls, phone 11 of 57)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Tất cả | reacts |
| Tìm tên đồ uống | Không có voucher nào khớp · Thử tên khác hoặc chọn mục Tất cả. |
| Xem điều kiện | Điều kiện dùng · Giảm 5% cho đơn hàng mua từ 5 –10 hộp Bánh Trung Thu · Sản phẩm áp dụng: hộp Bánh Trung Thu Highlands · Áp dụng khi khách hàng mua từ 5- 10 hộp Bánh Trung Thu trên cùng 01 ho · Áp dụng tại tất cả các cửa hàng Highlands Coffee trên toàn quốc, ngoại |
| Lấy mã | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://go.isclix.com/deep_link/5873068354112377014/670920367487980318 · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:50:01 · Đang định mua món nào? |
| Trà và Freeze | reacts without words |
| Xem điều kiện | reacts without words |
| Lấy mã | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://go.isclix.com/deep_link/5873068354112377014/670920367487980318 · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:58 · Đang định mua món nào? |
| Zalo | goes to zalo.me |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:56 · Bộ lọc · Yêu thích · Đã ẩn |
| Cà phê và Phin | goes to www.google-analytics.com · goes to id.zalo.me |
| Xem điều kiện | reacts without words |
| Lấy mã | goes to chrome-error://chromewebdata/. This site can’t be reached · The webpage at · https://go.isclix.com/deep_link/5873068354112377014/670920367487980318 · might be temporarily down or it may have moved permanently to a new we · ERR_FAILED |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:53 · Bộ lọc · Yêu thích · Đã ẩn |

### /guide (desktop 24 of 45 controls, phone 12 of 42)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. · Đơn được ghi nhận · Đơn hiện trong tài khoản, thường trong vòng 24 giờ, kèm số tiền tạm tí |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. · Đơn được ghi nhận · Đơn hiện trong tài khoản, thường trong vòng 24 giờ, kèm số tiền tạm tí |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Sộp Pe | goes to ?platform=shopee. goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| Link sản phẩm | goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Mua xong bao lâu thì thấy đơn? | Sàn thường gửi dữ liệu về sau 15 đến 60 phút kể từ lúc bạn thanh toán  |
| Cách nhận hoàn tiền | goes to jnn-pa.googleapis.com |
| Telegram | goes to jnn-pa.googleapis.com · goes to t.me · goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |
| Mở hỗ trợ | goes to jnn-pa.googleapis.com |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:56 · Đang định mua món nào? |
| Tóp Tóp Sốp | goes to ?platform=tiktok. Mua Tóp Tóp Sốp để được hoàn tiền · Bấm mở sàn từ CashZone, chọn Mua ngay và thanh toán luôn trong lần mở  |
| Có mất mã giảm giá của sàn không? | Không. Bạn vẫn áp mã giảm giá và miễn phí vận chuyển như thường, tiền  |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:54 · Đang định mua món nào? |
| Zalo | goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com · goes to zalo.me · goes to jnn-pa.googleapis.com |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:52 · Bộ lọc · Tất cả · Yêu thích |
| Là Zá Đà | goes to ?platform=lazada. Mua Là Zá Đà để được hoàn tiền · Mở sàn qua link vừa tạo và thanh toán trong vòng 30 phút. · Tạo link mới cho mỗi món hàng. · Mua ngay trong lần mở từ CashZone. · Thoát ứng dụng giữa chừng rồi mở lại từ biểu tượng. · Bấm quảng cáo khác trong lúc đặt hàng. |
| Khi nào rút được tiền? | Sau khi bạn nhận hàng và hết thời gian đối soát, khoảng 7 ngày. Trước  |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:48 · Bộ lọc · Tất cả · Yêu thích |
| Facebook | goes to fb.com · goes to jnn-pa.googleapis.com · goes to jnn-pa.googleapis.com |

### /blog (desktop 24 of 33 controls, phone 10 of 30)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Tìm bài viết | Không có bài nào khớp · Bạn thử từ khác, hoặc chọn chủ đề khác. |
| Chủ đề | goes to ?category=M%E1%BA%B9o+S%C4%83n+Sale+%26+Voucher.  |
| Cách nhận hoàn tiền Sộp Pe 3 bước Lấy link an_redir và nhận  | goes to /cach-nhan-hoan-tien-shopee. / · Mẹo Săn Sale & Voucher · CashZone Team · , · , đọc khoảng · 2 |
| Mẹo giữ trọn tiền hoàn khi mua hàng Bài mẫu để xem giao diện | goes to /bai-3. / · Mẹo Săn Sale & Voucher · CashZone Team · , · , đọc khoảng · 2 |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:58 · Đang định mua món nào? |
| Sắp xếp | goes to ?sort=latest.  |
| Đọc bảng trạng thái đơn trong 1 phút Bài mẫu để xem giao diệ | goes to /bai-8. / · Mẹo Săn Sale & Voucher · CashZone Team · , · , đọc khoảng · 2 |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:56 · Đang định mua món nào? |
| Zalo | goes to zalo.me |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:54 · Bộ lọc · Tất cả · Yêu thích |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:53 · Bộ lọc · Tất cả · Yêu thích |
| Facebook | goes to fb.com |
| Hướng dẫn | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Bot tạo link trên Telegram | goes to t.me · goes to www.facebook.com |
| hotro@cashzone.vn | hands over to the mailto app |

### /about (desktop 20 of 29 controls, phone 10 of 26)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Email hoặc số điện thoại · Mật khẩu |
| Tạo tài khoản | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Tạo tài khoản miễn phí | goes to http://localhost:5190/register. Dán link món hàng · Thấy ngay số tiền hoàn · Mua như bình thường · Trên chính shop đó · Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại |
| Xem hướng dẫn | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Tóp Tóp Sốp · Là Zá Đà · Tiki · CellphoneS |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Tóp Tóp Sốp · Là Zá Đà · Tiki · CellphoneS |
| Telegram | goes to t.me |
| Mở hỗ trợ | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:25 · Đang định mua món nào? |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:24 · Đang định mua món nào? |
| Zalo | goes to zalo.me |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:23 · Bộ lọc · Tất cả · Yêu thích |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:22 · Bộ lọc · Tất cả · Yêu thích |
| Facebook | goes to id.zalo.me · goes to fb.com |
| Hướng dẫn | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Tóp Tóp Sốp · Là Zá Đà · Tiki · CellphoneS |
| Bot tạo link trên Telegram | goes to t.me · goes to www.facebook.com |
| hotro@cashzone.vn | hands over to the mailto app |

### /login (desktop 24 of 33 controls, phone 10 of 30)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | reacts |
| Tạo tài khoản | goes to http://localhost:5190/register. Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Email · Số điện thoại · Ít nhất 6 ký tự. · Thêm tên và mã người mời |
| Email hoặc số điện thoại | reacts |
| Quên mật khẩu? | goes to http://localhost:5190/forgot-password. Quên mật khẩu · Nhập email đã đăng ký. Link đặt lại mật khẩu trong thư dùng được 1 giờ · Email · Gửi thư đặt lại · Đăng ký bằng số điện thoại? Nhắn hỗ trợ để được xác minh và cấp lại. · Quay lại đăng nhập |
| Mật khẩu | reacts |
| Hiện mật khẩu | reacts without words |
| Đăng nhập | Nhập email hoặc số điện thoại. · Nhập mật khẩu. |
| Tạo tài khoản | goes to http://localhost:5190/register. Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Email · Số điện thoại · Ít nhất 6 ký tự. · Thêm tên và mã người mời |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:21 · Đang định mua món nào? |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:20 · Đang định mua món nào? |
| Zalo | goes to zalo.me |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:18 · Bộ lọc · Tất cả · Yêu thích |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:49:18 · Bộ lọc · Tất cả · Yêu thích |
| Facebook | goes to fb.com |
| Hướng dẫn | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Bot tạo link trên Telegram | goes to t.me · goes to www.facebook.com |
| hotro@cashzone.vn | hands over to the mailto app |

### /register (desktop 24 of 40 controls, phone 12 of 37)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Email hoặc số điện thoại · Quên mật khẩu? · Chưa có tài khoản? |
| Tạo tài khoản | reacts |
| Số điện thoại | reacts |
| Số điện thoại | reacts |
| Mật khẩu | reacts |
| Hiện mật khẩu | reacts without words |
| Thêm tên và mã người mời | Họ và tên · Không bắt buộc. Nên trùng tên tài khoản ngân hàng. · Mã hoặc số điện thoại người mời · Không bắt buộc. |
| Kết quả của 1 + 8Đổi câu khác | reacts |
| Đổi câu khác | Kết quả của 6 + 8 |
| Tôi đồng ý với điều khoản và chính sách bảo mật | reacts |
| điều khoản | goes to http://localhost:5190/terms. Chính sách bảo mật · Chính sách cookie · Vận chuyển và giao nhận · Bảo hành và đổi trả · Cập nhật ngày · 16/07/2026 |
| Tạo tài khoản | Nhập số di động Việt Nam, ví dụ 0912345678. · Mật khẩu cần ít nhất 6 ký tự. · Nhập kết quả phép tính. · Bạn cần đồng ý để tạo tài khoản. |
| Đăng nhập | goes to http://localhost:5190/login. Email hoặc số điện thoại · Quên mật khẩu? · Chưa có tài khoản? |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | Hỏi Cashi · Nhắn người hỗ trợ · Chào bạn, mình là Cashi. Dán link món hàng để xem tiền hoàn, hoặc hỏi  · Kiểm tra số dư và đơn hàng của tôi · Làm sao để không mất đơn hoàn tiền? · Mã giảm giá hôm nay |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:11 · Đang định mua món nào? |
| Email | Thư xác minh sẽ gửi tới địa chỉ này. · Ít nhất 8 ký tự. |
| chính sách bảo mật | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:49:08 · Đang định mua món nào? |

### /forgot-password (desktop 21 of 30 controls, phone 10 of 27)
| Pressed | Answer |
|---|---|
| CashZone, trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Trang chủ | goes to http://localhost:5190/. Dán link trước khi mua, nhận lại một phần tiền · Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda. Chưa cần tài khoản · Dán · Xem tiền hoàn · Bạn mua hàng · Mở sàn từ link CashZone rồi đặt món. Giá và mã giảm giữ nguyên. |
| Xem thêm | Điểm danh nhận thưởng · Nhiệm vụ · Hạng thành viên |
| Giao diện | Dùng nền tối · Chọn màu |
| Đăng nhập | goes to http://localhost:5190/login. Email hoặc số điện thoại · Mật khẩu · Quên mật khẩu? · Chưa có tài khoản? |
| Tạo tài khoản | goes to http://localhost:5190/register. Miễn phí. Tiền hoàn được ghi vào tài khoản này. · Số điện thoại · Số điện thoại · Mật khẩu · Ít nhất 6 ký tự. · Thêm tên và mã người mời |
| Email | reacts |
| Gửi thư đặt lại | Nhập email bạn dùng để đăng ký. |
| Quay lại đăng nhập | goes to http://localhost:5190/login. Email hoặc số điện thoại · Mật khẩu · Quên mật khẩu? · Chưa có tài khoản? |
| Cách nhận hoàn tiền | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Telegram | goes to t.me |
| Mở hỗ trợ | reacts without words |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:48:53 · Đang định mua món nào? |
| Mã giảm giá | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:48:52 · Đang định mua món nào? |
| Zalo | goes to zalo.me |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:48:51 · Bộ lọc · Tất cả · Yêu thích |
| Deal giá thấp | goes to http://localhost:5190/deals. Món đang giảm theo khung giờ trên Sộp Pe. Đăng nhập rồi bấm Mua thì đơ · Khung 15:00, còn · 01:48:50 · Bộ lọc · Tất cả · Yêu thích |
| Facebook | goes to fb.com |
| Hướng dẫn | goes to http://localhost:5190/guide. Mua Sộp Pe để được hoàn tiền · Chỉ thêm một việc so với mọi khi: dán link vào CashZone trước khi đặt  · Sộp Pe · Tóp Tóp Sốp · Là Zá Đà · Tiki |
| Bot tạo link trên Telegram | goes to t.me · goes to www.facebook.com |
| hotro@cashzone.vn | hands over to the mailto app |

### /dashboard (desktop 24 of 35 controls, phone 13 of 22)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | reacts |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | reacts without words |
| Hoàn tiền | reacts without words |
| Tổng quan ví | reacts |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Xem 7 đơn | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Link sản phẩm | reacts |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Biến động 10 | reacts |
| Đổi quà | goes to http://localhost:5190/rewards. Điểm danh và quà · Mỗi ngày một lần, tiền vào ví ngay. · Điểm danh, quay thưởng · Mã thưởng, đổi quà · Ngày 1 · Ngày 2 |
| Chép mã | Đã chép |
| Lấy link mời | goes to http://localhost:5190/referrals. Bạn của bạn nhận tiền hoàn, bạn nhận thêm 20% trên số đó, đơn nào cũng · Link mời của bạn · Chép link mời · Chia sẻ · Hoặc đọc mã · Đưa máy cho bạn quét |
| Nhiệm vụ có thưởng | goes to http://localhost:5190/missions. Làm xong thì bấm nhận, tiền cộng vào ví. Thưởng mời bạn được duyệt tay · Xếp hạng tháng · Tất cả · Đang làm · Chờ duyệt · Đã nhận |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Lệnh rút 2 | Ví MoMo 0901234567 · Lệnh · · · 07:09, 30/12/2026 · Không chuyển · 100.000đ |
| Mã giảm giá đang phát | goes to http://localhost:5190/vouchers. Dùng chung với hoàn tiền: áp mã khi thanh toán, tiền hoàn tính trên số · Sàn thêm lượt lúc · 15:00 · , còn · 01:48:41 · Đang định mua món nào? |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Link gần đây 7 | Kem chống nắng dưỡng ẩm 60ml · 29/12/2026 · Mở để mua · Áo thun cotton form rộng unisex màu be, vải dày 250gsm, bảng size từ S · 26/12/2026 · Mở để mua |

### /orders (desktop 24 of 44 controls, phone 15 of 31)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Tìm đơn thiếu | goes to http://localhost:5190/claim. Hướng dẫn · Bot Telegram · Mẹo mua sắm · Đơn mới mua thường cần vài giờ, chậm nhất khoảng một ngày mới hiện. Qu · Bạn mua ở đâu? · Mã đơn hàng |
| Tất cả 7 | reacts |
| Tên món hoặc mã đơn | Không có đơn nào khớp · Thử đổi từ khóa, khoảng ngày hoặc trạng thái. · Bỏ mọi bộ lọc |
| Nơi mua | 4 |
| Mọi lúc | Chọn khoảng thời gian · Hôm nay · Hôm qua · 7 ngày gần đây · 30 ngày gần đây · Tuần này |
| Kem chống nắng dưỡng ẩm 60ml | goes to shopee.vn |
| Chép mã đơn 2612100000 | Đã chép mã đơn |
| Đơn hàng | goes to www.google.com · goes to ad.doubleclick.net |
| Ưu đãi | goes to shopee.vn · goes to shopee.vn · goes to shopee.vn · goes to shopee.vn · goes to shopee.vn · goes to shopee.vn |
| Chờ lên đơn | Không có đơn nào khớp · Thử đổi từ khóa, khoảng ngày hoặc trạng thái. · Bỏ mọi bộ lọc |
| Áo thun cotton form rộng unisex màu be, vải dày 250gsm, bảng | goes to shopee.vn · goes to shopee.vn · goes to tiktok.vn |
| Chép mã đơn 2612107919 | Đã chép mã đơn |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Chờ duyệt 3 | reacts without words |
| Nồi chiên không dầu 6 lít | goes to shopee.vn · goes to shopee.vn · goes to lazada.vn · goes to shopee.vn · goes to shopee.vn |
| Chép mã đơn 2612115838 | Đã chép mã đơn |

### /withdraw (desktop 22 of 31 controls, phone 12 of 18)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên · Số điện thoại |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Rút bao nhiêu? | 123.456.789đ · 123.456.789đ |
| 20.000đ | 339.900đ |
| Tài khoản ngân hàngĐã lưu tài khoản đuôi 6789 | Vietcombank · 0123456789 · NGUYEN MINH ANH · Đổi |
| Mã xác nhận | reacts |
| Gửi mã | Gửi lại sau 60s · Đã gửi mã, bạn mở email nhé |
| Gửi lệnh rút | Nhập số tiền bạn muốn rút. · Chọn nơi nhận tiền. · Bấm Gửi mã, rồi nhập 6 số trong email. |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| 100.000đ | 259.900đ |
| Ví MoMo0901234567 | Số điện thoại MoMo |
| Rút tiền | reacts |
| Nhận thưởng | reacts without words |
| 200.000đ | 159.900đ |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |
| Tất cả, 359.000đ | 900đ |

### /links (desktop 24 of 40 controls, phone 12 of 27)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | reacts without words |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Link sản phẩm | reacts |
| Dán | Chưa có gì để dán. Bạn sao chép link sản phẩm trên sàn trước nhé. |
| Xem tiền hoàn | Dán link món hàng bạn muốn mua vào ô này. |
| Tìm theo tên món | Không có link nào khớp · Thử một từ ngắn hơn trong tên món. |
| Mở để mua | goes to shopee.vn |
| Việc khác với link này | reacts without words |
| Xem sản phẩm đã lưu | goes to http://localhost:5190/saved. Món bạn để dành mua sau, link hoàn tiền đã sẵn. · Chưa lưu món nào · Khi tạo link hoàn tiền, bấm Lưu để giữ món đó lại đây. |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | goes to shopee.vn · goes to shopee.vn · goes to shopee.vn · goes to shopee.vn · goes to df.infra.sz.shopee.vn |
| Mở để mua | goes to shopee.vn · goes to shopee.vn · goes to tiktok.vn · goes to shopee.vn · goes to shopee.vn |
| Việc khác với link này | reacts without words |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Mở để mua | goes to lazada.vn · goes to shopee.vn · goes to shopee.vn |
| Việc khác với link này | goes to shopee.vn · goes to shopee.vn |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |
| Mở để mua | goes to shopee.vn · goes to umlazada.alibaba.com |

### /claim (desktop 17 of 30 controls, phone 12 of 13)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Sộp Pe | reacts |
| Mã đơn hàngNằm trong phần Đơn mua, chi tiết đơn của Sộp Pe. | reacts |
| Gửi mã đơn | Mã đơn có ít nhất 4 ký tự. Bạn chép mã trong chi tiết đơn trên sàn nhé |
| Mã theo dõi, khi hỗ trợ hỏi tới | U2_DEMO2026 · Chép mã · Sộp Pe: Sub ID = U2_DEMO2026. TikTok AccessTrade: utm_source = demo@yo |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ · Dự kiến nếu lên đơn |
| Ưu đãi | reacts without words |
| Tóp Tóp Sốp | Nằm trong phần Đơn mua, chi tiết đơn của Tóp Tóp Sốp. |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Trợ giúp | reacts without words |

### /saved (desktop 13 of 22 controls, phone 9 of 9)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |

### /missions (desktop 24 of 35 controls, phone 12 of 22)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Nhiệm vụ | reacts |
| Tất cả | reacts |
| Tìm món để lưu | goes to http://localhost:5190/links. Mỗi link gắn với tài khoản của bạn. Đổi món khác thì tạo link mới để đ · Dán · Xem tiền hoàn · 7 link · Kem chống nắng dưỡng ẩm 60ml · Sộp Pe · 389.000đ · đã mở 3 lần · 29/12/2026 |
| Xem cách thêm | Thêm vào màn hình chính · iPhone · Android · 1 · Mở trang này bằng Safari. · Bấm nút Chia sẻ (hình vuông có mũi tên lên). |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Xếp hạng tháng | goes to ?tab=xep-hang. Tháng · 12/2026 · . · Ba người đứng đầu mỗi bảng nhận thưởng vào ví khi hết tháng. · Nhận hoàn nhiều nhất · Tổng tiền hoàn từ đơn trong tháng |
| Đang làm | reacts without words |
| Lấy link mời | goes to http://localhost:5190/referrals. Bạn của bạn nhận tiền hoàn, bạn nhận thêm 20% trên số đó, đơn nào cũng · Link mời của bạn · Chép link mời · Chia sẻ · Hoặc đọc mã · DEMO2026 |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 200.000đ · Tất cả, |
| Nhận thưởng | reacts without words |
| Chờ duyệt | Không có thưởng nào chờ duyệt · Chọn mục Tất cả để xem mọi nhiệm vụ. |
| Nối Telegram | goes to http://localhost:5190/guide?tab=telegram. Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm · Tạo link hoàn tiền ngay trong Telegram · Gửi link món hàng cho bot, nhận lại link hoàn tiền gắn với ví của bạn. |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |
| Đã nhận | reacts without words |
| Lấy link mời | goes to http://localhost:5190/referrals. Bạn của bạn nhận tiền hoàn, bạn nhận thêm 20% trên số đó, đơn nào cũng · Link mời của bạn · Chép link mời · Chia sẻ · Hoặc đọc mã · DEMO2026 |
| Tạo link mua | goes to http://localhost:5190/links. Mỗi link gắn với tài khoản của bạn. Đổi món khác thì tạo link mới để đ · Dán · Xem tiền hoàn · 7 link · Kem chống nắng dưỡng ẩm 60ml · Sộp Pe · 389.000đ · đã mở 3 lần · 29/12/2026 |

### /rewards (desktop 14 of 23 controls, phone 10 of 10)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Điểm danh, quay thưởng | reacts |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Mã thưởng, đổi quà | Mã thưởng · Mỗi mã dùng được một lần cho một tài khoản. · Đổi mã · Lấy mã ở đâu? · CashZone phát mã trong nhóm Telegram, Zalo và các chương trình riêng.  · Đổi tiền trong ví lấy quà |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |

### /referrals (desktop 24 of 35 controls, phone 14 of 22)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · Chuyên Gia · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Link mời của bạn | reacts |
| Chép link mời | Đã chép |
| Chia sẻ | shares |
| Chép mã giới thiệu | copies text |
| Nhắn bạn thân | reacts |
| Nội dung lời mời | Trả về mẫu ban đầu |
| Chép lời mời | Đã chép |
| Số bạn bạn mời10 người | 14 người · 280.000đ · 330.000đ |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Bình luận | reacts without words |
| Số người các bạn ấy mời tiếp5 người | 9 người · 90.000đ · 290.000đ |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · Tất cả, · 359.000đ |
| Nhận thưởng | reacts without words |
| Bài đăng | reacts without words |
| Tiền hoàn mỗi người nhận một tháng100.000đ | 140.000đ · 280.000đ · 70.000đ · 350.000đ |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |

### /membership (desktop 13 of 22 controls, phone 9 of 9)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | goes to http://localhost:5190/profile. demo@yourdomain.com · Hạng · còn 1.457.400đ để lên Siêu Phẩm · Thông tin của bạn · Họ và tên · Số điện thoại |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính · Đăng xuất |
| Đơn được hoàn20.000đ50.000đ100.000đ200.000đ | 20.000đ · 20.500đ · 21.250đ · 22.000đ · 22.500đ |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 200.000đ · Tất cả, |
| Nhận thưởng | reacts without words |
| Trợ giúp | Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm |

### /profile (desktop 24 of 39 controls, phone 15 of 26)
| Pressed | Answer |
|---|---|
| CashZone, về tổng quan | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| (unnamed button) | Thông báo · Cộng thưởng nhiệm vụ: +3.000đ · Hoàn thành "Khởi đầu tài chính". Ví CashZone vừa cộng +3.000đ. Số dư k · Điểm danh ngày 1/7 (+500đ) · Ví CashZone cộng +500đ. Chuỗi hiện tại: 1 ngày liên tiếp (Còn 6 ngày n · Cộng thưởng nhiệm vụ: +15.000đ |
| Tạo link hoàn tiền | Dán · Xem tiền hoàn |
| Hoàn tiền | reacts without words |
| Tổng quan ví | goes to http://localhost:5190/dashboard. Chào Anh · Dán link trước khi mua, tiền hoàn sẽ đi dần về ví. · Rút được ngay · Xem 7 đơn · Đang trên đường về ví · Chờ sàn xác nhận |
| NA Nguyễn Minh Anh 359.900đ | reacts |
| Tài khoản và cài đặt | Hồ sơ và bảo mật · Hỏi Cashi, liên hệ hỗ trợ · Giao diện · Thêm vào màn hình chính |
| Đổi ảnh đại diện | Đổi ảnh đại diện · Chọn ảnh từ máy · Hoặc dán địa chỉ ảnh · Để sau · Lưu ảnh |
| Hạng Chuyên Gia còn 1.457.400đ để lên Siêu Phẩm | goes to http://localhost:5190/membership. Nhận hoàn càng nhiều, phần cộng thêm trên mỗi đơn càng cao. Lên hạng t · Hạng của bạn · Mỗi đơn mới được cộng thêm 5% vào tỷ lệ hoàn. · Đã tích lũy · 542.600đ · Còn 1.457.400đ nữa là lên Siêu Phẩm. |
| Họ và tên | reacts |
| Vietcombank (VCB) | Chọn ngân hàng · Hay dùng · MB · MB Bank · VCB · Vietcombank |
| Chép link mời | Đã chép |
| Nối Telegram | Nối Telegram · Mở bot bằng nút dưới đây rồi bấm Start. Bot sẽ báo đã nối. · /start BIND_76282185 · Chép · Mã dùng một lần, hết hạn sau 10 phút. Đừng gửi mã này cho người khác. |
| Bật | Máy hoặc trình duyệt này chưa bật Face ID hay vân tay. |
| Đổi | goes to http://localhost:5190/forgot-password. Trang chủ · Hướng dẫn · Xem thêm · Ví của tôi · Dán link món hàng · Thấy ngay số tiền hoàn |
| Tìm đơn chưa thấy | goes to http://localhost:5190/claim. Tìm đơn thiếu · Hướng dẫn · Bot Telegram · Mẹo mua sắm · Tìm đơn thiếu · Đơn mới mua thường cần vài giờ, chậm nhất khoảng một ngày mới hiện. Qu |
| Đăng xuất | Đăng xuất khỏi máy này? · Ở lại |
| Đơn hàng | goes to http://localhost:5190/orders. Đơn mua qua link CashZone tự hiện ở đây, thường trong vòng 24 giờ. · Tìm đơn thiếu · Đã cộng vào ví · 92.100đ · Đang chờ duyệt · 108.900đ |
| Ưu đãi | reacts without words |
| Số điện thoại | reacts |
| Đăng xuất hết | Đăng xuất mọi máy khác · Máy bạn đang dùng vẫn giữ đăng nhập. Tài khoản tạo bằng Google cần đặt · Mật khẩu hiện tại · Đăng xuất các máy khác |
| Chính sách bảo mật | goes to http://localhost:5190/privacy. Trang chủ · Hướng dẫn · Xem thêm · Ví của tôi · Điều khoản sử dụng · Chính sách cookie |
| Rút tiền | goes to http://localhost:5190/withdraw. Mỗi lần từ 20.000đ. Chuyển thường không mất phí, tiền tới sau 1 đến 3  · Rút bao nhiêu? · đ · 20.000đ · 100.000đ · 200.000đ |
| Nhận thưởng | reacts without words |

### /admin (desktop 19 of 61 controls, phone 11 of 51)
| Pressed | Answer |
|---|---|
| Đóng thông báo | reacts without words |
| CashZone, về ví của tôi | goes to http://localhost:5190/dashboard. Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Đơn hàng · Rút tiền · Link đã tạo |
| Về trang khách | goes to http://localhost:5190/dashboard. Tạo link hoàn tiền · Hoàn tiền · Tổng quan ví · Đơn hàng · Rút tiền · Link đã tạo |
| Giao diện | Dùng nền tối · Chọn màu |
| 7 | Thông báo · Đánh dấu đã đọc · Yêu cầu rút tiền · Người Thử Nghiệm Tên Rất Dài Để Xem Có Tràn Không rút 50.000đ qua bank · Yêu cầu rút tiền · Người Thử Nghiệm Tên Rất Dài Để Xem Có Tràn Không rút 50.000đ qua momo |
| Sao lưu ngay | Command failed: git remote get-url origin fatal: not a git repository  · Command failed: git remote get-url origin fatal: not a git repository  |
| Đơn chờ duyệt 2 | goes to ?tab=orders. Tất cả sàn · Đơn Sộp Pe · Đơn Tóp Tóp Sốp · Sàn đối tác · Kéo đơn Sộp Pe (Cookie) · Kéo đơn Tóp Tóp (RioHub) |
| Tổng quan | goes to ?tab=dashboard.  |
| Nhật ký | reacts without words |
| Biến động số dư | goes to ?tab=logs. Sổ Cái Dòng Tiền & Biến Động Số Dư (Audit Logs) · Theo dõi chi tiết nhật ký tăng giảm số dư của từng thành viên trong hệ · ↻ · Tải lại dữ liệu · Thời Gian · Thành Viên |
| Hôm nay | something changes, but outside the screen |
| Hôm nay | 12:00 (Đầu) · 12:00 (Cuối) |
| Doanh thu chưa ghi nhận (VNĐ) Doanh thu hoa hồng Sộp Pe (VNĐ | reacts without words |
| Đồng Bộ AutoBlog | Đồng Bộ AutoBlog → CashZone · Kéo bài viết từ MySQL AutoBlog sang SQLite Blog SEO · Trạng thái AutoBlog (Port 3000): · Mất kết nối · Số lượng bài viết cần kéo: · 10 |
| Hôm nay | reacts without words |
| 00:00 01:00 02:00 03:00 04:00 05:00 06:00 07:00 08:00 09:00  | Click mua hàng · 0 lượt · Lượt đọc · 0 lượt |
| Cách nhận hoàn tiền Sộp Pe 3 bước | reacts without words |
| Xem tất cả | reacts without words |
| Hôm nay | nothing happens |
