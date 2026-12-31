import { Router } from 'express';
import crypto from 'crypto';
import { one, many, run, sqlNow } from '../db/schema.js';
import { requirePermission, optionalAuth } from '../middleware/auth.js';
import { isSafeHttpUrl } from '../utils/security.js';

const router = Router();

const BAD_WORDS_REGEX = /(casino|cá cược|lô đề|nhà cái|kubet|hi88|f8bet|sex|xxx|địt|đụ|lồn|cặc)/i;

function pingIndexNow(slug) {
  if (!slug) return;
  const key = process.env.INDEXNOW_KEY || 'cashzone8899indexnow';
  const targetUrl = `https://cashzone.vn/blog/${encodeURIComponent(slug)}`;
  fetch(`https://api.indexnow.org/indexnow?url=${encodeURIComponent(targetUrl)}&key=${key}`, {
    method: 'GET',
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});
}

function validPostInput({ title, excerpt, content, coverUrl, category }, partial = false) {
  if (!partial && (typeof title !== 'string' || typeof content !== 'string')) {
    return 'Thiếu title/content';
  }
  if (title != null && (typeof title !== 'string' || !title.trim() || title.length > 200)) {
    return 'Tiêu đề không hợp lệ hoặc vượt 200 ký tự';
  }
  if (excerpt != null && (typeof excerpt !== 'string' || excerpt.length > 500)) {
    return 'Mô tả vượt 500 ký tự';
  }
  if (content != null && (typeof content !== 'string' || !content.trim() || content.length > 200000)) {
    return 'Nội dung không hợp lệ hoặc quá lớn';
  }
  if (category != null && (typeof category !== 'string' || category.length > 80)) {
    return 'Danh mục không hợp lệ';
  }
  if (coverUrl && !isSafeHttpUrl(coverUrl)) {
    return 'URL ảnh bìa không an toàn';
  }
  return null;
}

function slugify(s) {
  return String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

router.get('/', async (req, res) => {
  const cat = (req.query.category || '').trim();
  const q = (req.query.q || '').trim();
  const sort = (req.query.sort || 'latest').trim(); // 'latest' | 'trending' | 'views' | 'comments'
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 24));
  const offset = (page - 1) * limit;

  const whereClauses = ['p.published = 1'];
  const params = [];

  if (cat && cat !== 'Tất cả') {
    whereClauses.push('p.category = ?');
    params.push(cat);
  }
  if (q) {
    whereClauses.push('(p.title LIKE ? OR p.excerpt LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  const whereSql = whereClauses.join(' AND ');

  let orderSql = 'ORDER BY p.created_at DESC';
  if (sort === 'views') {
    orderSql = 'ORDER BY p.views DESC, p.created_at DESC';
  } else if (sort === 'comments') {
    orderSql = 'ORDER BY comments_count DESC, p.views DESC, p.created_at DESC';
  } else if (sort === 'trending') {
    // Engagement score: recent views + comments * 15 + affiliate clicks * 10 + recency decay
    orderSql = `ORDER BY (COALESCE(p.views, 0) + COALESCE(cm.comments_count, 0) * 15 + COALESCE(cl.clicks_count, 0) * 10 + CASE WHEN p.created_at >= datetime('now', '-14 days') THEN 60 ELSE 0 END) DESC, p.created_at DESC`;
  }

  const countRow = await one(
    `SELECT COUNT(*) as c FROM blog_posts p WHERE ${whereSql}`,
    params
  );
  const totalCount = Number(countRow?.c || 0);

  const posts = await many(
    `SELECT p.id, p.slug, p.title, p.excerpt, p.cover_url, p.views, p.created_at, p.category,
            COALESCE(cm.comments_count, 0) as comments_count,
            COALESCE(cl.clicks_count, 0) as clicks_count
     FROM blog_posts p
     LEFT JOIN (
       SELECT post_id, COUNT(*) as comments_count
       FROM blog_comments
       WHERE status = 'approved'
       GROUP BY post_id
     ) cm ON p.id = cm.post_id
     LEFT JOIN (
       SELECT post_id, COUNT(*) as clicks_count
       FROM blog_affiliate_clicks
       GROUP BY post_id
     ) cl ON p.id = cl.post_id
     WHERE ${whereSql}
     ${orderSql}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  res.json({
    posts: (posts || []).map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      coverUrl: p.cover_url,
      views: Number(p.views || 0),
      commentsCount: Number(p.comments_count || 0),
      clicksCount: Number(p.clicks_count || 0),
      category: p.category || 'Cẩm Nang Tiết Kiệm',
      createdAt: p.created_at,
    })),
    pagination: {
      page,
      limit,
      total: totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
      hasMore: offset + (posts?.length || 0) < totalCount,
    },
  });
});

router.get('/categories', async (_req, res) => {
  try {
    const rows = await many(
      `SELECT category, COUNT(*) as c FROM blog_posts
       WHERE published = 1 AND category IS NOT NULL AND category != ''
       GROUP BY category ORDER BY c DESC`
    );
    res.json({
      categories: rows.map((r) => ({ name: r.category, count: Number(r.c) })),
    });
  } catch {
    res.json({ categories: [] });
  }
});

router.get('/admin/all', requirePermission('blog.write'), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = req.query.limit === 'all' ? 1000 : Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;
    const q = (req.query.q || '').trim();
    const category = (req.query.category || '').trim();
    const status = req.query.status || 'all'; // 'all' | 'published' | 'draft'
    const sort = req.query.sort || 'newest'; // 'newest' | 'views' | 'clicks'

    const whereClauses = [];
    const params = [];

    if (q) {
      whereClauses.push('(title LIKE ? OR slug LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    if (category && category !== 'Tất cả') {
      whereClauses.push('category = ?');
      params.push(category);
    }
    if (status === 'published') {
      whereClauses.push('published = 1');
    } else if (status === 'draft') {
      whereClauses.push('published = 0');
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    let orderSql = 'ORDER BY created_at DESC';
    if (sort === 'views') {
      orderSql = 'ORDER BY views DESC, created_at DESC';
    } else if (sort === 'clicks') {
      orderSql = 'ORDER BY total_clicks DESC, views DESC';
    }

    const countRow = await one(`SELECT COUNT(*) as c FROM blog_posts ${whereSql}`, params);
    const total = Number(countRow?.c || 0);

    const statsCounts = await many(`
      SELECT 
        COUNT(*) as total_count,
        SUM(CASE WHEN published = 1 THEN 1 ELSE 0 END) as published_count,
        SUM(CASE WHEN published = 0 THEN 1 ELSE 0 END) as draft_count,
        SUM(views) as total_views
      FROM blog_posts
    `);

    // Fetch posts with aggregated affiliate click counts
    const query = `
      SELECT p.*, COALESCE(c.clicks_count, 0) as total_clicks
      FROM blog_posts p
      LEFT JOIN (
        SELECT post_id, COUNT(*) as clicks_count 
        FROM blog_affiliate_clicks 
        GROUP BY post_id
      ) c ON p.id = c.post_id
      ${whereSql}
      ${orderSql}
      LIMIT ? OFFSET ?
    `;

    const posts = await many(query, [...params, limit, offset]);

    res.json({
      posts,
      stats: {
        total: statsCounts[0]?.total_count || 0,
        published: statsCounts[0]?.published_count || 0,
        drafts: statsCounts[0]?.draft_count || 0,
        totalViews: statsCounts[0]?.total_views || 0,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/:id/approve', requirePermission('blog.write'), async (req, res) => {
  try {
    const postId = req.params.id;
    await run(`UPDATE blog_posts SET published = 1, updated_at = ${sqlNow()} WHERE id = ?`, [postId]);
    const post = await one('SELECT slug FROM blog_posts WHERE id = ?', [postId]).catch(() => null);
    if (post?.slug) pingIndexNow(post.slug);
    res.json({ success: true, message: 'Đã duyệt và xuất bản bài viết thành công!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/bulk-approve', requirePermission('blog.write'), async (req, res) => {
  try {
    const { ids } = req.body || {};
    if (Array.isArray(ids) && ids.length > 0) {
      const cleanIds = ids.map((x) => Number(x)).filter(Boolean);
      const placeholders = cleanIds.map(() => '?').join(',');
      await run(`UPDATE blog_posts SET published = 1, updated_at = ${sqlNow()} WHERE id IN (${placeholders})`, cleanIds);
      res.json({ success: true, message: `Đã duyệt xuất bản ${cleanIds.length} bài viết đã chọn!` });
    } else {
      // Approve all pending drafts
      await run(`UPDATE blog_posts SET published = 1, updated_at = ${sqlNow()} WHERE published = 0`);
      res.json({ success: true, message: 'Đã duyệt xuất bản toàn bộ bài nháp chờ duyệt!' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/bulk-unpublish', requirePermission('blog.write'), async (req, res) => {
  try {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Chưa chọn bài viết nào' });
    }
    const cleanIds = ids.map((x) => Number(x)).filter(Boolean);
    const placeholders = cleanIds.map(() => '?').join(',');
    await run(`UPDATE blog_posts SET published = 0, updated_at = ${sqlNow()} WHERE id IN (${placeholders})`, cleanIds);
    res.json({ success: true, message: `Đã chuyển ${cleanIds.length} bài viết về trạng thái Chờ duyệt (Nháp)!` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin/bulk-delete', requirePermission('blog.write'), async (req, res) => {
  try {
    const { ids } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Chưa chọn bài viết nào để xóa' });
    }
    const cleanIds = ids.map((x) => Number(x)).filter(Boolean);
    const placeholders = cleanIds.map(() => '?').join(',');
    await run(`DELETE FROM blog_posts WHERE id IN (${placeholders})`, cleanIds);
    res.json({ success: true, message: `Đã xóa vĩnh viễn ${cleanIds.length} bài viết đã chọn!` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/admin', requirePermission('blog.write'), async (req, res) => {
  const {
    title,
    excerpt,
    content,
    coverUrl,
    published = 1,
    category = 'Tin tức',
  } = req.body;
  const invalid = validPostInput(req.body);
  if (invalid) return res.status(400).json({ error: invalid });
  let slug = slugify(title) || `bai-viet-${Date.now()}`;
  let i = 0;
  while (await one('SELECT id FROM blog_posts WHERE slug = ?', [slug])) {
    i += 1;
    slug = `${slugify(title)}-${i}`;
  }
  const info = await run(
    `INSERT INTO blog_posts (slug, title, excerpt, content, cover_url, published, category)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      slug,
      title,
      excerpt || '',
      content,
      coverUrl || null,
      published ? 1 : 0,
      category || 'Tin tức',
    ]
  );
  res.json({ id: info.lastInsertRowid, slug });
});

router.put('/admin/:id', requirePermission('blog.write'), async (req, res) => {
  const { title, excerpt, content, coverUrl, published, category } = req.body;
  const invalid = validPostInput(req.body, true);
  if (invalid) return res.status(400).json({ error: invalid });
  await run(
    `UPDATE blog_posts SET
      title = COALESCE(?, title),
      excerpt = COALESCE(?, excerpt),
      content = COALESCE(?, content),
      cover_url = COALESCE(?, cover_url),
      published = COALESCE(?, published),
      category = COALESCE(?, category),
      updated_at = ${sqlNow()}
     WHERE id = ?`,
    [
      title || null,
      excerpt ?? null,
      content || null,
      coverUrl ?? null,
      published == null ? null : published ? 1 : 0,
      category ?? null,
      req.params.id,
    ]
  );
  res.json({ success: true });
});

router.delete('/admin/:id', requirePermission('blog.write'), async (req, res) => {
  await run('DELETE FROM blog_posts WHERE id = ?', [req.params.id]);
  res.json({ success: true });
});

/**
 * POST /api/blog/admin/:id/refresh-cover — Đổi ảnh bìa HD mới sát tiêu đề bài viết bằng 1-Click
 */
router.post('/admin/:id/refresh-cover', requirePermission('blog.write'), async (req, res) => {
  try {
    const post = await one('SELECT id, slug, title, cover_url FROM blog_posts WHERE id = ?', [req.params.id]);
    if (!post) {
      return res.status(404).json({ error: 'Không tìm thấy bài viết' });
    }
    const variantIndex = Number(req.body?.variantIndex || Math.floor(Math.random() * 6) + 1);
    const { fetchAndSaveContextualCover } = await import('../services/contextualImageService.js');
    const newCoverUrl = await fetchAndSaveContextualCover(post.title, post.slug, variantIndex);
    if (!newCoverUrl) {
      return res.status(500).json({ error: 'Không tìm được ảnh HD mới cho tiêu đề này, vui lòng thử lại.' });
    }
    await run(
      `UPDATE blog_posts SET cover_url = ?, updated_at = ${sqlNow()} WHERE id = ?`,
      [newCoverUrl, post.id]
    );
    res.json({
      success: true,
      cover_url: newCoverUrl,
      message: 'Đã tìm và cập nhật ảnh bìa HD mới sát tiêu đề thành công!',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/track-click', async (req, res) => {
  try {
    const { slug, postId, targetUrl, productName, merchant } = req.body || {};
    const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
    const ipHash = crypto.createHash('md5').update(String(rawIp)).digest('hex').slice(0, 16);

    await run(
      `INSERT INTO blog_affiliate_clicks (post_id, slug, target_url, product_name, merchant, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        postId ? Number(postId) : null,
        slug ? String(slug).slice(0, 120) : null,
        targetUrl ? String(targetUrl).slice(0, 500) : null,
        productName ? String(productName).slice(0, 200) : null,
        merchant ? String(merchant).slice(0, 50) : null,
        ipHash,
      ]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/admin/analytics', requirePermission('stats.read'), async (req, res) => {
  try {
    const { range = 'today', startDate, endDate } = req.query;

    let dateCondViews = '';
    let dateCondClicks = '';

    if (range === 'today' || !range) {
      dateCondViews = "date(created_at, '+7 hours') = date('now', '+7 hours')";
      dateCondClicks = "date(created_at, '+7 hours') = date('now', '+7 hours')";
    } else if (range === 'yesterday') {
      dateCondViews = "date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day')";
      dateCondClicks = "date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day')";
    } else if (range === 'last7') {
      dateCondViews = "created_at >= datetime('now', '+7 hours', '-7 days')";
      dateCondClicks = "created_at >= datetime('now', '+7 hours', '-7 days')";
    } else if (range === 'thisMonth') {
      dateCondViews = "strftime('%Y-%m', created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours')";
      dateCondClicks = "strftime('%Y-%m', created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours')";
    } else if (range === 'custom' && startDate && endDate) {
      dateCondViews = `date(created_at, '+7 hours') >= '${startDate}' AND date(created_at, '+7 hours') <= '${endDate}'`;
      dateCondClicks = `date(created_at, '+7 hours') >= '${startDate}' AND date(created_at, '+7 hours') <= '${endDate}'`;
    } else if (range === 'all') {
      dateCondViews = '1=1';
      dateCondClicks = '1=1';
    } else {
      dateCondViews = "date(created_at, '+7 hours') = date('now', '+7 hours')";
      dateCondClicks = "date(created_at, '+7 hours') = date('now', '+7 hours')";
    }

    const totalPosts = Number((await one('SELECT COUNT(*) as c FROM blog_posts WHERE published = 1'))?.c || 0);
    const totalViewsAllTime = Number((await one('SELECT COALESCE(SUM(views), 0) as s FROM blog_posts WHERE published = 1'))?.s || 0);

    const periodViews = Number((await one(`SELECT COUNT(*) as c FROM blog_views WHERE ${dateCondViews}`))?.c || 0);
    const periodClicks = Number((await one(`SELECT COUNT(*) as c FROM blog_affiliate_clicks WHERE ${dateCondClicks}`))?.c || 0);
    const uniqueVisitors = Number((await one(`SELECT COUNT(DISTINCT ip_hash) as c FROM blog_views WHERE ${dateCondViews}`))?.c || 0);
    const ctr = periodViews > 0 ? Number(((periodClicks / periodViews) * 100).toFixed(2)) : 0;

    // Top posts with views in this period
    let topPosts = await many(`
      SELECT p.id, p.slug, p.title, p.category, p.cover_url, p.views as total_views,
             COUNT(v.id) as period_views
      FROM blog_posts p
      INNER JOIN blog_views v ON p.id = v.post_id AND (${dateCondViews.replace(/created_at/g, 'v.created_at')})
      WHERE p.published = 1
      GROUP BY p.id
      ORDER BY period_views DESC, p.views DESC
      LIMIT 5
    `);

    if (!topPosts || topPosts.length === 0) {
      topPosts = await many(`
        SELECT id, slug, title, views as total_views, 0 as period_views, category, cover_url, created_at
        FROM blog_posts
        WHERE published = 1
        ORDER BY views DESC
        LIMIT 5
      `);
    }

    // Top products clicked in this period
    const topProducts = await many(`
      SELECT product_name, merchant, MAX(target_url) as target_url, COUNT(*) as clicks,
             MAX(created_at) as last_clicked
      FROM blog_affiliate_clicks
      WHERE ${dateCondClicks} AND product_name IS NOT NULL AND product_name != ''
      GROUP BY product_name, merchant
      ORDER BY clicks DESC
      LIMIT 5
    `);

    // Traffic sources classification
    const rawReferrers = await many(`
      SELECT referrer, COUNT(*) as count
      FROM blog_views
      WHERE ${dateCondViews}
      GROUP BY referrer
      ORDER BY count DESC
    `);

    let googleCount = 0;
    let socialCount = 0;
    let internalCount = 0;
    let directCount = 0;

    for (const row of rawReferrers) {
      const ref = (row.referrer || '').toLowerCase();
      const c = Number(row.count || 0);
      if (!ref) {
        directCount += c;
      } else if (ref.includes('google') || ref.includes('bing') || ref.includes('coccoc') || ref.includes('yahoo')) {
        googleCount += c;
      } else if (ref.includes('facebook') || ref.includes('fb.') || ref.includes('tiktok') || ref.includes('zalo') || ref.includes('instagram') || ref.includes('threads')) {
        socialCount += c;
      } else if (ref.includes('cashzone.vn') || ref.includes('localhost') || ref.includes('127.0.0.1')) {
        internalCount += c;
      } else {
        directCount += c;
      }
    }

    const trafficSources = [
      { source: 'Google Search (SEO)', count: googleCount, percent: periodViews > 0 ? Math.round((googleCount / periodViews) * 100) : 0 },
      { source: 'Mạng Xã Hội (FB/TikTok/Zalo)', count: socialCount, percent: periodViews > 0 ? Math.round((socialCount / periodViews) * 100) : 0 },
      { source: 'Khách Lướt Web Nội Bộ', count: internalCount, percent: periodViews > 0 ? Math.round((internalCount / periodViews) * 100) : 0 },
      { source: 'Trực Tiếp / Khác (Direct)', count: directCount, percent: periodViews > 0 ? Math.round((directCount / periodViews) * 100) : 0 },
    ].filter(s => s.count > 0);

    // Timeline series (hourly for today/yesterday, daily for longer ranges)
    let timeline = [];
    if (range === 'today' || range === 'yesterday') {
      const hourlyViews = await many(`
        SELECT strftime('%H:00', created_at, '+7 hours') as hour, COUNT(*) as views
        FROM blog_views
        WHERE ${dateCondViews}
        GROUP BY hour
      `);
      const hourlyClicks = await many(`
        SELECT strftime('%H:00', created_at, '+7 hours') as hour, COUNT(*) as clicks
        FROM blog_affiliate_clicks
        WHERE ${dateCondClicks}
        GROUP BY hour
      `);
      const vMap = Object.fromEntries(hourlyViews.map(r => [r.hour, r.views]));
      const cMap = Object.fromEntries(hourlyClicks.map(r => [r.hour, r.clicks]));
      const currentHour = (new Date().getUTCHours() + 7) % 24;
      const maxHour = range === 'today' ? currentHour : 23;
      for (let h = 0; h <= maxHour; h++) {
        const padH = String(h).padStart(2, '0') + ':00';
        timeline.push({
          time: padH,
          views: vMap[padH] || 0,
          clicks: cMap[padH] || 0,
        });
      }
    } else {
      const dailyViews = await many(`
        SELECT strftime('%d/%m', created_at, '+7 hours') as day, date(created_at, '+7 hours') as sort_date, COUNT(*) as views
        FROM blog_views
        WHERE ${dateCondViews}
        GROUP BY day, sort_date
        ORDER BY sort_date ASC
      `);
      const dailyClicks = await many(`
        SELECT strftime('%d/%m', created_at, '+7 hours') as day, date(created_at, '+7 hours') as sort_date, COUNT(*) as clicks
        FROM blog_affiliate_clicks
        WHERE ${dateCondClicks}
        GROUP BY day, sort_date
        ORDER BY sort_date ASC
      `);
      const vMap = Object.fromEntries(dailyViews.map(r => [r.day, r.views]));
      const cMap = Object.fromEntries(dailyClicks.map(r => [r.day, r.clicks]));
      const allDays = Array.from(new Set([...dailyViews.map(r => r.day), ...dailyClicks.map(r => r.day)]));
      timeline = allDays.map(d => ({
        time: d,
        views: vMap[d] || 0,
        clicks: cMap[d] || 0,
      }));
      if (timeline.length === 0) {
        timeline = [
          { time: 'Đầu kỳ', views: 0, clicks: 0 },
          { time: 'Cuối kỳ', views: 0, clicks: 0 }
        ];
      }
    }

    const categories = await many(`
      SELECT category, COUNT(*) as post_count, COALESCE(SUM(views), 0) as total_views
      FROM blog_posts
      WHERE published = 1
      GROUP BY category
      ORDER BY post_count DESC
    `);

    const merchantClicks = await many(`
      SELECT COALESCE(merchant, 'other') as merchant, COUNT(*) as clicks
      FROM blog_affiliate_clicks
      WHERE ${dateCondClicks}
      GROUP BY merchant
      ORDER BY clicks DESC
    `);

    const recentClicks = await many(`
      SELECT c.*, p.title as post_title
      FROM blog_affiliate_clicks c
      LEFT JOIN blog_posts p ON c.post_id = p.id
      WHERE ${dateCondClicks.replace(/created_at/g, 'c.created_at')}
      ORDER BY c.created_at DESC
      LIMIT 10
    `);

    res.json({
      range,
      startDate: startDate || null,
      endDate: endDate || null,
      totalPosts,
      totalViewsAllTime,
      periodViews,
      periodClicks,
      uniqueVisitors,
      ctr,
      timeline,
      topPosts,
      topProducts,
      trafficSources,
      categories,
      merchantClicks,
      recentClicks,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:slug/comments', async (req, res) => {
  try {
    const post = await one('SELECT id FROM blog_posts WHERE slug = ? AND published = 1', [req.params.slug]);
    if (!post) return res.status(404).json({ error: 'Không tìm thấy bài viết' });

    const rows = await many(
      `SELECT id, post_id, user_id, parent_id, author_name, author_avatar, is_verified_buyer, content, likes_count, created_at
       FROM blog_comments
       WHERE post_id = ? AND status = 'approved'
       ORDER BY created_at DESC
       LIMIT 100`,
      [post.id]
    );

    res.json({
      comments: (rows || []).map((c) => ({
        id: c.id,
        postId: c.post_id,
        userId: c.user_id,
        parentId: c.parent_id,
        authorName: c.author_name || 'Thành viên CashZone',
        authorAvatar: c.author_avatar || null,
        isVerifiedBuyer: Boolean(c.is_verified_buyer),
        badge: c.is_verified_buyer ? '🏅 Đã Nhận Hoàn Tiền' : null,
        content: c.content,
        likesCount: Number(c.likes_count || 0),
        createdAt: c.created_at,
      })),
      total: (rows || []).length,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:slug/comments', optionalAuth, async (req, res) => {
  try {
    const post = await one('SELECT id, slug FROM blog_posts WHERE slug = ? AND published = 1', [req.params.slug]);
    if (!post) return res.status(404).json({ error: 'Không tìm thấy bài viết' });

    const rawContent = String(req.body?.content || '').trim();
    const rawAuthor = String(req.body?.authorName || '').trim();
    const parentId = req.body?.parentId ? Number(req.body.parentId) : null;

    if (!rawContent || rawContent.length < 3 || rawContent.length > 1000) {
      return res.status(400).json({ error: 'Nội dung bình luận cần từ 3 đến 1000 ký tự.' });
    }
    if (/https?:\/\/|www\.|\.[a-z]{2,4}\//i.test(rawContent)) {
      return res.status(400).json({ error: 'Bình luận không được chứa đường dẫn website bên ngoài.' });
    }
    if (BAD_WORDS_REGEX.test(rawContent)) {
      return res.status(400).json({ error: 'Bình luận chứa từ ngữ không phù hợp với tiêu chuẩn cộng đồng.' });
    }

    const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
    const ipHash = crypto.createHash('md5').update(String(rawIp)).digest('hex').slice(0, 16);

    const recentByIp = await one(
      `SELECT COUNT(*) as c FROM blog_comments
       WHERE ip_hash = ? AND created_at >= datetime('now', '-5 minutes')`,
      [ipHash]
    );
    if (Number(recentByIp?.c || 0) >= 2) {
      return res.status(429).json({ error: 'Bạn thao tác quá nhanh, vui lòng đợi vài phút trước khi gửi tiếp.' });
    }

    let authorName = rawAuthor.slice(0, 50) || 'Khách Săn Sale';
    let authorAvatar = null;
    let isVerifiedBuyer = 0;
    let userId = null;

    if (req.user) {
      userId = req.user.id;
      authorName = req.user.name || req.user.email?.split('@')[0] || authorName;
      authorAvatar = req.user.avatar || null;
      const hasOrder = await one(
        `SELECT id FROM orders WHERE user_id = ? AND status IN ('held', 'paid', 'completed', 'approved') LIMIT 1`,
        [req.user.id]
      );
      if (hasOrder || Number(req.user.balance || 0) > 0 || Number(req.user.held_balance || 0) > 0) {
        isVerifiedBuyer = 1;
      }
    }

    const info = await run(
      `INSERT INTO blog_comments (post_id, user_id, parent_id, author_name, author_avatar, is_verified_buyer, content, status, ip_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?)`,
      [post.id, userId, parentId, authorName, authorAvatar, isVerifiedBuyer, rawContent, ipHash]
    );

    const created = await one('SELECT * FROM blog_comments WHERE id = ?', [info.lastInsertRowid]);
    res.json({
      success: true,
      comment: {
        id: created.id,
        postId: created.post_id,
        userId: created.user_id,
        parentId: created.parent_id,
        authorName: created.author_name,
        authorAvatar: created.author_avatar,
        isVerifiedBuyer: Boolean(created.is_verified_buyer),
        badge: created.is_verified_buyer ? '🏅 Đã Nhận Hoàn Tiền' : null,
        content: created.content,
        likesCount: Number(created.likes_count || 0),
        createdAt: created.created_at,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:slug/comments/:commentId/like', async (req, res) => {
  try {
    const commentId = Number(req.params.commentId);
    if (!commentId) return res.status(400).json({ error: 'ID bình luận không hợp lệ' });
    await run('UPDATE blog_comments SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = ?', [commentId]);
    const row = await one('SELECT likes_count FROM blog_comments WHERE id = ?', [commentId]);
    res.json({ success: true, likesCount: Number(row?.likes_count || 0) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const p = await one(
      'SELECT * FROM blog_posts WHERE slug = ? AND published = 1',
      [req.params.slug]
    );
    if (!p) return res.status(404).json({ error: 'Không tìm thấy bài viết' });

    let viewIncremented = 0;
    try {
      const rawIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
      const ipHash = crypto.createHash('md5').update(String(rawIp)).digest('hex').slice(0, 16);
      const ua = (req.headers['user-agent'] || '').slice(0, 255);
      const ref = (req.headers['referer'] || req.headers['referrer'] || '').slice(0, 255);

      const seenRecently = await one(
        `SELECT id FROM blog_views
         WHERE post_id = ? AND ip_hash = ? AND created_at >= datetime('now', '-24 hours')
         LIMIT 1`,
        [p.id, ipHash]
      );
      if (!seenRecently) {
        viewIncremented = 1;
        await run('UPDATE blog_posts SET views = views + 1 WHERE id = ?', [p.id]).catch(() => {});
        await run(
          'INSERT INTO blog_views (post_id, ip_hash, user_agent, referrer) VALUES (?, ?, ?, ?)',
          [p.id, ipHash, ua, ref]
        ).catch(() => {});
      }
    } catch {}

    const commentsCountRow = await one(
      `SELECT COUNT(*) as c FROM blog_comments WHERE post_id = ? AND status = 'approved'`,
      [p.id]
    ).catch(() => ({ c: 0 }));

    const isCashZoneGuide = /(tai-cai-dat-app|cai-dat-app|cashzone-la-gi|huong-dan-su-dung-cashzone|huong-dan-mua-sam-hoan-tien|rut-tien-hoan|rut-tien-cashback|tao-link-hoan-tien|telegram)/i.test(
      `${p.slug || ''} ${p.title || ''}`
    );

    const related = await many(
      isCashZoneGuide
        ? `SELECT id, slug, title, excerpt, cover_url, category, views, created_at
           FROM blog_posts
           WHERE published = 1 AND id != ?
           ORDER BY
             CASE
               WHEN slug LIKE '%huong-dan-%' AND (slug LIKE '%cashzone%' OR slug LIKE '%rut-tien%' OR slug LIKE '%hoan-tien%' OR slug LIKE '%shopee%' OR slug LIKE '%tiktok%') THEN 0
               WHEN category = ? THEN 1
               ELSE 2
             END,
             views DESC,
             created_at DESC
           LIMIT 4`
        : `SELECT id, slug, title, excerpt, cover_url, category, views, created_at
           FROM blog_posts
           WHERE published = 1 AND id != ?
           ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, created_at DESC LIMIT 4`,
      [p.id, p.category || 'Cẩm Nang Tiết Kiệm']
    ).catch(() => []);

    const plainWords = String(p.content || '')
      .replace(/<[^>]+>/g, ' ')
      .trim()
      .split(/\s+/).length;
    const estimatedReadMinutes = Math.max(2, Math.min(15, Math.ceil(plainWords / 220)));

    let matchedShopee = null;
    if (!isCashZoneGuide) {
      try {
        const { matchProductsForBlogPost } = await import('../services/blogProductMatcher.js');
        matchedShopee = await matchProductsForBlogPost({
          title: p.title,
          category: p.category || '',
          excerpt: p.excerpt || '',
          content: p.content || '',
        });
      } catch {
        matchedShopee = null;
      }
    }

    res.json({
      post: {
        id: p.id,
        slug: p.slug,
        title: p.title,
        excerpt: p.excerpt,
        content: p.content,
        coverUrl: p.cover_url,
        views: Number(p.views || 0) + viewIncremented,
        commentsCount: Number(commentsCountRow?.c || 0),
        estimatedReadMinutes,
        category: p.category || 'Cẩm Nang Tiết Kiệm',
        tags: p.tags ? p.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        author: p.author || 'Chuyên Gia Săn Sale CashZone',
        authorBio: 'Đội ngũ chuyên gia phân tích giá, kiểm chứng mã giảm giá và tối ưu hoàn tiền Sộp Pe & TikTok Shop tại CashZone.vn.',
        metaTitle: p.meta_title || `${p.title} | CashZone.vn`,
        metaDescription: p.meta_description || p.excerpt || p.title,
        createdAt: p.created_at,
        updatedAt: p.updated_at || p.created_at,
      },
      matchedShopee,
      relatedPosts: related.map(r => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt,
        coverUrl: r.cover_url,
        category: r.category || 'Cẩm Nang Tiết Kiệm',
        views: r.views,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    console.error('[blog/:slug]', err.message);
    res.status(500).json({ error: 'Lỗi tải bài viết' });
  }
});

export default router;
