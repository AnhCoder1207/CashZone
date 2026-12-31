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
    a: 'Đăng nhập web, mở Hồ sơ rồi bấm Nối để tạo mã liên kết 8 số. Gửi mã đó cho bot Telegram hoặc Zalo để bot dùng chung tài khoản CashZone.',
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
