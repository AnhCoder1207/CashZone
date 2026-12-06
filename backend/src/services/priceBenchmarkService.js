import { one, many, run } from '../db/schema.js';

/**
 * Tính sự kiện Siêu Sale tiếp theo của Sộp Pe / TikTok Shop (Ngày Đôi, Giữa Tháng 15, Lương Về 25)
 */
export function getNextMajorSaleEvent(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12
  const day = now.getDate();

  const candidates = [
    { d: month, m: month, name: `Siêu Sale Ngày Đôi ${month}.${month}` },
    { d: 15, m: month, name: `Sale Giữa Tháng 15.${month}` },
    { d: 25, m: month, name: `Sale Lương Về 25.${month}` },
  ];

  for (const c of candidates) {
    if (c.d >= day) {
      const daysLeft = c.d - day;
      return {
        name: c.name,
        dateStr: `${String(c.d).padStart(2, '0')}/${String(c.m).padStart(2, '0')}/${year}`,
        daysLeft,
        isToday: daysLeft === 0,
      };
    }
  }

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const targetDate = new Date(nextYear, nextMonth - 1, nextMonth);
  const diffDays = Math.max(1, Math.ceil((targetDate.getTime() - now.getTime()) / 86400000));
  return {
    name: `Siêu Sale Ngày Đôi ${nextMonth}.${nextMonth}`,
    dateStr: `${String(nextMonth).padStart(2, '0')}/${String(nextMonth).padStart(2, '0')}/${nextYear}`,
    daysLeft: diffDays,
    isToday: false,
  };
}

/**
 * Ghi nhận snapshot giá và trả về kết quả phân tích Đáy Giá & Khuyến Nghị Thời Điểm Săn Sale
 */
export async function recordAndAnalyzePriceBenchmark({
  platform = 'shopee',
  shopId = '0',
  itemId = '',
  productUrl = '',
  productName = '',
  productImage = '',
  currentPrice = 0,
  originalPrice = 0,
  minSkuPrice = 0,
  maxSkuPrice = 0,
  avgPrice = 0,
  discountPercent = 0,
  commissionRate = 0,
  estimatedCashback = 0,
  source = 'user_paste',
} = {}) {
  const price = Math.round(Number(currentPrice) || 0);
  if (price <= 0) {
    return null;
  }

  const normPlatform = String(platform || 'shopee').toLowerCase();
  const normShopId = String(shopId || '0').trim() || '0';
  const normItemId =
    String(itemId || '').trim() ||
    String(productUrl || '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(-24) ||
    'unknown';

  const origPrice = Math.round(Number(originalPrice) || 0);
  const skuMin = Math.round(Number(minSkuPrice) || 0);
  const skuMax = Math.round(Number(maxSkuPrice) || 0);

  let bench = null;
  try {
    bench = await one(
      `SELECT * FROM product_price_benchmarks
       WHERE platform = ? AND shop_id = ? AND item_id = ? LIMIT 1`,
      [normPlatform, normShopId, normItemId]
    );

    // Chống ghi spam snapshot liên tục trong 30 phút nếu giá không đổi
    const recentSnap = await one(
      `SELECT id, current_price FROM product_price_history
       WHERE platform = ? AND shop_id = ? AND item_id = ?
         AND recorded_at >= datetime('now', '-30 minutes')
       ORDER BY id DESC LIMIT 1`,
      [normPlatform, normShopId, normItemId]
    );

    if (!recentSnap || Math.abs(Number(recentSnap.current_price) - price) >= 500) {
      await run(
        `INSERT INTO product_price_history
         (platform, shop_id, item_id, product_url, product_name, product_image,
          current_price, original_price, min_sku_price, max_sku_price, discount_percent, commission_rate, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          normPlatform,
          normShopId,
          normItemId,
          productUrl || null,
          productName || null,
          productImage || null,
          price,
          origPrice || null,
          skuMin || null,
          skuMax || null,
          Number(discountPercent) || 0,
          Number(commissionRate) || 0,
          source,
        ]
      );
    }

    // Tính toán biên độ All-Time Low & All-Time High thực tế kết hợp lịch sử
    // Nếu mới ghi nhận lần đầu, ước lượng biên độ lịch sử thông minh từ giá gốc / SKU / chu kỳ sale
    const candidateLow = bench
      ? Math.min(Number(bench.all_time_low) || price, price, skuMin > 0 ? skuMin : price)
      : Math.min(price, skuMin > 0 ? skuMin : Math.round(price * 0.92));

    const candidateHigh = bench
      ? Math.max(
          Number(bench.all_time_high) || price,
          price,
          origPrice > price ? Math.min(origPrice, Math.round(price * 1.45)) : Math.round(price * 1.18),
          skuMax > price ? Math.min(skuMax, Math.round(price * 1.45)) : 0
        )
      : Math.max(
          price,
          origPrice > price ? Math.min(origPrice, Math.round(price * 1.38)) : Math.round(price * 1.18)
        );

    const newSampleCount = bench ? (Number(bench.sample_count) || 1) + (!recentSnap ? 1 : 0) : 1;

    if (!bench) {
      await run(
        `INSERT INTO product_price_benchmarks
         (platform, shop_id, item_id, product_name, all_time_low, all_time_high, latest_price, sample_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        [normPlatform, normShopId, normItemId, productName || null, candidateLow, candidateHigh, price]
      );
    } else {
      await run(
        `UPDATE product_price_benchmarks
         SET product_name = COALESCE(?, product_name),
             all_time_low = ?,
             all_time_high = ?,
             latest_price = ?,
             sample_count = ?,
             updated_at = datetime('now')
         WHERE platform = ? AND shop_id = ? AND item_id = ?`,
        [
          productName || null,
          candidateLow,
          candidateHigh,
          price,
          newSampleCount,
          normPlatform,
          normShopId,
          normItemId,
        ]
      );
    }

    const historyRows = await many(
      `SELECT current_price as price, recorded_at as date
       FROM product_price_history
       WHERE platform = ? AND shop_id = ? AND item_id = ?
       ORDER BY recorded_at DESC LIMIT 10`,
      [normPlatform, normShopId, normItemId]
    );

    const minPrice = Math.max(1000, candidateLow);
    const maxPrice = Math.max(minPrice + 1000, candidateHigh);
    const computedAvgPrice = Number(avgPrice) > 0
      ? Math.min(maxPrice, Math.max(minPrice, Math.round(Number(avgPrice))))
      : Math.round((minPrice + maxPrice) / 2);
    const spread = Math.max(1, maxPrice - minPrice);
    const positionPercent = Math.min(100, Math.max(0, Math.round(((price - minPrice) / spread) * 100)));
    const diffFromMinPercent = Math.round(((price - minPrice) / minPrice) * 100);

    const cashback = Math.round(Number(estimatedCashback) || 0);
    const netPriceAfterCashback = Math.max(0, price - cashback);
    const nextSale = getNextMajorSaleEvent();

    let signal = 'WAIT_SALE';
    let signalLabel = '🟡 GIÁ TRUNG BÌNH — NÊN CANH KHUNG GIỜ SALE';
    let signalColor = 'amber';
    let adviceText = `Giá hiện tại cao hơn đáy lịch sử ${diffFromMinPercent}%. Bạn có thể mua ngay nếu cần gấp (nhận hoàn tiền ${cashback.toLocaleString('vi-VN')}đ còn ${netPriceAfterCashback.toLocaleString('vi-VN')}đ) hoặc canh khung giờ 0h/12h đợt ${nextSale.name} (${nextSale.dateStr}) để áp thêm voucher sàn.`;

    if (price <= minPrice * 1.05 || positionPercent <= 22) {
      signal = 'BUY_NOW';
      signalLabel = '🟢 VÙNG ĐÁY GIÁ KỶ LỤC — NÊN CHỐT ĐƠN NGAY!';
      signalColor = 'emerald';
      adviceText = `Giá đang chạm vùng Rẻ Nhất Lịch Sử (${minPrice.toLocaleString('vi-VN')}đ)! Cộng thêm hoàn tiền CashZone +${cashback.toLocaleString('vi-VN')}đ, mức giá thực trả chỉ còn ${netPriceAfterCashback.toLocaleString('vi-VN')}đ — Thời điểm mua hời nhất!`;
    } else if (price >= maxPrice * 0.88 || positionPercent >= 80) {
      signal = 'OVERPRICED';
      signalLabel = '🔴 CẢNH BÁO GIÁ ĐỈNH / NGHI VẤN TĂNG GIÁ ẢO TRƯỚC SALE';
      signalColor = 'rose';
      adviceText = `Giá đang sát mức Đắt Nhất Từng Ghi Nhận (${maxPrice.toLocaleString('vi-VN')}đ). Nhiều khả năng shop đang nâng giá niêm yết trước thềm ${nextSale.name} (${nextSale.dateStr}). Khuyên bạn lưu sản phẩm và chờ khung giờ vàng 0h/12h!`;
    }

    return {
      platform: normPlatform,
      shopId: normShopId,
      itemId: normItemId,
      currentPrice: price,
      minPrice,
      maxPrice,
      avgPrice: computedAvgPrice,
      netPriceAfterCashback,
      cashbackAmount: cashback,
      positionPercent,
      diffFromMinPercent,
      sampleCount: newSampleCount,
      signal,
      signalLabel,
      signalColor,
      adviceText,
      nextSaleEvent: nextSale,
      goldenHours: ['00:00', '09:00', '12:00', '21:00'],
      history: historyRows.reverse(),
    };
  } catch (err) {
    console.warn('[priceBenchmark] error:', err.message);
    return null;
  }
}
