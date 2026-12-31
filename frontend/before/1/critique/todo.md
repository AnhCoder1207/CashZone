# Everything that was found, in one list
Fill in the part by hand first. Then group by cause, fix it all in one go, shared parts before single pages, and only then run `sd final`.

## Found by the computer (13:17)
- [ ] `same-markup-again` src\components\AdminAttributionPanel.jsx:115: Written out 4 times ('text-sm font-black text-slate-900 dark:text-white...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\components\AdminBlogHub.jsx:575: Written out 5 times ('mb-1 flex items-center justify-between soft...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\components\AdminBlogHub.jsx:1241: Written out 13 times ('text-2xs text-slate-500 dark:text-slate-400...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\components\AdminBlogHub.jsx:1655: Written out 13 times ('text-xs text-slate-500 dark:text-slate-400...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\components\AdminDashboard.jsx:304: Written out 4 times ('text-slate-500 dark:text-slate-400 font-medium...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\pages\Admin.jsx:1836: Written out 4 times ('text-xs text-slate-500 whitespace-nowrap...'). Make it one part (or one class) and use that.
- [ ] `same-markup-again` src\pages\Admin.jsx:3171: Written out 4 times ('p-6 text-center text-slate-500 dark:text-slate-400...'). Make it one part (or one class) and use that.
- [ ] `missing-synced-svg-favicon` index.html:1: Embed synced SVG favicon (<link rel='icon' type='image/svg+xml'>) to prevent /favicon.ico 404s.
- [ ] `component-overlap-occlusion` /deals desktop: overlap=10, occluded=0 [{"a": "136.949đ\ngiảm 45%\n250.00", "b": "Việc khác với Thức ăn hạ", "px": "40x40"}, {"a": "156.796đ\ngiảm 48%\n299.00", "b": "Việc khác vớ. Phân tầng z-index rõ ràng (sticky 10–20, HUD 30, menu 40, modal 50), chừa padding đáy đủ cho th
- [ ] `diacritic-pixel-clipping` /deals desktop: 2 chỗ cắt hoặc chạm dấu: '356.227đ giảm 22% 456.000đ G'(h=48,gap=2/-21), '131.999đ Dây cáp sạc nhanh B'(h=48,gap=5/-22). Tăng `leading-[1.35]` và tối thiểu `py-1.5` (hoặc `min-h-[30px]` cho pill/badge, `min-h-[44px]` cho nút chạm mobile).
- [ ] `fps-or-frame-jank` /deals mobile: avgFps=50.7 (yêu cầu >=55.0), p95=50ms, max=50.1ms, khung>50ms=2. Chỉ animate GPU `transform`/`opacity`/`clip-path`, loại bỏ `transition-all` / layout read-write xen kẽ trong rAF.
- [ ] `component-overlap-occlusion` /deals mobile: overlap=2, occluded=0 [{"a": "136.949đ\ngiảm 45%\n250.00", "b": "Việc khác với Thức ăn hạ", "px": "44x44"}, {"a": "156.796đ\ngiảm 48%\n299.00", "b": "Việc khác vớ. Phân tầng z-index rõ ràng (sticky 10–20, HUD 30, menu 40, modal 50), chừa padding đáy đủ cho tha
- [ ] `diacritic-pixel-clipping` /deals mobile: 2 chỗ cắt hoặc chạm dấu: '356.227đ giảm 22% 456.000đ G'(h=48,gap=2/-21), '19.342.324đ giảm 3% 19.990.0'(h=48,gap=4/-22). Tăng `leading-[1.35]` và tối thiểu `py-1.5` (hoặc `min-h-[30px]` cho pill/badge, `min-h-[44px]` cho nút chạm mobile).
- [ ] `diacritic-pixel-clipping` /highlands desktop: 2 chỗ cắt hoặc chạm dấu: 'Mua 1 Trà/Freeze (L) Tặng 1 '(h=56,gap=5/-25), 'Mua 2 Bánh Trung Thu bất kỳ '(h=56,gap=3/-25). Tăng `leading-[1.35]` và tối thiểu `py-1.5` (hoặc `min-h-[30px]` cho pill/badge, `min-h-[44px]` cho nút chạm mobile).
- [ ] `diacritic-pixel-clipping` /highlands mobile: 2 chỗ cắt hoặc chạm dấu: 'Mua 1 Trà/Freeze (L) Tặng 1 '(h=56,gap=5/-25), 'Giảm 10% khi mua từ 61-180 c'(h=56,gap=5/-24). Tăng `leading-[1.35]` và tối thiểu `py-1.5` (hoặc `min-h-[30px]` cho pill/badge, `min-h-[44px]` cho nút chạm mobile).
- [ ] `text-contrast` chrome:/admin: 4 texts under WCAG AA at 1440px (samples: [{'text': 'Mạng xã hội (FB/TikTok/Zalo)', 'ratio': 2.29}, {'text': 'Giới thiệu bạn bè (Ref)', 'ratio': 2.65}, {'text': '+100%', 'ratio': 4.24}]) (and 1 more like it)
- [ ] `mobile-fullpage-touch-target-small` chrome:(landing): 1 controls <44x44px (samples: [{'label': 'Đọc chính sách thanh toán', 'size': '213x24'}])
- [ ] `mobile-fullpage-touch-target-small` chrome:/dashboard, chrome:/dashboard > Biến động, chrome:/dashboard > Lệnh rút, chrome:/dashboard > Link gần đây: 1 controls <44x44px (samples: [{'label': 'Lấy link mời', 'size': '95x24'}])
- [ ] `mobile-fixed-fab-occlusion` chrome:/admin: corner fixed widget occludes content at scroll=bottom/unscrollable: [{'phase': 'bottom', 'fab': 'Trợ Lý Admin Ops AI', 'size': '194x44', 'covers': ['ctrl:Khách hủy lệnh rút\nLệnh #7', 'ctrl:Đóng thông báo']}]
- [ ] `mobile-table-columns-clipped` chrome:/admin: table 558px in 324px — visible=['User'] | clippedOffRight=['Mã Đơn', 'Tiền Hoàn', 'Trạng thái']
- [ ] `mobile-table-columns-clipped` chrome:/admin: table 544px in 324px — visible=['User', 'Số Tiền'] | clippedOffRight=['Phương thức', 'Trạng thái']
- [ ] `mobile-table-columns-clipped` chrome:/admin: table 684px in 356px — visible=['Kênh Tiếp Cận (Channel)', 'Khách (Unique)', 'Lượt Xem'] | clippedOffRight=['User Mới (First-Touch)', 'Lượt Dán Link', 'Số Đơn Hàng', 'GMV', 'Hoàn Tiền']
- [ ] `mobile-fullpage-touch-target-small` chrome:/admin: 3 controls <44x44px (samples: [{'label': 'Cách nhận hoàn tiền Sộp Pe', 'size': '202x19'}, {'label': 'Mẹo giữ trọn tiền hoàn khi', 'size': '202x19'}, {'label': 'Đọc bảng trạng thái đơn tr', 'size': '202x19'}])
- [ ] `focus-not-visible` / desktop: moving with the Tab key shows nothing on: Link sản phẩm
- [ ] `control-without-name` /dashboard desktop, /orders desktop, /withdraw desktop, /links desktop, /claim desktop, /saved desktop, /missions desktop, /rewards desktop,: 2 control(s) that say nothing to someone who cannot see them (button): text or aria-label
- [ ] `no-room-side-by-side` /orders 1024 to 1040px: "Áo thun cotton form rộng uni" and "27/12/2026 Chờ cộng ví Sàn đ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting
- [ ] `no-room-side-by-side` /orders 1024 to 1040px: "Nồi chiên không dầu 6 lít Là" and "25/12/2026 Chờ cộng ví Sàn đ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting
- [ ] `no-room-side-by-side` /orders 1040px: "Son dưỡng có màu Tóp Tóp Sốp" and "10/12/2026 Không được duyệt ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting
- [ ] `no-room-side-by-side` /orders 1024 to 1025px: "Kem chống nắng dưỡng ẩm 60ml" and "30/12/2026 Chờ duyệt Sàn đã ": one lies over the other. Let the row change its form earlier, at the width where its content stops fitting
- [ ] `too-small-for-a-thumb` /orders phone: "Kem chống nắng dưỡng ẩm 60ml": 80x18px
- [ ] `too-small-for-a-thumb` /orders phone: "Áo thun cotton form rộng unisex màu be, vải dày 250gsm, bảng": 80x42px
- [ ] `too-small-for-a-thumb` /orders phone: "Nồi chiên không dầu 6 lít": 80x18px
- [ ] `too-small-for-a-thumb` /orders phone: "Bình giữ nhiệt 750ml": 80x18px
- [ ] `too-small-for-a-thumb` /orders phone: "Tai nghe không dây": 80x18px
- [ ] `too-small-for-a-thumb` /orders phone: "Son dưỡng có màu": 80x18px
- [ ] `too-small-for-a-thumb` /orders phone: "Giày chạy bộ nữ": 80x18px
- [ ] `words-leave-their-box` /admin phone: "Hôm nay" sticks out by 4px
- [ ] `words-leave-their-box` /admin phone: "7 ngày" sticks out by 4px (and 1 more like it)
- [ ] `words-leave-their-box` /admin phone: "1 năm" sticks out by 4px
- [ ] `touches-the-edge` /admin 358 to 360px: 1 năm: no distance to the side of the window, the rest of the page has one. Something overrides the shared page frame
- [ ] `buttons-fall-to-another-line` /admin phone: 3 buttons on 2 lines: Đồng Bộ AutoBlog, Cào Từ Khóa Mới, Quản lý bài viết: keep the main ones out, the rest in one list (data-tools) (also at 1536px, 1278px, 769px)
- [ ] `button-words-break` /admin phone: "Đơn chờ duyệt 2": words of a button stay on one line (also at 360px, 358px, 320px)
- [ ] `button-words-break` /admin phone: "Đang đối soát 2": words of a button stay on one line (also at 360px, 358px, 320px)
- [ ] `button-words-break` /admin phone: "Chờ chuyển tiền 0": words of a button stay on one line (also at 360px, 358px, 320px)
- [ ] `button-words-break` /admin phone: "Hôm nay": words of a button stay on one line (also at 360px, 358px, 320px)
- [ ] `button-words-break` /admin phone: "7 ngày": words of a button stay on one line (also at 360px, 358px, 320px) (and 1 more like it)
- [ ] `button-words-break` /admin phone: "Toàn thời gian": words of a button stay on one line (also at 360px, 358px, 320px)
- [ ] `short-value-breaks` /admin phone: "Lượt Xem": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px)
- [ ] `short-value-breaks` /admin phone: "Số Đơn Hàng": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px)
- [ ] `short-value-breaks` /admin phone: "Hoàn Tiền": a price, date, name or status stays on one line; other columns give way (data-whole) (also at 1366px, 1280px, 1024px)
- [ ] `bad-answer` /admin desktop: "Hôm nay": something changes, but outside the screen
- [ ] `dead-control` /admin desktop: "Hôm nay": nothing happens
- [ ] `too-small-for-a-thumb` /admin phone: "Hôm nay": 80x40px (and 1 more like it)
- [ ] `too-small-for-a-thumb` /admin phone: "Hôm qua": 80x40px (and 1 more like it)
- [ ] `too-small-for-a-thumb` /admin phone: "7 ngày qua": 80x40px
- [ ] `too-small-for-a-thumb` /admin phone: "Tháng này": 80x40px (and 1 more like it)
- [ ] `too-small-for-a-thumb` /admin phone: "Toàn thời gian": 80x40px (and 1 more like it)
- [ ] `too-small-for-a-thumb` /admin phone: "Tùy chỉnh": 80x40px (and 1 more like it)
- [ ] `too-small-for-a-thumb` /admin phone: "(unnamed g)" (in a drawing): 4x1px
- [ ] `too-small-for-a-thumb` /admin phone: "Đồng Bộ AutoBlog": 80x39px
- [ ] `too-small-for-a-thumb` /admin phone: "7 ngày (Tuần)": 80x32px
- [ ] `too-small-for-a-thumb` /admin phone: "Cách nhận hoàn tiền Sộp Pe 3 bước": 80x19px
- [ ] `too-small-for-a-thumb` /admin phone: "Mẹo giữ trọn tiền hoàn khi mua hàng": 80x19px
- [ ] `too-small-for-a-thumb` /admin phone: "Đọc bảng trạng thái đơn trong 1 phút": 80x19px

## Decide once, then go on
Each needs one decision, not an investigation. Right as it is? Leave it.
- `toolbar-row-misalignment` / desktop, / mobile, /guide desktop, /guide mobile: 1 cặp lệch chiều cao: INPUT(48px) vs Dán(40px). Khóa cùng `h-9` (desktop) hoặc `h-11` (mobile) và `items-center` cho toàn bộ control cùng hàng. (and 1 more like it)
- `toolbar-row-misalignment` /deals desktop: 1 cặp lệch chiều cao: Bộ lọc(44px) vs BUTTON(40px). Khóa cùng `h-9` (desktop) hoặc `h-11` (mobile) và `items-center` cho toàn bộ control cùng hàng.
- `fps-or-frame-jank` /guide mobile: avgFps=54.4 (yêu cầu >=55.0), p95=33.2ms, max=66.8ms, khung>50ms=1. Chỉ animate GPU `transform`/`opacity`/`clip-path`, loại bỏ `transition-all` / layout read-write xen kẽ trong rAF.
- `developer-words-on-screen` chrome:/referrals: visible text that looks meant for developers: ['Bạn hay mua Sộp Pe với Tóp Tóp Sốp đúng không? Trước khi tha']
- `tab-click-failed` chrome:Deal giá thấp > Yêu thích: Could not navigate to 'Deal giá thấp > Yêu thích' at 390px
- `tab-click-failed` chrome:Deal giá thấp > Đã ẩn: Could not navigate to 'Deal giá thấp > Đã ẩn' at 390px
- `uneven` / desktop, /guide desktop, /dashboard desktop, /links desktop: controls in one row, 48/40px high: Link sản phẩm, Dán: same row, same size (also at 1536px, 1366px, 1280px)
- `uneven` / phone, / 1920px, /guide phone, /guide 1920px, /dashboard phone, /dashboard 1920px, /links phone, /links 1920px: controls in one row, 48/44px high: Link sản phẩm, Dán: same row, same size (and 1 more like it)
- `silent-control` / desktop: reacts without words: "CashZone có cần mật khẩu tài khoản Sộp Pe của tôi không?" | "Mua sắm"
- `silent-control` / phone, /links phone: reacts without words: "Tạo link"
- `missing-on-phone` / phone, /vouchers phone, /highlands phone, /guide phone, /blog phone, /about phone: 3 text(s) exist on desktop only: Hướng dẫn | Xem thêm | Đăng nhập
- `ask-the-app` / phone inside an app, /deals phone inside an app, /vouchers phone inside an app, /highlands phone inside an app, /guide phone inside an app: works only if the app allows it, so try it in the real app: links that open a new window | mailto: links
- `needs-storage` / phone inside an app, /deals phone inside an app, /vouchers phone inside an app, /highlands phone inside an app, /guide phone inside an app: with storage switched off the page reports: Cannot read properties of null (reading 'removeItem')
- `chosen-before-you` / desktop, /highlands desktop, /missions desktop: already set when the page opens: Tất cả
- `page-jumps-while-loading` /deals desktop, /highlands desktop, /guide desktop, /about desktop, /referrals desktop: layout shift 0.21 (0.1 is the limit): give pictures and late parts their size beforehand (and 4 more like it)
- `uneven` /deals desktop: controls in one row, 44/40px high: Bộ lọc, Tải lại danh sách deal: same row, same size (also at 1536px, 1366px, 1280px)
- `uneven` /deals 1920px: controls in one row, 48/43px high: Bộ lọc, Tải lại danh sách deal: same row, same size
- `silent-control` /deals desktop: reacts without words: "Tải lại danh sách deal" | "Mở hỗ trợ" | "Việc khác với [ƯU ĐÃI] Nước Xả Vải DOWNY Tinh Dầu Thiên Nhiê" | "Mua"
- `silent-control` /deals phone: reacts without words: "Bộ lọc" | "Tải lại danh sách deal"
- `missing-on-phone` /deals phone: 2 text(s) exist on desktop only: Hướng dẫn | Đăng nhập
- `silent-control` /vouchers desktop: reacts without words: "Tải lại danh sách mã" | "Toàn sàn (3)"
- `chosen-before-you` /vouchers desktop: already set when the page opens: Còn lượt (3)
- `silent-control` /highlands desktop: reacts without words: "Trà và Freeze" | "Xem điều kiện"
- `silent-control` /highlands phone: reacts without words: "Bánh và combo" | "Xem điều kiện"
- `chosen-before-you` /guide desktop, /claim desktop: already set when the page opens: Sộp Pe
- `silent-control` /blog desktop, /about desktop, /forgot-password desktop: reacts without words: "Mở hỗ trợ"
- `silent-control` /login desktop: reacts without words: "Hiện mật khẩu" | "Mở hỗ trợ"
- `silent-control` /login phone, /register phone: reacts without words: "Hiện mật khẩu"
- `missing-on-phone` /login phone: 10 text(s) exist on desktop only: Hướng dẫn | Xem thêm | Dán link món hàng | Thấy ngay số tiền hoàn | Mua như bình thường | Trên chính shop đó | Shop xác nhận đơn | Bạn theo dõi từng bước | Tiền về ví | Rút về ngân hàng hoặc MoMo
- `needs-storage` /login phone inside an app: with storage switched off the page reports: Cannot read properties of null (reading 'getItem')
- `silent-control` /register desktop: reacts without words: "Hiện mật khẩu" | "chính sách bảo mật"
- `missing-on-phone` /register phone: 11 text(s) exist on desktop only: Hướng dẫn | Xem thêm | Dán link món hàng | Thấy ngay số tiền hoàn | Mua như bình thường | Trên chính shop đó | Kết quả của 1 + 8 | Shop xác nhận đơn | Bạn theo dõi từng bước | Tiền về ví | Rút về ngân hàng hoặc MoMo
- `missing-on-phone` /forgot-password phone: 11 text(s) exist on desktop only: Hướng dẫn | Xem thêm | Đăng nhập | Dán link món hàng | Thấy ngay số tiền hoàn | Mua như bình thường | Trên chính shop đó | Shop xác nhận đơn | Bạn theo dõi từng bước | Tiền về ví | Rút về ngân hàng hoặc MoMo
- `silent-control` /dashboard desktop: reacts without words: "Tạo link hoàn tiền" | "Hoàn tiền" | "Ưu đãi" | "Nhận thưởng"
- `missing-on-phone` /dashboard phone, /withdraw phone: 16 text(s) exist on desktop only: Tạo link hoàn tiền | Hoàn tiền | Tổng quan ví | Link đã tạo | Ưu đãi | Mã giảm giá | Deal giá thấp | Voucher Highlands | Sản phẩm đã lưu | Nhận thưởng | Điểm danh | Mời bạn bè
- `needs-storage` /dashboard phone inside an app, /orders phone inside an app, /withdraw phone inside an app, /links phone inside an app, /claim phone inside : with storage switched off the page reports: Cannot read properties of null (reading 'setItem')
- `silent-control` /orders desktop: reacts without words: "Hoàn tiền" | "Nhận thưởng" | "Chờ duyệt 3"
- `silent-control` /orders phone: reacts without words: "Đã cộng ví 3"
- `missing-on-phone` /orders phone, /claim phone, /missions phone, /rewards phone, /referrals phone, /membership phone, /profile phone: 18 text(s) exist on desktop only: Tạo link hoàn tiền | Hoàn tiền | Tổng quan ví | Rút tiền | Link đã tạo | Ưu đãi | Mã giảm giá | Deal giá thấp | Voucher Highlands | Sản phẩm đã lưu | Nhận thưởng | Điểm danh (and 4 more like it)
- `ask-the-app` /orders phone inside an app, /links phone inside an app, /admin phone inside an app: works only if the app allows it, so try it in the real app: links that open a new window
- `silent-control` /withdraw desktop, /saved desktop, /rewards desktop, /membership desktop, /profile desktop: reacts without words: "Hoàn tiền" | "Ưu đãi" | "Nhận thưởng"
- `silent-control` /withdraw phone: reacts without words: "20.000đ"
- `silent-control` /links desktop: reacts without words: "Tạo link hoàn tiền" | "Hoàn tiền" | "Việc khác với link này" | "Nhận thưởng"
- `missing-on-phone` /links phone: 16 text(s) exist on desktop only: Tạo link hoàn tiền | Hoàn tiền | Tổng quan ví | Rút tiền | Ưu đãi | Mã giảm giá | Deal giá thấp | Voucher Highlands | Sản phẩm đã lưu | Nhận thưởng | Điểm danh | Mời bạn bè
- `silent-control` /claim desktop: reacts without words: "Hoàn tiền" | "Ưu đãi" | "Nhận thưởng" | "Trợ giúp"
- `missing-on-phone` /saved phone: 15 text(s) exist on desktop only: Hoàn tiền | Tổng quan ví | Rút tiền | Link đã tạo | Ưu đãi | Mã giảm giá | Deal giá thấp | Voucher Highlands | Nhận thưởng | Điểm danh | Mời bạn bè | Hạng thành viên
- `silent-control` /missions desktop: reacts without words: "Hoàn tiền" | "Ưu đãi" | "Đang làm" | "Nhận thưởng" | "Đã nhận"
- `silent-control` /referrals desktop: reacts without words: "Hoàn tiền" | "Ưu đãi" | "Bình luận" | "Nhận thưởng" | "Bài đăng"
- `silent-control` /referrals phone: reacts without words: "Chú thích video" | "Nhóm công ty"
- `chosen-before-you` /referrals desktop: already set when the page opens: Nhắn bạn thân | Link mời của bạn = http://localhost:5190/re | Nội dung lời mời = Bạn hay mua Sộp Pe với T
- `uneven` /profile desktop: controls in one row, 80/68px high: Đổi ảnh đại diện, Hạng Chuyên Gia còn 1.457.400đ: same row, same size (also at 1536px, 1366px, 1280px)
- `uneven` /profile 1920px: controls in one row, 87/74px high: Đổi ảnh đại diện, Hạng Chuyên Gia còn 1.457.400đ: same row, same size
- `chosen-before-you` /profile desktop: already set when the page opens: Họ và tên = Nguyễn Minh Anh | Số điện thoại = 0901234567 | Số tài khoản = 0123456789 | Tên chủ tài khoảnViết không dấu, đúng như trên thẻ. = NGUYEN MINH ANH
- `uneven` /admin phone: controls in one row, 71/44px high: Khách hủy lệnh rút Lệnh #7 (50, Đóng thông báo: same row, same size
- `uneven` /admin 320px: controls in one row, 52/52/50/72px high: Hôm nay, 7 ngày, 30 ngày, Toàn thời gian: same row, same size
- `covered-control` /admin phone: "(unnamed g)" (in a drawing): something lies on top of its centre
- `covered-control` /admin phone: "2026-12-252026-12-272026-12-31020k40k60k80k" (in a drawing): something lies on top of its centre
- `covered-control` /admin phone: "Trợ Lý Admin Ops AI": something lies on top of its centre
- `silent-control` /admin desktop: reacts without words: "Đóng thông báo" | "Nhật ký" | "Doanh thu chưa ghi nhận (VNĐ) Doanh thu hoa hồng Sộp Pe (VNĐ" | "Hôm nay" | "Cách nhận hoàn tiền Sộp Pe 3 bước" | "Xem tất cả"
- `silent-control` /admin phone: reacts without words: "(unnamed g)" (in a drawing) | "2026-12-252026-12-272026-12-31020k40k60k80k" (in a drawing) | "Đóng thông báo"
- `missing-on-phone` /admin phone: 20 text(s) exist on desktop only: Về trang khách | Quản lý thành viên | Nhật ký | Biến động số dư | Lịch sử click | Quản lý đơn hàng | Đơn hàng hoàn tiền | Đối soát tự động | Quản lý rút tiền | Email và chiến dịch | Gửi thông báo | Quản lý quà tặng
- `not-pressed` /admin desktop and phone: time ran out before 9 control(s): Trợ Lý Admin Ops AI | Đang đối soát 2 | Quản lý thành viên | Lịch sử click | CashZone, về ví của tôi | Về trang khách | Giao diện | 7 | Sao lưu ngay. Run this route alone

## By hand
By: myself (the one who built it), Chrome, 1440 and 390 px, test copy of the database
Walk through every function on a desktop and a phone size, once right and once wrong, and look at the four pictures.
| Function | Desktop and phone | The wrong turn |
|---|---|---|
| Khách / Dán link, xem tiền hoàn ước tính | ok | trống, chữ thường: báo tại chỗ |
| Khách / Đăng ký, đăng nhập, Google, quên/đặt lại mật khẩu, xác thực email, OTP | ok; Google chưa thử (cần khóa) | sai phép tính, sai mã, sai mật khẩu, link dùng lần hai: đều báo |
| Thành viên / Tạo link, mở sàn, lưu sản phẩm, sao chép link, so giá | ok | thiếu mã đối tác: báo rõ |
| Thành viên / Xem số dư, biến động, lịch sử rút, link gần đây | ok | – |
| Thành viên / Xem đơn, tìm, lọc sàn/ngày/trạng thái, chép mã, mua lại, làm mới | ok | tìm không thấy: có lời |
| Thành viên / Rút về ngân hàng hoặc MoMo, thường hoặc nhanh, OTP, lưu tài khoản | ok; PayOS thật chưa thử | trống, dưới mức, quá số dư, sai mã: đều báo |
| Thành viên / **Mới:** tự hủy lệnh đang chờ | ok, tiền về ví | đã khóa thì không hủy được |
| Thành viên / Điểm danh, vòng quay, giftcode, đổi quà, bảng xếp hạng | ok | mã sai, dùng lần hai: báo |
| Thành viên / Nhiệm vụ, hướng dẫn, nhận thưởng, đua top | ok | – |
| Thành viên / Mời bạn, chép/chia sẻ link, QR, danh sách bạn | ok | không chép được: báo |
| Thành viên / Sản phẩm đã lưu, báo thiếu đơn, hồ sơ, bảo mật, phiên, FaceID, xóa tài khoản | ok; FaceID chưa thử (cần máy thật) | thiếu đơn: trống, ngắn, trùng đều báo |
| Tất cả / Mã giảm giá, deal, Highlands, hạng thành viên, hướng dẫn, blog, chính sách | ok | khách chưa đăng nhập: hỏi trước |
| Tất cả / Đổi màu, sáng/tối, tuyết, ngôn ngữ; Cashi AI; thông báo; thêm vào màn hình chính | ok | câu hỏi lạ: trả lời thẳng là chưa rõ |
| Admin / Mọi mục cũ; **mới:** Giữ lệnh trước khi chuyển, số phút khách được hủy, công tắc số liệu thật | 18 mục mở được; tạo mã, quà, voucher, chuyển, từ chối ok | khóa trước rồi khách hủy: bị từ chối |
Found on the way, one line each, `- [ ] what I did, what I saw, what I expected`:

## Left open
What stays, and why. It goes into the report.
- SVG favicon: giữ favicon.png của chủ trang, tệp icon-192.svg có sẵn xếp chữ khác logo.
- Bảng rộng trong Admin trên điện thoại trượt ngang (bảng nhiều cột, đã bọc khung trượt).
- Chưa thử: Google, PayOS thật, FaceID, iPhone thật, app thật, Postgres.

