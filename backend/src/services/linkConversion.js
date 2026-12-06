import { one, run, getSetting } from '../db/schema.js';
import { generateShortCode } from '../utils/auth.js';
import { shortLinkUrl } from '../utils/urls.js';
import {
  buildOutboundUrl,
  generateSubId,
  toCanonicalProductLink,
} from './affiliate.js';
import { computeCashbackForUser } from './growth.js';
import { analyzeProduct } from './product.js';
import { isAllowedAffiliateRedirect } from '../utils/security.js';

/**
 * Luồng tạo link dùng chung cho web, Telegram, Zalo và Facebook.
 * Mọi kênh đều tạo cùng tracking, lưu cùng schema và redirect qua /r/:code.
 */
export async function createCashbackLinkForUser(user, rawUrl) {
  if (!user?.id) throw new Error('Vui lòng đăng nhập');

  const subId = generateSubId(user);
  const result = await analyzeProduct(rawUrl, {
    createAffiliate: true,
    userEmail: user.email,
    subId,
  });

  const candidateShopeeUrl = String(result.productLink || result.originalUrl || rawUrl || '').trim();
  const isValidShopeeLanding = /^https?:\/\/(www\.)?shopee\.vn(\/|$)/i.test(candidateShopeeUrl);

  if (result.platform === 'shopee' && (!result.shopId || !result.itemId) && !isValidShopeeLanding) {
    throw new Error(
      'Không đọc được shop_id/item_id từ link rút gọn này. Hãy dán link sản phẩm hoặc trang chiến dịch Sộp Pe đầy đủ!'
    );
  }
  if (result.platform === 'shopee' && (!result.shopId || !result.itemId) && isValidShopeeLanding) {
    if (!result.productName || result.productName === 'Sản phẩm Shopee') {
      result.productName = candidateShopeeUrl.includes('/m/')
        ? 'Chương trình Khuyến mãi & Voucher Sộp Pe'
        : candidateShopeeUrl.includes('voucherCode=')
          ? ' Trang Áp Mã Voucher Sộp Pe Hoàn Tiền'
          : 'Mua sắm Sộp Pe Nhận Hoàn Tiền';
    }
  }

  const originLink = toCanonicalProductLink(
    result.productLink,
    result.originalUrl,
    result.shopId,
    result.itemId
  );

  let outbound;
  if (result.affiliateUrl) {
    outbound = result.affiliateUrl;
  } else if (result.platform === 'shopee') {
    outbound = await buildOutboundUrl({
      productLink: result.productLink,
      originalUrl: result.originalUrl,
      shopId: result.shopId,
      itemId: result.itemId,
      subId,
    });
  } else {
    throw new Error(`Nền tảng ${result.platform || 'này'} chưa hỗ trợ tạo link hoặc thiếu cấu hình kết nối affiliate`);
  }
  if (!isAllowedAffiliateRedirect(outbound)) {
    throw new Error('Nhà cung cấp affiliate trả về link đích không an toàn');
  }

  let cashbackShareRatio = null;
  let publisherIncome = null;
  if (result.commissionAmount != null) {
    const growth = await computeCashbackForUser(user, result.commissionAmount);
    result.estimatedCashback = growth.cashback;
    cashbackShareRatio = growth.shareUsed;
    publisherIncome = Math.max(
      0,
      Math.round(Number(result.commissionAmount) - growth.cashback)
    );
    if (result.productPrice > 0) {
      result.cashbackRate = growth.cashback / result.productPrice;
    } else if (result.commissionRate != null) {
      result.cashbackRate = result.commissionRate * growth.shareUsed;
    }
  }

  let shortCode = generateShortCode();
  while (await one('SELECT id FROM cashback_links WHERE short_code = ?', [shortCode])) {
    shortCode = generateShortCode();
  }

  const info = await run(
    `INSERT INTO cashback_links
     (user_id, platform, original_url, affiliate_url, short_code, product_name, product_image,
      product_price, commission_rate, cashback_rate, estimated_cashback, sub_id, shop_id, item_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      user.id,
      result.platform || 'shopee',
      originLink || result.productLink,
      outbound,
      shortCode,
      result.productName,
      result.productImage,
      result.productPrice,
      result.commissionRate,
      result.cashbackRate,
      result.estimatedCashback,
      subId,
      result.shopId,
      result.itemId,
    ]
  );

  const useInterstitial = getSetting('interstitial_page_enabled', '1') !== '0';
  const displayUrl = useInterstitial ? shortLinkUrl(shortCode) : outbound;

  return {
    ...result,
    id: info.lastInsertRowid,
    shortCode,
    shortUrl: shortLinkUrl(shortCode),
    affiliateUrl: displayUrl,
    finalUrl: displayUrl,
    outboundUrl: outbound,
    originLink,
    subId,
    cashbackShareRatio,
    publisherIncome,
    info: result.commissionWarning || undefined,
  };
}
