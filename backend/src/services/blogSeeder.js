import { one, run, isPostgres } from '../db/schema.js';

const BLOG_POSTS = [
  {
    slug: 'huong-dan-san-voucher-highlands-coffee-qr',
    title: 'Hướng Dẫn Săn Voucher Highlands Coffee Miễn Phí & Quét Mã QR Nhận Ưu Đãi Tại Quầy 2026',
    category: 'Voucher & Ưu Đãi',
    cover_url: '/brands/highlands.png',
    excerpt: 'Hướng dẫn chi tiết từng bước lấy mã QR giảm giá Highlands Coffee chính hãng miễn phí. Đưa màn hình điện thoại cho thu ngân quét mã tại quầy cực kỳ đơn giản!',
    content: `
      <h2>1. Giới Thiệu Cổng Săn Voucher Highlands Coffee Độc Quyền</h2>
      <p>Highlands Coffee là chuỗi cà phê lớn nhất tại Việt Nam với hàng trăm cửa hàng phủ khắp 63 tỉnh thành. Để tri ân khách hàng mua sắm và thưởng thức đồ uống hàng ngày, <strong>CashZone</strong> hợp tác cùng đối tác chính thức ra mắt <strong>Cổng Săn Voucher Highlands Coffee Độc Quyền</strong> tại địa chỉ <code>/highlands</code>.</p>
      
      <p>Khi sử dụng tiện ích này, bạn có thể dễ dàng nhận các mã ưu đãi giảm giá sâu như: <em>Mua 2 ly tặng 1 ly, Giảm 30K cho hóa đơn 135K, Giảm 65K cho hóa đơn 249K</em> mà không tốn bất kỳ chi phí nào!</p>

      <h2>2. Hướng Dẫn Các Bước Lấy Mã QR & Quét Mã Tại Quầy Highlands</h2>
      <ol>
        <li><strong>Bước 1: Truy cập Cổng Săn Voucher</strong><br>Mở ứng dụng hoặc website CashZone, bấm vào mục <strong>☕ Voucher Highlands</strong> trên thanh menu chính.</li>
        <li><strong>Bước 2: Chọn Mã Ưu Đãi Phù Hợp</strong><br>Duyệt qua danh sách mã ưu đãi được phân loại theo danh mục: <em>Trà & Freeze, Cà Phê & Phin, Bánh & Combo</em>.</li>
        <li><strong>Bước 3: Bấm "Lấy Mã Ngay"</strong><br>Hệ thống tự động kích hoạt phiên làm việc bảo mật và chuyển tiếp trực tiếp sang ứng dụng Zalo Mini App chính thức của Highlands Coffee.</li>
        <li><strong>Bước 4: Đưa Màn Hình Cho Thu Ngân Quét Mã</strong><br>Tại quầy thu ngân Highlands Coffee, bạn chỉ cần đưa màn hình điện thoại hiển thị Mã QR Code / Barcode cho nhân viên thu ngân quét mã trước khi thanh toán. Chiết khấu sẽ được trừ trực tiếp vào hóa đơn!</li>
      </ol>

      <h2>3. Những Lưu Ý Quan Trọng Khi Sử Dụng Voucher Highlands QR</h2>
      <ul>
        <li>Voucher áp dụng tại tất cả cửa hàng Highlands Coffee trên toàn quốc (trừ các cửa hàng tại Sân bay và VinWonders).</li>
        <li>Mỗi mã QR có hiệu lực sử dụng trong ngày và được cấp lại miễn phí mỗi khi bạn truy cập qua CashZone.</li>
        <li>Có thể kết hợp nhiều ưu đãi trên các hóa đơn khác nhau khi đi cùng bạn bè, đồng nghiệp.</li>
      </ul>

      <p>👉 <strong>Thử ngay:</strong> Truy cập ngay <a href="/highlands">Kho Voucher Highlands Coffee CashZone</a> để lấy mã ưu đãi đồ uống hôm nay!</p>
    `,
  },
  {
    slug: 'tong-hop-ma-giam-gia-highlands-coffee',
    title: 'Tổng Hợp Mã Giảm Giá Highlands Coffee HOT Nhất: Mua 1 Tặng 1, Mua 2 Tặng 1 & Giảm 65K',
    category: 'Cẩm Nang Săn Deal',
    cover_url: '/brands/highlands.png',
    excerpt: 'Cập nhật danh sách đầy đủ các mã ưu đãi Highlands Coffee mới nhất 2026. Mua 2L tặng 1S PhinĐI, Giảm 30K bill 135K, Giảm 65K bill 249K áp dụng toàn quốc.',
    content: `
      <h2>1. Danh Sách Mã Ưu Đãi Highlands Coffee Đang Áp Dụng</h2>
      <p>Dưới đây là tổng hợp các mã giảm giá Highlands Coffee đang hoạt động trên hệ thống CashZone được đồng bộ trực tiếp từ tổng kho voucher chính thức:</p>

      <table border="1" cellpadding="8" style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; margin: 16px 0;">
        <thead>
          <tr style="background-color:#8b0000; color:white;">
            <th>Tên Ưu Đãi</th>
            <th>Nội Dung Ưu Đãi</th>
            <th>Điều Kiện Áp Dụng</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Mua 2 Tặng 1</strong></td>
            <td>Mua 2 ly cỡ L kích cỡ bất kỳ tặng 1 ly PhinĐI cỡ S miễn phí</td>
            <td>Áp dụng toàn bộ menu đồ uống trà & cà phê</td>
          </tr>
          <tr>
            <td><strong>Giảm 30.000đ</strong></td>
            <td>Giảm ngay 30K trực tiếp vào hóa đơn</td>
            <td>Áp dụng hóa đơn từ 135.000đ trở lên</td>
          </tr>
          <tr>
            <td><strong>Giảm 65.000đ</strong></td>
            <td>Giảm trực tiếp 65.000đ khi đi nhóm đông</td>
            <td>Áp dụng hóa đơn từ 249.000đ trở lên</td>
          </tr>
        </tbody>
      </table>

      <h2>2. Mẹo Sử Dụng Voucher Tiết Kiệm Tối Đa Tại Quầy</h2>
      <p>Nên mở trang <a href="/highlands">CashZone Voucher Highlands</a> trước khi tới lượt gọi món để lấy mã vạch nhanh chóng, tránh phải chờ đợi sóng yếu tại quầy!</p>
    `,
  },
  {
    slug: 'huong-dan-tao-link-hoan-tien-shopee-tiktok-agoda-vexere',
    title: 'Hướng Dẫn Mua Sắm & Đặt Phòng Khách Sạn Hoàn Tiền Trên CashZone (Sộp Pe, Tóp Tóp, Agoda, VeXeRe)',
    category: 'Hướng Dẫn Sử Dụng',
    cover_url: '/brands/soppe-logo.svg',
    excerpt: 'Cách tạo link hoàn tiền tự động 2 giây từ Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Agoda, VeXeRe, Traveloka. Tích lũy số dư và rút tiền về tài khoản ngân hàng dễ dàng.',
    content: `
      <h2>1. CashZone Hoàn Tiền Là Gì?</h2>
      <p><strong>CashZone</strong> là nền tảng tích lũy hoàn tiền mua sắm đa sàn hàng đầu Việt Nam. Khi bạn mua hàng Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Tiki hoặc đặt vé xe VeXeRe, đặt phòng Agoda qua link CashZone, thương hiệu sẽ trích một phần chi phí quảng cáo để thưởng lại tiền mặt cho bạn!</p>

      <h2>2. Quy Trình 3 Bước Dán Link 2 Giây Đơn Giản</h2>
      <ol>
        <li><strong>Bước 1: Copy link sản phẩm hoặc chuyến xe/khách sạn</strong><br>Mở app Sộp Pe/TikTok/Agoda, bấm nút <em>Chia sẻ ➔ Sao chép liên kết</em>.</li>
        <li><strong>Bước 2: Dán vào ô Tạo Link CashZone</strong><br>Bấm nút <strong>⚡ Tạo link</strong> trên thanh điều hướng đáy di động hoặc dán trực tiếp tại <a href="/links">Trang Tạo Link CashZone</a>.</li>
        <li><strong>Bước 3: Mở ứng dụng và mua hàng bình thường</strong><br>Bấm <em>Mở ứng dụng</em> để hoàn tất đặt hàng. Tiền hoàn sẽ tự động ghi nhận vào ví sau 24-48 giờ!</li>
      </ol>
    `,
  },
  {
    slug: 'meo-san-deal-do-uong-voucher-0d-tiet-kiem-cho-dan-van-phong',
    title: 'Mẹo Săn Deal Đồ Uống & Voucher 0Đ Tiết Kiệm Chi Phí Mỗi Ngày Cho Dân Văn Phòng & Sinh Viên',
    category: 'Mẹo Tiết Kiệm',
    cover_url: '/brands/thecoffeehouse.png',
    excerpt: 'Bật mí chiến lược tiết kiệm chi phí cà phê, ăn uống và mua sắm cá nhân lên tới 2.000.000đ mỗi tháng cho dân văn phòng và sinh viên với CashZone.',
    content: `
      <h2>1. Chi Phí Ăn Uống & Cà Phê Hàng Tháng — Con Số Không Nhỏ</h2>
      <p>Với dân văn phòng và sinh viên, thói quen uống 1 ly cà phê mỗi ngày có thể tiêu tốn từ 1.000.000đ đến 2.500.000đ mỗi tháng. Nếu biết cách tận dụng các công cụ săn deal thông minh, bạn hoàn toàn có thể giảm một nửa chi phí này!</p>
    `,
  },
  {
    slug: 'thong-bao-nang-cap-cashzone-2026-ho-tro-10-san-tmdt-cong-voucher-highlands-the-coffee-house',
    title: 'CashZone Nâng Cấp Hệ Thống 2026: Hỗ Trợ 10+ Sàn Thương Mại Điện Tử & Cổng Voucher Đồ Uống Highlands, The Coffee House',
    category: 'Tin Tức Hệ Thống',
    cover_url: '/brands/thecoffeehouse.png',
    excerpt: 'CashZone chính thức ra mắt phiên bản nâng cấp 2026 hỗ trợ hoàn tiền 10+ đối tác hàng đầu (Sộp Pe, Tóp Tóp, Là Zá Đà, Agoda, VeXeRe...) cùng Cổng Voucher QR Highlands Coffee & The Coffee House.',
    content: `
      <h2>1. Đột Phá Nâng Cấp Giao Diện & Tính Năng 2026</h2>
      <p>Nhằm mang lại trải nghiệm tích lũy hoàn tiền mượt mà và uy tín nhất cho toàn thể cộng đồng thành viên, <strong>CashZone.Vn</strong> hân hạnh thông báo nâng cấp toàn diện hệ thống với những cải tiến nổi bật:</p>
      
      <ul>
        <li><strong>Tích hợp 10+ Thương Hiệu Đối Tác Hàng Đầu:</strong> Không chỉ dừng lại ở Sộp Pe và Tóp Tóp Sốp, hệ thống hiện tại hỗ trợ tạo link hoàn tiền tự động cho <strong>Là Zá Đà, Tiki, Agoda APAC, VeXeRe Web, Traveloka, CellphoneS</strong>.</li>
        <li><strong>Tiện Ích Dán Link 2S Toàn Hệ Thống:</strong> Mở ngay khung Dán Link 2s từ bất kỳ trang nào bằng nút bấm linh hoạt <code>⚡ Tạo link</code> dưới thanh menu mobile.</li>
        <li><strong>Ra Mắt Cổng Voucher Đồ Uống Độc Quyền:</strong> Săn miễn phí mã QR ưu đãi từ <strong>Highlands Coffee, The Coffee House, KOKOMI Masan</strong> quét trực tiếp tại quầy thu ngân.</li>
      </ul>

      <h2>2. Hướng Dẫn Nhận Voucher Đồ Uống Miễn Phí</h2>
      <p>Truy cập ngay <a href="/highlands">Cổng Voucher Highlands Coffee</a> hoặc chọn mục Voucher Đồ Uống để nhận ngay mã ưu đãi Mua 1 Tặng 1 và Giảm 65K cực hời!</p>
    `,
  },
  {
    slug: 'tong-hop-ma-giam-gia-the-coffee-house-va-kokomi-masan',
    title: 'Tổng Hợp Mã Giảm Giá The Coffee House & Voucher Quà Tặng KOKOMI Masan HOT Nhất 2026',
    category: 'Voucher & Ưu Đãi',
    cover_url: '/brands/thecoffeehouse.png',
    excerpt: 'Hướng dẫn nhận mã ưu đãi The Coffee House (Mua 1 Tặng 1, Giảm 50K) và tham gia Zalo Mini App KOKOMI Masan đổi quà tặng giá trị.',
    content: `
      <h2>1. Ưu Đãi Đồ Uống Độc Quyền The Coffee House</h2>
      <p>The Coffee House là thương hiệu cà phê quen thuộc với thiết kế không gian hiện đại và đồ uống thơm ngon. Thông qua CashZone, bạn có thể truy cập Zalo Mini App chính chủ The Coffee House để lấy các mã giảm giá đặc biệt:</p>
      <ul>
        <li>Mã giảm 50.000đ cho hóa đơn đồ uống nguyên giá.</li>
        <li>Ưu đãi Mua 1 Tặng 1 cho các dòng trà trái cây và Cà Phê Sữa Đá.</li>
        <li>Đổi quà tặng combo bánh ngọt nướng giòn tan.</li>
      </ul>

      <h2>2. Tham Gia Zalo Mini App KOKOMI Masan Nhận Quà Tận Tay</h2>
      <p>Chiến dịch KOKOMI Masan cho phép thành viên tham gia quay số trúng thưởng, nhận mã voucher đổi quà thực phẩm gia đình vô cùng giá trị qua Zalo Mini App.</p>
    `,
  },
];

export async function seedBlogPostsIfEmpty() {
  try {
    for (const p of BLOG_POSTS) {
      const existing = await one('SELECT id FROM blog_posts WHERE slug = ?', [p.slug]);
      if (!existing) {
        await run(
          `INSERT INTO blog_posts (slug, title, category, cover_url, excerpt, content, published, views, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, 150, ${isPostgres ? 'NOW()' : "datetime('now')"})`,
          [p.slug, p.title, p.category, p.cover_url, p.excerpt, p.content]
        );
        console.log(`[blogSeeder] Seeded article: ${p.title}`);
      }
    }
  } catch (e) {
    console.warn('[blogSeeder] Error seeding blog posts:', e.message);
  }
}
