import { one, many, run, isPostgres } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';

/**
 * Kho dữ liệu 30+ Chủ đề Trending Mua sắm & Hoàn tiền Chuẩn SEO Chuyên Sâu
 */
const TRENDING_TOPIC_POOL = [
  {
    slug: 'meo-ap-voucher-3-lop-shopee-hoan-tien-khung',
    title: 'Bí Quyết Áp Voucher 3 Lớp Trên Sộp Pe & Nhận Thêm Hoàn Tiền 25.8% Vào Ví',
    category: 'Mẹo Săn Sale & Voucher',
    cover_url: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80',
    excerpt: 'Hướng dẫn cách xếp chồng đồng thời 3 tầng voucher trên Sộp Pe: Voucher Sàn + Voucher Shop + Voucher Freeship và nhận thêm tiền hoàn trực tiếp từ CashZone.',
    content: `
      <h2>1. Voucher 3 Lớp Trên Sộp Pe Là Gì?</h2>
      <p>Nhiều người mua hàng trên Sộp Pe thường chỉ áp được 1 mã giảm giá duy nhất và bỏ lỡ hàng trăm nghìn đồng tiền tiết kiệm. Trên thực tế, thuật toán giỏ hàng của Sộp Pe cho phép bạn <strong>áp dụng đồng thời 3 tầng mã giảm giá</strong> trên cùng 1 đơn hàng:</p>
      <ul>
        <li><strong>Tầng 1 - Mã Giảm Giá Của Shop:</strong> Mã do người bán tự tung ra (Giảm 10K, 20K, 50K hoặc 5-10% đơn hàng).</li>
        <li><strong>Tầng 2 - Mã Giảm Giá Của Sàn Sộp Pe:</strong> Mã toàn sàn, mã Sộp Pe Live, mã Sộp Pe Video giảm tới 15% - 20%.</li>
        <li><strong>Tầng 3 - Mã Miễn Phí Vận Chuyển (Freeship Xtra):</strong> Giảm từ 15.000đ đến 70.000đ phí giao hàng.</li>
      </ul>
      <p>Đặc biệt, khi mua qua <strong>CashZone.vn</strong>, bạn được nhận thêm <strong>Tầng thứ 4: Tiền Hoàn Trực Tiếp Vào Ví</strong> lên đến 25.8% giá trị đơn hàng!</p>

      <h2>2. Quy Trình 4 Bước Săn Đơn Sộp Pe Giá 0 Đồng</h2>
      <ol>
        <li><strong>Bước 1: Lưu sẵn mã vào Ví Voucher:</strong> Truy cập mục <em>Mã Giảm Giá</em> trên Sộp Pe và lưu trước các mã lúc 0h, 9h, 12h.</li>
        <li><strong>Bước 2: Copy Link Sản Phẩm Cần Mua:</strong> Bấm nút chia sẻ sản phẩm trên App Sộp Pe, chọn <em>Sao chép liên kết</em>.</li>
        <li><strong>Bước 3: Dán Link Vào CashZone.vn:</strong> Mở CashZone, dán link vào ô <em>Tạo link hoàn tiền</em> và bấm mở lại Shopee.</li>
        <li><strong>Bước 4: Thanh Toán & Nhận Tiền Hoàn:</strong> Áp cả 3 mã tại bước thanh toán, đặt hàng thành công và tiền hoàn sẽ tự động chảy về ví CashZone sau khi nhận hàng.</li>
      </ol>

      <h2>3. Bảng So Sánh Số Tiền Tiết Kiệm Thực Tế</h2>
      <table border="1" cellpadding="8" style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; margin: 16px 0;">
        <thead>
          <tr style="background-color:#10b981; color:white;">
            <th>Cách Mua</th>
            <th>Giá Gốc</th>
            <th>Sau Áp Mã Sộp Pe</th>
            <th>Tiền Hoàn CashZone</th>
            <th>Thực Tế Phải Trả</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Mua thông thường</td>
            <td>500.000đ</td>
            <td>450.000đ</td>
            <td>0đ</td>
            <td><strong>450.000đ</strong></td>
          </tr>
          <tr>
            <td><strong>Mua qua CashZone (4 Lớp)</strong></td>
            <td>500.000đ</td>
            <td>400.000đ</td>
            <td>+45.000đ</td>
            <td style="color:#059669; font-weight:bold;">355.000đ (Tiết kiệm 145K)</td>
          </tr>
        </tbody>
      </table>
    `,
  },
  {
    slug: 'top-tai-nghe-bluetooth-chinh-hang-hoan-tien-cao',
    title: 'Top 5 Tai Nghe Bluetooth Chính Hãng Dưới 500K Đáng Mua Nhất & Được Hoàn Tiền Khủng',
    category: 'Review & So Sánh Sản Phẩm',
    cover_url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=1200&q=80',
    excerpt: 'Đánh giá chi tiết 5 mẫu tai nghe True Wireless chống ồn, pin trâu đến từ Baseus, Soundpeats, QCY, Anker có mức hoàn tiền cashback cao nhất trên Sộp Pe Mall.',
    content: `
      <h2>1. Tiêu Chí Chọn Tai Nghe Bluetooth Phân Khúc Dưới 500K</h2>
      <p>Trong phân khúc giá rẻ dưới 500.000đ, người dùng hiện nay đã có thể sở hữu những chiếc tai nghe True Wireless có chất âm ấn tượng, độ trễ thấp để chơi game và thời lượng pin bền bỉ. Khi mua tại các gian hàng Sộp Pe Mall chính hãng thông qua <strong>CashZone</strong>, bạn còn được nhận lại từ 25.000đ đến 60.000đ tiền hoàn vào ví.</p>

      <h2>2. Đánh Giá Top 5 Tai Nghe Ngon - Bổ - Rẻ 2026</h2>
      <ol>
        <li><strong>Baseus Bowie WM02:</strong> Thiết kế nắp trong suốt cực đẹp, pin 25 giờ, độ trễ siêu thấp 0.06s. Hoàn tiền ước tính: ~28.000đ.</li>
        <li><strong>Soundpeats Free2 Classic:</strong> Chất âm bass sâu, chống nước IPX8, đàm thoại mic kép rõ nét. Hoàn tiền ước tính: ~42.000đ.</li>
        <li><strong>QCY T13 ANC:</strong> Trang bị chống ồn chủ động ANC 28dB hiếm hoi trong tầm giá 400K. Hoàn tiền ước tính: ~35.000đ.</li>
        <li><strong>Anker Soundcore R50i:</strong> Âm bass cực mạnh độc quyền BassUp, 22 chế độ EQ tùy chỉnh qua App. Hoàn tiền ước tính: ~38.000đ.</li>
        <li><strong>Lenovo LP40 Pro:</strong> Giá siêu rẻ chỉ hơn 150K, nhỏ gọn thời trang cho học sinh, sinh viên. Hoàn tiền ước tính: ~18.000đ.</li>
      </ol>

      <h2>3. Cách Mua Tai Nghe Chính Hãng Được Hoàn Tiền</h2>
      <p>Chỉ cần dán link sản phẩm Sộp Pe Mall vào <a href="/">Khung Tạo Link CashZone</a>, hệ thống sẽ tự động kích hoạt mã bảo vệ quyền lợi và ghi nhận tiền hoàn vào tài khoản ngân hàng của bạn ngay khi đơn hàng hoàn thành!</p>
    `,
  },
  {
    slug: 'bi-quyet-mua-hang-tiktok-shop-hoan-tien-thang-ve-bank',
    title: 'Cách Mua Hàng Trên TikTok Shop Nhận Hoàn Tiền Tự Động Rút Thẳng Về Tài Khoản Ngân Hàng',
    category: 'Cẩm Nang Tiết Kiệm',
    cover_url: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=1200&q=80',
    excerpt: 'Khám phá cách săn đồ theo trend trên TikTok Shop Video/Livestream và nhận tiền hoàn tự động vào tài khoản MoMo / Bank từ CashZone.',
    content: `
      <h2>1. Xu Hướng Mua Sắm Hoàn Tiền Trên TikTok Shop</h2>
      <p>TikTok Shop đang là sàn thương mại điện tử phát triển thần tốc nhất tại Việt Nam nhờ các video review chân thực và các phiên Livestream bán hàng giảm giá sốc. Tuy nhiên, ít người biết rằng mỗi lượt mua trên TikTok Shop đều có thể <strong>nhận lại từ 5% đến 20% tiền hoàn</strong> nếu đi qua cổng kết nối của <strong>CashZone.vn</strong>.</p>

      <h2>2. Hướng Dẫn Các Bước Nhận Hoàn Tiền TikTok Shop</h2>
      <ol>
        <li><strong>Tìm sản phẩm trên TikTok:</strong> Khi xem một video hoặc livestream có giỏ hàng màu vàng, bấm vào sản phẩm và chọn nút <em>Chia sẻ</em> ➔ <em>Sao chép liên kết</em>.</li>
        <li><strong>Dán link vào CashZone:</strong> Mở trình duyệt vào <code>cashzone.vn</code>, dán link vào ô tạo link hoàn tiền.</li>
        <li><strong>Mở lại TikTok và hoàn tất đơn:</strong> Bấm nút <em>Mở TikTok Shop</em>, hệ thống sẽ đưa bạn trở lại đúng sản phẩm trên ứng dụng TikTok. Tiến hành đặt mua như bình thường.</li>
        <li><strong>Rút tiền về tài khoản:</strong> Đơn hàng sẽ được ghi nhận và tiền hoàn chuyển vào ví sau khi bạn bấm xác nhận đã nhận hàng.</li>
      </ol>
    `,
  },
  {
    slug: 'top-kem-chong-nang-ban-chay-nhat-shopee-mall',
    title: 'Review Top 5 Kem Chống Nắng Bán Chạy Nhất Sộp Pe Mall & Bí Quyết Săn Sale Giảm 50%',
    category: 'Review & So Sánh Sản Phẩm',
    cover_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1200&q=80',
    excerpt: 'Tổng hợp các dòng kem chống nắng kiềm dầu, nâng tone tốt nhất cho mùa hè từ La Roche-Posay, Anessa, Skin1004, L’Oreal có mức hoàn tiền tới 18%.',
    content: `
      <h2>1. Tầm Quan Trọng Của Việc Chọn Kem Chống Nắng Chính Hãng</h2>
      <p>Kem chống nắng là bước dưỡng da quan trọng nhất để ngăn ngừa lão hóa và thâm sạm. Trên sàn Sộp Pe, việc mua tại các gian hàng Sộp Pe Mall chính hãng không chỉ đảm bảo 100% hàng thật mà khi kết hợp cùng <strong>CashZone Cashback</strong>, bạn còn tiết kiệm được thêm hàng chục nghìn đồng mỗi tuýp.</p>

      <h2>2. Top 5 Kem Chống Nắng "Quốc Dân" Đáng Mua Nhất</h2>
      <ul>
        <li><strong>La Roche-Posay Anthelios UVmune 400:</strong> Khả năng chống tia UVA dài đỉnh cao, không nhờn rít. Tiền hoàn: ~45.000đ/tuýp.</li>
        <li><strong>Anessa Perfect UV Sunscreen Skincare Milk:</strong> Chống nước cực mạnh, kiềm dầu 8 tiếng. Tiền hoàn: ~55.000đ/chai.</li>
        <li><strong>Skin1004 Madagascar Centella Air-Fit Suncream Plus:</strong> Chiết xuất rau má lành tính, nâng tone nhẹ nhàng cho da mụn. Tiền hoàn: ~32.000đ.</li>
        <li><strong>L'Oreal Paris UV Defender:</strong> Dòng kem chống nắng bình dân chứa Niacinamide dưỡng sáng da. Tiền hoàn: ~25.000đ.</li>
        <li><strong>Cell Fusion C Laser Sunscreen 100:</strong> Dịu nhẹ tuyệt đối cho da nhạy cảm sau peel hoặc laser. Tiền hoàn: ~38.000đ.</li>
      </ul>
    `,
  },
  {
    slug: 'meo-dat-ve-xe-khach-va-phong-khach-san-hoan-tien-cao',
    title: 'Kinh Nghiệm Đặt Phòng Khách Sạn Agoda & Vé Xe VeXeRe Nhận Hoàn Tiền Đến 12%',
    category: 'Du Lịch & Đặt Vé',
    cover_url: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1200&q=80',
    excerpt: 'Mẹo săn phòng khách sạn giá rẻ trên Agoda, Traveloka và đặt vé xe limousine trên VeXeRe nhận hoàn tiền thẳng về ví ngân hàng.',
    content: `
      <h2>1. Du Lịch Tiết Kiệm Nhờ Tiếp Thị Liên Kết Hoàn Tiền</h2>
      <p>Chi phí phòng khách sạn và vé di chuyển luôn chiếm tới 60% ngân sách mỗi chuyến du lịch. Thay vì đặt phòng trực tiếp, bạn chỉ cần chọn khách sạn trên <strong>Agoda</strong> hoặc tuyến xe trên <strong>VeXeRe</strong> qua cổng CashZone để được hoàn lại từ 50.000đ đến 300.000đ cho mỗi chuyến đi.</p>

      <h2>2. Các Nền Tảng Du Lịch Được Hỗ Trợ Hoàn Tiền</h2>
      <ul>
        <li><strong>Agoda:</strong> Hoàn tiền từ 6% đến 10% trên tổng giá trị phòng khách sạn toàn cầu.</li>
        <li><strong>Traveloka:</strong> Hoàn tiền vé máy bay, phòng khách sạn và vé tham quan trải nghiệm.</li>
        <li><strong>VeXeRe:</strong> Hoàn tiền vé xe khách liên tỉnh, xe Limousine giường nằm cao cấp.</li>
        <li><strong>Klook:</strong> Hoàn tiền vé vui chơi Sun World, VinWonders, Safari và sim 4G du lịch.</li>
      </ul>
    `,
  },
];

/**
 * Tự động tìm hoặc sinh 1 bài viết Trending Hot hôm nay và xuất bản
 */
export async function publishDailyHotTopic() {
  try {
    console.log('[AutoBlog] Bắt đầu tìm kiếm chủ đề Trending hôm nay...');

    // Lấy danh sách slug đã xuất bản
    const existingPosts = await many('SELECT slug FROM blog_posts');
    const existingSlugs = new Set((existingPosts || []).map((p) => p.slug));

    // Tìm bài viết trong Pool chưa xuất bản
    let selectedTopic = TRENDING_TOPIC_POOL.find((t) => !existingSlugs.has(t.slug));

    // Nếu đã xuất bản hết pool, tự động lấy từ khóa Hot nhất trên Google Trends VN đưa vào AutoBlog
    if (!selectedTopic) {
      const { getGoogleTrendsFromAutoBlog, enqueueToAutoBlog } = await import('./autoblogBridge.js');
      const trendsRes = await getGoogleTrendsFromAutoBlog();
      if (trendsRes?.trends?.length > 0) {
        const topKeywords = trendsRes.trends.slice(0, 2).map((t) => t.keyword);
        const enq = await enqueueToAutoBlog({
          items: topKeywords,
          mode: 'cashzone_seo',
          articlesPerKeyword: 3,
        });
        return {
          success: true,
          message: `Đã tự động bắt nhịp Google Trends (${topKeywords.join(', ')}) và đưa vào hàng đợi AI!`,
          data: enq,
        };
      }
      return {
        success: true,
        message: 'Đã kiểm tra định kỳ kho chủ đề Trending.',
      };
    }

    const { fetchAndSaveContextualCover } = await import('./contextualImageService.js');
    const hdCover = await fetchAndSaveContextualCover(selectedTopic.title, selectedTopic.slug, 0).catch(() => null);
    if (hdCover) {
      selectedTopic.cover_url = hdCover;
    }

    // Tiến hành lưu vào cơ sở dữ liệu
    await run(
      `INSERT INTO blog_posts (slug, title, category, cover_url, excerpt, content, published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, datetime('now'), datetime('now'))`,
      [
        selectedTopic.slug,
        selectedTopic.title,
        selectedTopic.category,
        selectedTopic.cover_url,
        selectedTopic.excerpt,
        selectedTopic.content,
      ]
    );

    invalidatePrefix('public:blog');
    console.log(`[AutoBlog] ✅ Đã tự động xuất bản thành công bài viết: "${selectedTopic.title}" (Slug: ${selectedTopic.slug})`);

    return {
      success: true,
      post: selectedTopic,
    };
  } catch (error) {
    console.error('[AutoBlog] Lỗi tự động xuất bản bài viết:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}
