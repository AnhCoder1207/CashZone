import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { one, many } from '../db/schema.js';

const router = Router();
const BASE_URL = 'https://cashzone.vn';

function escapeHtml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toIsoDate(val) {
  if (!val) return new Date().toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// Lọc bài tin tức/thể thao lạc đề (Autoblog Google Trends) khỏi Sitemap & Index để bảo vệ Topical Authority cho CashZone.vn
const OFF_TOPIC_SPAM_RE =
  /(bong-chuyen|man-utd|liverpool|psg|ligue-1|tottenham|ipswich|vleague|v-league|nhan-dinh-|xem-truc-tiep-|luca-williams|exodia|arsenal|chelsea|barcelona|real-madrid|champions-league|ngoai-hang-anh|world-cup|premier-league|serie-a|bundesliga|la-liga|bóng chuyền|ngoại hạng anh|nhận định trận)/i;

function isOffTopicSpamPost(slug = '', title = '') {
  return OFF_TOPIC_SPAM_RE.test(`${slug} ${title}`);
}

// 1. Endpoint sitemap.xml tự động phục vụ cho Googlebot / Bingbot / AI Search
router.get('/sitemap.xml', async (_req, res) => {
  try {
    const rawPosts = await many(
      "SELECT slug, title, cover_url, updated_at, created_at FROM blog_posts WHERE published = 1 ORDER BY created_at DESC"
    ).catch(() => []);
    const posts = rawPosts.filter((p) => !isOffTopicSpamPost(p.slug, p.title));

    const nowIso = new Date().toISOString();

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

    // Chỉ đưa các trang công khai có nội dung giá trị cao vào Sitemap (loại bỏ /login, /register)
    const staticPages = [
      { url: '/', priority: '1.0', changefreq: 'daily' },
      { url: '/tai-app', priority: '0.95', changefreq: 'weekly' },
      { url: '/highlands-vouchers', priority: '0.95', changefreq: 'daily' },
      { url: '/vouchers', priority: '0.95', changefreq: 'hourly' },
      { url: '/deals', priority: '0.95', changefreq: 'hourly' },
      { url: '/blog', priority: '0.95', changefreq: 'hourly' },
      { url: '/guide', priority: '0.9', changefreq: 'weekly' },
      { url: '/about', priority: '0.6', changefreq: 'monthly' },
      { url: '/terms', priority: '0.5', changefreq: 'monthly' },
      { url: '/privacy', priority: '0.5', changefreq: 'monthly' },
    ];

    for (const page of staticPages) {
      xml += `  <url>\n`;
      xml += `    <loc>${BASE_URL}${page.url}</loc>\n`;
      xml += `    <lastmod>${nowIso}</lastmod>\n`;
      xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
      xml += `    <priority>${page.priority}</priority>\n`;
      xml += `  </url>\n`;
    }

    // Dynamic Blog post URLs with Image Sitemap tags
    for (const post of posts) {
      if (!post.slug) continue;
      const lastMod = toIsoDate(post.updated_at || post.created_at);
      const imgUrl = post.cover_url
        ? post.cover_url.startsWith('http')
          ? post.cover_url
          : `${BASE_URL}${post.cover_url.startsWith('/') ? '' : '/'}${post.cover_url}`
        : '';
      xml += `  <url>\n`;
      xml += `    <loc>${BASE_URL}/blog/${encodeURIComponent(post.slug)}</loc>\n`;
      xml += `    <lastmod>${lastMod}</lastmod>\n`;
      xml += `    <changefreq>weekly</changefreq>\n`;
      xml += `    <priority>0.85</priority>\n`;
      if (imgUrl) {
        xml += `    <image:image>\n`;
        xml += `      <image:loc>${escapeHtml(imgUrl)}</image:loc>\n`;
        xml += `      <image:title>${escapeHtml(post.title || '')}</image:title>\n`;
        xml += `    </image:image>\n`;
      }
      xml += `  </url>\n`;
    }

    xml += `</urlset>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.header('Cache-Control', 'public, max-age=1800');
    res.send(xml);
  } catch (error) {
    console.error('[seo-sitemap]', error);
    res.status(500).send('Error generating sitemap');
  }
});

// 2. Endpoint robots.txt chuẩn cho Googlebot (không giới hạn Crawl-delay làm chậm index)
router.get('/robots.txt', (_req, res) => {
  const robots = `# CashZone.vn Robots.txt
User-agent: *
Allow: /
Allow: /vouchers
Allow: /deals
Allow: /highlands-vouchers
Allow: /blog
Allow: /blog/
Allow: /guide
Allow: /terms
Allow: /privacy

# Block private user workspace & admin dashboards
Disallow: /admin
Disallow: /admin/
Disallow: /api/admin/
Disallow: /wallet
Disallow: /orders
Disallow: /withdraw
Disallow: /profile
Disallow: /dashboard
Disallow: /verify-email
Disallow: /forgot-password
Disallow: /reset-password

Sitemap: https://cashzone.vn/sitemap.xml
`;
  res.header('Content-Type', 'text/plain; charset=utf-8');
  res.header('Cache-Control', 'public, max-age=86400');
  res.send(robots);
});

// 3. Endpoint rss.xml cho Nguồn cấp dữ liệu RSS / Google News
router.get('/rss.xml', async (_req, res) => {
  try {
    const posts = await many(
      "SELECT slug, title, excerpt, created_at, author FROM blog_posts WHERE published = 1 ORDER BY created_at DESC LIMIT 50"
    ).catch(() => []);

    let rss = `<?xml version="1.0" encoding="UTF-8" ?>\n`;
    rss += `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n`;
    rss += `  <channel>\n`;
    rss += `    <title>CashZone.vn - Mẹo Săn Sale &amp; Hoàn Tiền Mua Sắm Đa Sàn</title>\n`;
    rss += `    <link>${BASE_URL}/blog</link>\n`;
    rss += `    <description>Kinh nghiệm săn mã giảm giá, voucher độc quyền và nhận hoàn tiền cashback lên đến 25.8% đơn hàng tại CashZone.vn.</description>\n`;
    rss += `    <language>vi-vn</language>\n`;
    rss += `    <atom:link href="${BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />\n`;

    for (const post of posts) {
      rss += `    <item>\n`;
      rss += `      <title><![CDATA[${post.title}]]></title>\n`;
      rss += `      <link>${BASE_URL}/blog/${post.slug}</link>\n`;
      rss += `      <guid isPermaLink="true">${BASE_URL}/blog/${post.slug}</guid>\n`;
      rss += `      <description><![CDATA[${post.excerpt || post.title}]]></description>\n`;
      rss += `      <pubDate>${new Date(post.created_at || Date.now()).toUTCString()}</pubDate>\n`;
      rss += `      <author><![CDATA[${post.author || 'CashZone Team'}]]></author>\n`;
      rss += `    </item>\n`;
    }

    rss += `  </channel>\n`;
    rss += `</rss>`;

    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.header('Cache-Control', 'public, max-age=1800');
    res.send(rss);
  } catch (error) {
    console.error('[seo-rss]', error);
    res.status(500).send('Error generating RSS feed');
  }
});

const STATIC_ROUTE_META = {
  '/': {
    title: 'CashZone.vn | Nền Tảng Hoàn Tiền Mua Sắm Đa Sàn & Tiết Kiệm Thông Minh',
    description:
      'CashZone.vn là nền tảng hoàn tiền mua sắm tiếp thị liên kết độc lập tại Việt Nam. Tự động nhận hoàn tiền khi mua sắm trực tuyến, đặt phòng du lịch và săn ưu đãi đến 25.8%. Rút tiền về Ngân hàng hoặc MoMo miễn phí.',
  },
  '/vouchers': {
    title: 'Kho Mã Giảm Giá & Voucher Mua Sắm Đa Sàn Mới Nhất | CashZone.vn',
    description:
      'Tổng hợp mã giảm giá thương mại điện tử, voucher mua sắm độc quyền, mã Freeship 0đ cập nhật liên tục từng giờ tại CashZone.vn.',
  },
  '/deals': {
    title: 'Kho Săn Deal 1K, 9K & Flash Sale Giá Hời Mỗi Ngày | CashZone.vn',
    description:
      'Tổng hợp sản phẩm deal 1K, 9K, Flash Sale giá hời cập nhật liên tục kèm link hoàn tiền tự động tại CashZone.vn.',
  },
  '/highlands-vouchers': {
    title: 'Voucher Highlands Coffee Mua 2 Tặng 1 & Giảm 50% - Quét Mã QR Tại Quầy | CashZone.vn',
    description:
      'Nhận mã QR Voucher Highlands Coffee độc quyền: Mua 2 Tặng 1, Freeze 39K, Trà Sen Vàng 29K quét mã trực tiếp tại quầy toàn quốc.',
  },
  '/highlands': {
    title: 'Voucher Highlands Coffee Mua 2 Tặng 1 & Giảm 50% - Quét Mã QR Tại Quầy | CashZone.vn',
    description:
      'Nhận mã QR Voucher Highlands Coffee độc quyền: Mua 2 Tặng 1, Freeze 39K, Trà Sen Vàng 29K quét mã trực tiếp tại quầy toàn quốc.',
    canonicalPath: '/highlands-vouchers',
  },
  '/blog': {
    title: 'Blog Kinh Nghiệm Săn Sale, Review Sản Phẩm & Mẹo Hoàn Tiền Mua Sắm | CashZone.vn',
    description:
      'Chia sẻ cẩm nang săn mã giảm giá, review đồ gia dụng, công nghệ và bí quyết nhận hoàn tiền cashback lên đến 25.8%.',
  },
  '/guide': {
    title: 'Hướng Dẫn Mua Hàng Nhận Hoàn Tiền Đa Sàn Từ A-Z | CashZone.vn',
    description:
      'Quy trình 3 bước nhận hoàn tiền siêu tốc trên CashZone.vn: Dán link ➔ Đặt hàng trên sàn ➔ Rút tiền về tài khoản ngân hàng hoặc MoMo từ 20.000đ miễn phí.',
  },
  '/tai-app': {
    title: 'Tải App CashZone Android & iOS — Tặng Ngay 5.000đ & Hoàn Tiền Đến 25.8% | CashZone.vn',
    description:
      'Tải ứng dụng CashZone chính thức cho Android (APK) và iOS (1-Click WebClip/IPA). Nhận ngay thưởng cài App 5.000đ, tham gia chuỗi điểm danh 21 ngày nhận 20.000đ và rút tiền từ 20K miễn phí.',
  },
  '/app': {
    title: 'Tải App CashZone Android & iOS — Tặng Ngay 5.000đ & Hoàn Tiền Đến 25.8% | CashZone.vn',
    description:
      'Tải ứng dụng CashZone chính thức cho Android (APK) và iOS (1-Click WebClip/IPA). Nhận ngay thưởng cài App 5.000đ, tham gia chuỗi điểm danh 21 ngày nhận 20.000đ và rút tiền từ 20K miễn phí.',
    canonicalPath: '/tai-app',
  },
  '/terms': {
    title: 'Điều Khoản Sử Dụng Dịch Vụ Hoàn Tiền | CashZone.vn',
    description:
      'Điều khoản sử dụng dịch vụ cashback CashZone.vn: quyền lợi thành viên, quy trình đối soát đơn hàng và chính sách rút tiền minh bạch.',
  },
  '/privacy': {
    title: 'Chính Sách Bảo Mật Thông Tin Người Dùng | CashZone.vn',
    description:
      'Chính sách bảo mật dữ liệu cá nhân và an toàn giao dịch trên hệ thống hoàn tiền mua sắm CashZone.vn.',
  },
  '/cookies': {
    title: 'Chính Sách Cookie | CashZone.vn',
    description: 'Cách CashZone.vn sử dụng cookie để tối ưu trải nghiệm hoàn tiền mua sắm.',
  },
  '/about': {
    title: 'Về Chúng Tôi & Tuyên Bố Miễn Trừ Trách Nhiệm Thương Hiệu | CashZone.vn',
    description: 'Giới thiệu về CashZone.vn - Nền tảng hoàn tiền tiếp thị liên kết độc lập cho người tiêu dùng và tuyên bố miễn trừ trách nhiệm thương hiệu.',
  },
};

const NOINDEX_PREFIXES = [
  '/admin',
  '/wallet',
  '/orders',
  '/withdraw',
  '/profile',
  '/dashboard',
  '/links',
  '/claim',
  '/referrals',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/login',
  '/register',
];

let cachedTemplate = null;
let cachedMtime = 0;

function getHtmlTemplate(distDir) {
  const indexPath = path.join(distDir, 'index.html');
  const stat = fs.statSync(indexPath);
  if (!cachedTemplate || stat.mtimeMs !== cachedMtime) {
    cachedTemplate = fs.readFileSync(indexPath, 'utf8');
    cachedMtime = stat.mtimeMs;
  }
  return cachedTemplate;
}

function injectSeoIntoHtml(template, {
  title,
  description,
  canonicalUrl,
  ogImage = `${BASE_URL}/social-cover.jpg`,
  ogType = 'website',
  robots = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
  extraJsonLd = null,
  ssrBodyHtml = '',
}) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeCanon = escapeHtml(canonicalUrl);
  const safeImg = escapeHtml(
    ogImage.startsWith('http') ? ogImage : `${BASE_URL}${ogImage.startsWith('/') ? '' : '/'}${ogImage}`
  );

  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="${escapeHtml(robots)}" />`
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${safeCanon}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtml(ogType)}" />`
    )
    .replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${safeCanon}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:image" content="${safeImg}" />`
    )
    .replace(
      /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:url" content="${safeCanon}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="twitter:image" content="${safeImg}" />`
    );

  if (extraJsonLd) {
    html = html.replace(
      '</head>',
      `    <script id="ssr-jsonld" type="application/ld+json">${JSON.stringify(extraJsonLd)}</script>\n  </head>`
    );
  }

  if (ssrBodyHtml) {
    // Giữ nguyên #cz-boot overlay (position:fixed) cho user để không bị chớp giao diện,
    // đồng thời bơm đầy đủ nội dung SSR HTML vào #root cho Googlebot & AI Search Crawlers (không cloaking)
    const rootWithBoot = '<div id="root"><div id="cz-boot"><div class="l"><b>Cash</b>Zone</div><div class="s"></div></div></div>';
    if (html.includes(rootWithBoot)) {
      html = html.replace(
        rootWithBoot,
        `<div id="root"><div id="cz-boot"><div class="l"><b>Cash</b>Zone</div><div class="s"></div></div>${ssrBodyHtml}</div>`
      );
    } else if (html.includes('<div id="root"></div>')) {
      html = html.replace('<div id="root"></div>', `<div id="root">${ssrBodyHtml}</div>`);
    }
  }

  return html;
}

/**
 * Middleware SSR nhẹ cho toàn bộ route HTML:
 * - Đảm bảo thẻ <link rel="canonical"> luôn trỏ đúng URL hiện tại (loại bỏ lỗi "Trang thay thế có thẻ chính tắc thích hợp" 39 trang)
 * - Pre-render toàn bộ nội dung bài viết /blog/:slug và danh sách bài viết /blog ngay trong HTML đầu tiên cho Googlebot
 * - Trả mã 404 + noindex cho bài viết không tồn tại hoặc đã chuyển về nháp
 */
export function createSpaSeoHandler(distDir) {
  return async (req, res) => {
    try {
      const template = getHtmlTemplate(distDir);
      const rawPath = req.path || '/';
      const cleanPath = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : '/';

      // 1. Xử lý chi tiết bài viết Blog (/blog/:slug)
      if (cleanPath.startsWith('/blog/') && cleanPath.split('/').length === 3) {
        const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
        const post = await one(
          'SELECT * FROM blog_posts WHERE slug = ? AND published = 1',
          [slug]
        ).catch(() => null);

        if (!post) {
          // Bài viết không tồn tại hoặc đã chuyển về nháp -> trả 404 + noindex để Google xóa khỏi hàng đợi lỗi
          const notFoundHtml = injectSeoIntoHtml(template, {
            title: 'Bài viết không tồn tại | CashZone.vn',
            description: 'Bài viết bạn tìm kiếm không tồn tại hoặc đã được di chuyển.',
            canonicalUrl: `${BASE_URL}/blog`,
            robots: 'noindex, follow',
          });
          return res.status(404).set('Content-Type', 'text/html; charset=utf-8').send(notFoundHtml);
        }

        const canonicalUrl = `${BASE_URL}/blog/${post.slug}`;
        const pageTitle = post.meta_title || `${post.title} | CashZone.vn`;
        const pageDesc = post.meta_description || post.excerpt || post.title;
        const coverImg = post.cover_url || `${BASE_URL}/social-cover.jpg`;
        const absCover = coverImg.startsWith('http')
          ? coverImg
          : `${BASE_URL}${coverImg.startsWith('/') ? '' : '/'}${coverImg}`;

        const recentPosts = await many(
          'SELECT slug, title FROM blog_posts WHERE published = 1 AND id != ? ORDER BY created_at DESC LIMIT 6',
          [post.id]
        ).catch(() => []);

        const articleJsonLd = {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Article',
              mainEntityOfPage: { '@type': 'WebPage', '@id': canonicalUrl },
              headline: post.title,
              description: pageDesc,
              image: [absCover],
              datePublished: toIsoDate(post.created_at),
              dateModified: toIsoDate(post.updated_at || post.created_at),
              author: {
                '@type': 'Person',
                name: post.author || 'Chuyên Gia Săn Sale CashZone',
                url: `${BASE_URL}/about`,
              },
              publisher: {
                '@type': 'Organization',
                name: 'CashZone.vn',
                logo: {
                  '@type': 'ImageObject',
                  url: `${BASE_URL}/logo.png`,
                },
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${BASE_URL}/` },
                { '@type': 'ListItem', position: 2, name: 'Blog Săn Sale', item: `${BASE_URL}/blog` },
                { '@type': 'ListItem', position: 3, name: post.category || 'Cẩm Nang Tiết Kiệm', item: `${BASE_URL}/blog?category=${encodeURIComponent(post.category || 'Cẩm Nang Tiết Kiệm')}` },
                { '@type': 'ListItem', position: 4, name: post.title, item: canonicalUrl },
              ],
            },
            {
              '@type': 'FAQPage',
              mainEntity: [
                {
                  '@type': 'Question',
                  name: `Làm sao để nhận hoàn tiền thêm đến 25.8% khi xem bài "${post.title}"?`,
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: 'Bạn chỉ cần sao chép đường link sản phẩm từ các sàn TMĐT đối tác, dán vào thanh tìm kiếm tại CashZone.vn để tạo link hoàn tiền rồi đặt mua như bình thường. Tiền hoàn sẽ tự động cộng vào ví CashZone và rút về Ngân hàng/MoMo miễn phí từ 20.000đ.',
                  },
                },
                {
                  '@type': 'Question',
                  name: 'Khi nào là thời điểm săn sale giá rẻ nhất cho sản phẩm này?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: 'Sử dụng công cụ Thước Đo Vùng Giá (Price Benchmark) tại CashZone.vn để kiểm tra Giá Thấp Nhất lịch sử, Giá Cao Nhất và tín hiệu Mua Ngay hoặc Chờ Sale Ngày Đôi (11.11, 12.12, Giữa Tháng 15, Lương Về 25).',
                  },
                },
                {
                  '@type': 'Question',
                  name: 'Có kết hợp được Mã Giảm Giá sàn và Hoàn Tiền CashZone cùng lúc không?',
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: 'Hoàn toàn được! Bạn vẫn áp dụng đầy đủ Voucher sàn TMĐT, Voucher Shop, Mã Freeship và nhận thêm tiền hoàn thực tế từ CashZone.vn.',
                  },
                },
              ],
            },
            {
              '@type': 'HowTo',
              name: `Cách săn sale và nhận hoàn tiền cho: ${post.title}`,
              totalTime: 'PT1M',
              step: [
                {
                  '@type': 'HowToStep',
                  position: 1,
                  name: 'Sao chép link sản phẩm',
                  text: 'Mở ứng dụng sàn thương mại điện tử đối tác, chọn sản phẩm cần mua và bấm Sao chép đường dẫn.',
                },
                {
                  '@type': 'HowToStep',
                  position: 2,
                  name: 'Kiểm tra vùng giá & Tạo link hoàn tiền tại CashZone.vn',
                  text: 'Dán link vào CashZone.vn để xem Thước Đo Vùng Giá (Đáy/Đỉnh) và nhận link hoàn tiền đến 25.8%.',
                },
                {
                  '@type': 'HowToStep',
                  position: 3,
                  name: 'Đặt hàng & Rút tiền về ngân hàng',
                  text: 'Hoàn tất đơn hàng trên sàn và rút tiền hoàn từ ví CashZone về tài khoản ngân hàng 24/7.',
                },
              ],
            },
          ],
        };

        const relatedLinksHtml = recentPosts
          .map(
            (r) =>
              `<li><a href="/blog/${escapeHtml(r.slug)}">${escapeHtml(r.title)}</a></li>`
          )
          .join('');

        const ssrBodyHtml = `<main style="max-width:860px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
          <nav aria-label="Breadcrumb"><a href="/">Trang chủ</a> / <a href="/blog">Blog Hoàn Tiền</a> / <span>${escapeHtml(post.category || 'Tin tức')}</span></nav>
          <article>
            <h1>${escapeHtml(post.title)}</h1>
            <p>${escapeHtml(post.excerpt || '')}</p>
            <div>${post.content || ''}</div>
          </article>
          ${relatedLinksHtml ? `<aside><h2>Bài viết liên quan</h2><ul>${relatedLinksHtml}</ul></aside>` : ''}
        </main>`;

        const html = injectSeoIntoHtml(template, {
          title: pageTitle,
          description: pageDesc,
          canonicalUrl,
          ogImage: absCover,
          ogType: 'article',
          robots: isOffTopicSpamPost(post.slug, post.title)
            ? 'noindex, follow'
            : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
          extraJsonLd: articleJsonLd,
          ssrBodyHtml,
        });

        return res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      }

      // 2. Xử lý trang danh sách Blog (/blog) & Trang chủ (/) kèm internal links cho Googlebot
      if (cleanPath === '/blog' || cleanPath === '/') {
        const meta = STATIC_ROUTE_META[cleanPath];
        const canonicalUrl = cleanPath === '/' ? `${BASE_URL}/` : `${BASE_URL}${cleanPath}`;
        const rawLatestPosts = await many(
          'SELECT slug, title, excerpt FROM blog_posts WHERE published = 1 ORDER BY created_at DESC LIMIT 120'
        ).catch(() => []);
        const latestPosts = rawLatestPosts
          .filter((p) => !isOffTopicSpamPost(p.slug, p.title))
          .slice(0, 30);

        const listHtml = latestPosts
          .map(
            (p) =>
              `<article><h2><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h2><p>${escapeHtml(p.excerpt || '')}</p></article>`
          )
          .join('');

        const ssrBodyHtml = `<main style="max-width:1024px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
          <h1>${escapeHtml(meta.title)}</h1>
          <p>${escapeHtml(meta.description)}</p>
          <nav><a href="/">Trang chủ</a> | <a href="/vouchers">Mã giảm giá đa sàn</a> | <a href="/deals">Săn Deal 1K</a> | <a href="/highlands-vouchers">Voucher Highlands Coffee</a> | <a href="/blog">Blog Mẹo Săn Sale</a> | <a href="/guide">Hướng dẫn hoàn tiền</a> | <a href="/about">Tuyên bố miễn trừ trách nhiệm thương hiệu</a></nav>
          <section>${listHtml}</section>
        </main>`;

        const html = injectSeoIntoHtml(template, {
          title: meta.title,
          description: meta.description,
          canonicalUrl,
          ssrBodyHtml,
        });

        return res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      }

      // 3. Các trang công khai cố định khác (/vouchers, /deals, /highlands-vouchers, /guide, /terms, /privacy...)
      if (STATIC_ROUTE_META[cleanPath]) {
        const meta = STATIC_ROUTE_META[cleanPath];
        const canonicalPath = meta.canonicalPath || cleanPath;
        const canonicalUrl = `${BASE_URL}${canonicalPath}`;
        const ssrBodyHtml = `<main style="max-width:1024px;margin:0 auto;padding:24px 16px;font-family:sans-serif">
          <h1>${escapeHtml(meta.title)}</h1>
          <p>${escapeHtml(meta.description)}</p>
          <nav><a href="/">Trang chủ</a> | <a href="/vouchers">Mã giảm giá đa sàn</a> | <a href="/deals">Săn Deal 1K</a> | <a href="/highlands-vouchers">Voucher Highlands Coffee</a> | <a href="/blog">Blog Mẹo Săn Sale</a> | <a href="/guide">Hướng dẫn hoàn tiền</a> | <a href="/about">Tuyên bố miễn trừ trách nhiệm thương hiệu</a></nav>
        </main>`;

        const html = injectSeoIntoHtml(template, {
          title: meta.title,
          description: meta.description,
          canonicalUrl,
          ssrBodyHtml,
        });

        return res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      }

      // 4. Các trang cá nhân/quản trị (/wallet, /orders, /admin, /login, /register...) -> noindex
      const isNoindex = NOINDEX_PREFIXES.some(
        (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
      );
      const html = injectSeoIntoHtml(template, {
        title: STATIC_ROUTE_META['/'].title,
        description: STATIC_ROUTE_META['/'].description,
        canonicalUrl: `${BASE_URL}${cleanPath === '/' ? '/' : cleanPath}`,
        robots: isNoindex ? 'noindex, nofollow' : 'index, follow',
      });

      return res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
    } catch (err) {
      console.error('[spa-seo-handler]', err.message);
      res.sendFile(path.join(distDir, 'index.html'));
    }
  };
}

export default router;
