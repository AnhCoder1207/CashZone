import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), '../data/cashback.db');
const db = new Database(dbPath);

const blogs = [
  {
    slug: 'cach-lay-ma-giam-gia-shopee-cho-nguoi-moi',
    title: 'Cách lấy mã giảm giá Shopee cho người mới (Cập nhật 2026)',
    excerpt: 'Tổng hợp toàn bộ cách lấy mã giảm giá Shopee, mã Freeship và mã hoàn tiền dành cho người mới bắt đầu.',
    content: '## Hướng dẫn lấy mã giảm giá Shopee\nĐể săn được mã Shopee hiệu quả, bạn cần phải biết các khung giờ tung mã...',
    category: 'Săn Deal'
  },
  {
    slug: 'bi-kip-san-sale-shopee-khong-truot-phat-nao',
    title: 'Bí kíp săn sale mùng 10/10, 11/11 trên Shopee không trượt phát nào',
    excerpt: 'Đừng bỏ lỡ các kỳ siêu sale hàng tháng. Áp dụng ngay bí kíp săn sale Shopee thần tốc từ các cao thủ.',
    content: '## Bí quyết săn sale nhanh\n1. Chuẩn bị giỏ hàng trước.\n2. Cài đặt sẵn địa chỉ giao hàng và phương thức thanh toán.\n3. Sử dụng CashZone để lấy link hoàn tiền trước 5 phút...',
    category: 'Săn Deal'
  },
  {
    slug: 'phan-biet-voucher-shopee-freeship-hoan-tien',
    title: 'Phân biệt Voucher Shopee, Freeship Xtra và Hoàn tiền Xtra',
    excerpt: 'Giúp bạn phân biệt rõ ràng các loại voucher trên Shopee để áp dụng chồng nhiều mã giảm giá cùng lúc.',
    content: '## Các loại mã Shopee\n- **Mã Freeship:** Dùng để trừ tiền vận chuyển.\n- **Mã Shop:** Do chủ shop tự tạo.\n- **Mã Hoàn tiền Xtra:** Hoàn lại Shopee Xu...',
    category: 'Hướng dẫn'
  },
  {
    slug: 'huong-dan-mua-hang-tiktok-shop-gia-re',
    title: 'Hướng dẫn mua hàng TikTok Shop giá rẻ hơn 30% bằng mã ẩn',
    excerpt: 'Mua hàng trên TikTok Shop không hề đắt nếu bạn biết cách tìm các mã ẩn trên livestream và liên kết hoàn tiền.',
    content: '## Cách áp dụng mã TikTok Shop\nTikTok Shop thường tung mã cực mạnh vào khung giờ livestream. Kết hợp cùng link Cashback để nhân đôi khuyến mãi...',
    category: 'Thủ thuật'
  },
  {
    slug: 'hoan-tien-shopee-la-gi-5-ung-dung-hoan-tien',
    title: 'Hoàn tiền Shopee là gì? 5 ứng dụng hoàn tiền uy tín nhất',
    excerpt: 'Khái niệm hoàn tiền mua sắm (Cashback) và top 5 nền tảng hoàn tiền Shopee an toàn, tỷ lệ cao nhất Việt Nam.',
    content: '## Khái niệm hoàn tiền\nHoàn tiền (Cashback) là việc bạn được trả lại một phần tiền sau khi mua hàng thành công.\n## Top ứng dụng\n1. **CashZone.vn:** Tỷ lệ cao nhất, rút tiền qua Momo 0đ phí...\n2. ShopBack...',
    category: 'Kiếm Tiền'
  },
  {
    slug: 'huong-dan-su-dung-cashzone-tu-a-z',
    title: 'Hướng dẫn sử dụng CashZone.vn từ A-Z để nhận lại 20% mỗi đơn hàng',
    excerpt: 'Bài viết chi tiết nhất về cách tạo tài khoản, lấy link hoàn tiền và rút tiền mặt từ hệ thống CashZone.vn.',
    content: '## Bước 1: Tạo tài khoản\nTruy cập CashZone.vn...\n## Bước 2: Tạo link\nCopy link Shopee dán vào hệ thống...\n## Bước 3: Rút tiền...',
    category: 'Hướng dẫn'
  },
  {
    slug: 'su-that-ve-app-hoan-tien-co-lua-dao-khong',
    title: 'Sự thật về các app hoàn tiền: Tiền ở đâu ra? Có lừa đảo không?',
    excerpt: 'Giải mã mô hình hoạt động của các nền tảng hoàn tiền, nguồn tiền thật sự từ đâu, và cách phòng tránh các app lừa đảo.',
    content: '## Nguồn gốc của tiền hoàn\nBản chất đây là mô hình Tiếp thị liên kết (Affiliate). Sàn thương mại điện tử trích tiền quảng cáo trả cho nền tảng (như CashZone), và nền tảng trích lại cho bạn...',
    category: 'Kiến thức'
  },
  {
    slug: 'cach-ket-hop-cashzone-va-voucher-shopee',
    title: 'Cách kết hợp CashZone và Voucher Shopee để mua hàng giá 0đ',
    excerpt: 'Công thức mua sắm tiết kiệm nhất: Flash sale + Mã giảm giá shop + Mã Freeship + Hoàn tiền CashZone.',
    content: '## Công thức mua sắm 0đ\nKhi kết hợp toàn bộ mã giảm giá và số tiền được CashZone hoàn trả, đôi khi bạn mua được món đồ mà không tốn một xu...',
    category: 'Săn Deal'
  },
  {
    slug: 'so-sanh-cashzone-va-shopback',
    title: 'So sánh CashZone.vn và ShopBack: Nền tảng nào hoàn tiền nhanh hơn?',
    excerpt: 'Phân tích điểm mạnh và điểm yếu của CashZone so với các đối thủ trên thị trường về tỷ lệ hoàn, tốc độ đối soát.',
    content: '## Tốc độ đối soát\nCashZone sử dụng API trực tiếp giúp trạng thái đơn hàng cập nhật theo thời gian thực...\n## Tỷ lệ hoàn\nNhờ cắt giảm tối đa chi phí quảng cáo, CashZone chia sẻ tỷ lệ cao hơn cho người dùng...',
    category: 'So Sánh'
  },
  {
    slug: 'kiem-duoc-bao-nhieu-tien-moi-thang-tu-cashzone',
    title: 'Review chân thực: Kiếm được bao nhiêu tiền mỗi tháng từ việc mua sắm qua CashZone?',
    excerpt: 'Chia sẻ từ người dùng thực tế về số tiền hoàn nhận được sau 1 tháng sử dụng CashZone thay vì mua trực tiếp.',
    content: '## Review từ người dùng\n"Tháng trước tôi mua 5 triệu tiền bỉm sữa, CashZone hoàn lại hơn 300k, rút thẳng về Momo cái rụp!"...',
    category: 'Review'
  }
];

const insert = db.prepare(`
  INSERT INTO blog_posts (slug, title, excerpt, content, category, published) 
  VALUES (?, ?, ?, ?, ?, 1)
  ON CONFLICT(slug) DO UPDATE SET 
  title=excluded.title, excerpt=excluded.excerpt, content=excluded.content, category=excluded.category
`);

const insertMany = db.transaction((blogs) => {
  for (const blog of blogs) {
    insert.run(blog.slug, blog.title, blog.excerpt, blog.content, blog.category);
    console.log("Inserted/Updated:", blog.slug);
  }
});

insertMany(blogs);
console.log("Done seeding blogs.");
