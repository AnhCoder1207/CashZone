/**
 * GEO / Information Gain modules — câu trả lời “snippet-ready” (~50–150 từ)
 * Nguồn phân tích khoảng trống vs Top SERP (ShopBack, app CashBack, help Sộp Pe trả hàng,
 * affiliate seller guides): tập trung giải thích đối soát, bot 1–1 và voucher + link.
 */

export const GEO_CITATION_MODULES = [
  {
    id: 'cashback-vs-refund',
    h2: 'Hoàn tiền Sộp Pe cashback khác gì “trả hàng hoàn tiền” của Sộp Pe?',
    answer:
      'Hai khái niệm này khác nhau. “Trả hàng/hoàn tiền” trên Sộp Pe là khoản sàn hoàn lại khi bạn trả đơn. Cashback trên CashZone đến từ hoa hồng affiliate: bạn mua qua link hoàn tiền, Sộp Pe xác nhận đơn hợp lệ rồi một phần hoa hồng được cộng vào số dư có thể rút. Dịch vụ này không thay thế chính sách trả hàng của Shopee.',
  },
  {
    id: 'how-percent',
    h2: 'Hoàn tiền Sộp Pe trên CashZone được bao nhiêu?',
    answer:
      'Mức hoàn phụ thuộc hoa hồng thực tế của ngành hàng và tỷ lệ chia sẻ đang áp dụng. Con số hiển thị khi tạo link chỉ là ước tính. Khoản chính thức được cập nhật theo báo cáo Sộp Pe Affiliate sau đối soát, nên mỗi sản phẩm hoặc từng thời điểm có thể khác nhau.',
  },
  {
    id: 'hold-why',
    h2: 'Vì sao tiền hoàn cần thời gian đối soát?',
    answer:
      'Sộp Pe có thể hủy hoa hồng nếu đơn bị hủy, trả hàng hoặc không đủ điều kiện. Vì vậy tiền hoàn cần một khoảng thời gian chờ trước khi chuyển sang số dư có thể rút. Thời gian đối soát và mức rút tối thiểu được hiển thị trong tài khoản CashZone.',
  },
  {
    id: 'tracking-link',
    h2: 'Link hoàn tiền được gắn với tài khoản thế nào?',
    answer:
      'Mỗi link hoàn tiền có một mã theo dõi riêng gắn với tài khoản CashZone đã đăng nhập. Khi Sộp Pe gửi báo cáo, hệ thống dùng mã này để đưa đơn về đúng người. Vì vậy bạn nên tạo link mới, mở Sộp Pe từ link đó rồi thanh toán mà không chuyển qua link quảng cáo khác.',
  },
  {
    id: 'voucher-combo',
    h2: 'Có dùng mã giảm giá Sộp Pe + hoàn tiền cùng lúc được không?',
    answer:
      'Thường được: tạo link hoàn tiền trước, mở sản phẩm từ link đó, áp voucher hoặc freeship rồi thanh toán trong 20–30 phút. Một số chương trình đặc biệt có thể không tính affiliate. Mở link quảng cáo khác, dùng trình chặn quảng cáo hoặc đổi luồng mua giữa chừng có thể làm đơn không được ghi nhận.',
  },
  {
    id: 'vs-shopback',
    h2: 'CashZone khác các ứng dụng cashback khác thế nào?',
    answer:
      'CashZone hoạt động trực tiếp trên web, không bắt buộc cài ứng dụng. Bạn dán từng link sản phẩm Sộp Pe để tạo link hoàn tiền riêng, có thể dùng thêm bot Telegram hoặc Zalo, theo dõi trạng thái đơn và rút số dư qua ngân hàng hoặc MoMo khi đủ điều kiện.',
  },
];

/** FAQ mở rộng cho schema + UI (gồm information gain) */
export const GEO_FAQ_ITEMS = [
  {
    q: 'Làm sao để được hoàn tiền Sộp Pe trên CashZone?',
    a: 'Tạo tài khoản, dán link sản phẩm Sộp Pe, tạo link hoàn tiền rồi mua qua link đó trong 20–30 phút. Sau khi Sộp Pe đối soát đơn hợp lệ, tiền hoàn được cộng vào số dư và có thể rút khi đạt mức tối thiểu.',
  },
  {
    q: 'Hoàn tiền Sộp Pe cashback khác gì trả hàng hoàn tiền?',
    a: 'Trả hàng/hoàn tiền là khoản Sộp Pe trả lại khi bạn hoàn đơn. Cashback CashZone là phần chia từ hoa hồng affiliate sau khi mua qua link hoàn tiền, không phải hoàn lại 100% giá trị đơn.',
  },
  {
    q: 'Hoàn bao nhiêu %? Có đến 40–60% không?',
    a: 'Mức hoàn phụ thuộc hoa hồng ngành hàng và tỷ lệ chia sẻ đang áp dụng. Con số lúc tạo link chỉ là ước tính; khoản chính thức được cập nhật theo báo cáo Shopee.',
  },
  {
    q: 'Tiền hoàn cần đối soát bao lâu?',
    a: 'Thời gian chờ giúp xử lý các trường hợp hủy hoặc trả hàng. Số ngày cụ thể được hiển thị trong tài khoản và có thể thay đổi theo chính sách đối tác.',
  },
  {
    q: 'Vì sao không được hoàn tiền / không thấy đơn?',
    a: 'Các lý do thường gặp là không mua qua link hoàn tiền, mở link quảng cáo khác, dùng giỏ cũ, bật trình chặn quảng cáo, thanh toán quá chậm hoặc hủy đặt lại. Hãy tạo link mới và giữ mã đơn để được hỗ trợ.',
  },
  {
    q: 'Có kết hợp mã giảm + hoàn tiền không?',
    a: 'Có: tạo link hoàn tiền trước, mở ứng dụng, áp voucher rồi thanh toán sớm. Một số chương trình đặc biệt có thể không tính affiliate.',
  },
  {
    q: 'Bot Telegram/Zalo dùng thế nào?',
    a: 'Đăng nhập web, mở trang Tổng quan và tạo mã liên kết 8 số. Gửi mã đó cho bot Telegram hoặc Zalo để bot dùng chung tài khoản CashZone.',
  },
  {
    q: 'Rút tiền cashback về đâu?',
    a: 'Bạn có thể rút về ngân hàng hoặc MoMo khi số dư khả dụng đạt mức tối thiểu hiển thị trên hệ thống. Trạng thái xử lý được cập nhật trong lịch sử rút tiền.',
  },
  {
    q: 'Mã theo dõi trên link dùng để làm gì?',
    a: 'Đây là mã tự động giúp CashZone ghép đơn từ báo cáo Sộp Pe Affiliate với đúng tài khoản đã tạo link.',
  },
  {
    q: 'CashZone có phải ứng dụng không?',
    a: 'CashZone hoạt động chủ yếu trên website và có thể thêm vào màn hình chính như một ứng dụng web. Bạn không bắt buộc cài app store.',
  },
];

export function geoFaqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: GEO_FAQ_ITEMS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function softwareAppJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'CashZone',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web',
    url: 'https://www.cashzone.vn',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'VND',
      description: 'Đăng ký và lấy link hoàn tiền Sộp Pe miễn phí',
    },
    description:
      'Hệ thống hoàn tiền Sộp Pe: tạo link hoàn tiền, theo dõi đơn và rút số dư qua ngân hàng hoặc MoMo.',
  };
}
