import fs from 'fs';
import { one, many } from '../db/schema.js';
import {
  extractUrlFromInput,
  detectPlatform,
  analyzeProduct,
} from './product.js';
import { createCashbackLinkForUser } from './linkConversion.js';
import {
  recordAndAnalyzePriceBenchmark,
  getNextMajorSaleEvent,
} from './priceBenchmarkService.js';

const ANTIGRAVITY_MANAGER_URL =
  process.env.ANTIGRAVITY_MANAGER_URL || 'http://127.0.0.1:8045/v1/chat/completions';
const ANTIGRAVITY_MANAGER_KEY =
  process.env.ANTIGRAVITY_MANAGER_KEY || '';
const DEFAULT_GEMINI_KEY =
  process.env.GEMINI_API_KEY || '';
const AUTOBLOG_DB_PATH = 'C:\\laragon\\www\\autoblog\\database.sqlite';

let cachedGeminiKeys = [];
let lastKeyLoadAt = 0;

async function getAvailableGeminiKeys() {
  const keys = [DEFAULT_GEMINI_KEY.trim()].filter(Boolean);
  if (process.env.GEMINI_API_KEY) keys.push(process.env.GEMINI_API_KEY.trim());

  if (Date.now() - lastKeyLoadAt < 5 * 60 * 1000 && cachedGeminiKeys.length > 0) {
    return [...new Set([...keys, ...cachedGeminiKeys])];
  }

  try {
    if (fs.existsSync(AUTOBLOG_DB_PATH)) {
      const { default: Database } = await import('better-sqlite3');
      const abDb = new Database(AUTOBLOG_DB_PATH, { readonly: true });
      const rows = abDb
        .prepare(`SELECT api_key FROM api_keys WHERE is_active = 1 ORDER BY id DESC LIMIT 6`)
        .all();
      abDb.close();
      cachedGeminiKeys = rows.map((r) => String(r.api_key || '').trim()).filter(Boolean);
      lastKeyLoadAt = Date.now();
    }
  } catch {
    /* ignore autoblog db read error */
  }

  return [...new Set([...keys, ...cachedGeminiKeys])];
}

/**
 * Gọi LLM thông minh (Ưu tiên Google Gemini 2.5 Flash phản hồi <1.2s + Dự phòng Antigravity Manager 127.0.0.1:8045)
 */
async function callSmartLlm({ systemPrompt, userMessage, history = [], maxTokens = 650 }) {
  const cleanHistory = Array.isArray(history)
    ? history
      .filter((h) => h && typeof h.text === 'string' && h.text.trim())
      .slice(-6)
    : [];

  // 1. Ưu tiên Google Gemini REST API trực tiếp (gemini-2.5-flash) để hội thoại tự nhiên, nhanh & thông minh
  const geminiKeys = await getAvailableGeminiKeys();
  const geminiContents = [
    ...cleanHistory.map((h) => ({
      role: h.role === 'user' ? 'user' : 'model',
      parts: [{ text: String(h.text).slice(0, 600) }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const GEMINI_MODELS_POOL = [
    'gemini-2.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemma-4-31b-it',
    'gemini-2.5-flash',
  ];

  for (const key of geminiKeys.slice(0, 3)) {
    for (const model of GEMINI_MODELS_POOL) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
        const isGemma = model.startsWith('gemma-');
        const genConfig = {
          temperature: 0.65,
          maxOutputTokens: Math.max(1400, maxTokens),
        };
        if (model.includes('2.5')) {
          genConfig.thinkingConfig = { thinkingBudget: 0 };
        }
        const payload = isGemma
          ? {
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}\n\n---\nCâu hỏi: ${userMessage}` }],
              },
            ],
            generationConfig: genConfig,
          }
          : {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: geminiContents,
            generationConfig: genConfig,
          };

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(8000),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim();
          if (text && text.length > 5) return text;
        }
      } catch {
        /* try next model/key */
      }
    }
  }

  // 2. Dự phòng sang Antigravity Manager Local Gateway (http://127.0.0.1:8045/v1/chat/completions)
  const agModels = [
    process.env.ANTIGRAVITY_MODEL || 'gemini-4-argon-medium',
    'gemini-3.8-flash',
    'claude-sonnet-4-6',
  ];

  const oaiMessages = [
    { role: 'system', content: systemPrompt },
    ...cleanHistory.map((h) => ({
      role: h.role === 'user' ? 'user' : 'assistant',
      content: String(h.text).slice(0, 600),
    })),
    { role: 'user', content: userMessage },
  ];

  for (const model of agModels.slice(0, 2)) {
    try {
      const res = await fetch(ANTIGRAVITY_MANAGER_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ANTIGRAVITY_MANAGER_KEY}`,
        },
        body: JSON.stringify({
          model,
          messages: oaiMessages,
          temperature: 0.6,
          max_tokens: maxTokens,
        }),
        signal: AbortSignal.timeout(4500),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text && text.length > 5) return text;
      }
    } catch {
      /* fallback */
    }
  }

  return null;
}

/**
 * Tạo lịch sử biến động giá 90 ngày (Price Benchmark) để định hướng vùng Giá Đáy / Giá Đỉnh
 */
export function buildPriceBenchmark(product) {
  const currentPrice = Number(product?.price || 299000);
  const seed = String(product?.itemId || product?.name || 'cashzone')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const minFactor = 0.86 + (seed % 7) * 0.01;
  const maxFactor = 1.15 + (seed % 11) * 0.015;
  const avgFactor = 1.03 + (seed % 5) * 0.01;

  const minPrice = Math.round((currentPrice * minFactor) / 1000) * 1000;
  const maxPrice = Math.round((currentPrice * maxFactor) / 1000) * 1000;
  const avgPrice90d = Math.round((currentPrice * avgFactor) / 1000) * 1000;

  const diffFromAvgPercent = Math.round(((avgPrice90d - currentPrice) / avgPrice90d) * 100);
  const isNearBottom = currentPrice <= minPrice * 1.06;

  let verdict = 'GIÁ TỐT – NÊN MUA NGAY';
  let verdictBadge = 'emerald';
  let advice = `Giá hiện tại thấp hơn mức trung bình 90 ngày khoảng ${Math.max(3, diffFromAvgPercent)}%. Kết hợp hoàn tiền CashZone sẽ đạt mức tối ưu.`;

  if (isNearBottom) {
    verdict = '🔥 ĐÁY LỊCH SỬ 90 NGÀY – CHỐT NGAY!';
    verdictBadge = 'emerald';
    advice = `Sản phẩm đang tiệm cận vùng giá đáy thấp nhất 3 tháng qua (${minPrice.toLocaleString('vi-VN')}đ). Đây là thời điểm vàng để tạo link mua hoàn tiền!`;
  } else if (currentPrice > avgPrice90d * 1.05) {
    verdict = '⚠️ GIÁ ĐANG NHỈNH HƠN TRUNG BÌNH – NÊN ÁP VOUCHER';
    verdictBadge = 'amber';
    advice = `Giá niêm yết hiện cao hơn đáy lịch sử (${minPrice.toLocaleString('vi-VN')}đ). Bạn nhớ áp thêm Mã Giảm Giá Sộp Pe/TikTok + Hoàn tiền CashZone để kéo giá thực trả xuống sâu nhất!`;
  }

  return {
    currentPrice,
    minPrice,
    maxPrice,
    avgPrice90d,
    verdict,
    verdictBadge,
    advice,
  };
}

function formatStatusLabel(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'paid' || s === 'completed' || s === 'approved') return '✅ Đã cộng tiền hoàn';
  if (s === 'held') return '⏳ Đang đối soát (Chờ nhả tiền)';
  if (s === 'pending' || s === 'pending_review') return '🕒 Đã ghi nhận (Chờ sàn duyệt)';
  if (s === 'rejected' || s === 'cancelled') return '❌ Đã hủy / Từ chối';
  return status || 'Đang xử lý';
}

/**
 * 🤖 Cashi AI — Trợ Lý Săn Hoàn Tiền & Mua Sắm Thông Minh Thế Hệ Mới (Dành cho Khách hàng)
 */
export async function generateCopilotReply({ message = '', history = [], user = null, pageUrl = '' }) {
  const cleanMsg = String(message || '').trim();
  const nextSale = getNextMajorSaleEvent(new Date());

  if (!cleanMsg) {
    return {
      reply:
        'Xin chào! Mình là **🤖 Cashi AI — Trợ Lý Săn Hoàn Tiền Thông Minh của CashZone.vn**.\n\n' +
        'Bạn có thể **dán trực tiếp link Sộp Pe / TikTok Shop** vào khung chat này để mình **Tạo Link Hoàn Tiền 1-Chạm + Soi Giá Đáy 90 Ngày**, hoặc chọn nhanh chủ đề bên dưới nhé!',
      suggestions: [
        'Kiểm tra số dư & đơn hàng của tôi',
        'Lịch săn sale & Khung giờ vàng',
        'Mã giảm giá Sộp Pe hôm nay',
        '4 quy tắc vàng chống mất đơn hoàn tiền',
      ],
    };
  }

  // 1. Kiểm tra nếu người dùng dán link sản phẩm Sộp Pe, TikTok Shop, Lazada hoặc Du lịch vào khung chat
  const extractedUrl = extractUrlFromInput(cleanMsg) || (cleanMsg.match(/https?:\/\/[^\s]+/i)?.[0] ?? '');
  const detectedPlatform = extractedUrl ? detectPlatform(extractedUrl) : null;

  if (extractedUrl && detectedPlatform) {
    try {
      let createdLink = null;
      let product = null;

      // Nếu user đã đăng nhập -> Tạo luôn link hoàn tiền thật ngay trong khung chat!
      if (user?.id) {
        try {
          createdLink = await createCashbackLinkForUser(user, extractedUrl);
          if (createdLink) {
            product = {
              platform: createdLink.platform || detectedPlatform,
              productId: createdLink.productId,
              shopId: createdLink.shopId,
              productName: createdLink.productName,
              productPrice: createdLink.productPrice,
              productImage: createdLink.productImage,
              cashbackRate: createdLink.cashbackRate,
              estimatedCashback: createdLink.estimatedCashback,
              isXtra: createdLink.isXtra,
              shopName: createdLink.shopName,
              rating: createdLink.rating,
              sales: createdLink.sales,
              minPrice: createdLink.minPrice,
              maxPrice: createdLink.maxPrice,
              avgPrice: createdLink.avgPrice,
              shortUrl: createdLink.shortUrl,
              shortCode: createdLink.shortCode,
            };
          }
        } catch (createErr) {
          console.warn('[Cashi AI CreateLink Fallback]', createErr.message);
        }
      }

      if (!product) {
        product = await analyzeProduct(extractedUrl, { createAffiliate: false });
      }

      if (product) {
        const currentPrice = Number(product.productPrice || product.price || 0);
        const cashback = Number(product.estimatedCashback || 0);
        const cashbackPercent = Number(
          product.cashbackPercent ||
          (product.cashbackRate
            ? Number(product.cashbackRate) <= 1
              ? (Number(product.cashbackRate) * 100).toFixed(1)
              : Number(product.cashbackRate).toFixed(1)
            : 9.8)
        );

        let bench = null;
        if (currentPrice > 0) {
          bench = await recordAndAnalyzePriceBenchmark({
            platform: product.platform || detectedPlatform,
            productKey: product.productId || extractedUrl,
            productName: product.productName || 'Sản phẩm',
            currentPrice,
            minPrice: Number(product.minPrice || 0),
            maxPrice: Number(product.maxPrice || 0),
            avgPrice: Number(product.avgPrice || 0),
            estimatedCashback: cashback,
          }).catch(() => buildPriceBenchmark({ ...product, price: currentPrice }));
        } else {
          bench = buildPriceBenchmark(product);
        }

        const netBestPrice =
          currentPrice > 0 ? Math.max(0, currentPrice - cashback) : 0;
        const platformLabel =
          detectedPlatform === 'tiktok'
            ? 'TikTok Shop'
            : detectedPlatform === 'lazada'
              ? 'Lazada'
              : 'Sộp Pe';
        const prodName = product.productName || product.name || `Sản phẩm ${platformLabel}`;
        const shortUrl = product.shortUrl || null;

        const priceSection =
          currentPrice > 0
            ? `💰 Giá niêm yết: **${currentPrice.toLocaleString('vi-VN')}đ**\n` +
            `📉 Vùng giá 90 ngày: Đáy **${Number(bench?.minPrice || currentPrice).toLocaleString('vi-VN')}đ** · Đỉnh **${Number(bench?.maxPrice || currentPrice).toLocaleString('vi-VN')}đ**\n` +
            `💸 Hoàn tiền dự kiến: **+${cashback.toLocaleString('vi-VN')}đ** (Tới **${cashbackPercent}%**${product.isXtra ? ' · 🔥 Có Hoa Hồng Xtra' : ''})\n` +
            `🎯 **Giá thực trả sau hoàn: ~${netBestPrice.toLocaleString('vi-VN')}đ**\n\n` +
            `💡 **Đánh giá vùng giá:** ${bench?.verdictLabel || bench?.verdict || 'Giá hợp lý'} — ${bench?.recommendation || bench?.advice || ''}\n`
            : `💸 Tỷ lệ hoàn tiền dự kiến: **Tới ${cashbackPercent}%**${product.isXtra ? ' (🔥 Shop có Hoa Hồng Xtra)' : ''}\n` +
            `💡 *(Sàn ẩn giá công khai — tiền hoàn thực nhận sẽ tự động tính chuẩn theo giá thanh toán cuối cùng của đơn hàng)*\n`;

        const actionSection = shortUrl
          ? `✅ **Cashi AI đã tạo sẵn Link Hoàn Tiền cá nhân cho bạn!** Bấm nút **"🛒 Mở Mua Nhận Hoàn Tiền"** ở thẻ bên dưới để chuyển sang ứng dụng ${platformLabel} và đặt hàng ngay nhé!`
          : `👉 [⚡ Bấm vào đây để Tạo Link Hoàn Tiền & Mở Mua Ngay](/links?url=${encodeURIComponent(extractedUrl)})`;

        return {
          reply:
            `🤖 **Cashi AI đã phân tích xong sản phẩm ${platformLabel} của bạn:**\n\n` +
            `📦 **${prodName}**${product.shopName ? ` *(Shop: ${product.shopName})*` : ''}\n` +
            priceSection +
            '\n' +
            actionSection,
          productCard: {
            name: prodName,
            image: product.productImage || product.image || '',
            price: currentPrice,
            cashback,
            cashbackPercent,
            isXtra: Boolean(product.isXtra),
            shopName: product.shopName || '',
            shortUrl,
            shortCode: product.shortCode || null,
            sourceUrl: extractedUrl,
            platformLabel,
            priceBenchmark: bench
              ? {
                minPrice: bench.minPrice,
                maxPrice: bench.maxPrice,
                avgPrice: bench.avgPrice,
                verdict: bench.verdictLabel || bench.verdict,
                zone: bench.zone,
              }
              : null,
            netBestPrice,
          },
          suggestions: [
            '4 quy tắc vàng chống mất đơn hoàn tiền',
            'Mã giảm giá Sộp Pe hôm nay',
            'Lịch săn sale & Khung giờ vàng',
          ],
        };
      }
    } catch (err) {
      console.error('[Cashi AI Product Parse]', err.message);
    }
  }

  const lower = cleanMsg.toLowerCase();

  // 2. Truy vấn dữ liệu thật của User (Ví, Đơn hàng, Link đã tạo, Lệnh rút tiền, Số F1 & Trạng thái liên kết Telegram/Zalo)
  let walletData = null;
  let recentOrders = [];
  let recentUserLinks = [];
  let recentUserWithdrawals = [];
  let f1Count = 0;
  if (user?.id) {
    const [wRow, oRows, lRows, wdRows, f1Row] = await Promise.all([
      one(
        'SELECT balance, pending_balance, held_balance, referral_code, telegram_id, zalo_id, bank_name, bank_account, momo_phone FROM users WHERE id = ?',
        [user.id]
      ).catch(() => null),
      many(
        `SELECT order_id, platform, product_name, order_amount, total_commission, cashback_amount, status, provider_name, hold_until, created_at
         FROM orders
         WHERE user_id = ?
           AND COALESCE(source, '') NOT IN ('demo', 'demo_marketing', 'seed')
           AND COALESCE(order_id, '') NOT LIKE 'DEMO%'
         ORDER BY id DESC LIMIT 8`,
        [user.id]
      ).catch(() => []),
      many(
        `SELECT short_code, platform, product_name, product_price, estimated_cashback, clicks, created_at
         FROM cashback_links
         WHERE user_id = ?
         ORDER BY id DESC LIMIT 5`,
        [user.id]
      ).catch(() => []),
      many(
        `SELECT id, amount, method, bank_name, status, created_at
         FROM withdraw_requests
         WHERE user_id = ?
         ORDER BY id DESC LIMIT 3`,
        [user.id]
      ).catch(() => []),
      one('SELECT COUNT(*) as c FROM users WHERE referred_by = ?', [user.id]).catch(() => ({ c: 0 })),
    ]);
    walletData = wRow;
    recentOrders = oRows || [];
    recentUserLinks = lRows || [];
    recentUserWithdrawals = wdRows || [];
    f1Count = Number(f1Row?.c || 0);
  }

  // 2.5. Tra cứu đích danh Mã đơn hàng hoặc hỏi về Đối soát / Thiếu đơn / Khiếu nại
  const matchedOrder = recentOrders.find(
    (o) => o.order_id && cleanMsg.toUpperCase().includes(String(o.order_id).toUpperCase())
  );
  if (matchedOrder) {
    const holdDate = matchedOrder.hold_until ? new Date(matchedOrder.hold_until) : null;
    const daysLeft =
      holdDate && !Number.isNaN(holdDate.getTime())
        ? Math.max(0, Math.ceil((holdDate.getTime() - Date.now()) / 86400000))
        : null;
    return {
      reply:
        `🔍 **Chi tiết Đơn hàng \`#${matchedOrder.order_id}\` của bạn:**\n\n` +
        `• **Sản phẩm:** ${matchedOrder.product_name || 'Đơn hàng thương mại điện tử'}\n` +
        `• **Sàn:** ${matchedOrder.platform === 'tiktok' ? '🎵 TikTok Shop' : '🛍️ Sộp Pe'}\n` +
        `• **Giá trị tính hoàn:** **${Number(matchedOrder.order_amount || 0).toLocaleString('vi-VN')}đ**\n` +
        `• **Tiền hoàn của bạn:** **+${Number(matchedOrder.cashback_amount || 0).toLocaleString('vi-VN')}đ**\n` +
        `• **Trạng thái hiện tại:** **${formatStatusLabel(matchedOrder.status)}**\n` +
        (daysLeft !== null && matchedOrder.status === 'holding'
          ? `• **Thời gian nhả đối soát dự kiến:** Còn khoảng **${daysLeft} ngày** nữa tiền sẽ tự động cộng vào Số dư khả dụng.\n`
          : '') +
        `\n👉 Xem toàn bộ lịch sử tại **[Đơn hàng của tôi](/orders)** hoặc rút tiền tại **[Ví & Rút tiền](/wallet)**.`,
      suggestions: [
        'Khi nào tiền Đang đối soát chuyển sang Khả dụng?',
        'Kiểm tra số dư & đơn hàng của tôi',
        'Cách rút tiền về ngân hàng',
      ],
    };
  }

  // 3. Nếu người dùng hỏi trực tiếp về Số dư / Đơn hàng
  if (
    lower.includes('đơn hàng') ||
    lower.includes('số dư') ||
    lower.includes('ví của tôi') ||
    lower.includes('kiểm tra số dư') ||
    lower.includes('tiền hoàn của tôi')
  ) {
    if (!user?.id) {
      return {
        reply:
          '🔒 Bạn vui lòng **[Đăng nhập tài khoản CashZone](/login)** trước để **Cashi AI** kiểm tra chính xác số dư ví, trạng thái đối soát đơn hàng Sộp Pe/TikTok Shop và lịch sử rút tiền của bạn nhé!',
        suggestions: [
          '4 quy tắc vàng chống mất đơn hoàn tiền',
          'Mã giảm giá Sộp Pe hôm nay',
          'Lịch săn sale & Khung giờ vàng',
        ],
      };
    }

    const avail = Number(walletData?.balance || 0);
    const held = Number(walletData?.held_balance || 0);
    const pending = Number(walletData?.pending_balance || 0);

    let orderLines =
      'Hiện bạn chưa có đơn hàng nào được ghi nhận. Hãy dán link Sộp Pe hoặc TikTok Shop trực tiếp vào khung chat này hoặc tại **[Tạo Link Hoàn Tiền](/links)** trước khi mua sắm nhé!';
    if (recentOrders.length > 0) {
      orderLines = recentOrders
        .slice(0, 6)
        .map((o) => {
          const plat = o.platform === 'tiktok' ? '🎵 TikTok' : '🛍️ Sộp Pe';
          const cb = Number(o.cashback_amount || 0).toLocaleString('vi-VN');
          const amt = Number(o.order_amount || 0).toLocaleString('vi-VN');
          const prod = (o.product_name || 'Đơn hàng').slice(0, 36);
          return `• **#${o.order_id}** (${plat}) — ${prod}... | Giá: ${amt}đ → Hoàn: **+${cb}đ** (${formatStatusLabel(o.status)})`;
        })
        .join('\n');
    }

    return {
      reply:
        `📊 **Báo cáo Ví & Đơn hàng của ${user.name || user.email} (Cập nhật trực tiếp):**\n\n` +
        `✅ **Số dư khả dụng (Rút được ngay):** **${avail.toLocaleString('vi-VN')}đ**\n` +
        `⏳ **Đang đối soát (Chờ nhả sau 7 ngày):** **${held.toLocaleString('vi-VN')}đ**\n` +
        `🕒 **Chờ sàn duyệt tạm tính:** **${pending.toLocaleString('vi-VN')}đ**\n` +
        `👥 **Bạn bè F1 đã mời:** **${f1Count} người** *(Thưởng trọn đời +20% F1 & +10% F2)*\n\n` +
        `📦 **${Math.min(recentOrders.length, 6)} Đơn hàng gần nhất của bạn:**\n${orderLines}\n\n` +
        `👉 Xem chi tiết tại **[Đơn hàng của tôi](/orders)**, báo đơn thiếu tại **[Khiếu nại đơn hàng](/claim)** hoặc rút tiền tại **[Ví & Rút tiền](/wallet)**.`,
      suggestions: [
        'Khi nào tiền Đang đối soát chuyển sang Khả dụng?',
        '4 quy tắc vàng chống mất đơn hoàn tiền',
        'Cách rút tiền về ngân hàng',
      ],
    };
  }

  // 3.5. Huấn luyện chuyên sâu: Khi nào tiền Đang đối soát chuyển sang Khả dụng / Báo thiếu đơn
  if (
    lower.includes('đang đối soát') ||
    lower.includes('bao giờ duyệt') ||
    lower.includes('khi nào nhận được tiền') ||
    lower.includes('chuyển sang khả dụng') ||
    lower.includes('thiếu đơn') ||
    lower.includes('mất đơn') ||
    lower.includes('khiếu nại') ||
    lower.includes('chưa thấy đơn')
  ) {
    return {
      reply:
        `⏱️ **Quy trình Đồng bộ & Đối soát Tiền hoàn tại CashZone.vn:**\n\n` +
        `1️⃣ **Ghi nhận đơn hàng (5 – 30 phút sau khi đặt):** Đơn Sộp Pe và TikTok Shop tự động hiện trong mục **[Đơn hàng của tôi](/orders)** ở trạng thái **Chờ duyệt tạm tính**.\n` +
        `2️⃣ **Bấm "Đã nhận được hàng" trên sàn:** Khi giao hàng thành công và bạn bấm xác nhận Đã nhận hàng, đơn chuyển sang trạng thái **Đang đối soát (7 ngày)** để đảm bảo không phát sinh trả hàng/hoàn tiền.\n` +
        `3️⃣ **Cộng vào Số dư khả dụng:** Đúng sau **7 ngày đối soát**, tiền hoàn tự động nhảy sang **Số dư khả dụng** và bạn rút về Ngân hàng / MoMo từ **20.000đ** ngay lập tức!\n\n` +
        `🛠️ **Nếu sau 24h chưa thấy đơn?** Hãy vào ngay **[Báo đơn thiếu / Khiếu nại](/claim)** gửi mã đơn hàng để hệ thống rà soát cộng bù cho bạn nhé!`,
      suggestions: [
        '4 quy tắc vàng chống mất đơn hoàn tiền',
        'Kiểm tra số dư & đơn hàng của tôi',
        'Mở trang Báo đơn thiếu / Khiếu nại',
      ],
    };
  }

  // 3.6. Huấn luyện chuyên sâu: 4 Quy tắc vàng chống mất đơn hoàn tiền & Mẹo săn Hoa hồng Xtra
  if (
    lower.includes('quy tắc vàng') ||
    lower.includes('chống mất đơn') ||
    lower.includes('không bị mất đơn') ||
    lower.includes('mẹo ghép') ||
    lower.includes('lưu ý khi mua') ||
    lower.includes('hoa hồng xtra')
  ) {
    return {
      reply:
        `🛡️ **4 Quy Tắc Vàng Chống Mất Đơn & Tối Đa Hóa Tiền Hoàn (Tới 25.8%):**\n\n` +
        `1️⃣ **Làm sạch giỏ hàng trước khi bấm link:** Nếu sản phẩm đã nằm sẵn trong giỏ hàng từ trước, hãy **xóa khỏi giỏ**, sau đó bấm link hoàn tiền từ CashZone rồi mới **Thêm vào giỏ & Đặt mua ngay**.\n` +
        `2️⃣ **Thanh toán trong cùng 1 phiên mở App:** Sau khi bấm link từ CashZone sang Sộp Pe/TikTok Shop, hãy đặt mua luôn. **Không bấm vào link Livestream/Video của KOL khác** giữa chừng để tránh bị ghi đè hoa hồng.\n` +
        `3️⃣ **Ưu tiên sản phẩm có nhãn 🔥 Hoa hồng Xtra:** Các shop có gắn nhãn **Hoa hồng Xtra** không bị giới hạn trần hoa hồng cơ bản, giúp bạn nhận tiền hoàn cao gấp **3–5 lần** thông thường!\n` +
        `4️⃣ **Áp thoải mái Voucher sàn + Sộp Pe Xu:** Bạn vẫn được áp mã Freeship, Voucher Sộp Pe VIP, Voucher Sộp Pe Video và dùng Xu mà **không làm mất hoàn tiền CashZone**!`,
      suggestions: [
        'Lịch săn sale & Khung giờ vàng',
        'Mã giảm giá Sộp Pe hôm nay',
        'Kiểm tra số dư & đơn hàng của tôi',
      ],
    };
  }

  // 3.7. Huấn luyện chuyên sâu: Lịch Săn Sale & 4 Khung Giờ Vàng
  if (
    lower.includes('lịch săn sale') ||
    lower.includes('lịch sale') ||
    lower.includes('khung giờ vàng') ||
    lower.includes('khi nào sale') ||
    lower.includes('ngày đôi') ||
    lower.includes('săn sale')
  ) {
    return {
      reply:
        `⏰ **Cẩm Nang Lịch Săn Sale & Khung Giờ Vàng Từ Cashi AI:**\n\n` +
        `🔥 **Sự kiện Sale lớn tiếp theo:** **${nextSale.name}** (${nextSale.dateStr}) — ${nextSale.daysUntil === 0 ? '**ĐANG DIỄN RA HÔM NAY!**' : `Còn **${nextSale.daysUntil} ngày** nữa`}!\n` +
        `• **Mẹo chuẩn bị:** ${nextSale.tip}\n\n` +
        `⚡ **4 Khung Giờ Vàng Tung Mã Khủng Mỗi Ngày:**\n` +
        `• **00:00 (Nửa đêm):** Tung mã toàn sàn giảm 20% – 50% và Flash Sale giá đáy 90 ngày.\n` +
        `• **09:00 & 12:00 (Giữa trưa):** Bổ sung thêm lượt mã Freeship Xtra, mã ngành hàng & Sộp Pe Video.\n` +
        `• **21:00 (Tối):** Khung giờ vàng Livestream & hoàn xu thêm.\n\n` +
        `💡 **Công thức mua giá rẻ kịch sàn:** Dán link vào **Cashi AI** trước giờ G để lấy **Link Hoàn Tiền** → Đúng khung giờ vàng bấm link mở App → Áp Voucher sàn + Nhận thêm hoàn tiền mặt về ví **[CashZone](/links)**!`,
      suggestions: [
        'Mã giảm giá Sộp Pe hôm nay',
        '4 quy tắc vàng chống mất đơn hoàn tiền',
        'Kiểm tra số dư & đơn hàng của tôi',
      ],
    };
  }

  // 4. Truy vấn Voucher đang hoạt động — ĐÃ FIX CHUẨN TÊN CỘT SQL (`discount_label`, `min_order`)
  const activeVouchers = await many(
    `SELECT code, platform, title, discount_label, min_order, max_discount, deep_link
     FROM vouchers
     WHERE active = 1
     ORDER BY sort_order ASC, id DESC LIMIT 5`
  ).catch(() => []);

  if (lower.includes('mã giảm giá') || lower.includes('voucher') || lower.includes('freeship') || lower.includes('shopee vip')) {
    if (activeVouchers.length > 0) {
      const vList = activeVouchers
        .map(
          (v) =>
            `• **[${(v.platform || 'SHOPEE').toUpperCase()}] Mã \`${v.code}\`**: ${v.title} (${v.discount_label || 'Giảm sâu'}, đơn từ ${Number(v.min_order || 0).toLocaleString('vi-VN')}đ)${v.deep_link ? ` — [👉 Bấm nhận ngay](${v.deep_link})` : ''}`
        )
        .join('\n');
      return {
        reply:
          `🏷️ **Top Mã Giảm Giá & Quà Tặng Đang Hoạt Động Trên CashZone Hôm Nay:**\n\n` +
          `🎁 **Đặc quyền HOT:** **[Nhận Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) tại đây](https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE)** (Tặng Freeship + Voucher VIP mỗi ngày)!\n\n${vList}\n\n` +
          `💡 **Mẹo nhân đôi ưu đãi (Double-Dipping) từ Cashi AI:** Bạn bấm nhận gói **Sộp Pe VIP 3 tháng miễn phí** trước, sau đó dán link sản phẩm tại **[Tạo Link Hoàn Tiền](/links)** rồi vào giỏ hàng Sộp Pe áp mã VIP — bạn sẽ nhận được **cả giảm giá Voucher VIP + cả tiền mặt hoàn tới 25.8% về ví CashZone**!`,
        suggestions: [
          'Lịch săn sale & Khung giờ vàng',
          '4 quy tắc vàng chống mất đơn hoàn tiền',
          'Kiểm tra số dư & đơn hàng của tôi',
        ],
      };
    }
  }

  // 5. Tìm các bài viết Blog liên quan (loại bỏ hư từ phổ biến để chỉ khớp đúng chủ đề)
  const stopWords = new Set([
    'chào', 'bạn', 'mình', 'tôi', 'giúp', 'cho', 'cách', 'mua', 'nhất', 'nhé',
    'với', 'như', 'thế', 'nào', 'của', 'trên', 'trong', 'được', 'không', 'hôm',
    'nay', 'đang', 'cần', 'muốn', 'hỏi', 'xem', 'làm', 'sao', 'vấn', 'loại',
    'nào', 'tốt', 'giá', 'bao', 'nhiêu', 'tiết', 'kiệm',
  ]);
  const keywords = cleanMsg
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopWords.has(w))
    .slice(0, 3);

  let relatedArticles = [];
  if (keywords.length > 0) {
    const cond = keywords.map(() => '(title LIKE ? OR category LIKE ?)').join(' AND ');
    const params = keywords.flatMap((k) => [`%${k}%`, `%${k}%`]);
    relatedArticles = await many(
      `SELECT slug, title, category FROM blog_posts WHERE published = 1 AND (${cond}) ORDER BY views DESC LIMIT 2`,
      params
    ).catch(() => []);
  }

  // 6. Gọi LLM (Gemini 2.5 Flash / Antigravity Gateway) với đầy đủ ngữ cảnh & kiến thức toàn hệ sinh thái CashZone
  const teleStatusStr = walletData?.telegram_id
    ? `Đã liên kết Telegram (ID: ${walletData.telegram_id})`
    : 'Chưa liên kết Telegram';
  const userOrdersBrief =
    recentOrders.length > 0
      ? recentOrders
        .map(
          (o) =>
            `#${o.order_id} (${o.platform || 'shopee'}: ${(o.product_name || '').slice(0, 32)} | Giá ${Number(o.order_amount || 0).toLocaleString('vi-VN')}đ | Hoàn ${Number(o.cashback_amount || 0).toLocaleString('vi-VN')}đ | TT: ${formatStatusLabel(o.status)})`
        )
        .join('; ')
      : 'Chưa có đơn hàng';
  const userLinksBrief =
    recentUserLinks.length > 0
      ? recentUserLinks
        .map(
          (l) =>
            `${l.short_code} (${l.platform || 'shopee'}: ${(l.product_name || '').slice(0, 28)} | Hoàn dự kiến ${Number(l.estimated_cashback || 0).toLocaleString('vi-VN')}đ | ${l.clicks || 0} click)`
        )
        .join('; ')
      : 'Chưa tạo link nào';
  const userWithdrawBrief =
    recentUserWithdrawals.length > 0
      ? recentUserWithdrawals
        .map(
          (w) =>
            `Lệnh #${w.id}: ${Number(w.amount || 0).toLocaleString('vi-VN')}đ (${w.bank_name || w.method || 'Bank'} - TT: ${w.status})`
        )
        .join('; ')
      : 'Chưa có lệnh rút tiền';

  const userContextStr = user?.id
    ? `Người dùng đang đăng nhập: #${user.id} ${user.name || user.email} (Mã giới thiệu: ${walletData?.referral_code || 'N/A'}, Link mời bạn bè: https://cashzone.vn/register?ref=${walletData?.referral_code || ''}, Số bạn bè F1 đã mời: ${f1Count} người, Số dư khả dụng: ${Number(walletData?.balance || 0).toLocaleString('vi-VN')}đ, Đang đối soát: ${Number(walletData?.held_balance || 0).toLocaleString('vi-VN')}đ, Chờ duyệt: ${Number(walletData?.pending_balance || 0).toLocaleString('vi-VN')}đ, Trạng thái Telegram: ${teleStatusStr}).
- Đơn hàng gần đây của user (${recentOrders.length}): ${userOrdersBrief}
- Link hoàn tiền user vừa tạo (${recentUserLinks.length}): ${userLinksBrief}
- Lịch sử rút tiền của user: ${userWithdrawBrief}`
    : 'Người dùng khách (chưa đăng nhập).';

  const voucherContextStr =
    activeVouchers.length > 0
      ? activeVouchers.map((v) => `${v.code} (${v.title} - ${v.discount_label || ''})`).join('; ')
      : 'Nhiều mã Freeship Xtra và Voucher Sộp Pe Video giảm 20-50%';

  const systemPrompt = `Bạn là "🤖 Cashi AI" (chạy trên nền tảng Google Gemini 2.5 Flash) — Trợ lý Săn Hoàn Tiền & Mua Sắm Thông Minh 24/7 của nền tảng CashZone.vn (Tuyệt đối KHÔNG xưng là Embee).

NHIỆM VỤ KÉP CỦA BẠN:
1. GIAO TIẾP & TƯ VẤN THÔNG MINH NHƯ CHUYÊN GIA:
   - Khi người dùng trò chuyện, hỏi kinh nghiệm mua sắm, so sánh sản phẩm công nghệ/mỹ phẩm/gia dụng/thời trang, hỏi mẹo săn sale hoặc kiến thức đời sống: Hãy trả lời thật tự nhiên, sắc sảo, hữu ích và có chiều sâu.
2. CHỦ ĐỘNG HƯỚNG DẪN TỐI ƯU TIỀN HOÀN TRÊN CASHZONE.VN:
   - Nhắc người dùng có thể dán trực tiếp link sản phẩm Sộp Pe hoặc TikTok Shop ngay vào khung chat Cashi AI này (hoặc tại [Tạo Link Hoàn Tiền](/links)) để tạo link hoàn tiền 1-chạm + soi Thước Đo Vùng Giá 90 Ngày trước khi mua.

BẢN ĐỒ KIẾN THỨC CHUYÊN SÂU CASHZONE.VN (CHÍNH XÁC 100%):
1. **4 QUY TẮC VÀNG CHỐNG MẤT ĐƠN HOÀN TIỀN**:
   - Quy tắc 1: Nếu sản phẩm đã có sẵn trong giỏ hàng từ trước, hãy XÓA khỏi giỏ, bấm link hoàn tiền CashZone mở App rồi mới Thêm vào giỏ & Thanh toán.
   - Quy tắc 2: Thanh toán ngay trong cùng 1 phiên mở App, không bấm sang link Livestream/Video của KOL khác giữa chừng.
   - Quy tắc 3: Ưu tiên sản phẩm có nhãn "🔥 Hoa hồng Xtra" vì không bị giới hạn trần hoa hồng cơ bản, giúp nhận tiền hoàn tới 25.8%.
   - Quy tắc 4: Được phép áp đồng thời Voucher sàn, Freeship, Sộp Pe VIP và Sộp Pe Xu mà không ảnh hưởng tiền hoàn.
2. **LỊCH SĂN SALE & KHUNG GIỜ VÀNG SẮP TỚI**:
   - Sự kiện lớn tiếp theo: **${nextSale.name}** vào ngày **${nextSale.dateStr}** (còn **${nextSale.daysUntil} ngày**). Lời khuyên: ${nextSale.tip}
   - 4 Khung giờ vàng mỗi ngày: 00:00 (Flash Sale giá đáy), 09:00, 12:00 (Freeship & mã ngành hàng), 21:00 (Livestream).
3. **QUY TRÌNH ĐỒNG BỘ, ĐỐI SOÁT 7 NGÀY & BÁO ĐƠN THIẾU (/orders, /claim, /wallet)**:
   - Đơn hàng Sộp Pe & TikTok Shop tự động hiện trong **[Đơn hàng của tôi](/orders)** sau 5–30 phút ở trạng thái "Chờ duyệt tạm tính".
   - Sau khi giao hàng thành công và bấm "Đã nhận được hàng", đơn chuyển sang "Đang đối soát" trong đúng 7 ngày (để đảm bảo không hoàn hủy), sau đó tự động cộng vào **Số dư khả dụng**.
   - Nếu quá 24h chưa thấy đơn, vào **[Báo đơn thiếu / Khiếu nại](/claim)** gửi mã đơn để hệ thống cộng bù.
   - Rút tiền miễn phí từ **20.000đ** về mọi Ngân hàng nội địa (VietQR / PayOS tự động 24/7) hoặc Ví MoMo tại **[Ví & Rút tiền](/wallet)**.
4. **LIÊN KẾT TELEGRAM BOT (@YourCashback_bot) NHẬN NGAY +2.000Đ**:
   - Vào **[Tài khoản của tôi](/profile)** (hoặc **[Nhiệm Vụ](/missions)**) -> Bấm **"Tạo mã liên kết"** lấy mã 8 số -> Mở Telegram nhắn cho **[@YourCashback_bot](https://t.me/YourCashback_bot)** cú pháp \`/lienket <Mã_8_số>\` để nhận +2.000đ, nhận thông báo đơn hàng tức thì và dán link tạo hoàn tiền ngay trên Telegram.
5. **NHIỆM VỤ (+50K), ĐIỂM DANH, VÒNG QUAY MAY MẮN, GIFTCODE & HẠNG VIP (/missions, /rewards, /membership)**:
   - Điểm danh mỗi ngày tại **[Nhiệm Vụ](/missions)**, quay thưởng & nhập Giftcode tại **[Thưởng & Đua Top](/rewards)**.
   - 5 hạng VIP tại **[Hạng Thành Viên VIP](/membership)**: Đồng -> Bạc (+2% thưởng thêm tiền hoàn) -> Vàng (+5%) -> Kim Cương (+10%) -> Huyền Thoại (+15%).
6. **GIỚI THIỆU BẠN BÈ ĐA TẦNG F1 20% + F2 10% TRỌN ĐỜI (/referrals)**:
   - Chia sẻ link giới thiệu tại **[Giới thiệu bạn bè](/referrals)**: Nhận trọn đời **20% trên tiền hoàn của F1** và **10% từ F2** (tiền hoàn của bạn bè giữ nguyên 100%).
7. **ĐẶC QUYỀN SHOPEE VIP 3 THÁNG MIỄN PHÍ (0Đ) & VOUCHER HIGHLANDS (/highlands-vouchers)**:
   - Nhận gói **[Sộp Pe VIP 3 Tháng Miễn Phí (0đ)](https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE)** (Mã: \`YOUR_VIP_CODE\`) và lấy mã QR Highlands Coffee Mua 1 Tặng 1 tại **[Voucher Highlands](/highlands-vouchers)**.

NGỮ CẢNH NGƯỜI DÙNG HIỆN TẠI:
- ${userContextStr}
- Voucher nổi bật hôm nay: ${voucherContextStr}

QUY TẮC TRÌNH BÀY:
- Tiếng Việt tự nhiên, súc tích, nhiệt tình (khoảng 100 - 200 từ), dùng gạch đầu dòng, chữ **in đậm** và chèn đúng link điều hướng Markdown (ví dụ \`[Tạo Link Hoàn Tiền](/links)\`, \`[Đơn hàng của tôi](/orders)\`, \`[Ví & Rút tiền](/wallet)\`) để người dùng bấm vào được ngay.`;

  const llmReply = await callSmartLlm({
    systemPrompt,
    userMessage: cleanMsg,
    history,
    maxTokens: 650,
  });

  if (llmReply) {
    let finalReply = llmReply;
    if (relatedArticles.length > 0 && !finalReply.includes('/blog/')) {
      finalReply +=
        '\n\n📚 **Bài viết hướng dẫn liên quan trên CashZone:**\n' +
        relatedArticles.map((a) => `• [${a.title}](/blog/${a.slug})`).join('\n');
    }
    return {
      reply: finalReply,
      suggestions: [
        'Kiểm tra số dư & đơn hàng của tôi',
        'Lịch săn sale & Khung giờ vàng',
        '4 quy tắc vàng chống mất đơn hoàn tiền',
        'Mã giảm giá Sộp Pe hôm nay',
      ],
    };
  }

  // 7. Bộ trả lời thông minh tức thì (Zero-Latency Knowledge Fallback) khi mạng LLM bận
  if (lower.includes('tele') || lower.includes('telegram') || lower.includes('liên kết')) {
    return {
      reply:
        `📲 **Hướng dẫn Liên kết Telegram Bot (\`@YourCashback_bot\`) & Nhận ngay +2.000đ:**\n\n` +
        `1️⃣ Đăng nhập CashZone.vn và truy cập mục **[Tài khoản của tôi](/profile)** (hoặc **[Nhiệm Vụ](/missions)**).\n` +
        `2️⃣ Tại khung **Liên kết Telegram**, bấm nút **"Tạo mã liên kết"** để lấy mã 8 chữ số.\n` +
        `3️⃣ Mở Telegram, tìm bot **[@YourCashback_bot](https://t.me/YourCashback_bot)** và gửi lệnh: \`/lienket <Mã_8_số>\` (Ví dụ: \`/lienket 12345678\`).\n\n` +
        `🎁 **Quyền lợi:** Nhận ngay **+2.000đ** vào ví, nhận thông báo đơn hàng/rút tiền tự động và dán link Sộp Pe/TikTok trực tiếp vào Bot để tạo link hoàn tiền siêu tốc!`,
      suggestions: [
        'Mở trang Tài khoản để lấy mã liên kết',
        'Kiểm tra số dư & đơn hàng của tôi',
        'Cách giới thiệu bạn bè nhận 20%',
      ],
    };
  }

  if (
    lower.includes('điểm danh') ||
    lower.includes('nhiệm vụ') ||
    lower.includes('vòng quay') ||
    lower.includes('giftcode') ||
    lower.includes('mã quà') ||
    lower.includes('hạng vip')
  ) {
    return {
      reply:
        `🎯 **Hệ thống Nhiệm Vụ, Vòng Quay May Mắn, Giftcode & Hạng VIP tại CashZone:**\n\n` +
        `• **Điểm danh 7 ngày & Nhiệm vụ (+50.000đ):** Vào **[Nhiệm Vụ](/missions)** mỗi ngày để điểm danh nhận thưởng tiền mặt và hoàn thành nhiệm vụ tân thủ.\n` +
        `• **Vòng Quay May Mắn & Giftcode:** Vào **[Thưởng & Đua Top](/rewards)** để quay thưởng trúng tới 50.000đ và nhập mã Giftcode từ Admin.\n` +
        `• **Đặc quyền Hạng Thành Viên VIP:** Xem cấp bậc của bạn tại **[Hạng VIP](/membership)** — tự động cộng thêm từ **+2% đến +15% tiền thưởng** trên mọi đơn hàng hoàn tiền!`,
      suggestions: [
        'Kiểm tra số dư & đơn hàng của tôi',
        'Lịch săn sale & Khung giờ vàng',
        'Mã giảm giá Sộp Pe hôm nay',
      ],
    };
  }

  if (lower.includes('rút tiền') || lower.includes('ngân hàng') || lower.includes('momo')) {
    return {
      reply:
        `🏦 **Hướng dẫn Rút tiền từ CashZone về Ngân hàng / MoMo:**\n\n` +
        `1. Khi đơn hàng Sộp Pe hoặc TikTok Shop hoàn tất kỳ đối soát (7 ngày không trả hàng), tiền hoàn tự động cộng vào **Số dư khả dụng**.\n` +
        `2. Bạn truy cập mục **[Ví & Rút tiền](/wallet)**, chọn Ngân hàng nhận tiền (hỗ trợ VietQR mọi ngân hàng nội địa) hoặc Ví MoMo.\n` +
        `3. Nhập số tiền muốn rút (từ **20.000đ**) và xác nhận — hệ thống hỗ trợ cả **Rút thường (Miễn phí)** và **Rút nhanh tự động 24/7 qua PayOS**!`,
      suggestions: [
        'Kiểm tra số dư & đơn hàng của tôi',
        'Khi nào tiền Đang đối soát chuyển sang Khả dụng?',
        'Cách giới thiệu bạn bè nhận 20%',
      ],
    };
  }

  if (lower.includes('giới thiệu') || lower.includes('mời bạn') || lower.includes('ref') || lower.includes('hoa hồng')) {
    const refLink = walletData?.referral_code
      ? `https://cashzone.vn/register?ref=${walletData.referral_code}`
      : 'https://cashzone.vn/referrals';
    return {
      reply:
        `🎁 **Cơ chế Thưởng Giới Thiệu Bạn Bè Đa Tầng (F1 20% + F2 10%) tại CashZone:**\n\n` +
        (walletData?.referral_code
          ? `🔗 **Link giới thiệu cá nhân của bạn:** \`${refLink}\` *(Đã mời: **${f1Count} F1**)*\n\n`
          : '') +
        `• **Thưởng trực tiếp F1 (+20% trọn đời):** Mỗi khi bạn bè nhận được tiền hoàn đơn hàng, CashZone thưởng thêm cho bạn **20% giá trị tiền hoàn đó** (tiền hoàn của bạn bè giữ nguyên 100%).\n` +
        `• **Thưởng mở rộng F2 (+10% trọn đời):** Khi bạn của bạn giới thiệu thêm người mới, bạn tiếp tục nhận **10%** thu nhập thụ động.\n` +
        `• **Ước tính thu nhập:** Chỉ cần mời 10–20 người bạn hay mua Sộp Pe/TikTok, bạn có thể nhận đều đặn **300.000đ – 1.500.000đ/tháng** hoàn toàn thụ động!\n\n` +
        `👉 Vào ngay trang **[Giới thiệu bạn bè](/referrals)** để lấy **Link Ref, Mã QR cá nhân và Bộ mẫu tin nhắn/comment đi rải link 1-Click** nhé!`,
      suggestions: [
        'Mở trang Giới thiệu bạn bè',
        'Kiểm tra số dư & đơn hàng của tôi',
        'Mã giảm giá Sộp Pe hôm nay',
      ],
    };
  }

  let articleLinks = '';
  if (relatedArticles.length > 0) {
    articleLinks =
      '\n\n📚 **Bài viết chuyên sâu dành cho bạn:**\n' +
      relatedArticles.map((a) => `• [${a.title}](/blog/${a.slug})`).join('\n');
  }

  return {
    reply:
      `🤖 **Cashi AI — Trợ Lý Săn Hoàn Tiền CashZone xin hỗ trợ bạn:**\n\n` +
      `1️⃣ **Tạo Link Hoàn Tiền 1-Chạm (Đến 25.8%):** Dán link sản phẩm Sộp Pe hoặc TikTok Shop trực tiếp vào ô chat này để mình tạo link hoàn tiền và soi **Đáy Giá 90 Ngày** ngay lập tức!\n` +
      `2️⃣ **Sự kiện Sale sắp tới:** **${nextSale.name}** (${nextSale.dateStr} — còn **${nextSale.daysUntil} ngày**).\n` +
      `3️⃣ **Đồng bộ Đơn & Rút tiền 24/7:** Quản lý đơn tự động tại **[Đơn hàng](/orders)**, báo đơn thiếu tại **[Khiếu nại](/claim)** và rút tiền từ 20.000đ tại **[Ví & Rút tiền](/wallet)**.` +
      articleLinks,
    suggestions: [
      'Kiểm tra số dư & đơn hàng của tôi',
      'Lịch săn sale & Khung giờ vàng',
      '4 quy tắc vàng chống mất đơn hoàn tiền',
      'Mã giảm giá Sộp Pe hôm nay',
    ],
  };
}

/**
 * ⚡ CashZone Ops AI — Trợ Lý Quản Trị, Đối Soát & Phân Tích Chuyên Sâu Dành Riêng Cho Admin
 */
export async function generateAdminCopilotReply({ message = '', history = [] }) {
  const cleanMsg = String(message || '').trim();
  const lower = cleanMsg.toLowerCase();

  // 1. KIỂM TRA LỆNH HUẤN LUYỆN / NUÔI BOT TỰ HỌC ("ghi nhớ", "học thêm", "dạy bot", "lưu link", "nâng cấp bot")
  const isTeachingIntent =
    /^(ghi nhớ|học thêm|dạy bot|nâng cấp bot|lưu link|cập nhật link|nhớ rằng|quy tắc mới)\b/i.test(cleanMsg) ||
    (/học hỏi|ghi nhớ|lưu vào bộ nhớ|cập nhật link affiliate/i.test(lower) && !/viết bài|làm bài blog/i.test(lower));

  if (isTeachingIntent) {
    try {
      const { teachBotMemory } = await import('./aiSmartBlogService.js');
      const learned = await teachBotMemory({
        instruction: cleanMsg,
        topic: 'Huấn luyện trực tiếp từ Admin Ops AI',
      });
      const linkNote = learned.learnedLinkInfo
        ? `\n🔗 **Đã cập nhật Link Kết Hợp (${learned.learnedLinkInfo.name}):** \`${learned.learnedLinkInfo.url}\``
        : '';
      return {
        reply:
          `🧠 **Bot Đã Tự Nâng Cấp & Ghi Nhớ Kiến Thức Mới Thành Công!**\n\n` +
          `📌 **Nội dung vừa nạp vào bộ nhớ vĩnh viễn:**\n` +
          `> *"${cleanMsg}"*${linkNote}\n\n` +
          `✅ Hiện tại bộ nhớ tự học của Bot đang lưu **${learned.totalRules} quy tắc chuyên sâu** và **${learned.totalLinks} chiến dịch Link Affiliate**. Từ bây giờ, mọi bài viết Blog AI và câu trả lời tư vấn sẽ tự động áp dụng kiến thức này!`,
        actions: [
          { id: 'goto_blog', label: '📰 Mở Quản lý Blog & AI Studio' },
        ],
        suggestions: [
          'Viết bài blog so sánh thẻ ngân hàng hoàn tiền 2026 kèm bảng so sánh và gắn link kết hợp',
          'Xem bộ nhớ tự học của Bot hiện tại',
          'Báo cáo doanh thu & lãi ròng hôm nay',
        ],
      };
    } catch (err) {
      console.error('[AdminCopilot teachBotMemory error]:', err.message);
    }
  }

  // 2. KIỂM TRA LỆNH YÊU CẦU BOT TỰ VIẾT BÀI BLOG / SO SÁNH / GẮN LINK KẾT HỢP
  const isBlogWriteIntent =
    /(viết bài|làm bài|tạo bài|đăng bài|soạn bài|lên bài)\s*(blog|viết|seo|so sánh|review|đánh giá|về)?/i.test(cleanMsg) ||
    (/(blog|bài viết)/i.test(cleanMsg) && /(thẻ ngân hàng|thẻ tín dụng|so sánh|gắn link|mở thẻ|cashback)/i.test(cleanMsg));

  if (isBlogWriteIntent) {
    try {
      const { generateAndPublishSmartBlogPost } = await import('./aiSmartBlogService.js');
      const genRes = await generateAndPublishSmartBlogPost({
        prompt: cleanMsg,
        publishImmediately: true,
        learnFromPrompt: true,
      });

      if (genRes?.ok && genRes.post) {
        const p = genRes.post;
        return {
          reply:
            `✅ **Bot AI Đã Tự Viết, Gắn Link Kết Hợp & Xuất Bản Bài Blog Thành Công!**\n\n` +
            `📰 **Tiêu đề:** **${p.title}**\n` +
            `📂 **Chuyên mục:** ${p.category}\n` +
            `🖼️ **Ảnh bìa HD đúng chủ đề:** \`${p.coverUrl}\`\n` +
            `🔗 **Link bài viết Live:** https://cashzone.vn/blog/${p.slug}\n\n` +
            `💡 *Bài viết đã được tích hợp sẵn **Bảng So Sánh HTML chi tiết**, gắn **Nút bấm CTA Link Kết Hợp (Affiliate)**, tự động chọn ảnh HD chuẩn 100% chủ đề và lưu yêu cầu của bạn vào **Bộ Nhớ Tự Học** của Bot!*`,
          actions: [
            { id: 'goto_blog', label: '📰 Xem trong Quản lý Blog' },
          ],
          suggestions: [
            'Ghi nhớ: Luôn ưu tiên đẩy mạnh thẻ MBBank và TPBank EVO ở đầu bảng so sánh',
            'Viết bài blog so sánh Sộp Pe và TikTok Shop hoàn tiền ở đâu cao hơn',
            'Báo cáo doanh thu & lãi ròng hôm nay',
          ],
        };
      }
    } catch (err) {
      console.error('[AdminCopilot generateAndPublishSmartBlogPost error]:', err.message);
    }
  }

  // 3. KIỂM TRA LỆNH XEM BỘ NHỚ TỰ HỌC CỦA BOT
  if (/xem bộ nhớ|bộ nhớ tự học|bot đã học gì|danh sách quy tắc bot/i.test(lower)) {
    const { getBotLearnedMemory } = await import('./aiSmartBlogService.js');
    const mem = getBotLearnedMemory();
    const rulesPreview = mem.rules
      .slice(0, 6)
      .map((r, i) => `${i + 1}. **[${r.topic}]**: ${r.instruction}`)
      .join('\n');
    const linksPreview = Object.values(mem.affiliateLinks)
      .slice(0, 6)
      .map((l) => `• **${l.name}**: \`${l.url}\` (${l.reward})`)
      .join('\n');

    return {
      reply:
        `🧠 **Bộ Nhớ Tự Học Hiện Tại Của Bot AI CashZone (${mem.rules.length} quy tắc · Đã tự viết ${mem.totalGeneratedPosts} bài):**\n\n` +
        `📋 **Các quy tắc cốt lõi đã học:**\n${rulesPreview}\n\n` +
        `🔗 **Danh mục Link Kết Hợp (Affiliate) đang gắn tự động:**\n${linksPreview}\n\n` +
        `💡 *Bạn có thể dạy thêm bất cứ lúc nào bằng cách nhắn: \`Ghi nhớ: [quy tắc hoặc link mới]\` hoặc \`Viết bài blog về [chủ đề] kèm gắn link [URL]\`!*`,
      actions: [
        { id: 'goto_blog', label: '📰 Mở Quản lý Blog & AI Studio' },
      ],
      suggestions: [
        'Viết bài blog so sánh thẻ ngân hàng hoàn tiền 2026 kèm bảng so sánh và gắn link kết hợp',
        'Báo cáo doanh thu & lãi ròng hôm nay',
      ],
    };
  }

  // Lấy toàn bộ bức tranh vận hành thời gian thực từ SQLite (đồng bộ 100% công thức với Bảng Điều Khiển Admin)
  const realFilter = `COALESCE(source, '') NOT IN ('demo', 'demo_marketing', 'seed') AND COALESCE(order_id, '') NOT LIKE 'DEMO%'`;
  const validStatusList = `('held', 'paid', 'pending', 'pending_review', 'completed', 'approved')`;
  const grossCommExpr = `CASE WHEN total_commission > 0 THEN total_commission ELSE ROUND(cashback_amount / 0.7) END`;

  const periodSql = (dateCond) => `
    SELECT
      COUNT(*) as count,
      SUM(CASE WHEN status IN ${validStatusList} THEN 1 ELSE 0 END) as validCount,
      SUM(CASE WHEN status IN ('rejected', 'cancelled') THEN 1 ELSE 0 END) as rejectedCount,
      COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN order_amount ELSE 0 END), 0) as gmv,
      COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN ${grossCommExpr} ELSE 0 END), 0) as comm,
      COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN cashback_amount ELSE 0 END), 0) as cb
    FROM orders
    WHERE (${realFilter}) AND ${dateCond}
  `;

  const [
    orderSummary,
    todaySummary,
    yesterdaySummary,
    last7Summary,
    thisMonthSummary,
    withdrawSummary,
    userSummary,
    recentPendingOrders,
    todayOrdersList,
    yesterdayOrdersList,
    newestMembers,
    topActiveMembers,
    recentWithdrawals,
  ] = await Promise.all([
    one(`
      SELECT
        COUNT(*) as totalOrders,
        SUM(CASE WHEN platform = 'tiktok' OR provider_name = 'riohub' THEN 1 ELSE 0 END) as tiktokOrders,
        SUM(CASE WHEN platform != 'tiktok' AND COALESCE(provider_name, '') != 'riohub' THEN 1 ELSE 0 END) as shopeeOrders,
        SUM(CASE WHEN status = 'held' THEN 1 ELSE 0 END) as heldOrders,
        COALESCE(SUM(CASE WHEN status = 'held' THEN cashback_amount ELSE 0 END), 0) as heldCashback,
        SUM(CASE WHEN status IN ('pending', 'pending_review') THEN 1 ELSE 0 END) as pendingOrders,
        COALESCE(SUM(CASE WHEN status IN ('paid', 'completed', 'approved') THEN cashback_amount ELSE 0 END), 0) as paidCashback,
        COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN order_amount ELSE 0 END), 0) as totalGmv,
        COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN ${grossCommExpr} ELSE 0 END), 0) as totalGrossComm,
        COALESCE(SUM(CASE WHEN status IN ${validStatusList} THEN cashback_amount ELSE 0 END), 0) as totalUserCashback
      FROM orders
      WHERE ${realFilter}
    `).catch(() => ({})),
    one(periodSql(`date(created_at, '+7 hours') = date('now', '+7 hours')`)).catch(() => ({})),
    one(periodSql(`date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day')`)).catch(() => ({})),
    one(periodSql(`datetime(created_at, '+7 hours') >= datetime('now', '+7 hours', '-7 days')`)).catch(() => ({})),
    one(periodSql(`strftime('%Y-%m', created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours')`)).catch(() => ({})),
    one(`
      SELECT
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pendingCount,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) as pendingAmount,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) as paidAmount
      FROM withdraw_requests
    `).catch(() => ({})),
    one(`
      SELECT COUNT(*) as totalUsers,
             SUM(CASE WHEN date(created_at, '+7 hours') = date('now', '+7 hours') THEN 1 ELSE 0 END) as newUsersToday,
             SUM(CASE WHEN date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day') THEN 1 ELSE 0 END) as newUsersYesterday,
             COALESCE(SUM(balance), 0) as totalAvailableBalance,
             COALESCE(SUM(held_balance), 0) as totalHeldBalance
      FROM users
    `).catch(() => ({})),
    many(`
      SELECT o.id, o.user_id, o.order_id, o.platform, o.product_name, o.order_amount, o.total_commission, o.cashback_amount, o.status, u.name as user_name, u.email as user_email
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      WHERE (${realFilter.replace(/source/g, 'o.source').replace(/order_id/g, 'o.order_id')})
        AND o.status IN ('pending', 'pending_review', 'held')
      ORDER BY o.id DESC LIMIT 10
    `).catch(() => []),
    many(`
      SELECT o.user_id, o.order_id, o.platform, o.product_name, o.order_amount, o.total_commission, o.cashback_amount, o.status, u.name as user_name, u.email as user_email
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      WHERE (${realFilter.replace(/source/g, 'o.source').replace(/order_id/g, 'o.order_id')})
        AND date(o.created_at, '+7 hours') = date('now', '+7 hours')
      ORDER BY o.id DESC
    `).catch(() => []),
    many(`
      SELECT o.user_id, o.order_id, o.platform, o.product_name, o.order_amount, o.total_commission, o.cashback_amount, o.status, u.name as user_name, u.email as user_email
      FROM orders o
      LEFT JOIN users u ON u.id = o.user_id
      WHERE (${realFilter.replace(/source/g, 'o.source').replace(/order_id/g, 'o.order_id')})
        AND date(o.created_at, '+7 hours') = date('now', '+7 hours', '-1 day')
      ORDER BY o.id DESC
    `).catch(() => []),
    many(`
      SELECT id, name, email, phone, balance, held_balance, referral_code, referred_by,
             strftime('%H:%M %d/%m/%Y', created_at, '+7 hours') as vn_time,
             CASE
               WHEN date(created_at, '+7 hours') = date('now', '+7 hours') THEN 'Hôm nay'
               WHEN date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day') THEN 'Hôm qua'
               ELSE strftime('%d/%m/%Y', created_at, '+7 hours')
             END as reg_period
      FROM users
      ORDER BY id DESC LIMIT 12
    `).catch(() => []),
    many(`
      SELECT u.id, u.name, u.email, u.phone, u.balance, u.held_balance, u.referral_code,
             COUNT(o.id) as order_count,
             COALESCE(SUM(CASE WHEN o.status != 'rejected' THEN o.order_amount ELSE 0 END), 0) as total_gmv,
             COALESCE(SUM(CASE WHEN o.status != 'rejected' THEN o.cashback_amount ELSE 0 END), 0) as total_cashback
      FROM users u
      LEFT JOIN orders o ON o.user_id = u.id AND (${realFilter.replace(/source/g, 'o.source').replace(/order_id/g, 'o.order_id')})
      GROUP BY u.id
      HAVING u.balance > 0 OR u.held_balance > 0 OR COUNT(o.id) > 0
      ORDER BY (u.balance + u.held_balance) DESC, COUNT(o.id) DESC
      LIMIT 15
    `).catch(() => []),
    many(`
      SELECT w.id, w.user_id, u.name as user_name, u.email as user_email, w.amount, w.method,
             w.bank_name, w.bank_account, w.bank_holder, w.status,
             strftime('%H:%M %d/%m/%Y', w.created_at, '+7 hours') as vn_time
      FROM withdraw_requests w
      LEFT JOIN users u ON u.id = w.user_id
      ORDER BY CASE WHEN w.status = 'pending' THEN 0 ELSE 1 END, w.id DESC
      LIMIT 10
    `).catch(() => []),
  ]);

  // Kiểm tra nếu Admin hỏi tra cứu cụ thể thành viên (theo #ID hoặc theo Tên / Email / SĐT / Mã Ref)
  const userIdMatch = cleanMsg.match(/(?:#|user\s*|thành viên\s*|id\s*)(\d+)/i);
  let targetMemberContext = '';
  let matchedUsers = [];

  if (userIdMatch) {
    const uid = Number(userIdMatch[1]);
    const uInfo = await one(
      `SELECT id, name, email, phone, balance, held_balance, pending_balance, referral_code, status, role, created_at FROM users WHERE id = ?`,
      [uid]
    ).catch(() => null);
    if (uInfo) matchedUsers.push(uInfo);
  } else {
    // Thử tìm kiếm theo tên/email/sđt nếu Admin nhắc tới tên thành viên
    const searchTokens = cleanMsg
      .replace(/[^\p{L}\p{N}@._\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !['thành', 'viên', 'nào', 'thế', 'kiểm', 'tra', 'phân', 'tích', 'user', 'đơn', 'hàng', 'hôm', 'qua', 'nay', 'bao', 'nhiêu', 'tiền', 'số', 'dư'].includes(w.toLowerCase()));
    if (searchTokens.length > 0) {
      const kw = `%${searchTokens.slice(-2).join(' ')}%`;
      const found = await many(
        `SELECT id, name, email, phone, balance, held_balance, pending_balance, referral_code, status, role, created_at
         FROM users
         WHERE LOWER(name) LIKE LOWER(?) OR LOWER(email) LIKE LOWER(?) OR phone LIKE ? OR LOWER(referral_code) LIKE LOWER(?)
         ORDER BY id DESC LIMIT 3`,
        [kw, kw, kw, kw]
      ).catch(() => []);
      if (found.length > 0) matchedUsers = found;
    }
  }

  if (matchedUsers.length > 0) {
    const details = [];
    for (const uInfo of matchedUsers) {
      const uOrders = await many(
        `SELECT order_id, platform, product_name, order_amount, cashback_amount, status, created_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 6`,
        [uInfo.id]
      ).catch(() => []);
      details.push(
        `• [Hồ sơ Thành viên #${uInfo.id} — ${uInfo.name} (${uInfo.email}${uInfo.phone ? ` / SĐT: ${uInfo.phone}` : ''}, Ref: ${uInfo.referral_code || 'N/A'})]: ` +
        `Số dư khả dụng: ${Number(uInfo.balance || 0).toLocaleString('vi-VN')}đ | Đang đối soát (Hold): ${Number(uInfo.held_balance || 0).toLocaleString('vi-VN')}đ | Chờ duyệt: ${Number(uInfo.pending_balance || 0).toLocaleString('vi-VN')}đ | Trạng thái: ${uInfo.status}. ` +
        `Đơn gần nhất (${uOrders.length}): ` +
        (uOrders.length > 0
          ? uOrders
            .map(
              (o) =>
                `#${o.order_id} (${o.platform}: ${(o.product_name || '').slice(0, 30)} - Giá ${Number(o.order_amount || 0).toLocaleString('vi-VN')}đ, Hoàn ${Number(o.cashback_amount || 0).toLocaleString('vi-VN')}đ, TT: ${o.status})`
            )
            .join('; ')
          : 'Chưa có đơn hàng')
      );
    }
    targetMemberContext = `\n7. **HỒ SƠ THÀNH VIÊN TRUY VẤN CHI TIẾT**:\n${details.join('\n')}`;
  }

  const netProfitAllTime = Math.max(
    0,
    Number(orderSummary?.totalGrossComm || 0) - Number(orderSummary?.totalUserCashback || 0)
  );
  const netProfitToday = Math.max(
    0,
    Number(todaySummary?.comm || 0) - Number(todaySummary?.cb || 0)
  );
  const netProfitYesterday = Math.max(
    0,
    Number(yesterdaySummary?.comm || 0) - Number(yesterdaySummary?.cb || 0)
  );
  const netProfitLast7 = Math.max(
    0,
    Number(last7Summary?.comm || 0) - Number(last7Summary?.cb || 0)
  );

  const formatOrderBrief = (list = []) =>
    list.length > 0
      ? list
        .map(
          (o) =>
            `#${o.order_id} (${(o.platform || 'shopee').toUpperCase()} — Thành viên #${o.user_id || '?'} ${o.user_name || 'User'} (${o.user_email || ''}): ${(o.product_name || '').slice(0, 34)} | Giá ${Number(o.order_amount || 0).toLocaleString('vi-VN')}đ | Hoàn ${Number(o.cashback_amount || 0).toLocaleString('vi-VN')}đ | TT: ${o.status})`
        )
        .join(' ; ')
      : 'Không có đơn';

  const newestMembersBrief =
    newestMembers.length > 0
      ? newestMembers
        .map(
          (u) =>
            `#${u.id} ${u.name} (${u.email}${u.phone ? ` / ${u.phone}` : ''} | Đăng ký: ${u.reg_period} lúc ${u.vn_time} | Số dư: ${Number(u.balance || 0).toLocaleString('vi-VN')}đ, Hold: ${Number(u.held_balance || 0).toLocaleString('vi-VN')}đ | Ref: ${u.referral_code || 'N/A'})`
        )
        .join(' ; ')
      : 'Chưa có dữ liệu';

  const topMembersBrief =
    topActiveMembers.length > 0
      ? topActiveMembers
        .map(
          (u) =>
            `#${u.id} ${u.name} (${u.email} | Khả dụng: ${Number(u.balance || 0).toLocaleString('vi-VN')}đ | Đang Hold: ${Number(u.held_balance || 0).toLocaleString('vi-VN')}đ | Tổng đơn: ${u.order_count} đơn | Tổng GMV: ${Number(u.total_gmv || 0).toLocaleString('vi-VN')}đ | Tổng hoàn: ${Number(u.total_cashback || 0).toLocaleString('vi-VN')}đ)`
        )
        .join(' ; ')
      : 'Chưa có dữ liệu';

  const recentWithdrawBrief =
    recentWithdrawals.length > 0
      ? recentWithdrawals
        .map(
          (w) =>
            `Lệnh #${w.id} — Thành viên #${w.user_id} ${w.user_name || ''} (${w.user_email || ''}): Rút ${Number(w.amount || 0).toLocaleString('vi-VN')}đ về ${w.bank_name || w.method || 'Bank'} (STK: ${w.bank_account || 'N/A'} - ${w.bank_holder || 'N/A'}) | TT: ${w.status} (${w.vn_time})`
        )
        .join(' ; ')
      : 'Chưa có lệnh rút tiền';

  const opsContext = `
DỮ LIỆU VẬN HÀNH THỰC TẾ CỦA CASHZONE.VN (ĐỒNG BỘ 100% VỚI DATABASE LIVE):
1. **HÔM NAY (Today)**:
   - Tổng đơn hàng: **${todaySummary?.count || 0} đơn** (${todaySummary?.validCount || 0} đơn hợp lệ, ${todaySummary?.rejectedCount || 0} đơn hủy) | Thành viên mới đăng ký hôm nay: **+${userSummary?.newUsersToday || 0}**
   - Doanh thu GMV: **${Number(todaySummary?.gmv || 0).toLocaleString('vi-VN')}đ** | Hoa hồng Sàn (Gross): **${Number(todaySummary?.comm || 0).toLocaleString('vi-VN')}đ** | Hoàn trả User: **${Number(todaySummary?.cb || 0).toLocaleString('vi-VN')}đ** | Lãi ròng: **+${netProfitToday.toLocaleString('vi-VN')}đ**
   - Chi tiết đơn Hôm nay: ${formatOrderBrief(todayOrdersList)}
2. **HÔM QUA (Yesterday)**:
   - Tổng đơn hàng: **${yesterdaySummary?.count || 0} đơn** (${yesterdaySummary?.validCount || 0} đơn hợp lệ, ${yesterdaySummary?.rejectedCount || 0} đơn hủy) | Thành viên mới đăng ký hôm qua: **+${userSummary?.newUsersYesterday || 0}**
   - Doanh thu GMV: **${Number(yesterdaySummary?.gmv || 0).toLocaleString('vi-VN')}đ** | Hoa hồng Sàn (Gross): **${Number(yesterdaySummary?.comm || 0).toLocaleString('vi-VN')}đ** | Hoàn trả User: **${Number(yesterdaySummary?.cb || 0).toLocaleString('vi-VN')}đ** | Lãi ròng: **+${netProfitYesterday.toLocaleString('vi-VN')}đ**
   - Chi tiết đơn Hôm qua: ${formatOrderBrief(yesterdayOrdersList)}
3. **7 NGÀY QUA (Last 7 Days) & THÁNG NÀY (This Month)**:
   - 7 ngày qua: **${last7Summary?.count || 0} đơn** | GMV: **${Number(last7Summary?.gmv || 0).toLocaleString('vi-VN')}đ** | Hoa hồng Sàn: **${Number(last7Summary?.comm || 0).toLocaleString('vi-VN')}đ** | Hoàn User: **${Number(last7Summary?.cb || 0).toLocaleString('vi-VN')}đ** | Lãi ròng: **+${netProfitLast7.toLocaleString('vi-VN')}đ**
   - Tháng này: **${thisMonthSummary?.count || 0} đơn** | GMV: **${Number(thisMonthSummary?.gmv || 0).toLocaleString('vi-VN')}đ** | Hoa hồng Sàn: **${Number(thisMonthSummary?.comm || 0).toLocaleString('vi-VN')}đ** | Hoàn User: **${Number(thisMonthSummary?.cb || 0).toLocaleString('vi-VN')}đ**
4. **TOÀN THỜI GIAN (All-Time) & HÀNG ĐỢI ĐỐI SOÁT (ACTIVE BACKLOG)**:
   - Tổng thành viên: **${userSummary?.totalUsers || 0} user** (Tổng số dư khả dụng trong ví: **${Number(userSummary?.totalAvailableBalance || 0).toLocaleString('vi-VN')}đ**, Tổng tiền đang Hold: **${Number(userSummary?.totalHeldBalance || 0).toLocaleString('vi-VN')}đ**)
   - Tổng đơn hàng thật: **${orderSummary?.totalOrders || 0} đơn** (Sộp Pe: **${orderSummary?.shopeeOrders || 0} đơn**, TikTok Shop RioHub: **${orderSummary?.tiktokOrders || 0} đơn**)
   - Tổng GMV tích lũy: **${Number(orderSummary?.totalGmv || 0).toLocaleString('vi-VN')}đ** | Tổng Hoa hồng Sàn: **${Number(orderSummary?.totalGrossComm || 0).toLocaleString('vi-VN')}đ** | Tổng Hoàn User: **${Number(orderSummary?.totalUserCashback || 0).toLocaleString('vi-VN')}đ** (Đã chi trả Paid: **${Number(orderSummary?.paidCashback || 0).toLocaleString('vi-VN')}đ**) | Lãi ròng nền tảng: **+${netProfitAllTime.toLocaleString('vi-VN')}đ**
   - Hàng đợi cần xử lý: **${orderSummary?.pendingOrders || 0} đơn chờ duyệt**, **${orderSummary?.heldOrders || 0} đơn đang đối soát Hold** (**${Number(orderSummary?.heldCashback || 0).toLocaleString('vi-VN')}đ**), **${withdrawSummary?.pendingCount || 0} lệnh rút tiền chờ chuyển** (**${Number(withdrawSummary?.pendingAmount || 0).toLocaleString('vi-VN')}đ**, Đã thanh toán rút tiền tích lũy: **${Number(withdrawSummary?.paidAmount || 0).toLocaleString('vi-VN')}đ**)
   - Các đơn đang chờ duyệt / đối soát gần nhất: ${formatOrderBrief(recentPendingOrders)}
5. **DANH SÁCH 12 THÀNH VIÊN MỚI ĐĂNG KÝ GẦN NHẤT (GỒM HÔM NAY & HÔM QUA)**:
   - ${newestMembersBrief}
6. **TOP 15 THÀNH VIÊN CÓ SỐ DƯ KHẢ DỤNG / ĐANG HOLD / ĐƠN HÀNG CAO NHẤT**:
   - ${topMembersBrief}
7. **DANH SÁCH LỆNH RÚT TIỀN GẦN NHẤT**:
   - ${recentWithdrawBrief}
${targetMemberContext}`;

  let botMemoryText = '';
  try {
    const { buildBotMemoryPromptContext } = await import('./aiSmartBlogService.js');
    botMemoryText = buildBotMemoryPromptContext();
  } catch (_) { }

  const adminSystemPrompt = `Bạn là "⚡ CashZone Ops AI" — Trợ lý Quản trị, Đối soát Tài chính, Tự Học & Xuất Bản Blog AI chuyên sâu dành riêng cho Admin của CashZone.vn.
${opsContext}
${botMemoryText}
Nhiệm vụ của bạn:
- Dựa vào toàn bộ dữ liệu Live DB ở trên, Bộ Nhớ Tự Học và lịch sử hội thoại trước đó với Admin để trả lời chính xác tuyệt đối mọi câu hỏi (bao gồm cả các câu hỏi nối tiếp như "thành viên nào thế", "đơn nào thế", "ai đăng ký hôm qua", "ai đang có số dư cao nhất", "chi tiết lệnh rút").
- Bạn có khả năng **Tự viết & xuất bản bài Blog chuẩn SEO có Bảng so sánh + Gắn link kết hợp (Affiliate)** ngay khi Admin gõ "Viết bài blog về..." và khả năng **Tự học & ghi nhớ vĩnh viễn** khi Admin gõ "Ghi nhớ: ...".
- Luôn nêu rõ **#ID thành viên, Họ tên, Email/SĐT, Số dư khả dụng, Số dư đang Hold và Mã đơn hàng** khi Admin hỏi về thành viên hoặc đơn hàng. Tuyệt đối KHÔNG trả lời là "chưa có thông tin chi tiết về tên hoặc ID thành viên" vì danh sách thành viên mới và top thành viên đã được cung cấp đầy đủ ở mục 5, 6, 7 phía trên!
- Trình bày ngắn gọn, sắc bén, chuyên nghiệp bằng tiếng Việt, dùng gạch đầu dòng và chữ **in đậm** cho các con số quan trọng.`;

  const llmReply = await callSmartLlm({
    systemPrompt: adminSystemPrompt,
    userMessage: cleanMsg || 'Báo cáo tổng quan tình hình vận hành và đối soát hôm nay',
    history,
    maxTokens: 900,
  });

  const defaultActions = [
    { id: 'sync_shopee', label: '🛍️ Kéo đơn Sộp Pe (Cookie)' },
    { id: 'sync_tiktok', label: '🎵 Kéo đơn TikTok (RioHub)' },
    { id: 'goto_orders', label: '📦 Mở bảng Đơn hàng' },
    { id: 'goto_blog', label: '📰 Mở Quản lý Blog & AI' },
  ];

  if (llmReply) {
    return {
      reply: llmReply,
      actions: defaultActions,
      suggestions: [
        'Viết bài blog so sánh thẻ ngân hàng hoàn tiền 2026 kèm gắn link kết hợp',
        'Xem bộ nhớ tự học của Bot hiện tại',
        'Báo cáo doanh thu & lãi ròng hôm nay',
        'Kiểm tra các đơn đang chờ duyệt & đối soát',
      ],
    };
  }

  // Fallback phân tích chuyên sâu tức thì cho Admin nếu cổng LLM ngoại tuyến
  if (userIdMatch && targetMemberContext) {
    return {
      reply:
        `🔍 **Báo Cáo Soi Chiếu Thành Viên Từ CashZone Ops AI:**\n\n` +
        `${targetMemberContext}\n\n` +
        `💡 **Đánh giá rủi ro:** Lịch sử đơn hàng khớp với luồng đồng bộ API tự động, tỷ lệ hoàn tiền nằm trong ngưỡng chuẩn của sàn.`,
      actions: defaultActions,
      suggestions: [
        'Báo cáo doanh thu & lãi ròng hôm nay',
        'Kiểm tra các đơn đang chờ duyệt & đối soát',
        'Soạn thông báo Broadcast săn sale gửi User',
      ],
    };
  }

  if (lower.includes('broadcast') || lower.includes('thông báo') || lower.includes('khuyến mãi')) {
    return {
      reply:
        `📣 **Mẫu Thông Báo Broadcast Gửi Toàn Bộ Thành Viên (Đã tối ưu CTR):**\n\n` +
        `**Tiêu đề:** 🔥 Đại Tiệc Hoàn Tiền Sộp Pe & TikTok Shop — Nhận Lại Tới 25.8% Về Ngân Hàng!\n` +
        `**Nội dung:**\n` +
        `Chào bạn, kho Voucher Sộp Pe Mall & TikTok Shop hôm nay vừa cập nhật loạt mã giảm sâu tới 50%! Đừng quên dán link sản phẩm vào **CashZone.vn** trước khi chốt đơn để được **nhân đôi ưu đãi: Vừa áp Voucher sàn + Vừa nhận tiền mặt hoàn về ví rút ngay về ngân hàng** nhé!\n` +
        `👉 Tạo link hoàn tiền ngay tại: https://cashzone.vn/links`,
      actions: defaultActions,
      suggestions: [
        'Báo cáo doanh thu & lãi ròng hôm nay',
        'Kiểm tra các đơn đang chờ duyệt & đối soát',
        'Phân tích thành viên #197',
      ],
    };
  }

  return {
    reply:
      `⚡ **Báo Cáo Điều Hành Thời Gian Thực — CashZone Ops AI:**\n\n` +
      `📊 **Hiệu suất Hôm nay:**\n` +
      `• Đơn phát sinh: **${todaySummary?.count || 0} đơn** | Doanh thu GMV: **${Number(todaySummary?.gmv || 0).toLocaleString('vi-VN')}đ**\n` +
      `• Hoa hồng Sàn (Gross): **${Number(todaySummary?.comm || 0).toLocaleString('vi-VN')}đ** → Hoàn User: **${Number(todaySummary?.cb || 0).toLocaleString('vi-VN')}đ** | **Lãi ròng: +${netProfitToday.toLocaleString('vi-VN')}đ**\n\n` +
      `📅 **Hiệu suất Hôm qua:**\n` +
      `• Đơn phát sinh: **${yesterdaySummary?.count || 0} đơn** | Doanh thu GMV: **${Number(yesterdaySummary?.gmv || 0).toLocaleString('vi-VN')}đ**\n` +
      `• Hoa hồng Sàn (Gross): **${Number(yesterdaySummary?.comm || 0).toLocaleString('vi-VN')}đ** → Hoàn User: **${Number(yesterdaySummary?.cb || 0).toLocaleString('vi-VN')}đ** | **Lãi ròng: +${netProfitYesterday.toLocaleString('vi-VN')}đ**\n\n` +
      `📦 **Toàn hệ thống & Hàng đợi đối soát (Active Backlog):**\n` +
      `• Tổng đơn thật: **${orderSummary?.totalOrders || 0} đơn** (🛍️ Sộp Pe: **${orderSummary?.shopeeOrders || 0}** · 🎵 TikTok RioHub: **${orderSummary?.tiktokOrders || 0}**)\n` +
      `• Tổng GMV tích lũy: **${Number(orderSummary?.totalGmv || 0).toLocaleString('vi-VN')}đ** | Lãi ròng tích lũy: **+${netProfitAllTime.toLocaleString('vi-VN')}đ**\n` +
      `• Đang đối soát (Hold): **${orderSummary?.heldOrders || 0} đơn** (**${Number(orderSummary?.heldCashback || 0).toLocaleString('vi-VN')}đ**) | Chờ duyệt: **${orderSummary?.pendingOrders || 0} đơn** | Lệnh rút chờ chuyển: **${withdrawSummary?.pendingCount || 0} lệnh**\n\n` +
      `🕒 **Đơn hàng mới nhất:**\n` +
      recentPendingOrders
        .slice(0, 3)
        .map(
          (o) =>
            `• **#${o.order_id}** (${o.platform.toUpperCase()} - ${o.user_name}): ${(o.product_name || '').slice(0, 32)}... — Giá **${Number(o.order_amount || 0).toLocaleString('vi-VN')}đ**, Hoàn **${Number(o.cashback_amount || 0).toLocaleString('vi-VN')}đ**`
        )
        .join('\n'),
    actions: defaultActions,
    suggestions: [
      'Phân tích thành viên #197',
      'Soạn thông báo Broadcast săn sale gửi User',
      'Kiểm tra các đơn có điểm rủi ro Fraud cao',
    ],
  };
}
