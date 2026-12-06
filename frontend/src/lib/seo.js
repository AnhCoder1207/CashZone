/** SEO defaults & per-route meta — CashZone */

import { geoFaqJsonLd, softwareAppJsonLd } from './geoContent.js';

export const SITE_URL = 'https://cashzone.vn';
export const SITE_NAME = 'CashZone.vn';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/social-cover.jpg`;
export const SUPPORT_EMAIL = 'hotro@cashzone.vn';
export { softwareAppJsonLd };

export const DEFAULT_SEO = {
  title: 'CashZone.vn | Hoàn Tiền Sộp Pe & Tóp Tóp Sốp Đến 25.8% - Rút Tiền Thật Về Bank/MoMo',
  description:
    'CashZone.vn là nền tảng hoàn tiền mua sắm hàng đầu Việt Nam. Tự động nhận hoàn tiền Sộp Pe, Tóp Tóp Sốp, Highlands Coffee, Là Zá Đà, Tiki đến 25.8%. Rút tiền về Ngân hàng hoặc MoMo dễ dàng, miễn phí 100%.',
  keywords:
    'hoàn tiền shopee, hoàn tiền tóp tóp sốp, cashback shopee, cashback tiktok, mã giảm giá highlands coffee, voucher shopee hôm nay, app hoàn tiền mua sắm uy tín, săn deal 1k, hoàn tiền lazada, cashzone',
};

/** path without trailing slash except home */
export const PAGE_SEO = {
  '/': {
    title: 'CashZone.vn | Hoàn Tiền Sộp Pe & Tóp Tóp Sốp Đến 25.8% - Rút Tiền Thật Về Bank/MoMo',
    description:
      'Dán link Sộp Pe, Tóp Tóp Sốp nhận tiền hoàn tự động vào ví. Rút tiền về Ngân hàng hoặc MoMo dễ dàng, miễn phí 100%.',
    keywords:
      'hoàn tiền shopee, hoàn tiền tóp tóp sốp, cashback shopee, cashback tiktok, mã giảm giá highlands coffee, voucher shopee hôm nay, app hoàn tiền',
  },
  '/guide': {
    title: 'Hướng Dẫn Mua Hàng Nhận Hoàn Tiền Sộp Pe & Tóp Tóp Sốp Từ A-Z | CashZone.vn',
    description:
      'Quy trình 3 bước nhận hoàn tiền siêu tốc trên CashZone.vn: Dán link ➔ Đặt hàng trên sàn ➔ Rút tiền về tài khoản ngân hàng hoặc MoMo.',
    keywords:
      'hướng dẫn hoàn tiền shopee, cách lấy link hoàn tiền shopee, cách hoàn tiền shopee, cách nhận hoàn tiền tóp tóp sốp',
  },
  '/vouchers': {
    title: 'Kho Mã Giảm Giá Sộp Pe & Voucher Tóp Tóp Sốp Mới Nhất | CashZone.vn',
    description:
      'Tổng hợp mã giảm giá Sộp Pe, voucher Tóp Tóp Sốp độc quyền, mã Freeship 0đ cập nhật liên tục từng giờ tại CashZone.vn.',
    keywords:
      'voucher shopee, mã giảm giá shopee, voucher shopee còn lượt, mã shopee hôm nay, hoàn tiền shopee, voucher tóp tóp sốp',
  },
  '/deals': {
    title: 'Kho Săn Deal 1K, 9K & Flash Sale Sộp Pe Thật 100% | CashZone.vn',
    description:
      'Tổng hợp 40+ sản phẩm deal 1K, 9K, Flash Sale Sộp Pe giá hời cập nhật liên tục kèm link hoàn tiền tự động.',
    keywords:
      'deal 1k shopee, deal 9k shopee, flash sale shopee, săn deal shopee, hoàn tiền shopee',
  },
  '/highlands-vouchers': {
    title: 'Voucher Highlands Coffee Mua 2 Tặng 1 & Giảm 50% - Quét Mã QR Tại Quầy | CashZone.vn',
    description:
      'Nhận mã QR Voucher Highlands Coffee độc quyền: Mua 2 Tặng 1, Freeze 39K, Trà Sen Vàng 29K quét mã trực tiếp tại quầy tất cả cửa hàng toàn quốc.',
    keywords:
      'voucher highlands coffee, mã giảm giá highlands, săn voucher highlands, mã qr highlands coffee, highlands mua 2 tặng 1',
  },
  '/highlands': {
    title: 'Voucher Highlands Coffee Mua 2 Tặng 1 & Giảm 50% - Quét Mã QR Tại Quầy | CashZone.vn',
    description:
      'Nhận mã QR Voucher Highlands Coffee độc quyền: Mua 2 Tặng 1, Freeze 39K, Trà Sen Vàng 29K quét mã trực tiếp tại quầy tất cả cửa hàng toàn quốc.',
    keywords:
      'voucher highlands coffee, mã giảm giá highlands, săn voucher highlands, mã qr highlands coffee, highlands mua 2 tặng 1',
  },
  '/blog': {
    title: 'Blog Kinh Nghiệm Săn Sale & Mẹo Hoàn Tiền Mua Sắm | CashZone.vn',
    description:
      'Chia sẻ cẩm nang săn mã giảm giá Sộp Pe, Tóp Tóp Sốp, bí quyết mua sắm thông minh và nhận hoàn tiền cashback lên đến 25.8% đơn hàng.',
    keywords:
      'blog hoàn tiền shopee, mẹo cashback shopee, săn sale shopee hoàn tiền, mẹo mua sắm tiết kiệm',
  },
  '/register': {
    title: 'Đăng Ký Tài Khoản Miễn Phí Nhận Hoàn Tiền Sộp Pe & Tóp Tóp Sốp | CashZone.vn',
    description:
      'Tạo tài khoản CashZone trong 10 giây để tạo link cashback, theo dõi đơn và nhận tiền hoàn tự động vào ví.',
    keywords: 'đăng ký hoàn tiền shopee, tạo tài khoản cashback shopee, đăng ký cashzone',
  },
  '/login': {
    title: 'Đăng Nhập CashZone.vn - Quản Lý Ví & Tiền Hoàn Đơn Hàng',
    description:
      'Đăng nhập tài khoản CashZone để tra cứu đơn hàng, theo dõi số dư tiền hoàn và rút tiền về Ngân hàng hoặc MoMo.',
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
  '/dashboard': { title: 'Tổng quan hoàn tiền | CashZone', noindex: true },
  '/links': { title: 'Tạo link hoàn tiền | CashZone', noindex: true },
  '/orders': { title: 'Đơn hoàn tiền | CashZone', noindex: true },
  '/wallet': { title: 'Số dư hoàn tiền | CashZone', noindex: true },
  '/withdraw': { title: 'Rút tiền | CashZone', noindex: true },
  '/claim': { title: 'Tra cứu đơn | CashZone', noindex: true },
  '/referrals': { title: 'Giới thiệu bạn bè | CashZone', noindex: true },
  '/profile': { title: 'Hồ sơ tài khoản | CashZone', noindex: true },
  '/admin': { title: 'Quản trị cashback | CashZone', noindex: true },
};

export function resolvePageSeo(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (PAGE_SEO[path]) return { ...DEFAULT_SEO, ...PAGE_SEO[path], path };
  if (path.startsWith('/blog/')) {
    return {
      ...DEFAULT_SEO,
      title: 'Bài viết | Blog hoàn tiền Sộp Pe – CashZone',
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
