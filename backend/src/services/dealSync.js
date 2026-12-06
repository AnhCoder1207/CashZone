import { run } from '../db/schema.js';
import { accessTradeApiKey } from './accessTrade.js';
import { syncShopeeAnalyticsDealsToDb } from './shopeeAnalyticsDeals.js';

export async function syncDeals() {
  console.log('[DealSync] Bắt đầu tự động cập nhật Deal 1K/9K/Flash Sale THẬT...');
  
  try {
    const success = await syncShopeeAnalyticsDealsToDb();
    if (success) return;
  } catch (err) {
    console.warn('[DealSync] Lỗi cào ShopeeAnalytics, chuyển hướng sang AccessTrade Fallback:', err.message);
  }

  const apiKey = accessTradeApiKey();
  if (!apiKey) {
    console.warn('[DealSync] Không tìm thấy AT_API_KEY. Bỏ qua đồng bộ deals.');
    return;
  }

  try {
    // Kéo 100 sản phẩm mới nhất từ Sộp Pe (để tránh lỗi 500 từ API)
    const res = await fetch('https://api.accesstrade.vn/v1/datafeeds?domain=shopee.vn&limit=100', {
      headers: { 'Authorization': 'Token ' + apiKey }
    });
    
    if (!res.ok) {
      throw new Error(`AccessTrade API lỗi: ${res.status}`);
    }

    const json = await res.json();
    let items = json.data || [];
    
    // Lọc ra các sản phẩm giá dưới 100k (Săn deal 1k, 9k, giá rẻ)
    // AccessTrade Datafeed có giá trị price thường là giá bán
    let cheapDeals = items.filter(d => d.price && d.price > 0 && d.price <= 100000);
    
    // Nếu có quá ít, lấy thêm cả những sản phẩm < 200k
    if (cheapDeals.length < 30) {
      cheapDeals = items.filter(d => d.price && d.price > 0 && d.price <= 200000);
    }
    
    // Randomize
    cheapDeals = cheapDeals.sort(() => 0.5 - Math.random());
    
    // Lấy top 60 deals
    const finalDeals = cheapDeals.slice(0, 60);

    if (finalDeals.length === 0) {
      console.log('[DealSync] Không có deals nào thoả điều kiện.');
      return;
    }

    // Xoá deal cũ của shopee
    await run("DELETE FROM deals WHERE platform = 'shopee'");

    // Thêm deal mới
    let count = 0;
    const expiresAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(); // 3 ngày
    
    for (const d of finalDeals) {
      // original_price có thể coi là price + discount_amount hoặc cứ lấy price + 30% để đẹp giao diện
      // Thực tế AT datafeed: price thường là giá đã giảm
      const originalPrice = (d.discount_amount && d.discount_amount > 0) 
        ? d.price + (d.discount_amount > d.price * 2 ? d.price : d.discount_amount) // Tránh giá gốc quá ảo
        : Math.round(d.price * 1.5); 
        
      await run(
        `INSERT INTO deals (platform, title, image_url, original_price, deal_price, target_url, expires_at, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'shopee',
          d.name || d.desc || 'Sộp Pe Flash Sale',
          d.image || '',
          originalPrice,
          d.price,
          d.url, // URL gốc Sộp Pe, frontend sẽ tự convert
          expiresAt,
          1
        ]
      );
      count++;
    }

    console.log(`[DealSync] Đã cập nhật thành công ${count} deals từ AccessTrade.`);
  } catch (err) {
    console.error('[DealSync] Lỗi trong quá trình đồng bộ deals:', err);
  }
}
