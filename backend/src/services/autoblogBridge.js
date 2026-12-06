import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { one, many, run, isPostgres } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';
import {
  VERIFIED_SHOPEE_CATALOG,
  VERIFIED_TRAVEL_CATALOG,
  renderProductBox,
  renderTravelBox,
} from './lifehacksCatalog.js';
import { matchProductsForBlogPost } from './blogProductMatcher.js';
import {
  fetchAndSaveContextualCover,
  injectContextualInlineImages,
  buildImageSearchQuery,
} from './contextualImageService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTOBLOG_API_BASE = process.env.AUTOBLOG_API_URL || 'http://localhost:3000/api/bridge';
const AUTOBLOG_UPLOADS_DIR = 'C:\\laragon\\www\\autoblog\\uploads';
const LOCAL_COVERS_DIR = path.join(__dirname, '../../public/blog_covers');

// Curated Unsplash fallback covers by 5 Canonical Topic Silos
const FALLBACK_COVERS = {
  'Mẹo Săn Sale & Voucher': 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80',
  'Review & So Sánh Sản Phẩm': 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
  'Du Lịch & Đặt Vé': 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1200&q=80',
  'Kiếm Tiền & Affiliate': 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1200&q=80',
  'Cẩm Nang Tiết Kiệm': 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?auto=format&fit=crop&w=1200&q=80',
};

/**
 * Clean Vietnamese Slug Generator
 */
export function slugify(str) {
  if (!str) return 'bai-viet-' + Date.now();
  let s = str.toString().toLowerCase().trim();
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/đ/g, 'd').replace(/Đ/g, 'd');
  s = s.replace(/[^a-z0-9\s-]/g, '');
  s = s.replace(/\s+/g, '-').replace(/-+/g, '-');
  return s.slice(0, 110).replace(/^-+|-+$/g, '');
}

/**
 * Detect Category from title & tags — Maps strictly into CashZone's 5 Canonical Topic Silos
 */
export function detectCategory(title = '', tags = []) {
  const combined = (title + ' ' + (Array.isArray(tags) ? tags.join(' ') : String(tags))).toLowerCase();

  if (combined.match(/du lịch|khách sạn|vé xe|vé máy bay|đà lạt|đà nẵng|phú quốc|nha trang|vũng tàu|sapa|agoda|traveloka|vexere|klook|resort|homestay/)) {
    return 'Du Lịch & Đặt Vé';
  }
  if (combined.match(/review|đánh giá|top\s?\d|so sánh|đáng mua|bán chạy|tai nghe|loa|điện thoại|iphone|samsung|xiaomi|laptop|bàn phím|chuột|nồi chiên|mỹ phẩm|kem chống nắng|son|balo|áo khoác/)) {
    return 'Review & So Sánh Sản Phẩm';
  }
  if (combined.match(/săn sale|voucher|mã giảm giá|freeship|flash sale|0đ|11\.11|12\.12|khuyến mãi|deal/)) {
    return 'Mẹo Săn Sale & Voucher';
  }
  if (combined.match(/kiếm tiền|affiliate|tiếp thị liên kết|hoa hồng|thu nhập thụ động|cộng tác viên|mbbank|mở thẻ/)) {
    return 'Kiếm Tiền & Affiliate';
  }
  return 'Cẩm Nang Tiết Kiệm';
}

export const TABLOID_SPAM_BLACKLIST =
  /russell brand|ngoại tình|bê bối|scandal|trong tù|lãnh .* năm tù|tuyên .* năm tù|tùng dương|trương ngọc ánh|trầm bê|an ninh nhân dân|học viện annd|real madrid|mourinho|chelsea|sunderland|arsenal|hull city|arteta|man city|gary lineker|premier league|\bepl\b|west ham|dortmund|elversberg|bayern|mainz|harry kane|fulham|newcastle|tuyển anh|black clover|haikyu|asta|crunchyroll|100 ngày lừa dối|bác sĩ x|running man|uprize|ngọc nữ|đám cưới|tát bảo vệ/i;

export function isTabloidOrIrrelevantTopic(title = '') {
  return TABLOID_SPAM_BLACKLIST.test(String(title || ''));
}

function isValidLocalImageBuffer(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 15 * 1024) return false;
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    if (bytesRead < 12) return false;
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

/**
 * Handle Cover Image: Ưu tiên ảnh thật từ bài cào (AUTOBLOG_UPLOADS_DIR) nếu hợp lệ JPEG/PNG/WebP >= 15KB;
 * nếu thiếu hoặc lỗi mới fallback sang fetchAndSaveContextualCover.
 */
async function resolveCoverImage(imagePath, category, title = '', slug = '') {
  if (imagePath) {
    if (imagePath.startsWith('/blog_covers/')) {
      const localCheck = path.join(LOCAL_COVERS_DIR, path.basename(imagePath));
      if (isValidLocalImageBuffer(localCheck)) {
        return imagePath;
      }
    }

    const cleanName = path.basename(imagePath);
    const srcPath = path.join(AUTOBLOG_UPLOADS_DIR, cleanName);

    if (fs.existsSync(srcPath) && isValidLocalImageBuffer(srcPath)) {
      try {
        if (!fs.existsSync(LOCAL_COVERS_DIR)) {
          fs.mkdirSync(LOCAL_COVERS_DIR, { recursive: true });
        }
        const destPath = path.join(LOCAL_COVERS_DIR, cleanName);
        if (!fs.existsSync(destPath)) {
          fs.copyFileSync(srcPath, destPath);
        }
        return `/blog_covers/${cleanName}`;
      } catch (err) {
        console.error('[AutoBlogBridge] Error copying cover image:', err.message);
      }
    }
  }

  if (title) {
    const contextualCover = await fetchAndSaveContextualCover(title, slug, 0).catch(() => null);
    if (contextualCover) return contextualCover;
  }

  if (imagePath && (imagePath.startsWith('http://') || imagePath.startsWith('https://'))) {
    return imagePath;
  }

  return FALLBACK_COVERS[category] || FALLBACK_COVERS['Cẩm Nang Tiết Kiệm'];
}

/**
 * Resolve inline images from AutoBlog (e.g. mmosoft.me/wp-content/uploads/... or uploads/img_...)
 * Copies local files from C:\laragon\www\autoblog\uploads to public/blog_covers and rewrites src
 */
export function resolveInlineImages(html = '') {
  if (!html) return '';
  let autoblogFiles = [];
  try {
    if (fs.existsSync(AUTOBLOG_UPLOADS_DIR)) {
      autoblogFiles = fs.readdirSync(AUTOBLOG_UPLOADS_DIR);
    }
    if (!fs.existsSync(LOCAL_COVERS_DIR)) {
      fs.mkdirSync(LOCAL_COVERS_DIR, { recursive: true });
    }
  } catch (err) {
    console.error('[AutoBlogBridge] Error reading uploads dir:', err.message);
  }
  const fileSet = new Set(autoblogFiles);

  return html.replace(/<img([^>]+)src=["']([^"']+)["']([^>]*)>/gi, (fullMatch, before, srcUrl, after) => {
    const src = srcUrl.trim();
    if (src.includes('mmosoft.me/wp-content/uploads/') || src.startsWith('uploads/') || src.startsWith('/uploads/')) {
      const base = path.basename(src);
      let matchedFile = null;
      if (fileSet.has(base)) {
        matchedFile = base;
      } else {
        const stripped = base.replace(/-\d+(\.[a-zA-Z0-9]+)$/, '$1');
        if (fileSet.has(stripped)) {
          matchedFile = stripped;
        } else {
          const prefixMatch = base.match(/^(img_\d+_\d+|featured_\d+_\d+)/);
          if (prefixMatch) {
            matchedFile = autoblogFiles.find(f => f.startsWith(prefixMatch[1])) || null;
          }
        }
      }

      if (matchedFile) {
        try {
          const srcPath = path.join(AUTOBLOG_UPLOADS_DIR, matchedFile);
          const destPath = path.join(LOCAL_COVERS_DIR, matchedFile);
          if (!fs.existsSync(destPath)) {
            fs.copyFileSync(srcPath, destPath);
          }
          return `<img${before}src="/blog_covers/${matchedFile}"${after}>`;
        } catch (err) {
          console.error('[AutoBlogBridge] Error copying inline image:', err.message);
        }
      }
    }
    return fullMatch;
  });
}

/**
 * Render Mid-Article CashZone Promo & Quick Link Converter Banner
 */
function renderCashZoneMidBanner(title = '') {
  const coreKw = buildImageSearchQuery(title).slice(0, 45) || 'sản phẩm yêu thích';
  return `
<div class="cz-promo-banner" style="background:linear-gradient(135deg,#064e3b 0%,#047857 55%,#0d9488 100%);border-radius:20px;padding:22px 24px;margin:28px 0;color:#ffffff;box-shadow:0 12px 28px -8px rgba(5,150,105,0.35);">
  <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;">
    <div style="flex:1;min-width:240px;">
      <div style="display:inline-block;background:rgba(255,255,255,0.18);padding:4px 12px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:8px;">
        💰 Mẹo Mua Sắm Thông Minh · CashZone.vn
      </div>
      <div style="font-size:17px;font-weight:900;line-height:1.35;margin-bottom:6px;">
        Đừng Quên Nhận Hoàn Tiền Đến 25.8% Khi Mua Sắm Online!
      </div>
      <p style="margin:0;font-size:13px;color:#d1fae5;line-height:1.55;">
        Khi tìm mua các sản phẩm liên quan đến <strong>${coreKw}</strong> trên Sộp Pe, TikTok Shop hoặc Lazada, bạn chỉ cần dán link vào <strong>CashZone.vn</strong> để nhận tiền hoàn tự động rút về Ngân hàng / MoMo từ 20.000đ.
      </p>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;min-width:190px;">
      <a href="/?utm_source=blog_mid_cta" style="display:inline-flex;align-items:center;justify-content:center;background:#ffffff;color:#065f46;font-weight:900;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;box-shadow:0 4px 12px rgba(0,0,0,0.15);">
        ⚡ Dán Link Nhận Hoàn Tiền
      </a>
      <a href="/vouchers?utm_source=blog_mid_cta" style="display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.3);color:#ffffff;font-weight:700;font-size:12px;padding:9px 16px;border-radius:12px;text-decoration:none;">
        🎟️ Lấy Mã Giảm Giá Hôm Nay
      </a>
    </div>
  </div>
</div>`;
}

/**
 * Enrich content with contextual inline images, mid-article CashZone banner & high-converting Affiliate Boxes
 */
async function enrichContent(content = '', category = '', title = '', slug = '') {
  let enriched = resolveInlineImages(content);

  // Transform aff:// links to actual links
  enriched = enriched.replace(/href=["']aff:\/\/shopee\/([^"']+)["']/g, (_m, kw) => {
    return `href="https://shopee.vn/?kw=${encodeURIComponent(kw)}" target="_blank" rel="nofollow noopener"`;
  });
  enriched = enriched.replace(/href=["']aff:\/\/momo\/([^"']+)["']/g, (_m, kw) => {
    return `href="https://momo.vn/chuyen-tien" target="_blank" rel="nofollow noopener"`;
  });

  // Tự động tìm & chèn thêm 2 ảnh minh họa HD sát ngữ cảnh vào các thẻ <h2> nếu bài viết chưa đủ ảnh
  enriched = await injectContextualInlineImages(enriched, title, slug, 2).catch(() => enriched);

  // Chèn Mid-Article CashZone Promo Banner vào giữa bài viết nếu chưa có
  if (!enriched.includes('cz-promo-banner')) {
    const h2Matches = [...enriched.matchAll(/<h2[^>]*>/gi)];
    const midBanner = renderCashZoneMidBanner(title);
    if (h2Matches.length >= 2) {
      const secondH2Idx = h2Matches[1].index;
      enriched = enriched.slice(0, secondH2Idx) + midBanner + '\n' + enriched.slice(secondH2Idx);
    } else {
      enriched += '\n' + midBanner;
    }
  }

  // If already has cz-affiliate-box, do not duplicate
  if (enriched.includes('cz-affiliate-box')) {
    return enriched;
  }

  // Choose appropriate affiliate box based on 25+ topic clusters in blogProductMatcher
  let boxHtml = '';
  const matchResult = await matchProductsForBlogPost({ title, category, content }).catch(() => null);
  if (matchResult?.includeTravel && matchResult.travelItems?.length > 0) {
    boxHtml = renderTravelBox(matchResult.travelItems[0], true);
  } else if (matchResult?.products?.length > 0) {
    boxHtml = renderProductBox(matchResult.products[0]);
  } else {
    boxHtml = renderProductBox(VERIFIED_SHOPEE_CATALOG.sac_anker_zolo);
  }

  // Insert affiliate box before the last <h2> or conclusion section
  const lastH2Index = enriched.lastIndexOf('<h2>');
  if (lastH2Index !== -1 && boxHtml) {
    enriched = enriched.slice(0, lastH2Index) + boxHtml + '\n' + enriched.slice(lastH2Index);
  } else if (boxHtml) {
    enriched += '\n' + boxHtml;
  }

  return enriched;
}

/**
 * Check AutoBlog status via REST Bridge
 */
export async function checkAutoBlogStatus() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(`${AUTOBLOG_API_BASE}/status`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return { online: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }
    const data = await res.json();
    return { online: true, data };
  } catch (err) {
    return { online: false, error: err.message };
  }
}

/**
 * Lấy danh sách từ khóa đang thịnh hành trên Google Trends VN từ AutoBlog Bridge
 */
export async function getGoogleTrendsFromAutoBlog() {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/google-trends`, {
      signal: AbortSignal.timeout(10000),
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message, trends: [] };
  }
}

/**
 * Enqueue 1 hoặc nhiều keyword / URL vào AutoBlog Scraper (hỗ trợ cào N bài khác biệt / từ khóa)
 */
export async function enqueueToAutoBlog({
  items,
  url,
  keyword,
  mode = 'cashzone_seo',
  articlesPerKeyword = 3,
}) {
  try {
    const target = (url || keyword || '').trim();
    const list = Array.isArray(items) && items.length > 0 ? items : target ? [target] : [];
    if (list.length === 0) {
      return { success: false, error: 'Thiếu từ khóa hoặc đường dẫn URL cần cào' };
    }

    // Tự động kích hoạt AI Smart Blog Writer viết & xuất bản ngay lập tức bài chuẩn SEO + Bảng so sánh + Link kết hợp
    // đối với các chủ đề từ khóa hoặc yêu cầu viết bài trực tiếp của Admin
    const instantPublished = [];
    try {
      const { generateAndPublishSmartBlogPost } = await import('./aiSmartBlogService.js');
      for (const rawItem of list.slice(0, 3)) {
        const cleanItem = String(rawItem || '').trim();
        const isPureNewsUrl = /^https?:\/\/[^\s]+$/i.test(cleanItem);
        if (cleanItem && !isPureNewsUrl && !isTabloidOrIrrelevantTopic(cleanItem)) {
          const gen = await generateAndPublishSmartBlogPost({
            prompt: cleanItem,
            publishImmediately: true,
            learnFromPrompt: true,
          }).catch(() => null);
          if (gen?.ok && gen.post) {
            instantPublished.push(gen.post);
          }
        }
      }
    } catch (_) {}

    let data = {};
    let bridgeOk = false;
    try {
      const res = await fetch(`${AUTOBLOG_API_BASE}/enqueue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: list,
          url: target,
          keyword: target,
          mode,
          articlesPerKeyword: Number(articlesPerKeyword) || 3,
        }),
        signal: AbortSignal.timeout(10000),
      });
      data = await res.json();
      bridgeOk = res.ok;
    } catch (bridgeErr) {
      data = { status: 'local_ai_fallback', message: bridgeErr.message };
    }

    const msg =
      instantPublished.length > 0
        ? `✅ Bot AI đã viết & xuất bản ngay ${instantPublished.length} bài chuẩn SEO ("${instantPublished[0].title}") kèm ảnh HD đúng chủ đề và đưa vào hàng đợi mở rộng!`
        : data?.message || 'Đã thêm vào hàng đợi cào AI!';

    return {
      success: bridgeOk || instantPublished.length > 0,
      message: msg,
      instantPublished,
      data,
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Add or activate API Keys in AutoBlog
 */
export async function addKeysToAutoBlog({ keys, label }) {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keys, label }),
    });
    const data = await res.json();
    return { success: res.ok && data.status === 'success', data, error: data.message };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * Sync Posts from AutoBlog MySQL to CashZone SQLite/Postgres
 */
export async function syncPostsFromAutoBlog({ limit = 20, offset = 0, forceUpdate = false }) {
  try {
    const statusCheck = await checkAutoBlogStatus();
    if (!statusCheck.online) {
      return {
        success: false,
        error: `Không thể kết nối tới dịch vụ AutoBlog (port 3000): ${statusCheck.error}`,
      };
    }

    const url = `${AUTOBLOG_API_BASE}/posts?limit=${Math.min(limit, 100)}&offset=${offset}`;
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) {
      return { success: false, error: `Lỗi khi lấy danh sách bài viết: HTTP ${res.status}` };
    }

    const result = await res.json();
    const posts = result.posts || [];

    if (posts.length === 0) {
      return {
        success: true,
        totalFetched: 0,
        inserted: 0,
        updated: 0,
        skipped: 0,
        message: 'Không có bài viết mới nào từ AutoBlog.',
      };
    }

    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const details = [];

    for (const post of posts) {
      const title = (post.title || '').trim();
      if (!title || !post.content || isTabloidOrIrrelevantTopic(title)) {
        skipped++;
        continue;
      }

      // Generate SEO slug
      const postSlug = slugify(title);
      let parsedTags = [];
      try {
        if (typeof post.tags === 'string' && post.tags.startsWith('[')) {
          parsedTags = JSON.parse(post.tags);
        } else if (post.tags) {
          parsedTags = String(post.tags).split(',').map(t => t.trim());
        }
      } catch {
        parsedTags = ['tiết kiệm', 'hoàn tiền', 'cashzone'];
      }

      const category = detectCategory(title, parsedTags);
      const coverUrl = await resolveCoverImage(post.image, category, title, postSlug);
      const cleanContent = await enrichContent(post.content, category, title, postSlug);
      const excerpt = (post.meta_desc || cleanContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 240) + '...').trim();
      const metaTitle = title.length > 70 ? title : `${title} | CashZone.vn`;
      const metaDesc = (post.meta_desc || excerpt).slice(0, 160);
      const tagsStr = parsedTags.join(', ');

      // Check if post already exists in CashZone DB
      const existing = await one(
        'SELECT id, slug, title FROM blog_posts WHERE slug = ? OR title = ? LIMIT 1',
        [postSlug, title]
      );

      if (existing) {
        if (forceUpdate) {
          if (isPostgres) {
            await run(`
              UPDATE blog_posts SET
                title = ?,
                excerpt = ?,
                content = ?,
                cover_url = ?,
                category = ?,
                meta_title = ?,
                meta_description = ?,
                tags = ?,
                updated_at = NOW()
              WHERE id = ?
            `, [title, excerpt, cleanContent, coverUrl, category, metaTitle, metaDesc, tagsStr, existing.id]);
          } else {
            await run(`
              UPDATE blog_posts SET
                title = ?,
                excerpt = ?,
                content = ?,
                cover_url = ?,
                category = ?,
                meta_title = ?,
                meta_description = ?,
                tags = ?,
                updated_at = datetime('now')
              WHERE id = ?
            `, [title, excerpt, cleanContent, coverUrl, category, metaTitle, metaDesc, tagsStr, existing.id]);
          }
          updated++;
          details.push({ id: existing.id, slug: existing.slug, title, action: 'updated' });
        } else {
          skipped++;
          details.push({ id: existing.id, slug: existing.slug, title, action: 'skipped' });
        }
      } else {
        // Khởi tạo lượt xem thực tế là 0
        const initialViews = 0;

        // Kiểm tra chế độ phê duyệt (mặc định auto hoặc theo setting)
        let isPublished = 1;
        try {
          const sRes = await fetch(`${AUTOBLOG_API_BASE}/settings`, { signal: AbortSignal.timeout(3000) });
          if (sRes.ok) {
            const sData = await sRes.json();
            if (sData?.settings?.approval_mode === 'manual') {
              isPublished = 0;
            }
          }
        } catch (_) {}

        if (isPostgres) {
          const insertRes = await run(`
            INSERT INTO blog_posts
              (slug, title, excerpt, content, cover_url, published, views, category, meta_title, meta_description, tags, author, created_at, updated_at)
            VALUES
              (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ban Biên Tập CashZone', NOW(), NOW())
            RETURNING id
          `, [postSlug, title, excerpt, cleanContent, coverUrl, isPublished, initialViews, category, metaTitle, metaDesc, tagsStr]);
          inserted++;
          details.push({ id: insertRes?.id, slug: postSlug, title, action: 'inserted' });
        } else {
          const insertRes = await run(`
            INSERT INTO blog_posts
              (slug, title, excerpt, content, cover_url, published, views, category, meta_title, meta_description, tags, author, created_at, updated_at)
            VALUES
              (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ban Biên Tập CashZone', datetime('now'), datetime('now'))
          `, [postSlug, title, excerpt, cleanContent, coverUrl, isPublished, initialViews, category, metaTitle, metaDesc, tagsStr]);
          inserted++;
          details.push({ id: insertRes?.lastInsertRowid, slug: postSlug, title, action: 'inserted' });
        }
      }
    }

    if (inserted > 0 || updated > 0) {
      invalidatePrefix('public:blog');
      try {
        const { pingIndexNow } = await import('../routes/blog.js');
        for (const item of details) {
          if (item.action === 'inserted' && item.slug) {
            pingIndexNow(item.slug).catch(() => {});
          }
        }
      } catch (_) {}
    }

    return {
      success: true,
      totalFetched: posts.length,
      inserted,
      updated,
      skipped,
      details,
      message: `Đồng bộ thành công! Thêm mới ${inserted} bài viết, cập nhật ${updated} bài, bỏ qua ${skipped} bài đã tồn tại.`,
    };
  } catch (err) {
    console.error('[AutoBlogBridge] Sync error:', err);
    return { success: false, error: err.message };
  }
}

/**
 * Lấy danh sách hàng đợi cào bài Live từ AutoBlog
 */
export async function getAutoBlogQueue(limit = 20) {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/queue?limit=${limit}`, {
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message, queue: [] };
  }
}

/**
 * Thử lại một tác vụ hàng đợi bị lỗi
 */
export async function retryAutoBlogQueueItem(id) {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/queue/${id}/retry`, {
      method: 'POST',
      signal: AbortSignal.timeout(5000)
    });
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

/**
 * Xóa một tác vụ hàng đợi
 */
export async function deleteAutoBlogQueueItem(id) {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/queue/${id}`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(5000)
    });
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}

/**
 * Lấy cấu hình tự động cào tin và chế độ duyệt
 */
export async function getAutoBlogSettings() {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/settings`, {
      signal: AbortSignal.timeout(5000)
    });
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message, settings: {} };
  }
}

/**
 * Cập nhật cấu hình tự động cào tin và chế độ duyệt
 */
export async function updateAutoBlogSettings(payload) {
  try {
    const res = await fetch(`${AUTOBLOG_API_BASE}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000)
    });
    return await res.json();
  } catch (err) {
    return { status: 'error', message: err.message };
  }
}
