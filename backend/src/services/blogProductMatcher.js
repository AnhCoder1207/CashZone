import { many, run } from '../db/schema.js';
import { VERIFIED_SHOPEE_CATALOG, VERIFIED_TRAVEL_CATALOG } from './lifehacksCatalog.js';

/**
 * Kho sản phẩm Sộp Pe Chính Hãng (Sộp Pe Mall) đa ngành hàng (25+ nhóm chủ đề)
 * Dùng cho cả:
 * 1. Gắn thẻ sản phẩm Sộp Pe sát chủ đề bài viết Blog (Contextual Affiliate Matching)
 * 2. Hiển thị Kệ sản phẩm gợi ý trong trang đọc bài viết (Blog.jsx)
 * 3. Bổ sung ảnh thumbnail chuẩn cho các đơn hàng thiếu mã ảnh CDN
 */
export const EXTENDED_SHOPEE_CATALOG = {
  ...VERIFIED_SHOPEE_CATALOG,
  sua_tuoi_th_true_milk: {
    id: 'sua_tuoi_th_true_milk',
    category: 'Bách Hóa & Sữa Tươi Chính Hãng',
    title: 'Thùng 24 Hộp Sữa Tươi Tiệt Trùng TH true MILK 180ml / Ít Đường Chính Hãng',
    img: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=thung%2024%20hop%20sua%20tuoi%20th%20true%20milk',
    priceText: '225.000đ',
    cashbackText: 'Hoàn đến 15.800đ',
    badge: 'Sộp Pe Mall Bách Hóa',
    desc: 'Sữa tươi sạch nguyên chất từ trang trại TH, date mới nhất, đóng thùng chắc chắn giao nhanh tận nhà.'
  },
  kem_chong_nang_laroche: {
    id: 'kem_chong_nang_laroche',
    category: 'Chăm Sóc Da & Skincare',
    title: 'Kem Chống Nắng La Roche-Posay Anthelios UV Mune 400 Kiềm Dầu Bảo Vệ Da Tối Đa 50ml',
    img: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=kem%20chong%20nang%20la%20roche%20posay%20kiem%20dau',
    priceText: '395.000đ',
    cashbackText: 'Hoàn đến 38.000đ',
    badge: 'La Roche-Posay Official Mall',
    desc: 'Màng lọc Mexoryl 400 độc quyền chống tia UVA dài, kiềm dầu suốt 12h không gây bít tắc lỗ chân lông.'
  },
  nuoc_tay_trang_bioderma: {
    id: 'nuoc_tay_trang_bioderma',
    category: 'Chăm Sóc Da & Làm Sạch',
    title: 'Nước Tẩy Trang Bioderma Sensibio H2O 500ml Dành Cho Da Nhạy Cảm Chính Hãng Pháp',
    img: 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=nuoc%20tay%20trang%20bioderma%20500ml%20chinh%20hang',
    priceText: '345.000đ',
    cashbackText: 'Hoàn đến 32.000đ',
    badge: 'Bioderma Official Store',
    desc: 'Công nghệ Micellar làm sạch sâu 99% lớp trang điểm và bụi mịn PM2.5 mà không cần rửa lại với nước.'
  },
  noi_chien_khong_dau_philips: {
    id: 'noi_chien_khong_dau_philips',
    category: 'Gia Dụng Nhà Bếp Thông Minh',
    title: 'Nồi Chiên Không Dầu Điện Tử Philips HD9280/90 Dung Tích XXL 6.2L Công Nghệ Rapid Air',
    img: 'https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=noi%20chien%20khong%20dau%20philips%20chinh%20hang',
    priceText: '2.490.000đ',
    cashbackText: 'Hoàn đến 145.000đ',
    badge: 'Philips Home Appliances Mall',
    desc: 'Giảm đến 90% lượng dầu mỡ thừa, bảng điều khiển cảm ứng 7 chế độ nấu tự động, lòng nồi chống dính tháo rời.'
  },
  robot_hut_bui_xiaomi: {
    id: 'robot_hut_bui_xiaomi',
    category: 'Thiết Bị Nhà Thông Minh',
    title: 'Robot Hút Bụi Lau Nhà Xiaomi Vacuum X20+ Tự Động Giặt Giẻ & Sấy Khô Khí Nóng',
    img: 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=robot%20hut%20bui%20lau%20nha%20xiaomi%20chinh%20hang',
    priceText: '8.990.000đ',
    cashbackText: 'Hoàn đến 280.000đ',
    badge: 'Xiaomi Flagship Store',
    desc: 'Lực hút siêu mạnh 6000Pa, điều hướng Laser LDS lập bản đồ 3D chuẩn xác, trạm sạc đa năng tự đổ rác.'
  },
  ao_polo_nam_coolmate: {
    id: 'ao_polo_nam_coolmate',
    category: 'Thời Trang Nam Chính Hãng',
    title: 'Áo Polo Nam Thể Thao Thoáng Khí Co Giãn 4 Chiều Chống Nhăn Khử Mùi Cao Cấp',
    img: 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=ao%20polo%20nam%20the%20thao%20chinh%20hang',
    priceText: '198.500đ',
    cashbackText: 'Hoàn đến 24.500đ',
    badge: 'Sộp Pe Mall Thời Trang Nam',
    desc: 'Form Regular Fit tôn dáng lịch lãm, chất liệu sợi Cafe & Excool thấm hút mồ hôi nhanh gấp 2 lần.'
  },
  ca_phe_pha_phin_trung_nguyen: {
    id: 'ca_phe_pha_phin_trung_nguyen',
    category: 'Cà Phê & Đồ Uống Ngon',
    title: 'Cà Phê Pha Phin Nguyên Chất 1Kg Rang Mộc Đậm Đà Hương Vị Truyền Thống Việt Nam',
    img: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=ca%20phe%20pha%20phin%201kg%20nguyen%20chat',
    priceText: '245.000đ',
    cashbackText: 'Hoàn đến 22.000đ',
    badge: 'Gian Hàng Chính Hãng',
    desc: 'Tuyển chọn hạt Robusta & Arabica Buôn Ma Thuột chín mọng, nước pha sánh đậm, hậu vị ngọt sâu.'
  },
  ban_phim_co_khong_day: {
    id: 'ban_phim_co_khong_day',
    category: 'Laptop & Phụ Kiện Máy Tính',
    title: 'Bàn Phím Cơ Không Dây 3 Mode Bluetooth / 2.4G / Type-C Mạch Xuôi Hotswap LED RGB',
    img: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=ban%20phim%20co%20khong%20day%203%20mode%20hotswap',
    priceText: '689.000đ',
    cashbackText: 'Hoàn đến 55.000đ',
    badge: 'Gaming Gear Mall',
    desc: 'Cấu trúc Gasket Mount gõ êm đầm tay, sẵn full foam tiêu âm, pin 4000mAh dùng liên tục 3 tuần.'
  },
  ghe_cong_thai_hoc_ergonomic: {
    id: 'ghe_cong_thai_hoc_ergonomic',
    category: 'Nội Thất Văn Phòng & Học Tập',
    title: 'Ghế Công Thái Học Ergonomic Lưới Thoáng Khí Chống Đau Lưng Có Kê Chân Ngả Lưng 135 Độ',
    img: 'https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=ghe%20cong%20thai%20hoc%20ergonomic%20co%20ke%20chan',
    priceText: '1.350.000đ',
    cashbackText: 'Hoàn đến 110.000đ',
    badge: 'Nội Thất Official Mall',
    desc: 'Tựa lưng đôi nâng đỡ cột sống chuẩn y khoa, tựa đầu 3D điều chỉnh linh hoạt cho dân văn phòng & coder.'
  },
  bim_ta_me_va_be_bobby: {
    id: 'bim_ta_me_va_be_bobby',
    category: 'Mẹ & Bé Chính Hãng',
    title: 'Combo 2 Gói Tã Quần Bobby / Moony Siêu Mỏng Khô Thoáng Chống Hăm Đêm Cho Bé Đủ Size',
    img: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=ta%20quan%20bobby%20chinh%20hang%20sieu%20mong',
    priceText: '465.000đ',
    cashbackText: 'Hoàn đến 42.000đ',
    badge: 'Mẹ & Bé Sộp Pe Mall',
    desc: 'Lõi nén thần kỳ mỏng 3mm thấm hút gấp 6 lần, tinh chất gạo non hữu cơ bảo vệ làn da nhạy cảm của bé.'
  },
  vali_du_lich_chong_vo: {
    id: 'vali_du_lich_chong_vo',
    category: 'Du Lịch & Phụ Kiện Hành Lý',
    title: 'Vali Kéo Du Lịch Nhựa PC/ABS Chống Vỡ Khóa Số TSA Bảo Mật Bánh Xe Xoay 360 Độ Siêu Êm',
    img: 'https://images.unsplash.com/photo-1565026057447-bc90a3dceb87?auto=format&fit=crop&w=600&q=80',
    affUrl: 'https://shopee.vn/search?keyword=vali%20keo%20du%20lich%20chong%20vo%20khoa%20tsa',
    priceText: '489.000đ',
    cashbackText: 'Hoàn đến 45.000đ',
    badge: 'Luggage Official Mall',
    desc: 'Đủ size 20 inch xách tay máy bay và 24/28 inch ký gửi, bề mặt vân nhám chống trầy xước va đập mạnh.'
  },
};

/**
 * Danh sách quy tắc khớp chủ đề bài viết (Topic Rules)
 */
const TOPIC_MATCH_RULES = [
  {
    name: 'Du lịch & Đặt phòng / Vé xe',
    keywords: ['du lịch', 'đà lạt', 'sapa', 'phú quốc', 'nha trang', 'đà nẵng', 'vũng tàu', 'hội an', 'hạ long', 'khách sạn', 'homestay', 'resort', 'vé xe', 'limousine', 'máy bay', 'agoda', 'vexere', 'lịch trình', 'phượt', 'vali'],
    catalogKeys: ['vali_du_lich_chong_vo', 'sac_anker_zolo', 'tai_nghe_airpods_4'],
    includeTravel: true,
    searchKeyword: 'phụ kiện du lịch vali túi đựng đồ chính hãng',
  },
  {
    name: 'Mỹ phẩm, Son môi & Trang điểm',
    keywords: ['son ', 'son môi', 'colorkey', 'black rouge', 'romand', '3ce', 'mỹ phẩm', 'trang điểm', 'makeup', 'kem nền', 'cushion', 'phấn phủ', 'kẻ mắt', 'mascara', 'má hồng'],
    catalogKeys: ['son_colorkey', 'kem_nen_mistine', 'nuoc_tay_trang_bioderma'],
    searchKeyword: 'son môi kem nền mỹ phẩm chính hãng shopee mall',
  },
  {
    name: 'Chăm sóc da, Kem chống nắng & Skincare',
    keywords: ['kem chống nắng', 'skincare', 'sữa rửa mặt', 'tẩy trang', 'bioderma', 'la roche', 'cerave', 'serum', 'dưỡng ẩm', 'trị mụn', 'mặt nạ', 'toner', 'chăm sóc da', 'retinol', 'bha'],
    catalogKeys: ['kem_chong_nang_laroche', 'nuoc_tay_trang_bioderma', 'kem_nen_mistine'],
    searchKeyword: 'kem chống nắng sữa rửa mặt skincare chính hãng mall',
  },
  {
    name: 'Thời trang Nữ, Váy đầm & Phối đồ',
    keywords: ['thời trang nữ', 'váy', 'đầm', 'áo nữ', 'bigsize', 'phối đồ nữ', 'chân váy', 'áo kiểu', 'áo thun nữ', 'quần ống rộng', 'cardigan', 'áo khoác nữ', 'ootd'],
    catalogKeys: ['ao_nu_suchang', 'son_colorkey', 'giay_asics'],
    searchKeyword: 'áo nữ váy đầm thời trang nữ thiết kế bán chạy',
  },
  {
    name: 'Thời trang Nam, Áo Polo & Công sở',
    keywords: ['áo polo', 'thời trang nam', 'áo sơ mi nam', 'quần âu', 'quần jean nam', 'áo thun nam', 'coolmate', 'đồ nam', 'vest nam', 'phối đồ nam'],
    catalogKeys: ['ao_polo_nam_coolmate', 'giay_asics', 'tai_nghe_airpods_4'],
    searchKeyword: 'áo polo nam thời trang nam coolmate chính hãng',
  },
  {
    name: 'Giày dép, Sneaker & Thể thao',
    keywords: ['giày', 'sneaker', 'chạy bộ', 'asics', 'nike', 'adidas', 'dép', 'sandal', 'thể thao', 'tập gym', 'cầu lông', 'pickleball', 'bóng đá'],
    catalogKeys: ['giay_asics', 'ao_polo_nam_coolmate', 'tai_nghe_airpods_4'],
    searchKeyword: 'giày thể thao chạy bộ dép nam nữ chính hãng',
  },
  {
    name: 'Tai nghe, Loa Bluetooth & Âm thanh',
    keywords: ['tai nghe', 'airpods', 'bluetooth', 'loa ', 'edifier', 'marshall', 'jbl', 'sony wf', 'chống ồn', 'anc', 'âm thanh', 'mic thu âm'],
    catalogKeys: ['tai_nghe_airpods_4', 'loa_edifier_mr4', 'sac_anker_zolo'],
    searchKeyword: 'tai nghe bluetooth chống ồn loa chính hãng',
  },
  {
    name: 'Sạc nhanh, Pin dự phòng & Phụ kiện điện thoại',
    keywords: ['sạc dự phòng', 'pin dự phòng', 'củ sạc', 'cáp sạc', 'anker', 'cuktech', 'baseus', 'ugreen', 'iphone', 'samsung', 'xiaomi', 'ốp lưng', 'cường lực', 'điện thoại'],
    catalogKeys: ['sac_cuktech_210w', 'sac_anker_zolo', 'tai_nghe_airpods_4'],
    searchKeyword: 'sạc dự phòng củ sạc nhanh anker baseus ugreen chính hãng',
  },
  {
    name: 'Laptop, Bàn phím cơ, PC & Làm việc',
    keywords: ['laptop', 'macbook', 'bàn phím', 'chuột không dây', 'màn hình', 'pc ', 'gaming', 'văn phòng', 'work from home', 'coder', 'lập trình'],
    catalogKeys: ['ban_phim_co_khong_day', 'ghe_cong_thai_hoc_ergonomic', 'sac_cuktech_210w'],
    searchKeyword: 'bàn phím cơ chuột không dây phụ kiện laptop chính hãng',
  },
  {
    name: 'Nội thất, Bàn học & Decor phòng trọ',
    keywords: ['bàn học', 'bàn làm việc', 'ghế công thái học', 'phòng trọ', 'decor', 'nội thất', 'giường', 'tủ quần áo', 'kệ sách', 'đèn bàn', 'sinh viên'],
    catalogKeys: ['ban_hoc_mehaa', 'ghe_cong_thai_hoc_ergonomic', 'quat_tran_den'],
    searchKeyword: 'bàn học gấp gọn ghế công thái học decor phòng trọ',
  },
  {
    name: 'Gia dụng bếp, Nồi chiên & Máy pha cà phê',
    keywords: ['nồi chiên', 'máy pha cà phê', 'nhà bếp', 'nấu ăn', 'nồi cơm', 'bếp từ', 'máy xay', 'máy ép', 'lò vi sóng', 'philips', 'lock&lock', 'sunhouse', 'elmich'],
    catalogKeys: ['noi_chien_khong_dau_philips', 'may_pha_cafe_cliton', 'ca_phe_pha_phin_trung_nguyen'],
    searchKeyword: 'nồi chiên không dầu đồ gia dụng nhà bếp chính hãng',
  },
  {
    name: 'Điện lạnh, Robot hút bụi & Gia dụng thông minh',
    keywords: ['tủ lạnh', 'máy giặt', 'điều hòa', 'máy lạnh', 'quạt trần', 'quạt điều hòa', 'robot hút bụi', 'máy hút bụi', 'máy lọc không khí', 'sharp', 'panasonic', 'lg', 'electrolux'],
    catalogKeys: ['tu_lanh_sharp', 'robot_hut_bui_xiaomi', 'quat_tran_den'],
    searchKeyword: 'robot hút bụi máy lọc không khí điện gia dụng chính hãng',
  },
  {
    name: 'Mẹ & Bé, Sữa tươi & Dinh dưỡng',
    keywords: ['sữa tươi', 'th true milk', 'vinamilk', 'mẹ và bé', 'bỉm', 'tã quần', 'bobby', 'moony', 'huggies', 'sữa bột', 'ăn dặm', 'đồ sơ sinh'],
    catalogKeys: ['sua_tuoi_th_true_milk', 'bim_ta_me_va_be_bobby', 'noi_chien_khong_dau_philips'],
    searchKeyword: 'sữa tươi thùng 24 hộp bỉm tã mẹ và bé chính hãng',
  },
  {
    name: 'Cà phê, Đồ uống & Bách hóa Online',
    keywords: ['cà phê', 'cafe', 'trà sữa', 'matcha', 'đồ ăn vặt', 'bách hóa', 'bánh kẹo', 'ngũ cốc', 'hạt dinh dưỡng', 'yến mạch', 'eat clean', 'giảm cân'],
    catalogKeys: ['ca_phe_pha_phin_trung_nguyen', 'may_pha_cafe_cliton', 'sua_tuoi_th_true_milk'],
    searchKeyword: 'cà phê nguyên chất đồ ăn vặt bách hóa shopee mall',
  },
];

/**
 * Trích xuất cụm từ khóa sản phẩm chính từ tiêu đề bài viết để tạo link tìm kiếm Sộp Pe sát nhất
 */
export function extractArticleProductKeyword(title = '', category = '') {
  const cleanTitle = String(title || '')
    .replace(/\[.*?\]|\(.*?\)/g, ' ')
    .replace(/(top\s*\d+|review|đánh giá|chi tiết|mới nhất|2025|2026|có tốt không|nên mua không|hướng dẫn|cách|mẹo|bí quyết|kinh nghiệm|tổng hợp|bảng giá|chính hãng|giá rẻ)/gi, ' ')
    .replace(/[:\-–—|?!.,"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleanTitle.split(' ').filter(Boolean);
  const focused = words.slice(0, 7).join(' ').trim();
  return focused || category || 'sản phẩm bán chạy shopee mall';
}

/**
 * Khớp danh sách sản phẩm Sộp Pe phù hợp nhất với chủ đề của bài viết Blog
 */
export async function matchProductsForBlogPost({ title = '', category = '', excerpt = '', content = '' } = {}) {
  const plainContent = String(content || '')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .slice(0, 2500);

  const fullText = `${title} ${category} ${excerpt} ${plainContent}`.toLowerCase();

  // 1. Chấm điểm từng nhóm chủ đề (Topic Cluster Scoring)
  let bestRule = null;
  let bestScore = 0;

  for (const rule of TOPIC_MATCH_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (title.toLowerCase().includes(kw)) score += 5;
      else if (category.toLowerCase().includes(kw)) score += 3;
      else if (fullText.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  const matchedItems = [];
  const usedTitles = new Set();

  // 2. Thử tìm sản phẩm thật trong bảng `deals` hoặc `cashback_links` khớp từ khóa tiêu đề
  try {
    const titleKeywords = extractArticleProductKeyword(title, category)
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3)
      .slice(0, 3);

    if (titleKeywords.length >= 2) {
      const likeClause = titleKeywords.map(() => 'LOWER(product_name) LIKE ?').join(' AND ');
      const likeParams = titleKeywords.map((w) => `%${w}%`);
      const dbLinks = await many(
        `SELECT product_name, product_image, product_price, estimated_cashback, affiliate_url, original_url, platform
         FROM cashback_links
         WHERE product_name IS NOT NULL AND product_name != '' AND (${likeClause})
         ORDER BY id DESC LIMIT 2`,
        likeParams
      ).catch(() => []);

      for (const row of dbLinks || []) {
        if (!row.product_name || usedTitles.has(row.product_name)) continue;
        usedTitles.add(row.product_name);
        matchedItems.push({
          id: `live_${matchedItems.length}`,
          category: row.platform === 'tiktok' ? 'TikTok Shop Chính Hãng' : 'Sộp Pe Hoàn Tiền Cao',
          title: row.product_name,
          img: row.product_image || resolveProductThumbnailByKeyword(row.product_name),
          affUrl: row.affiliate_url || row.original_url,
          originalUrl: row.original_url || row.affiliate_url,
          priceText: row.product_price ? `${Number(row.product_price).toLocaleString('vi-VN')}đ` : 'Giá ưu đãi hôm nay',
          cashbackText: row.estimated_cashback
            ? `Hoàn ~${Number(row.estimated_cashback).toLocaleString('vi-VN')}đ`
            : 'Hoàn tiền đến 20%',
          badge: row.platform === 'tiktok' ? 'TikTok Shop' : 'Sộp Pe Đã Kiểm Chứng',
          desc: 'Sản phẩm đang có tỷ lệ hoàn tiền trực tiếp cao trên hệ thống CashZone.vn.',
        });
      }
    }
  } catch {
    /* ignore db lookup error */
  }

  // 3. Lấy sản phẩm từ nhóm chủ đề khớp nhất (hoặc đa dạng hóa theo hash tiêu đề nếu là bài viết săn sale chung)
  const catalogKeys = bestRule?.catalogKeys || pickDiverseCatalogKeys(title);
  for (const key of catalogKeys) {
    const item = EXTENDED_SHOPEE_CATALOG[key];
    if (!item || usedTitles.has(item.title)) continue;
    usedTitles.add(item.title);
    matchedItems.push({
      id: key,
      category: item.category || bestRule?.name || 'Sộp Pe Mall Chính Hãng',
      title: item.title,
      img: item.img,
      affUrl: item.affUrl,
      originalUrl: item.affUrl,
      priceText: item.priceText || 'Ưu đãi Flash Sale',
      cashbackText: item.cashbackText || 'Hoàn tiền đến 25.8%',
      badge: item.badge || 'Sộp Pe Mall Chính Hãng',
      desc: item.desc,
    });
    if (matchedItems.length >= 3) break;
  }

  // 4. Luôn tạo thêm 1 Thẻ Tìm Kiếm Trực Tiếp Theo Đúng Từ Khóa Bài Viết (Dynamic Contextual Search Card)
  const dynamicKeyword = extractArticleProductKeyword(title, category);
  const encodedKw = encodeURIComponent(dynamicKeyword);
  const dynamicSearchUrl = `https://shopee.vn/search?keyword=${encodedKw}`;

  return {
    topicName: bestRule?.name || category || 'Gợi Ý Mua Sắm Hoàn Tiền',
    searchKeyword: dynamicKeyword,
    searchUrl: dynamicSearchUrl,
    includeTravel: Boolean(bestRule?.includeTravel),
    travelItems: bestRule?.includeTravel
      ? [VERIFIED_TRAVEL_CATALOG.agoda_dalat, VERIFIED_TRAVEL_CATALOG.vexere_dalat]
      : [],
    products: matchedItems.slice(0, 3),
  };
}

function pickDiverseCatalogKeys(seedText = '') {
  const allKeys = Object.keys(EXTENDED_SHOPEE_CATALOG);
  let hash = 0;
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
  }
  const picked = [];
  for (let offset = 0; offset < 3; offset++) {
    picked.push(allKeys[(hash + offset * 5) % allKeys.length]);
  }
  return picked;
}

let cachedCashbackLinks = [];
let cachedCashbackLinksAt = 0;

export async function refreshCashbackLinksCache(force = false) {
  const now = Date.now();
  if (!force && cachedCashbackLinks.length > 0 && now - cachedCashbackLinksAt < 60_000) {
    return cachedCashbackLinks;
  }
  try {
    const rows = await many(
      `SELECT id, user_id, platform, sub_id, short_code, original_url, affiliate_url, product_name, product_image, created_at
       FROM cashback_links
       ORDER BY id DESC`
    );
    cachedCashbackLinks = Array.isArray(rows) ? rows : [];
    cachedCashbackLinksAt = now;
  } catch {
    // ignore db error
  }
  return cachedCashbackLinks;
}

// Khởi tạo cache ngay khi nạp module
refreshCashbackLinksCache(true).catch(() => {});

/**
 * Chuẩn hóa URL sản phẩm trực tiếp (loại bỏ chuỗi tracking dài hoặc bóc origin_link từ link redirect)
 */
export function normalizeDirectProductUrl(rawUrl = '', affiliateUrl = '') {
  const candidate = String(rawUrl || affiliateUrl || '').trim();
  if (!candidate) return null;

  // Nếu là link an_redir của Sộp Pe có chứa origin_link -> bóc link sản phẩm gốc
  if (candidate.includes('origin_link=')) {
    try {
      const u = new URL(candidate);
      const origin = u.searchParams.get('origin_link');
      if (origin) return normalizeDirectProductUrl(decodeURIComponent(origin), affiliateUrl);
    } catch {
      // ignore
    }
  }

  // Nếu là link TikTok chứa product_id dạng /view/product/173816... hoặc /pdp/173816...
  const ttProdMatch = candidate.match(/tiktok\.com\/(?:view\/product|@[^/]+\/video|(?:vn\/)?pdp)\/(\d{15,22})/i);
  if (ttProdMatch) {
    return `https://www.tiktok.com/view/product/${ttProdMatch[1]}`;
  }

  // Nếu là link TikTok rút gọn (vm.tiktok.com / vt.tiktok.com / tiktok.com/t/...)
  if (/tiktok\.com\/t\/[A-Za-z0-9_-]+/i.test(candidate) || /(?:vm|vt)\.tiktok\.com\//i.test(candidate)) {
    return candidate.split('?')[0];
  }

  // Nếu là link sản phẩm Sộp Pe chuẩn https://shopee.vn/product/shopId/itemId
  const shopeeProdMatch = candidate.match(/https?:\/\/(?:www\.)?shopee\.vn\/product\/(\d+)\/(\d+)/i);
  if (shopeeProdMatch) {
    return `https://shopee.vn/product/${shopeeProdMatch[1]}/${shopeeProdMatch[2]}`;
  }

  // Nếu là link sản phẩm Sộp Pe dạng slug-i.shopId.itemId
  const shopeeSlugMatch = candidate.match(/https?:\/\/(?:www\.)?shopee\.vn\/[^?\s]*-i\.(\d+)\.(\d+)/i);
  if (shopeeSlugMatch) {
    return `https://shopee.vn/product/${shopeeSlugMatch[1]}/${shopeeSlugMatch[2]}`;
  }

  return candidate;
}

function cleanOrderProductTitle(name = '') {
  return String(name || '')
    .replace(/\s*\(x\d+\)\s*$/i, '')
    .replace(/^\[.*?\]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Tìm dòng `cashback_links` khớp chính xác nhất với đơn hàng
 */
export function findMatchingCashbackLinkForOrder(order = {}, linksList = cachedCashbackLinks) {
  if (!Array.isArray(linksList) || linksList.length === 0) return null;

  const isTikTok =
    order.platform === 'tiktok' ||
    order.platformGroup === 'tiktok' ||
    order.provider_name === 'riohub' ||
    order.provider === 'riohub';
  const targetPlatform = isTikTok ? 'tiktok' : 'shopee';

  // 0. Nếu đã có link_id trực tiếp
  if (order.link_id) {
    const byId = linksList.find((l) => Number(l.id) === Number(order.link_id));
    if (byId) return byId;
  }

  // 1. Khớp theo mã file ảnh Sộp Pe (vn-11134207-... / cn-11134207-...)
  const rawImg = String(order.product_image || order.productImage || '').trim();
  const imgFileCode = rawImg && rawImg.includes('/file/') ? rawImg.split('/file/').pop().split('?')[0].trim() : null;
  if (imgFileCode && imgFileCode.length >= 12) {
    const byImg = linksList.find(
      (l) => l.product_image && String(l.product_image).includes(imgFileCode)
    );
    if (byImg) return byImg;
  }

  // 2. Khớp theo tên sản phẩm (exact hoặc prefix 22 ký tự)
  const cleanTitle = cleanOrderProductTitle(order.product_name || order.productName || '').toLowerCase();
  if (cleanTitle && !cleanTitle.startsWith('đơn hàng ')) {
    const prefix = cleanTitle.slice(0, 24);
    const byExactOrPrefix = linksList.find((l) => {
      if (!l.product_name) return false;
      const ln = cleanOrderProductTitle(l.product_name).toLowerCase();
      return (
        ln === cleanTitle ||
        (prefix.length >= 14 && (ln.includes(prefix) || cleanTitle.includes(ln.slice(0, 24))))
      );
    });
    if (byExactOrPrefix) return byExactOrPrefix;

    // 3. Khớp theo độ phủ từ khóa tên sản phẩm cùng sàn (>= 4 từ trùng)
    const orderTokens = cleanTitle.split(/[\s,.\-+/|()[\]]+/).filter((w) => w.length >= 3);
    if (orderTokens.length >= 3) {
      let bestLink = null;
      let bestOverlap = 0;
      for (const l of linksList) {
        if (!l.product_name || (l.platform && l.platform !== targetPlatform)) continue;
        const ln = cleanOrderProductTitle(l.product_name).toLowerCase();
        let overlap = 0;
        for (const tk of orderTokens) {
          if (ln.includes(tk)) overlap++;
        }
        if (overlap >= 4 && overlap > bestOverlap) {
          bestOverlap = overlap;
          bestLink = l;
        }
      }
      if (bestLink) return bestLink;
    }
  }

  // 4. Với đơn giỏ hàng chéo (Indirect Order) của cùng User trên cùng sàn: lấy link sản phẩm mà User đó đã tạo gần thời điểm mua nhất
  const uid = Number(order.user_id || order.userId || 0);
  if (uid > 0) {
    const orderCreated = String(order.created_at || order.createdAt || order.purchase_time || '');
    const userPlatformLinks = linksList.filter(
      (l) =>
        Number(l.user_id) === uid &&
        (l.platform === targetPlatform || (!l.platform && targetPlatform === 'shopee')) &&
        (l.original_url || l.affiliate_url)
    );
    if (userPlatformLinks.length > 0) {
      if (orderCreated) {
        const priorLink = userPlatformLinks.find((l) => String(l.created_at || '') <= orderCreated);
        if (priorLink) return priorLink;
      }
      return userPlatformLinks[0];
    }
  }

  return null;
}

/**
 * Tự động đồng bộ ngược (Backfill) `link_id` và `product_image` cho toàn bộ đơn hàng trong DB
 */
export async function backfillOrdersProductLinks() {
  const links = await refreshCashbackLinksCache(true);
  if (!links.length) return { updated: 0 };

  const orders = await many(
    `SELECT id, order_id, user_id, platform, provider_name, product_name, product_image, link_id, created_at, purchase_time
     FROM orders`
  ).catch(() => []);

  let updated = 0;
  for (const ord of orders) {
    const matched = findMatchingCashbackLinkForOrder(ord, links);
    if (!matched) continue;

    const nextLinkId = ord.link_id || matched.id;
    const nextImage = ord.product_image || matched.product_image || null;

    if (nextLinkId !== ord.link_id || nextImage !== ord.product_image) {
      await run(
        `UPDATE orders SET link_id = ?, product_image = COALESCE(product_image, ?) WHERE id = ?`,
        [nextLinkId, nextImage, ord.id]
      ).catch(() => {});
      updated++;
    }
  }
  return { updated, totalOrders: orders.length };
}

/**
 * Tự động chọn ảnh thumbnail đẹp & đường dẫn xem sản phẩm TRỰC TIẾP cho mọi đơn hàng (Sộp Pe / TikTok)
 * Dùng cho Bảng Đơn Hàng Hoàn Tiền Admin, Modal Chi Tiết Thành Viên và Trang Đơn Hàng User
 */
export function resolveOrderProductMedia(order = {}) {
  const name = String(order.product_name || order.productName || '').trim();
  const lower = name.toLowerCase();
  const isTikTok =
    order.platform === 'tiktok' ||
    order.platformGroup === 'tiktok' ||
    order.provider_name === 'riohub' ||
    order.provider === 'riohub';

  const matchedLink = findMatchingCashbackLinkForOrder(order, cachedCashbackLinks);

  // 1. Ưu tiên ảnh thật từ đơn hàng hoặc từ cashback_links đã khớp
  let productImage =
    order.product_image ||
    order.productImage ||
    order.link_product_image ||
    matchedLink?.product_image ||
    null;

  if (!productImage) {
    productImage = resolveProductThumbnailByKeyword(lower, isTikTok);
  }

  // 2. Ưu tiên URL sản phẩm trực tiếp từ cashback_links hoặc mã product_id trong đơn hàng
  let rawDirectUrl =
    order.link_original_url ||
    order.link_affiliate_url ||
    order.product_url ||
    order.productUrl ||
    matchedLink?.original_url ||
    matchedLink?.affiliate_url ||
    null;

  // Kiểm tra nếu trong conversion_id hoặc admin_note/claim_note có chứa link hoặc TikTok product_id
  if (!rawDirectUrl) {
    const notesText = `${order.conversion_id || ''} ${order.admin_note || ''} ${order.claim_note || ''}`;
    const ttIdMatch = notesText.match(/(?:product_id=|view\/product\/)(\d{15,22})/i);
    if (ttIdMatch) {
      rawDirectUrl = `https://www.tiktok.com/view/product/${ttIdMatch[1]}`;
    }
    const shopeeIdMatch = notesText.match(/shopee\.vn\/product\/(\d+)\/(\d+)/i);
    if (shopeeIdMatch) {
      rawDirectUrl = `https://shopee.vn/product/${shopeeIdMatch[1]}/${shopeeIdMatch[2]}`;
    }
  }

  let productUrl = normalizeDirectProductUrl(
    rawDirectUrl,
    order.link_affiliate_url || matchedLink?.affiliate_url || ''
  );

  if (!productUrl) {
    const cleanQuery = cleanOrderProductTitle(name)
      .replace(/đơn hàng (shopee|tiktok shop).*$/i, '')
      .trim()
      .slice(0, 80);

    if (isTikTok) {
      productUrl = cleanQuery
        ? `https://www.tiktok.com/search?q=${encodeURIComponent(cleanQuery)}`
        : 'https://www.tiktok.com/shop';
    } else {
      productUrl = cleanQuery
        ? `https://shopee.vn/search?keyword=${encodeURIComponent(cleanQuery)}`
        : 'https://shopee.vn';
    }
  }

  return {
    productImage,
    productUrl,
    linkId: order.link_id || matchedLink?.id || null,
  };
}

export function resolveProductThumbnailByKeyword(lowerName = '', isTikTok = false) {
  const s = String(lowerName || '').toLowerCase();
  if (s.includes('sữa') || s.includes('milk') || s.includes('th true') || s.includes('vinamilk')) {
    return 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('áo') || s.includes('polo') || s.includes('thun') || s.includes('sơ mi') || s.includes('váy') || s.includes('đầm') || s.includes('quần')) {
    return 'https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('hộp carton') || s.includes('thùng') || s.includes('băng dính') || s.includes('đóng gói')) {
    return 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('cà phê') || s.includes('cafe') || s.includes('coffee') || s.includes('trà')) {
    return 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('dép') || s.includes('giày') || s.includes('sneaker') || s.includes('sandal')) {
    return 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('iphone') || s.includes('apple') || s.includes('samsung') || s.includes('xiaomi') || s.includes('điện thoại') || s.includes('ipad')) {
    return 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('tai nghe') || s.includes('airpods') || s.includes('loa') || s.includes('bluetooth')) {
    return 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('sạc') || s.includes('cáp') || s.includes('pin') || s.includes('anker') || s.includes('baseus')) {
    return 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('son') || s.includes('kem') || s.includes('mỹ phẩm') || s.includes('tẩy trang') || s.includes('sữa rửa mặt') || s.includes('dầu gội')) {
    return 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=300&q=80';
  }
  if (s.includes('nồi') || s.includes('chảo') || s.includes('bếp') || s.includes('máy xay') || s.includes('quạt')) {
    return 'https://images.unsplash.com/photo-1585515320310-259814833e62?auto=format&fit=crop&w=300&q=80';
  }
  return isTikTok
    ? 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=300&q=80'
    : 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=300&q=80';
}
