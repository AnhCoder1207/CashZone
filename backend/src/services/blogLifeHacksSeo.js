import { one, run, isPostgres } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';
import { BLOG_POSTS_BATCH_1 } from './blogLifeHacksBatch1.js';
import { BLOG_POSTS_BATCH_1_PART_2 } from './blogLifeHacksBatch1_part2.js';
import { BLOG_POSTS_BATCH_2_PART_1 } from './blogLifeHacksBatch2_part1.js';
import { BLOG_POSTS_BATCH_2_PART_2 } from './blogLifeHacksBatch2_part2.js';

export const ALL_20_LIFEHACKS_POSTS = [
  ...BLOG_POSTS_BATCH_1,
  ...BLOG_POSTS_BATCH_1_PART_2,
  ...BLOG_POSTS_BATCH_2_PART_1,
  ...BLOG_POSTS_BATCH_2_PART_2
];

export async function seedLifeHacksSeoArticles() {
  console.log(`[LifeHacksSEO] Bắt đầu nạp ${ALL_20_LIFEHACKS_POSTS.length} bài viết SEO chuyên sâu (> 7.000 ký tự)...`);
  
  let inserted = 0;
  let updated = 0;

  for (let i = 0; i < ALL_20_LIFEHACKS_POSTS.length; i++) {
    const post = ALL_20_LIFEHACKS_POSTS[i];
    const existing = await one('SELECT id, slug FROM blog_posts WHERE slug = ?', [post.slug]);
    
    // Tự động phân bổ ngày tạo lùi dần trong 10 ngày gần đây
    const daysAgo = Math.floor(i / 2);
    const dateModifier = isPostgres 
      ? `NOW() - INTERVAL '${daysAgo} days'` 
      : `datetime('now', '-${daysAgo} days')`;

    if (existing) {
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
            author = 'Ban Biên Tập CashZone',
            published = 1,
            updated_at = NOW()
          WHERE id = ?
        `, [
          post.title, post.excerpt, post.content, post.cover_url,
          post.category, post.meta_title, post.meta_description,
          post.tags, existing.id
        ]);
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
            author = 'Ban Biên Tập CashZone',
            published = 1,
            updated_at = datetime('now')
          WHERE id = ?
        `, [
          post.title, post.excerpt, post.content, post.cover_url,
          post.category, post.meta_title, post.meta_description,
          post.tags, existing.id
        ]);
      }
      updated++;
      console.log(`[Cập nhật #${i + 1}] ${post.title.slice(0, 50)}... (${post.content.length} ký tự)`);
    } else {
      const views = Math.floor(Math.random() * 450) + 150;
      if (isPostgres) {
        await run(`
          INSERT INTO blog_posts (
            slug, title, excerpt, content, cover_url, category,
            meta_title, meta_description, tags, author, published, views,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ban Biên Tập CashZone', 1, ?, ${dateModifier}, NOW())
        `, [
          post.slug, post.title, post.excerpt, post.content, post.cover_url,
          post.category, post.meta_title, post.meta_description,
          post.tags, views
        ]);
      } else {
        await run(`
          INSERT INTO blog_posts (
            slug, title, excerpt, content, cover_url, category,
            meta_title, meta_description, tags, author, published, views,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Ban Biên Tập CashZone', 1, ?, ${dateModifier}, datetime('now'))
        `, [
          post.slug, post.title, post.excerpt, post.content, post.cover_url,
          post.category, post.meta_title, post.meta_description,
          post.tags, views
        ]);
      }
      inserted++;
      console.log(`[Thêm mới #${i + 1}] ${post.title.slice(0, 50)}... (${post.content.length} ký tự)`);
    }
  }

  // Xóa cache blog để dữ liệu mới hiển thị ngay lập tức
  try {
    invalidatePrefix('public:blog');
    console.log('[LifeHacksSEO] Đã xóa cache public:blog thành công.');
  } catch (err) {
    console.warn('[LifeHacksSEO] Không thể xóa cache:', err.message);
  }

  console.log(`\n🎉 [HOÀN TẤT] Tổng cộng: ${ALL_20_LIFEHACKS_POSTS.length} bài (Thêm mới: ${inserted}, Cập nhật: ${updated})`);
}

// Chạy trực tiếp khi được gọi
seedLifeHacksSeoArticles().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('[LifeHacksSEO] Lỗi:', err);
  process.exit(1);
});
