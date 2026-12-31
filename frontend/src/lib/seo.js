/** SEO defaults & per-route meta — CashZone */

import { geoFaqJsonLd, softwareAppJsonLd } from './geoContent.js';

export const SITE_URL = 'https://cashzone.vn';
export const SITE_NAME = 'CashZone.vn';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/social-cover.jpg`;
export const SUPPORT_EMAIL = 'hotro@cashzone.vn';
export { softwareAppJsonLd };

export const DEFAULT_SEO = {
  title: 'CashZone | Hoàn tiền khi mua Sộp Pe, Tóp Tóp Sốp và nhiều nơi khác',
  description:
    'Dán link món hàng vào CashZone trước khi mua để nhận lại một phần tiền. Dùng được với Sộp Pe, Tóp Tóp Sốp, Là Zá Đà, Tiki, Highlands Coffee. Rút về ngân hàng hoặc MoMo.',
  keywords:
    'hoàn tiền shopee, hoàn tiền tóp tóp sốp, cashback shopee, cashback tiktok, mã giảm giá highlands coffee, voucher shopee hôm nay, app hoàn tiền mua sắm uy tín, săn deal 1k, hoàn tiền lazada, cashzone',
};

/** path without trailing slash except home */
export const PAGE_SEO = {
  '/': {
    title: 'CashZone | Hoàn tiền khi mua Sộp Pe, Tóp Tóp Sốp và nhiều nơi khác',
    description:
      'Dán link món hàng trước khi mua, đơn được xác nhận thì tiền vào ví. Rút về ngân hàng hoặc MoMo.',
    keywords:
      'hoàn tiền shopee, hoàn tiền tóp tóp sốp, cashback shopee, cashback tiktok, mã giảm giá highlands coffee, voucher shopee hôm nay, app hoàn tiền',
  },
  '/guide': {
    title: 'Hướng dẫn mua hàng được hoàn tiền | CashZone',
    description:
      'Cách lấy link, tạo link hoàn tiền và đặt hàng để đơn được ghi nhận trên từng sàn.',
    keywords:
      'hướng dẫn hoàn tiền shopee, cách lấy link hoàn tiền shopee, cách hoàn tiền shopee, cách nhận hoàn tiền tóp tóp sốp',
  },
  '/vouchers': {
    title: 'Mã giảm giá Sộp Pe và Tóp Tóp Sốp | CashZone',
    description:
      'Mã giảm giá và miễn phí vận chuyển, dùng cùng lúc với hoàn tiền.',
    keywords:
      'voucher shopee, mã giảm giá shopee, voucher shopee còn lượt, mã shopee hôm nay, hoàn tiền shopee, voucher tóp tóp sốp',
  },
  '/deals': {
    title: 'Deal giá thấp trên Sộp Pe | CashZone',
    description:
      'Sản phẩm giá thấp theo khung giờ, mở qua CashZone để đơn được hoàn tiền.',
    keywords:
      'deal 1k shopee, deal 9k shopee, flash sale shopee, săn deal shopee, hoàn tiền shopee',
  },
  '/highlands-vouchers': {
    title: 'Voucher Highlands Coffee | CashZone',
    description:
      'Lấy mã QR Highlands Coffee, đưa thu ngân quét tại quầy và nhận thêm tiền hoàn.',
    keywords:
      'voucher highlands coffee, mã giảm giá highlands, săn voucher highlands, mã qr highlands coffee, highlands mua 2 tặng 1',
  },
  '/highlands': {
    title: 'Voucher Highlands Coffee | CashZone',
    description:
      'Lấy mã QR Highlands Coffee, đưa thu ngân quét tại quầy và nhận thêm tiền hoàn.',
    keywords:
      'voucher highlands coffee, mã giảm giá highlands, săn voucher highlands, mã qr highlands coffee, highlands mua 2 tặng 1',
  },
  '/blog': {
    title: 'Mẹo mua sắm và hoàn tiền | CashZone',
    description:
      'Cách ghép mã giảm giá với hoàn tiền, và những chuyện hay gặp với đơn hàng.',
    keywords:
      'blog hoàn tiền shopee, mẹo cashback shopee, săn sale shopee hoàn tiền, mẹo mua sắm tiết kiệm',
  },
  '/register': {
    title: 'Tạo tài khoản miễn phí | CashZone',
    description:
      'Tạo tài khoản CashZone để nhận link hoàn tiền, theo dõi đơn hàng và rút tiền.',
    keywords: 'đăng ký hoàn tiền shopee, tạo tài khoản cashback shopee, đăng ký cashzone',
  },
  '/login': {
    title: 'Đăng nhập | CashZone',
    description:
      'Đăng nhập để xem đơn hàng, số dư và rút tiền.',
    keywords: 'đăng nhập cashzone, đăng nhập hoàn tiền shopee',
  },
  '/verify-email': {
    title: 'Xác minh email | CashZone',
    description: 'Nhập mã xác minh email để hoàn tất đăng ký CashZone.',
    noindex: true,
  },
  '/terms': {
    title: 'Điều khoản sử dụng | CashZone',
    description:
      'Điều khoản sử dụng dịch vụ cashback CashZone: quyền, nghĩa vụ, đối soát và rút tiền.',
  },
  '/privacy': {
    title: 'Chính sách bảo mật | CashZone',
    description:
      'Chính sách bảo mật dữ liệu người dùng CashZone – hệ thống hoàn tiền Shopee.',
  },
  '/cookies': {
    title: 'Chính sách Cookie | CashZone',
    description: 'Cách CashZone sử dụng cookie trên website hoàn tiền Shopee.',
  },
  '/forgot-password': {
    title: 'Quên mật khẩu | CashZone',
    description: 'Đặt lại mật khẩu tài khoản CashZone.',
    noindex: true,
  },
  '/reset-password': {
    title: 'Đặt lại mật khẩu | CashZone',
    noindex: true,
  },
  '/dashboard': { title: 'Ví của tôi | CashZone', noindex: true },
  '/links': { title: 'Tạo link hoàn tiền | CashZone', noindex: true },
  '/orders': { title: 'Đơn hàng | CashZone', noindex: true },
  '/wallet': { title: 'Số dư hoàn tiền | CashZone', noindex: true },
  '/withdraw': { title: 'Rút tiền | CashZone', noindex: true },
  '/claim': { title: 'Tìm đơn thiếu | CashZone', noindex: true },
  '/referrals': { title: 'Mời bạn bè | CashZone', noindex: true },
  '/profile': { title: 'Hồ sơ và bảo mật | CashZone', noindex: true },
  '/missions': { title: 'Nhiệm vụ | CashZone', noindex: true },
  '/rewards': { title: 'Điểm danh và quà | CashZone', noindex: true },
  '/saved': { title: 'Sản phẩm đã lưu | CashZone', noindex: true },
  '/membership': { title: 'Hạng thành viên | CashZone' },
  '/about': { title: 'Về CashZone' },
  '/earn': { title: 'Thêm CashZone vào màn hình chính' },
  '/payment-policy': { title: 'Chính sách thanh toán | CashZone' },
  '/shipping-policy': { title: 'Vận chuyển và giao nhận | CashZone' },
  '/return-policy': { title: 'Bảo hành và đổi trả | CashZone' },
  '/delete-account': { title: 'Yêu cầu xóa tài khoản | CashZone', noindex: true },
  '/admin': { title: 'Quản trị | CashZone', noindex: true },
};

export function resolvePageSeo(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (PAGE_SEO[path]) return { ...DEFAULT_SEO, ...PAGE_SEO[path], path };
  if (path.startsWith('/blog/')) {
    return {
      ...DEFAULT_SEO,
      title: 'Mẹo mua sắm | CashZone',
      description: DEFAULT_SEO.description,
      path,
    };
  }
  return { ...DEFAULT_SEO, path: path || '/' };
}

export function absoluteUrl(path = '/') {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (p === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${p}`;
}

/** FAQPage schema — 10 Q&A information-gain (GEO) */
export const HOME_FAQ_JSONLD = geoFaqJsonLd();

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: DEFAULT_OG_IMAGE,
    email: SUPPORT_EMAIL,
    sameAs: ['https://t.me/YourCashback_bot'],
    description: DEFAULT_SEO.description,
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: 'vi-VN',
    potentialAction: {
      '@type': 'RegisterAction',
      target: `${SITE_URL}/register`,
      name: 'Tạo tài khoản CashZone',
    },
  };
}

export function howToGuideJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'Hướng dẫn dùng link hoàn tiền trên CashZone',
    description:
      'Các bước tạo link hoàn tiền, mua đúng luồng và nhận cashback vào số dư có thể rút.',
    step: [
      {
        '@type': 'HowToStep',
        position: 1,
        name: 'Tạo tài khoản',
        text: 'Đăng ký một tài khoản CashZone miễn phí.',
      },
      {
        '@type': 'HowToStep',
        position: 2,
        name: 'Tạo link hoàn tiền',
        text: 'Dán link sản phẩm Sộp Pe trên web hoặc bot đã liên kết.',
      },
      {
        '@type': 'HowToStep',
        position: 3,
        name: 'Mua qua link hoàn tiền',
        text: 'Mở link hoàn tiền và thanh toán trong 20–30 phút, không mở link quảng cáo khác.',
      },
      {
        '@type': 'HowToStep',
        position: 4,
        name: 'Chờ Sộp Pe đối soát',
        text: 'CashZone ghép đơn với tài khoản và chờ Sộp Pe xác nhận giao dịch hợp lệ.',
      },
      {
        '@type': 'HowToStep',
        position: 5,
        name: 'Rút tiền',
        text: 'Khi đủ số dư, rút bank hoặc MoMo trên website.',
      },
    ],
  };
}

export function articleJsonLd({ title, description, path, datePublished }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    mainEntityOfPage: absoluteUrl(path),
    datePublished: datePublished || undefined,
    author: { '@type': 'Organization', name: SITE_NAME },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: DEFAULT_OG_IMAGE },
    },
    image: DEFAULT_OG_IMAGE,
    inLanguage: 'vi-VN',
  };
}

export function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}
