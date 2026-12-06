import { Router } from 'express';
import { many } from '../db/schema.js';

const router = Router();

router.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl = 'https://cashzone.vn';
    const today = new Date().toISOString().split('T')[0];

    // Các trang tĩnh cốt lõi
    const staticPages = [
      { url: '/', priority: '1.0', changefreq: 'daily', lastmod: today },
      { url: '/vouchers', priority: '0.9', changefreq: 'hourly', lastmod: today },
      { url: '/highlands', priority: '0.9', changefreq: 'daily', lastmod: today },
      { url: '/blog', priority: '0.9', changefreq: 'daily', lastmod: today },
      { url: '/guide', priority: '0.8', changefreq: 'weekly', lastmod: today },
      { url: '/missions', priority: '0.8', changefreq: 'daily', lastmod: today },
      { url: '/rewards', priority: '0.8', changefreq: 'daily', lastmod: today },
      { url: '/terms', priority: '0.3', changefreq: 'monthly', lastmod: today },
      { url: '/privacy', priority: '0.3', changefreq: 'monthly', lastmod: today },
    ];

    // Lấy toàn bộ bài viết Blog đã xuất bản từ CSDL
    let blogPages = [];
    try {
      const posts = await many(
        'SELECT slug, updated_at, created_at FROM blog_posts WHERE published = 1 ORDER BY id DESC LIMIT 500'
      );
      blogPages = posts.map((p) => {
        const dateStr = p.updated_at || p.created_at || today;
        const lastmod = dateStr.split(' ')[0] || today;
        return {
          url: `/blog/${p.slug}`,
          priority: '0.7',
          changefreq: 'weekly',
          lastmod,
        };
      });
    } catch (e) {
      console.error('[sitemap] Error loading blog posts:', e.message);
    }

    const allPages = [...staticPages, ...blogPages];

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n`;
    xml += `        xmlns:xhtml="http://www.w3.org/1999/xhtml"\n`;
    xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

    for (const page of allPages) {
      xml += `  <url>\n`;
      xml += `    <loc>${baseUrl}${page.url}</loc>\n`;
      xml += `    <lastmod>${page.lastmod}</lastmod>\n`;
      xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
      xml += `    <priority>${page.priority}</priority>\n`;
      xml += `  </url>\n`;
    }

    xml += `</urlset>`;

    res.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
    });
    res.send(xml);
  } catch (err) {
    console.error('[sitemap] Error generating XML:', err);
    res.status(500).send('Error generating sitemap');
  }
});

export default router;
