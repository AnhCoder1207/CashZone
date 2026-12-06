# 📦 HƯỚNG DẪN CÀI ĐẶT & VẬN HÀNH MÃ NGUỒN NỀN TẢNG HOÀN TIỀN ĐA SÀN (BẢN TRẮNG / WHITE-LABEL)

Bộ mã nguồn đã được **làm sạch 100% dữ liệu người dùng, đơn hàng, cookie và khóa cá nhân**, tự động khởi tạo cơ sở dữ liệu trắng ngay lần chạy đầu tiên.

---

## 1. Yêu cầu môi trường
- **Node.js**: Phiên bản `v20.x` hoặc `v22.x` / `v24.x` LTS
- **Quản lý tiến trình (VPS/Server)**: `pm2` (`npm install -g pm2`)
- **Web Server**: Nginx, Caddy, hoặc Laragon (Windows) / Ubuntu VPS
- **Cơ sở dữ liệu**: Mặc định dùng **SQLite tốc độ cao** tự sinh file tại `backend/data/cashback.db` (không cần cài thêm MySQL/Postgres; vẫn hỗ trợ PostgreSQL nếu điền `DATABASE_URL`).

---

## 2. Cấu trúc thư mục bàn giao
- `backend/` — Máy chủ API Node.js + Express, đối soát đơn tự động, ví hoàn tiền, kiểm toán sổ cái hàng đêm (Auto Ledger Guard), kho mã giảm giá & chiến dịch, Bot Telegram.
- `frontend/` — Giao diện Web App (React + Vite + TailwindCSS, chuẩn PWA Mobile & Desktop, Light/Dark Mode).
- `extension-shopee-cookie-sync/` — Tiện ích Chrome Extension dành cho Admin để tự động đồng bộ Cookie & kéo đơn hàng/chiến dịch trực tiếp từ Shopee Affiliate Portal.
- `deploy/nginx.conf.example` & `ecosystem.config.cjs` — Cấu hình mẫu triển khai VPS / PM2.

---

## 3. Các bước cài đặt nhanh (5 phút)

### Bước 1: Cài đặt thư viện & Khởi tạo Backend
```bash
cd backend
npm install
cp .env.example .env
```
Mở file `backend/.env` và chỉnh sửa các thông số cơ bản:
- `JWT_SECRET`: Đổi thành một chuỗi ký tự ngẫu nhiên dài (ít nhất 32 ký tự).
- `SITE_URL`: Tên miền web của bạn (VD: `https://yourdomain.com` hoặc `http://localhost:5173` khi chạy thử).
- `PUBLIC_URL`: Tên miền API của bạn (VD: `https://yourdomain.com` hoặc `http://localhost:4000`).
- `ADMIN_EMAIL` & `ADMIN_PASSWORD`: Tài khoản Super Admin khởi tạo ban đầu.
- `SHOPEE_AFFILIATE_ID`: Mã Affiliate ID Shopee của bạn (cũng có thể sửa trong giao diện Admin sau khi đăng nhập).

Sau đó chạy lệnh tạo Database trắng & tài khoản Admin:
```bash
npm run seed
```
*(Mặc định nếu chưa sửa `.env`, tài khoản quản trị là: **`admin@yourdomain.com` / `Admin@123456`** — Hãy đổi mật khẩu ngay sau khi đăng nhập!)*

Chạy thử Backend:
```bash
npm start
```

---

### Bước 2: Cài đặt & Build giao diện Frontend
Mở cửa sổ terminal thứ 2:
```bash
cd frontend
npm install
cp .env.example .env
```
- Chạy chế độ phát triển (Local Dev):
  ```bash
  npm run dev
  ```
- Hoặc đóng gói bản Production (tạo thư mục `frontend/dist` để trỏ Nginx hoặc chạy PM2):
  ```bash
  npm run build
  ```

---

### Bước 3: Chạy tự động 24/7 với PM2 (Trên VPS Linux hoặc Windows Server)
Từ thư mục gốc dự án:
```bash
pm2 start ecosystem.config.cjs
pm2 save
```

---

## 4. Hướng dẫn kết nối Affiliate & Đổi thương hiệu riêng

1. **Quản trị toàn diện trên giao diện Admin (`/admin`)**:
   - Đăng nhập bằng tài khoản Super Admin -> truy cập `/admin` -> mục **Cấu hình hệ thống**.
   - Tại đây bạn có thể chỉnh trực tiếp: Tên website, Tỷ lệ chia sẻ hoàn tiền (`%`), Hạn mức rút tối thiểu, Shopee Affiliate ID, Cookie Shopee Affiliate, AccessTrade API Key (cho TikTok Shop, Lazada, Highlands & tự động lấy 60+ Voucher Shopee sống), thông tin Zalo / Telegram / Fanpage hỗ trợ.

2. **Cài đặt Chrome Extension đồng bộ đơn Shopee tự động (`extension-shopee-cookie-sync`)**:
   - Mở trình duyệt Chrome trên máy Admin -> truy cập `chrome://extensions/`.
   - Bật **Developer mode (Chế độ dành cho nhà phát triển)** ở góc trên bên phải.
   - Bấm **Load unpacked (Tải tiện ích đã giải nén)** -> chọn thư mục `extension-shopee-cookie-sync`.
   - Mở tiện ích trên thanh công cụ Chrome, nhập địa chỉ Server của bạn (VD: `https://yourdomain.com`), đăng nhập tài khoản Admin trên web của bạn và mở trang `https://affiliate.shopee.vn` để tiện ích tự động đồng bộ Cookie & đơn hàng về hệ thống.

3. **Cập nhật Cookie Shopee siêu tốc qua Bot Telegram**:
   - Điền `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` (ID Telegram của Admin) vào `backend/.env` (hoặc trang `/admin`).
   - Trên Bot Telegram, Admin có thể bấm nút `🍪 Cookie & Đối soát` hoặc gõ `/cookie`, `/setcookie <chuỗi_cookie>`, `/ledger` để quản lý từ xa trên điện thoại.

4. **Đổi Logo & Tên thương hiệu**:
   - Thay thế các tệp ảnh logo trong `frontend/public/` (`logo.svg`, `logo-dark.svg`, `favicon.png`, `apple-touch-icon.png`, `social-cover.jpg`) và sửa tiêu đề SEO trong `frontend/index.html` + `frontend/public/manifest.webmanifest`.
