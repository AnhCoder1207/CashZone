import { many, run } from '../db/schema.js';

export function enrichHtmlWithInternalLinks(content) {
  if (!content || typeof content !== 'string') return content;

  let html = content;

  // Add rich CTA callout box if not present
  if (!html.includes('cta-callout-box')) {
    html += `
      <div className="cta-callout-box" style="margin-top: 28px; padding: 18px; background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%); border: 1px solid #a7f3d0; border-radius: 16px;">
        <h3 style="margin: 0 0 8px 0; color: #065f46; font-size: 16px; font-weight: 800;">🚀 Trải Nghiệm Các Tính Năng Đột Phá Tại CashZone.Vn</h3>
        <ul style="margin: 0; padding-left: 20px; color: #047857; font-size: 14px; line-height: 1.8;">
          <li>☕ <a href="/highlands" style="color: #8b0000; font-weight: 800; text-decoration: underline;">Săn Voucher QR Highlands Coffee & The Coffee House (Mua 2 Tặng 1, Giảm 65K)</a></li>
          <li>⚡ <a href="/links" style="color: #10b981; font-weight: 800; text-decoration: underline;">Dán Link Hoàn Tiền 2S (Sộp Pe, TikTok Shop, Lazada, Agoda, VeXeRe...)</a></li>
          <li>🎟️ <a href="/vouchers" style="color: #ea580c; font-weight: 800; text-decoration: underline;">Kho Mã Giảm Giá Độc Quyền Cập Nhật Hàng Ngày</a></li>
          <li>💰 <a href="/withdraw" style="color: #0284c7; font-weight: 800; text-decoration: underline;">Rút Tiền Khả Dụng Về Ngân Hàng / MoMo Cực Nhanh</a></li>
        </ul>
      </div>
    `;
  }

  return html;
}

export async function updateAllBlogInternalLinks() {
  try {
    const posts = await many('SELECT id, slug, title, content FROM blog_posts');
    let count = 0;

    for (const post of posts) {
      const updatedContent = enrichHtmlWithInternalLinks(post.content);
      await run('UPDATE blog_posts SET content = ? WHERE id = ?', [updatedContent, post.id]);
      count++;
    }

    console.log(`[blog-internal-links] Successfully updated internal links for ${count} blog articles!`);
    return count;
  } catch (err) {
    console.error('[blog-internal-links] Error updating blog internal links:', err.message);
    throw err;
  }
}
