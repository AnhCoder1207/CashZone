import 'dotenv/config';
import { analyzeProduct } from '../src/services/product.js';
import { isTikTokAccessTradeConfigured } from '../src/services/tiktok.js';

const productUrl = String(process.argv[2] || '').trim();
if (!productUrl) {
  console.error('Usage: npm run test:tiktok-live -- <tiktok-product-url>');
  process.exit(1);
}
if (!isTikTokAccessTradeConfigured()) {
  console.error('AT_API_KEY chưa được cấu hình trong backend/.env');
  process.exit(1);
}

try {
  const result = await analyzeProduct(productUrl, {
    createAffiliate: true,
    userEmail: 'live-test@hoantien.local',
    subId: 'LIVE_TEST',
  });

  console.log(
    JSON.stringify(
      {
        success: true,
        platform: result.platform,
        productId: result.itemId,
        productName: result.productName,
        productPrice: result.productPrice,
        commissionAmount: result.commissionAmount,
        cashbackRate: result.cashbackRate,
        estimatedCashback: result.estimatedCashback,
        dataSource: result.dataSource,
        affiliateUrl: result.affiliateUrl,
      },
      null,
      2
    )
  );
} catch (error) {
  console.error(
    JSON.stringify(
      {
        success: false,
        code: error.code || null,
        statusCode: error.statusCode || null,
        error: error.message,
      },
      null,
      2
    )
  );
  process.exit(1);
}
