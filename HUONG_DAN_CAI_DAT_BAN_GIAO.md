# Hướng dẫn cài đặt website hoàn tiền

Tài liệu này dành cho người chưa từng cài đặt website. Bạn chỉ cần làm lần lượt từ trên xuống, chép đúng từng lệnh và từng ô.

**Mục lục**

- [Phần 1. Hiểu nhanh hệ thống](#phần-1-hiểu-nhanh-hệ-thống)
- [Phần 2. Chuẩn bị](#phần-2-chuẩn-bị)
- [Phần 3. Chạy thử trên máy tính](#phần-3-chạy-thử-trên-máy-tính)
- [Phần 4. Đưa website lên mạng](#phần-4-đưa-website-lên-mạng)
- [Phần 5. Cấu hình trong trang quản trị](#phần-5-cấu-hình-trong-trang-quản-trị)
- [Phần 6. Kiểm tra trước khi mở cho khách](#phần-6-kiểm-tra-trước-khi-mở-cho-khách)
- [Phần 7. Vận hành và sao lưu](#phần-7-vận-hành-và-sao-lưu)
- [Phần 8. Các tính năng tùy chọn](#phần-8-các-tính-năng-tùy-chọn)
- [Phần 9. Cách khác: chạy tất cả trên một VPS](#phần-9-cách-khác-chạy-tất-cả-trên-một-vps)
- [Phần 10. Lỗi thường gặp](#phần-10-lỗi-thường-gặp)

---

## Phần 1. Hiểu nhanh hệ thống

Website gồm 3 phần, mỗi phần đặt ở một dịch vụ:

| Phần | Làm gì | Thư mục | Đặt ở đâu |
|---|---|---|---|
| Frontend | Giao diện khách nhìn thấy | `frontend` | Vercel |
| Backend | Xử lý đơn, ví tiền, đăng nhập | `backend` | Render |
| Database | Lưu tài khoản, đơn hàng, số dư | không có | Supabase |

Khách mở website trên Vercel, website gọi sang Backend trên Render, Backend đọc và ghi dữ liệu ở Supabase.

Trong tài liệu này có hai địa chỉ được nhắc đi nhắc lại:

- **ĐỊA CHỈ WEB**: địa chỉ khách truy cập, ví dụ `https://shopcuaban.com`
- **ĐỊA CHỈ API**: địa chỉ của Backend, ví dụ `https://api.shopcuaban.com`

### Gói miễn phí có giới hạn gì?

Bạn có thể dùng gói miễn phí để làm quen. Trước khi kinh doanh thật, hãy đọc kỹ bảng này.

| Dịch vụ | Giới hạn của gói miễn phí | Khi chạy thật nên |
|---|---|---|
| Render | Tự ngủ sau 15 phút không có ai truy cập, lần mở lại phải chờ khoảng 1 phút. Ảnh đại diện khách tải lên bị mất mỗi lần khởi động lại. | Nâng lên gói trả phí |
| Supabase | Tạm dừng dự án nếu gần như không hoạt động trong 7 ngày. | Nâng lên gói Pro nếu có nhiều khách |
| Vercel | Gói Hobby chỉ dành cho mục đích cá nhân, phi thương mại. | Nâng lên gói Pro, hoặc dùng VPS (Phần 9) |

---

## Phần 2. Chuẩn bị

### 2.1. Cài 3 phần mềm lên máy tính

| Phần mềm | Tải ở đâu | Ghi chú |
|---|---|---|
| Node.js | https://nodejs.org | Chọn bản **LTS**, bấm Next đến hết |
| Visual Studio Code | https://code.visualstudio.com | Dùng để mở và sửa file |
| GitHub Desktop | https://desktop.github.com | Dùng để đưa code lên mạng |

Cài xong, **khởi động lại máy tính**.

### 2.2. Tạo tài khoản

Để chạy thử trên máy, bạn chưa cần tài khoản nào. Để đưa website lên mạng, bạn cần:

1. GitHub: https://github.com
2. Supabase: https://supabase.com (chọn đăng nhập bằng GitHub)
3. Render: https://render.com (chọn đăng nhập bằng GitHub)
4. Vercel: https://vercel.com (chọn đăng nhập bằng GitHub)
5. Dịch vụ gửi email, chọn một: Brevo https://www.brevo.com (chưa cần tên miền) hoặc Resend https://resend.com (cần có tên miền)
6. cron-job.org: https://cron-job.org
7. Tài khoản Shopee Affiliate đã được duyệt: https://affiliate.shopee.vn

Nên có thêm **tên miền riêng**. Chưa có thì vẫn làm được, bạn sẽ dùng địa chỉ miễn phí dạng `ten-ban.vercel.app`.

### 2.3. Tạo một file ghi chú riêng

Mở Notepad, tạo file `ghi-chu-bi-mat.txt` và lưu **ngoài** thư mục code. Trong lúc làm, bạn sẽ dán vào đây các mật khẩu và khóa bí mật. Không gửi file này cho ai.

### 2.4. Mở dự án và mở cửa sổ gõ lệnh

1. Giải nén bộ code, ví dụ vào `C:\website-hoan-tien`. Không để trong thư mục OneDrive.
2. Mở Visual Studio Code, chọn **File → Open Folder**, chọn thư mục vừa giải nén. Mở đúng thì cột trái có các thư mục `backend`, `frontend`.
3. Chọn **Terminal → New Terminal**. Khung gõ lệnh hiện ở phía dưới.
4. Trên Windows: bấm mũi tên nhỏ cạnh dấu `+` ở góc phải khung này, chọn **Command Prompt**.

Kiểm tra Node.js bằng lệnh:

```
node -v
```

Hiện ra `v22...` hoặc `v24...` là được.

---

## Phần 3. Chạy thử trên máy tính

Phần này giúp bạn xem website chạy trước khi đưa lên mạng. Dữ liệu nằm trong máy bạn, không cần Supabase.

### Bước 1. Cài Backend

Gõ từng dòng, đợi dòng trước chạy xong mới gõ dòng sau:

```
cd backend
npm install
```

Tạo file cấu hình.

Windows:

```
copy .env.example .env
```

macOS hoặc Linux:

```
cp .env.example .env
```

### Bước 2. Tạo hai chuỗi bí mật

Chạy lệnh sau **hai lần**. Mỗi lần ra một chuỗi dài khác nhau:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Bước 3. Điền file `.env`

Trong Visual Studio Code, mở file `backend/.env`. Tìm và sửa các dòng sau, những dòng khác giữ nguyên:

```
JWT_SECRET=dán chuỗi thứ nhất
CRON_SECRET=dán chuỗi thứ hai
ADMIN_EMAIL=email-cua-ban@gmail.com
ADMIN_PASSWORD=MatKhauCuaBan123
EMAIL_DEV_LOG=1
DISABLE_BACKGROUND_JOBS=1
```

Lưu ý:

- Không để khoảng trắng quanh dấu `=`.
- Mật khẩu chỉ dùng chữ không dấu và số. Ký tự `#` có thể làm mật khẩu bị cắt mất một đoạn.
- `EMAIL_DEV_LOG=1` nghĩa là mã xác minh in ra khung gõ lệnh, không gửi email thật. Chỉ dùng khi chạy thử.

Nhấn **Ctrl + S** để lưu.

### Bước 4. Tạo dữ liệu ban đầu và chạy Backend

```
npm run seed
npm run dev
```

Lệnh đầu tạo tài khoản quản trị. Lệnh sau chạy Backend. Khi thấy dòng `CashZone API: http://localhost:4000` là đã chạy. **Giữ nguyên khung này, không đóng.**

### Bước 5. Chạy Frontend

Mở thêm khung gõ lệnh thứ hai (**Terminal → New Terminal**, chọn Command Prompt):

```
cd frontend
npm install
npm run dev
```

### Bước 6. Mở website

- Trang khách: http://localhost:5173
- Trang quản trị: đăng nhập bằng email và mật khẩu ở Bước 3, rồi mở http://localhost:5173/admin

Khi thử đăng ký tài khoản khách, mã 6 số nằm trong khung đang chạy Backend, ở dòng bắt đầu bằng `[email:dev]`.

Muốn tắt website: bấm vào từng khung lệnh và nhấn **Ctrl + C**. Lần sau chỉ cần chạy lại `npm run dev` trong thư mục `backend` và `frontend`.

---

## Phần 4. Đưa website lên mạng

Làm đúng thứ tự từ Bước 1 đến Bước 8.

### Bước 1. Đưa code lên GitHub

1. Mở GitHub Desktop, đăng nhập tài khoản GitHub.
2. Chọn **File → Add local repository**, chọn thư mục code của bạn.
3. Nếu phần mềm báo thư mục chưa phải là repository, bấm **create a repository**, rồi bấm **Create repository**.
4. Bấm **Publish repository**. **Giữ dấu tích ở ô "Keep this code private"**.
5. Bấm **Publish repository** lần nữa.

Mở github.com để kiểm tra: phải thấy các thư mục `backend`, `frontend`, và **không được** thấy file `backend/.env`.

### Bước 2. Tạo database trên Supabase

**2a. Tạo dự án**

1. Vào https://supabase.com/dashboard, bấm **New project**.
2. **Database Password**: đặt mật khẩu dài, chỉ gồm chữ không dấu và số. Lưu vào file ghi chú.
3. **Region**: chọn **Southeast Asia (Singapore)**.
4. Nếu thấy lựa chọn **Data API**, hãy tắt đi. Website không dùng đến, để bật thì dữ liệu có thể bị truy cập từ ngoài.
5. Bấm **Create new project** và đợi vài phút.

**2b. Lấy chuỗi kết nối**

1. Bấm nút **Connect** ở phía trên trang dự án.
2. Tìm mục **Session pooler**. Không dùng Direct connection vì Render không kết nối được.
3. Chép chuỗi có dạng:

```
postgresql://postgres.abcdxyz:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
```

4. Thay `[YOUR-PASSWORD]`, **kể cả hai dấu ngoặc vuông**, bằng mật khẩu ở 2a.
5. Kiểm tra cổng là `5432`. Lưu chuỗi vào file ghi chú, đặt tên `DATABASE_URL`.

**2c. Lấy chứng chỉ bảo mật**

1. Mở https://supabase.com/dashboard/project/_/database/settings và chọn dự án của bạn. Hoặc bấm biểu tượng **Database** ở cột trái, rồi chọn **Settings** trong phần đó. Đây **không phải** trang Project Settings có hình bánh răng.
2. Kéo xuống phần **SSL Configuration** và tải chứng chỉ. File tải về thường tên `prod-ca-2021.crt`, nằm trong thư mục Downloads.
3. Trong khung gõ lệnh, chạy lệnh sau để đổi file thành một chuỗi dài:

```
node -e "console.log(require('fs').readFileSync(require('os').homedir()+'/Downloads/prod-ca-2021.crt').toString('base64'))"
```

Nếu file của bạn có tên khác thì sửa tên trong lệnh.

4. Chép **toàn bộ** chuỗi vào file ghi chú, đặt tên `PGSSL_CA_B64`. Chuỗi phải nằm trên một dòng.

### Bước 3. Chuẩn bị dịch vụ gửi email

Bước này bắt buộc. Khách đăng ký bằng email và khách rút tiền đều phải nhập mã gửi qua email.

Chọn **một** trong hai cách:

**Cách A: Brevo (chưa có tên miền)**

1. Đăng nhập Brevo, vào phần **Senders** trong cài đặt, thêm email gửi (Gmail của bạn cũng được) và xác minh.
2. Vào phần **SMTP & API → API Keys**, tạo khóa mới. Khóa bắt đầu bằng `xkeysib-`.
3. Lưu vào file ghi chú:

```
BREVO_API_KEY=khóa vừa tạo
BREVO_FROM=Ten Shop <email-da-xac-minh@gmail.com>
```

**Cách B: Resend (đã có tên miền, thư ít bị vào mục spam hơn)**

1. Đăng nhập Resend, vào **Domains → Add Domain**, nhập tên miền.
2. Resend đưa ra một số bản ghi DNS. Thêm chúng vào trang quản lý tên miền, rồi đợi trạng thái chuyển sang **Verified**.
3. Vào **API Keys**, tạo khóa mới. Khóa bắt đầu bằng `re_`.
4. Lưu vào file ghi chú:

```
RESEND_API_KEY=khóa vừa tạo
RESEND_FROM=Ten Shop <hotro@shopcuaban.com>
```

### Bước 4. Đưa Backend lên Render

1. Vào https://dashboard.render.com, bấm **New → Web Service**.
2. Kết nối GitHub và chọn repository ở Bước 1.
3. Điền các ô:

| Ô | Giá trị |
|---|---|
| Name | tên bạn muốn, ví dụ `shopcuaban-api` |
| Language | **Node**. Render có thể tự chọn Docker, hãy đổi lại thành Node |
| Branch | nhánh chứa code, thường là `main` |
| Region | Singapore |
| Root Directory | `backend` |
| Build Command | `npm ci` |
| Start Command | `npm run seed && npm start` |
| Gói (Compute plan) | Free, hoặc gói trả phí |

Nếu không thấy ô Root Directory ngay, tìm trong phần **Advanced**.

**Nếu lỡ tạo bằng Docker** thì không cần tạo lại. Sẽ không có ô Build Command và Start Command, thay vào đó là ô **Docker Command**. Điền vào ô này:

```
/bin/sh -c npm run seed && npm start
```

4. Ở phần biến môi trường (**Environment Variables**), chọn nhập từ `.env` (**Add from .env** hoặc **Import from .env**), rồi dán khối dưới đây sau khi đã điền giá trị của bạn:

```
NODE_VERSION=22
NODE_ENV=production
DATABASE_URL=chuỗi ở Bước 2b
PGSSL_CA_B64=chuỗi ở Bước 2c
JWT_SECRET=chuỗi bí mật mới thứ nhất
CRON_SECRET=chuỗi bí mật mới thứ hai
ADMIN_EMAIL=email-cua-ban@gmail.com
ADMIN_PASSWORD=MatKhauQuanTri123
ADMIN_NAME=Admin
SITE_URL=https://ten-ban.vercel.app
PUBLIC_URL=https://shopcuaban-api.onrender.com
RESEND_REPLY_TO=email-ho-tro-cua-ban@gmail.com
```

Sau đó thêm **2 dòng email** bạn đã lưu ở Bước 3.

Lưu ý:

- Tạo hai chuỗi bí mật **mới** bằng lệnh ở Phần 3, Bước 2. Không dùng lại chuỗi đã chạy thử.
- **Không đổi `JWT_SECRET` sau khi website đã chạy.** Các khóa lưu trong trang quản trị được mã hóa bằng chuỗi này, đổi đi là phải nhập lại hết.
- `SITE_URL` và `PUBLIC_URL` lúc này điền tạm, Bước 7 sẽ sửa cho đúng.

5. Trong **Advanced**, điền **Health Check Path** là `/api/ping`.
6. Bấm **Deploy web service** và đợi. Thành công thì trạng thái là **Live**.
7. Chép địa chỉ Render cấp ở đầu trang, dạng `https://shopcuaban-api.onrender.com`.
8. Mở thử `https://shopcuaban-api.onrender.com/api/ping` trên trình duyệt. Hiện ra một dòng chữ có `ok` là Backend đã chạy.

### Bước 5. Đưa Frontend lên Vercel

1. Vào https://vercel.com/new, bấm **Import** ở repository của bạn.
2. Ở **Root Directory**, bấm **Edit** và chọn thư mục `frontend`.
3. **Framework Preset** để là **Vite**.
4. Mở **Environment Variables**, thêm:

| Name | Value |
|---|---|
| `VITE_API_URL` | địa chỉ Render ở Bước 4, **không** có dấu `/` ở cuối |

5. Bấm **Deploy**. Xong thì chép địa chỉ Vercel cấp, dạng `https://ten-ban.vercel.app`.

Mở địa chỉ này bạn sẽ thấy website, nhưng có thể chưa đăng nhập được. Làm tiếp Bước 6 và 7.

### Bước 6. Gắn tên miền riêng

Chưa có tên miền thì **bỏ qua bước này**.

1. **Địa chỉ API**: trên Render, mở dịch vụ, vào **Settings → Custom Domains → Add Custom Domain**, nhập `api.shopcuaban.com`. Sang trang quản lý tên miền, tạo bản ghi:

| Loại | Tên | Giá trị |
|---|---|---|
| CNAME | `api` | `shopcuaban-api.onrender.com` |

Quay lại Render bấm **Verify**.

2. **Địa chỉ web**: trên Vercel, vào **Settings → Domains**, thêm `shopcuaban.com`. Vercel hiện bản ghi cần tạo, bạn chép y nguyên sang trang quản lý tên miền.
3. Đợi cả hai bên báo hợp lệ. Có khi mất vài giờ.

### Bước 7. Khai báo địa chỉ thật cho hệ thống

Viết ra hai địa chỉ của bạn:

| | Có tên miền riêng | Dùng địa chỉ miễn phí |
|---|---|---|
| ĐỊA CHỈ WEB | `https://shopcuaban.com` | `https://ten-ban.vercel.app` |
| ĐỊA CHỈ API | `https://api.shopcuaban.com` | `https://shopcuaban-api.onrender.com` |

**7a. Trên Render**, vào **Environment**, sửa `SITE_URL` thành ĐỊA CHỈ WEB và `PUBLIC_URL` thành ĐỊA CHỈ API, rồi bấm lưu và deploy.

**7b. Trên Vercel**, vào **Settings → Environment Variables**, sửa `VITE_API_URL` thành ĐỊA CHỈ API.

**7c. Trong code**, thay tên miền và thương hiệu mẫu bằng của bạn:

1. Trong Visual Studio Code nhấn **Ctrl + Shift + H** (macOS: **Cmd + Shift + H**).
2. Bấm dấu `...` bên dưới ô thay thế để hiện thêm ô. Ở ô **files to exclude**, gõ `*.md`.
3. Thay **lần lượt đúng thứ tự** trong bảng. Mỗi dòng: gõ ô tìm, gõ ô thay, rồi bấm nút **Replace All**.

| Thứ tự | Tìm | Thay bằng | Nút `Aa` (Match Case) |
|---|---|---|---|
| 1 | `api.cashzone.vn` | ĐỊA CHỈ API, bỏ `https://` | Tắt |
| 2 | `cashzone.vn` | ĐỊA CHỈ WEB, bỏ `https://` | Tắt |
| 3 | `recashvn.com` | ĐỊA CHỈ WEB, bỏ `https://` | Tắt |
| 4 | `5873068354112377014` | Publisher ID AccessTrade của bạn | Tắt |
| 5 | `CashZone` | Tên thương hiệu của bạn | **Bật** |

Lưu ý:

- **Dòng 4 liên quan đến tiền.** Dãy số đó là mã AccessTrade mẫu. Nếu không thay, hoa hồng của các link AccessTrade sẽ không về tài khoản của bạn. Mã của bạn nằm trong link AccessTrade tạo ra, là dãy số ngay sau `go.isclix.com/deep_link/`. Chưa có tài khoản AccessTrade thì làm dòng này sau, trước khi dùng các sàn ngoài Shopee.
- **Dòng 5**: tên chỉ gồm chữ không dấu và số, viết liền, bắt đầu bằng chữ. Ví dụ `HoanTienPro`. Có dấu cách hay dấu tiếng Việt sẽ làm website lỗi.

4. Logo chữ phải sửa tay ở 3 file:

| File | Tìm | Sửa |
|---|---|---|
| `frontend/src/components/Logo.jsx` | `Cash`, `Zone`, `.VN` | chữ trong logo của bạn (có 2 chỗ mỗi chữ) |
| `frontend/src/components/AppWelcomeGate.jsx` | `>Cash<`, `>Zone<`, `.VN` | như trên |
| `frontend/index.html` | `<b>Cash</b>Zone` | như trên |

5. Thay ảnh trong `frontend/public`, **giữ nguyên tên file và kích thước**: `favicon.png`, `icon-192-v2026.png`, `icon-512-v2026.png`, `apple-touch-icon.png`, `apple-touch-icon-v2026.png`, `logo.svg`, `logo-dark.svg`, `social-cover.jpg`. Thêm một ảnh logo vuông tên `logo.png`.

**7d. Đưa thay đổi lên mạng**: mở GitHub Desktop, gõ một dòng mô tả vào ô **Summary**, bấm **Commit to main**, rồi bấm **Push origin**. Render và Vercel tự cập nhật sau vài phút.

Xong bước này, mở ĐỊA CHỈ WEB và đăng nhập bằng `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

**7e. Đổi lại lệnh khởi động.** Đăng nhập được rồi thì vào Render, **Settings → Start Command**, sửa thành:

```
npm start
```

Nếu bạn dùng Docker: vào **Settings → Docker Command**, xóa trắng ô này và lưu.

Nếu giữ lệnh cũ, mỗi lần Backend khởi động lại, mật khẩu quản trị sẽ bị đặt về giá trị `ADMIN_PASSWORD`.

### Bước 8. Tạo lịch chạy tự động

Lịch này giúp Backend không ngủ, đồng thời kéo đơn và cộng tiền đến hạn cho khách.

1. Đăng nhập https://cron-job.org, tạo cronjob mới.
2. **URL**: ĐỊA CHỈ API thêm `/api/cron/tick`, ví dụ `https://api.shopcuaban.com/api/cron/tick`.
3. Lịch chạy: mỗi **10 phút**.
4. Trong phần nâng cao (**Advanced**), thêm một **Header**: tên `x-cron-secret`, giá trị là `CRON_SECRET` của bạn.
5. Lưu, rồi bấm chạy thử và xem nội dung trả về:
   - Có `"hold":{...}`: đúng.
   - Có `"hold":null`: sai `CRON_SECRET`. Hệ thống vẫn báo `ok` nhưng không xử lý gì.

---

## Phần 5. Cấu hình trong trang quản trị

Đăng nhập, mở ĐỊA CHỈ WEB thêm `/admin`, vào **Cài đặt hệ thống**. Sửa xong mỗi mục, bấm **Lưu cài đặt hệ thống**.

### 5.1. Việc bắt buộc

| Mục | Cần điền |
|---|---|
| Cấu hình Chung | **Tên Website**; **Website frontend URL** là ĐỊA CHỈ WEB; **API public URL** là ĐỊA CHỈ API |
| Cấu hình Chung | **Tỷ Lệ Thuế** và **Tỷ Lệ Chia Hoa Hồng** (xem 5.2) |
| Hoàn tiền Sộp Pe | **Sộp Pe Affiliate ID**: dãy số trong tài khoản Shopee Affiliate của bạn |
| Chiến dịch AccessTrade | **Publisher ID** và **Access Key**, nếu dùng các sàn ngoài Shopee |
| Hỗ trợ & Liên hệ | Email, Zalo, Facebook, Telegram của bạn |
| Cấu hình Rút tiền | Số tiền rút tối thiểu |

Phải kiểm tra lại hai ô URL dù đã khai báo trên Render. Hệ thống ghi nhớ giá trị của lần chạy đầu tiên, sai thì link gửi cho khách sẽ sai.

### 5.2. Tiền hoàn được tính thế nào?

```
Tiền hoàn = Hoa hồng × (1 − Tỷ lệ thuế) × Tỷ lệ chia
```

Ví dụ hoa hồng 10.000đ, thuế `0.10`, tỷ lệ chia `0.70`: khách nhận 10.000 × 0,9 × 0,7 = **6.300đ**.

Điền số thập phân, ví dụ `0.70` là 70%. **Không điền `70`**, vì hệ thống sẽ hiểu là trả hết hoa hồng cho khách.

### 5.3. Kiểm tra email

Vào **Cấu hình Email**, bấm nút **Test** của kênh bạn dùng (Brevo hoặc Resend) và xem hộp thư.

Các ô nhập khóa trên màn hình này hiện chưa có tác dụng. Muốn đổi khóa email, hãy sửa trên Render, phần **Environment**.

---

## Phần 6. Kiểm tra trước khi mở cho khách

Đánh dấu từng mục:

- [ ] Đăng ký một tài khoản khách bằng email khác và nhận được mã xác minh. Hệ thống chỉ nhận các hộp thư phổ biến như Gmail, Outlook, Yahoo, iCloud.
- [ ] Dán một link Shopee, tạo link hoàn tiền, bấm thử và thấy mở đúng sản phẩm. Trên thanh địa chỉ lúc chuyển trang có Affiliate ID của bạn.
- [ ] Trong trang quản trị, thử duyệt đơn và xử lý một lệnh rút tiền.
- [ ] Đăng nhập trang quản trị bằng mật khẩu mạnh, không dùng chung với nơi khác.
- [ ] Đọc lại trang Điều khoản, Chính sách bảo mật, Giới thiệu và sửa cho đúng với đơn vị của bạn.
- [ ] Thay số liệu mẫu trên trang chủ (xem bên dưới).

### Thay số liệu mẫu trên trang chủ

Các con số "Thành viên", "Lượt tạo link", "Đã hoàn tiền" trên trang chủ là **số minh họa**, không phải số thật. Popup kiểu "Minh Khang vừa rút tiền" cũng là nội dung minh họa. Để nguyên khi kinh doanh có thể bị coi là quảng cáo sai sự thật.

**Hiện số thật**: mở `backend/src/routes/public.js`, tìm `router.get('/stats'`. Xóa cả đoạn này:

```js
router.get('/stats', async (_req, res) => {
  try {
    res.json(publicFomoStats());
  } catch (e) {
    res.json(publicFomoStats());
  }
});
```

và dán vào đúng chỗ đó:

```js
router.get('/stats', async (_req, res) => {
  const so = async (sql) => Number((await one(sql))?.n || 0);
  res.json({
    members: await so("SELECT COUNT(*) AS n FROM users WHERE role = 'user'"),
    clicks: await so('SELECT COUNT(*) AS n FROM cashback_links'),
    paidCashback: await so("SELECT COALESCE(SUM(cashback_amount), 0) AS n FROM orders WHERE status = 'paid'"),
  });
});
```

**Tắt popup**: mở `frontend/src/components/Layout.jsx`, tìm và xóa dòng `<SocialProofToast />`.

Sau đó Commit và Push như Bước 7d.

### Về ứng dụng điện thoại

Bộ mã nguồn này là website, **không kèm** file cài ứng dụng Android hay iOS. Các nút "Tải App" trên website chưa dùng được cho tới khi bạn có ứng dụng riêng. Nếu chưa có, hãy yêu cầu bên cung cấp mã nguồn ẩn các nút này. Khách vẫn có thể thêm website ra màn hình chính điện thoại từ trình duyệt.

---

## Phần 7. Vận hành và sao lưu

### Công việc hằng ngày

1. **Quản lý đơn hàng → Đơn hàng hoàn tiền**: xem và duyệt đơn mới. Đơn được duyệt sẽ giữ tiền một số ngày (mặc định 7) rồi mới cộng vào ví khách.
2. **Quản lý đơn hàng → Đối soát tự động**: tải báo cáo từ Shopee Affiliate rồi nhập file CSV, nếu chưa dùng cách kéo đơn tự động ở Phần 8.
3. **Quản lý rút tiền**: bấm **Duyệt thủ công** để hiện mã QR, chuyển khoản cho khách, rồi xác nhận đã chuyển.

### Sao lưu dữ liệu

Nên làm ít nhất mỗi tuần một lần.

1. Trong thư mục `backend`, tạo file tên `.env.online` có 2 dòng `DATABASE_URL=...` và `PGSSL_CA_B64=...` giống trên Render.
2. Trong khung gõ lệnh, vào thư mục `backend`:

Windows (Command Prompt):

```
set DOTENV_CONFIG_PATH=.env.online&& node scripts/backup-supabase.mjs
```

macOS hoặc Linux:

```
DOTENV_CONFIG_PATH=.env.online node scripts/backup-supabase.mjs
```

File sao lưu nằm trong thư mục `backups`. File này chứa thông tin khách hàng, hãy cất ở nơi an toàn.

### Cập nhật website

Sửa code trên máy, rồi Commit và Push bằng GitHub Desktop. Render và Vercel tự cập nhật.

### Quên mật khẩu quản trị

Trên Render, sửa `ADMIN_PASSWORD`, đổi Start Command thành `npm run seed && npm start`, đợi deploy xong và đăng nhập. Sau đó đổi Start Command về `npm start`. Với Docker, xem lệnh tương ứng ở Phần 4, Bước 4.

---

## Phần 8. Các tính năng tùy chọn

### 8.1. Tự kéo đơn Shopee bằng tiện ích Chrome

Làm sau khi đã xong Bước 7c, vì tiện ích cần tên miền của bạn.

1. Mở Chrome, vào `chrome://extensions`.
2. Bật **Developer mode** ở góc trên bên phải.
3. Bấm **Load unpacked**, chọn thư mục `extension-shopee-cookie-sync`.
4. Cũng trên Chrome này, đăng nhập website của bạn bằng tài khoản quản trị.
5. Mở tiện ích, nhập ĐỊA CHỈ API vào ô địa chỉ Backend.
6. Đăng nhập https://affiliate.shopee.vn, rồi bấm nút đồng bộ trong tiện ích.

Cookie Shopee có giá trị như mật khẩu đăng nhập. Chỉ cài tiện ích trên máy của bạn.

### 8.2. TikTok Shop

Muốn có hoa hồng từ TikTok Shop, bạn cần tài khoản RioHub (https://riohub.vn). Vào **Hoàn tiền Tóp Tóp**, điền **RioHub API Key**, **Signing Secret** và **Creator Username**.

Trên RioHub, điền Postback URL là ĐỊA CHỈ API thêm `/api/public/riohub-postback`.

Nếu chưa cấu hình, khách vẫn tạo được link TikTok nhưng **link không có hoa hồng**. Khi đó nên tắt mục **Kích hoạt Hoàn tiền Tóp Tóp Sốp**.

### 8.3. Bot Telegram

1. Trên Telegram, chat với **@BotFather**, gõ `/newbot` và làm theo để lấy token.
2. Chat với **@userinfobot** để lấy ID của bạn.
3. Trên Render, thêm hai biến `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID`, rồi lưu và deploy.
4. Mở bot của bạn, gõ `/start`.

### 8.4. Đăng nhập bằng Google

1. Vào https://console.cloud.google.com, tạo dự án, rồi tạo **OAuth client ID** loại **Web application**.
2. Ở **Authorized redirect URIs**, điền ĐỊA CHỈ API thêm `/api/auth/google/callback`.
3. Trên Render, thêm ba biến:

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://api.shopcuaban.com/api/auth/google/callback
```

---

## Phần 9. Cách khác: chạy tất cả trên một VPS

Dành cho người đã quen dùng máy chủ Linux. Cách này thay cho Render, Vercel và Supabase, dữ liệu lưu trong một file trên VPS. Các lệnh dưới đây dùng cho Ubuntu.

**1. Trỏ tên miền** về địa chỉ IP của VPS bằng bản ghi **A**.

**2. Cài phần mềm:**

```bash
sudo apt update && sudo apt install -y nginx git certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

**3. Chép code** vào `/var/www/cashback`. Trước đó làm Bước 7c của Phần 4, với ĐỊA CHỈ API và ĐỊA CHỈ WEB **đều là** tên miền của bạn.

**4. Cài Backend:**

```bash
cd /var/www/cashback/backend
npm ci
cp .env.example .env
nano .env
```

Trong `.env`, điền `JWT_SECRET`, `CRON_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, phần email, và đặt `SITE_URL`, `PUBLIC_URL` cùng là `https://shopcuaban.com`. Để trống `DATABASE_URL`. Sau đó:

```bash
npm run seed
```

**5. Đóng gói giao diện:**

```bash
cd /var/www/cashback/frontend
npm ci
npm run build
```

**6. Chạy Backend và cho tự bật lại khi VPS khởi động:**

```bash
cd /var/www/cashback
pm2 start ecosystem.config.cjs --only cashback-backend
pm2 save
pm2 startup
```

Lệnh cuối in ra một dòng lệnh, chép và chạy dòng đó.

**7. Cấu hình Nginx và HTTPS** (thay `shopcuaban.com` bằng tên miền của bạn):

```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/cashback
sudo sed -i 's/yourdomain.com/shopcuaban.com/g' /etc/nginx/sites-available/cashback
sudo ln -s /etc/nginx/sites-available/cashback /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d shopcuaban.com -d www.shopcuaban.com
```

VPS chạy liên tục nên không cần cron-job.org. Sao lưu bằng cách dừng Backend (`pm2 stop cashback-backend`), chép thư mục `backend/data` ra nơi khác, rồi chạy lại (`pm2 start cashback-backend`).

---

## Phần 10. Lỗi thường gặp

### Khi chạy trên máy

| Bạn thấy | Cách xử lý |
|---|---|
| `'npm' is not recognized` | Chưa cài Node.js hoặc chưa khởi động lại máy sau khi cài |
| `running scripts is disabled on this system` | Bạn đang dùng PowerShell. Đổi sang **Command Prompt** (Phần 2.4) |
| `JWT_SECRET đang là giá trị mẫu` hoặc `CRON_SECRET đang là giá trị mẫu` | Chưa thay chuỗi bí mật trong `.env` (Phần 3, Bước 2 và 3) |
| `EADDRINUSE` hoặc `Port 4000 đang bận` | Backend đang chạy ở khung khác. Nhấn Ctrl + C ở khung đó |
| Sai mật khẩu quản trị | Sửa `ADMIN_PASSWORD` trong `.env`, chạy lại `npm run seed` |

### Khi chạy trên mạng

Xem lỗi Backend ở Render, mục **Logs**.

| Bạn thấy | Cách xử lý |
|---|---|
| `password authentication failed` | Sai mật khẩu trong `DATABASE_URL` |
| `DATABASE_URL không hợp lệ` | Chuỗi bị thiếu, còn `[YOUR-PASSWORD]`, hoặc mật khẩu có ký tự đặc biệt. Đặt lại mật khẩu database chỉ gồm chữ và số, ở cùng trang với SSL Configuration (Bước 2c) |
| `self-signed certificate in certificate chain` | Thiếu hoặc chép thiếu `PGSSL_CA_B64` (Bước 2c) |
| `connect ENETUNREACH 2406:...:5432`, hoặc `ENOTFOUND db....supabase.co` | `DATABASE_URL` đang là Direct connection. Đổi sang chuỗi **Session pooler** (Bước 2b). Chuỗi đúng có chữ `pooler.supabase.com` |
| `MaxClientsInSessionMode` | Quá nhiều kết nối. Đợi vài phút rồi deploy lại, hoặc tăng Pool Size trong phần cài đặt database của Supabase |
| `JWT_SECRET phải được cấu hình tối thiểu 32 ký tự` | Chuỗi bí mật quá ngắn, tạo lại bằng lệnh ở Phần 3 |
| Website báo "Không kết nối được máy chủ" | Đợi 1 phút rồi tải lại, vì Backend có thể đang ngủ. Vẫn lỗi thì kiểm tra `SITE_URL` trên Render có giống hệt địa chỉ trên trình duyệt không (có `https://`, không có `/` ở cuối), và `VITE_API_URL` trên Vercel |
| Sửa `VITE_API_URL` mà không thấy đổi | Vercel chỉ nhận giá trị mới khi deploy lại. Vào **Deployments**, chọn **Redeploy** |
| Khách không nhận được email | Xem Logs trên Render, tìm `[email`. Kiểm tra khóa và email gửi đã xác minh. Với Brevo, kiểm tra thêm mục bảo mật có đang chặn IP lạ không |
| Link gửi khách bị sai tên miền | Sửa hai ô URL trong **Cấu hình Chung** (Phần 5.1) |
| Ảnh đại diện của khách biến mất | Giới hạn của Render gói miễn phí (Phần 1) |

### Khi cần hỗ trợ

Gửi cho bên cung cấp: bạn đang ở bước nào, ảnh chụp màn hình lỗi, và 20 dòng cuối trong Logs. **Che hết** mật khẩu, `DATABASE_URL`, `JWT_SECRET` và các API Key trước khi gửi.
