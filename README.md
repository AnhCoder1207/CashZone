# Nền tảng hoàn tiền mua sắm đa sàn

Website hoàn tiền gồm tạo link affiliate, đối soát đơn, ví, rút tiền, blog, bot Telegram và trang quản trị.

**Cài đặt lần đầu hoặc đưa lên mạng: đọc [HUONG_DAN_CAI_DAT_BAN_GIAO.md](./HUONG_DAN_CAI_DAT_BAN_GIAO.md).** Tài liệu đó hướng dẫn từng bước cho người mới.

## Chạy nhanh trên máy

Cần Node.js 22 trở lên.

```bash
# Khung lệnh 1: API, http://localhost:4000
cd backend
npm install
cp .env.example .env     # Windows: copy .env.example .env
# Sửa .env: JWT_SECRET, CRON_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed
npm run dev

# Khung lệnh 2: Web, http://localhost:5173
cd frontend
npm install
npm run dev
```

Tài khoản quản trị là `ADMIN_EMAIL` và `ADMIN_PASSWORD` trong `backend/.env`. Server không khởi động nếu `JWT_SECRET` hoặc `CRON_SECRET` còn là giá trị mẫu.

Khi chạy thử, đặt `EMAIL_DEV_LOG=1` để mã OTP in ra khung lệnh API, và `SEED_DEMO_USER=1` trước khi seed nếu cần thêm tài khoản khách `demo@yourdomain.com` / `Demo@123456`.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `backend/` | API Node.js + Express. Dùng SQLite, hoặc PostgreSQL khi có `DATABASE_URL` |
| `frontend/` | React + Vite, PWA |
| `extension-shopee-cookie-sync/` | Tiện ích Chrome đồng bộ cookie và đơn Shopee Affiliate |
| `deploy/`, `ecosystem.config.cjs` | Cấu hình mẫu Nginx và PM2 cho VPS |
| `render.yaml`, `frontend/vercel.json` | Cấu hình Render và Vercel |

## Luồng tiền

```
Khách báo đơn → chờ duyệt
     → Admin duyệt → giữ tiền (mặc định 7 ngày)
     → Đến hạn → cộng vào ví + hoa hồng F1/F2
     → Khách rút về ngân hàng hoặc MoMo
```

Tiền hoàn = Hoa hồng × (1 − tỷ lệ thuế) × tỷ lệ chia. Hai tỷ lệ này chỉnh trong Admin → Cài đặt hệ thống → Cấu hình Chung.

## Lệnh bot Telegram

| Lệnh | Chức năng |
|---|---|
| dán link Shopee/TikTok | Tạo link hoàn tiền |
| `/sodu` | Số dư và tiền đang giữ |
| `/don` | 5 đơn gần đây |
| `/subid` | Mã theo dõi affiliate |
| `/lienket 12345678` | Gắn tài khoản web (mã 8 số ở Ví → Tạo mã Telegram) |
| `/menu` | Menu |

## Kiểm thử

```bash
cd backend && npm test
```

4 bài trong `tiktok.test.js` đang báo lỗi vì kiểm tra cách tạo link TikTok qua AccessTrade v2, phần này đã được thay bằng RioHub.
