import { many, run } from '../src/db/schema.js';
import { fetchAndSaveContextualCover, injectContextualInlineImages } from '../src/services/contextualImageService.js';

async function main() {
  console.log('=== 1. Deduplicating repeated auto-generated template posts ===');
  const allPublished = await many(`
    SELECT id, slug, title, cover_url, content, created_at
    FROM blog_posts
    WHERE published = 1
    ORDER BY id DESC
  `);

  const seenTitles = new Map();
  let unpublishedDuplicates = 0;

  for (const post of allPublished) {
    const normTitle = String(post.title || '').trim().toLowerCase();
    if (seenTitles.has(normTitle)) {
      await run(`UPDATE blog_posts SET published = 0 WHERE id = ?`, [post.id]);
      unpublishedDuplicates++;
      console.log(`  [Unpublished Duplicate] ID=${post.id} | ${post.slug}`);
    } else {
      seenTitles.set(normTitle, post.id);
    }
  }
  console.log(`Total duplicate posts unpublished: ${unpublishedDuplicates}`);

  console.log('\n=== 2. Replacing unrelated Unsplash cover images with Contextual HD Covers ===');
  const targetPosts = await many(`
    SELECT id, slug, title, cover_url, content
    FROM blog_posts
    WHERE published = 1
      AND (
        cover_url LIKE '%images.unsplash.com%'
        OR cover_url IS NULL
        OR cover_url = ''
      )
    ORDER BY id DESC
    LIMIT 30
  `);

  console.log(`Found ${targetPosts.length} published posts needing contextual HD cover replacement.`);

  let updatedCount = 0;
  for (let i = 0; i < targetPosts.length; i++) {
    const p = targetPosts[i];
    try {
      const newCover = await fetchAndSaveContextualCover(p.title, p.slug, i % 3);
      let newContent = p.content || '';
      const imgCount = (newContent.match(/<img\b/gi) || []).length;
      if (imgCount < 2) {
        newContent = await injectContextualInlineImages(newContent, p.title, p.slug, 2);
      }

      if (newCover) {
        await run(`
          UPDATE blog_posts
          SET cover_url = ?, content = ?, updated_at = datetime('now')
          WHERE id = ?
        `, [newCover, newContent, p.id]);
        updatedCount++;
        console.log(`  [OK ${updatedCount}/${targetPosts.length}] ID=${p.id} | "${p.title.slice(0, 48)}..." -> ${newCover}`);
      } else {
        console.log(`  [WARN] ID=${p.id} could not find cover for "${p.title.slice(0, 48)}..."`);
      }
    } catch (err) {
      console.error(`  [ERR] ID=${p.id}:`, err.message);
    }
  }

  console.log(`\nDone! Unpublished ${unpublishedDuplicates} duplicates and updated ${updatedCount}/${targetPosts.length} cover images.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
