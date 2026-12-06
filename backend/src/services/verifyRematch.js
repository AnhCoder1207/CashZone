import { many } from '../db/schema.js';

const rows = await many(`
  SELECT slug, title, content 
  FROM blog_posts 
  WHERE slug LIKE '%da-lat%' 
     OR slug LIKE '%son%' 
     OR slug LIKE '%am-thanh%' 
  LIMIT 4
`);

console.log(`Found ${rows.length} sample posts:`);
for (const r of rows) {
  console.log(`\n========================================`);
  console.log(`BÀI VIẾT: ${r.title} (${r.slug})`);
  const cardRegex = /<div class="cz-affiliate-box"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/g;
  const cards = r.content.match(cardRegex);
  if (cards) {
    cards.forEach((c, idx) => {
      console.log(`--- Box Sản phẩm #${idx + 1} ---`);
      const imgSrc = (c.match(/src="([^"]+)"/) || [])[1];
      const link = (c.match(/href="([^"]+)"/) || [])[1];
      const titleMatch = c.match(/<h3[^>]*>([^<]+)<\/h3>/);
      const title = titleMatch ? titleMatch[1] : 'N/A';
      console.log(`Tiêu đề box: ${title}`);
      console.log(`Ảnh sản phẩm: ${imgSrc}`);
      console.log(`Link Affiliate: ${link}`);
    });
  } else {
    console.log(`Không có box sản phẩm.`);
  }
}
process.exit(0);
