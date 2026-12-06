import { one, many, run, getSetting, setSetting, isPostgres } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';
import {
  fetchAndSaveContextualCover,
  injectContextualInlineImages,
} from './contextualImageService.js';
import { slugify, detectCategory } from './autoblogBridge.js';

const MEMORY_SETTING_KEY = 'ai_bot_learned_memory_v1';

const DEFAULT_AFFILIATE_LINKS = {
  mbbank: {
    name: 'MBBank (App MBBank eKYC)',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=mbbank',
    reward: 'Nhận ngay 30.000đ – 50.000đ tiền mặt + Tài khoản số đẹp miễn phí',
    highlight: 'Miễn phí chọn số tài khoản tứ quý/sảnh tiến, chuyển khoản 0đ trọn đời',
  },
  vpbank: {
    name: 'VPBank StepUp / VPBank Sộp Pe Platinum',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=vpbank',
    reward: 'Hoàn tiền đến 6% – 10% mua sắm Sộp Pe, TikTok Shop & Ẩm thực',
    highlight: 'Tặng kèm mã Freeship & Voucher Sộp Pe độc quyền mỗi tháng',
  },
  vib: {
    name: 'VIB Cash Back / VIB Online Plus 2in1',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=vib',
    reward: 'Hoàn tiền đến 10% chi tiêu danh mục tự chọn (Tối đa 24 triệu/năm)',
    highlight: 'Duyệt 100% online trong 15 phút, tích hợp thẻ tín dụng & thẻ thanh toán',
  },
  tpbank_evo: {
    name: 'TPBank EVO (Duyệt Online 100%)',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=tpbank_evo',
    reward: 'Hoàn tiền đến 10% mọi giao dịch Online (Sộp Pe, TikTok, Lazada, Traveloka)',
    highlight: 'Mở thẻ bằng CCCD gắn chip không cần chứng minh thu nhập phức tạp',
  },
  cake: {
    name: 'Cake by VPBank (Thẻ Tín Dụng Cake Freedom / Be)',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=cake',
    reward: 'Hoàn tiền đến 20% sàn TMĐT, đặt xe Be, ẩm thực (Tối đa 1 triệu/tháng)',
    highlight: 'Phê duyệt tự động trong 2 phút, có thẻ ảo dùng thanh toán ngay lập tức',
  },
  techcombank: {
    name: 'Techcombank Everyday / Sinh Lời Tự Động',
    url: 'https://cashzone.vn/?utm_source=blog_bank_compare&partner=techcombank',
    reward: 'Sinh lời tự động mỗi ngày trên số dư + Hoàn tiền 1% – 2% không giới hạn',
    highlight: 'Hệ sinh thái Techcombank Rewards đổi voucher ăn uống, mua sắm cực mạnh',
  },
  shopee: {
    name: 'Săn Sale & Hoàn Tiền Sộp Pe qua CashZone',
    url: 'https://shopee.vn/',
    reward: 'Hoàn tiền tự động đến 25.8% + Áp chồng Voucher Sộp Pe',
    highlight: 'Dán link sản phẩm tại CashZone.vn trước khi chốt đơn',
  },
  tiktok: {
    name: 'Mua Sắm TikTok Shop Hoàn Tiền CashZone',
    url: 'https://cashzone.vn/?utm_source=blog_tiktok_cta',
    reward: 'Hoàn tiền đơn TikTok Shop tự động về ví rút từ 20.000đ',
    highlight: 'Hỗ trợ cả đơn gắn giỏ hàng Livestream & Video',
  },
};

const DEFAULT_LEARNED_RULES = [
  {
    id: 'rule_bank_compare_standard',
    topic: 'Thẻ Ngân Hàng & Tài Chính',
    instruction:
      'Khi viết bài về thẻ ngân hàng hoặc thẻ tín dụng hoàn tiền (Cashback), bắt buộc phải có Bảng So Sánh HTML chi tiết (Ngân hàng, Loại thẻ, Tỷ lệ hoàn tiền, Điều kiện mở thẻ, Ưu đãi mở mới, Link đăng ký) và hướng dẫn kết hợp thanh toán thẻ hoàn tiền + dán link CashZone để nhân đôi hoàn tiền (Double Cashback).',
    createdAt: '2026-11-10T08:00:00.000Z',
  },
  {
    id: 'rule_image_relevance',
    topic: 'Hình Ảnh & Thẩm Mỹ Bài Viết',
    instruction:
      'Ảnh bìa và ảnh minh họa trong bài viết bắt buộc phải đúng 100% chủ đề (Tài chính/Ngân hàng dùng ảnh thẻ tín dụng, tiền tệ, ngân hàng số; Vàng/Dầu dùng ảnh vàng miếng SJC/thị trường tài chính; Săn sale dùng ảnh TMĐT). Tuyệt đối không dùng ảnh meme, hoạt hình hay tin lá cải.',
    createdAt: '2026-11-10T08:00:00.000Z',
  },
  {
    id: 'rule_affiliate_cta_injection',
    topic: 'Gắn Link Kết Hợp (Affiliate CTA)',
    instruction:
      'Mọi bài viết so sánh hoặc review phải tự động gắn hộp nút bấm CTA (Mở thẻ / Săn deal / Dán link hoàn tiền) nổi bật ngay dưới bảng so sánh và cuối mỗi mục đánh giá để tối ưu tỷ lệ chuyển đổi (CTR).',
    createdAt: '2026-11-10T08:00:00.000Z',
  },
];

/**
 * Đọc bộ nhớ tự học của Bot từ bảng settings
 */
export function getBotLearnedMemory() {
  try {
    const raw = getSetting(MEMORY_SETTING_KEY, '');
    if (!raw) {
      return {
        rules: [...DEFAULT_LEARNED_RULES],
        affiliateLinks: { ...DEFAULT_AFFILIATE_LINKS },
        totalGeneratedPosts: 0,
        updatedAt: new Date().toISOString(),
      };
    }
    const parsed = JSON.parse(raw);
    return {
      rules: Array.isArray(parsed.rules) && parsed.rules.length > 0 ? parsed.rules : [...DEFAULT_LEARNED_RULES],
      affiliateLinks: { ...DEFAULT_AFFILIATE_LINKS, ...(parsed.affiliateLinks || {}) },
      totalGeneratedPosts: Number(parsed.totalGeneratedPosts || 0),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch (_) {
    return {
      rules: [...DEFAULT_LEARNED_RULES],
      affiliateLinks: { ...DEFAULT_AFFILIATE_LINKS },
      totalGeneratedPosts: 0,
      updatedAt: new Date().toISOString(),
    };
  }
}

/**
 * Lưu lại kiến thức / quy tắc / link affiliate mới mà Admin vừa dạy cho Bot
 */
export async function teachBotMemory({
  instruction = '',
  topic = 'Kiến thức Admin dạy',
  affiliateKey = '',
  affiliateName = '',
  affiliateUrl = '',
  affiliateReward = '',
} = {}) {
  const mem = getBotLearnedMemory();
  const cleanInst = String(instruction || '').trim();

  // Tự động trích xuất link nếu trong câu lệnh có chứa URL
  const urlMatches = cleanInst.match(/https?:\/\/[^\s"'<>]+/gi) || [];
  let learnedLinkInfo = null;

  if (affiliateUrl || urlMatches.length > 0) {
    const targetUrl = (affiliateUrl || urlMatches[0]).trim();
    const lowerText = `${cleanInst} ${affiliateKey} ${affiliateName}`.toLowerCase();
    let key = affiliateKey.trim().toLowerCase();
    if (!key) {
      if (lowerText.includes('mbbank') || lowerText.includes('mb bank')) key = 'mbbank';
      else if (lowerText.includes('vpbank')) key = 'vpbank';
      else if (lowerText.includes('vib')) key = 'vib';
      else if (lowerText.includes('tpbank') || lowerText.includes('evo')) key = 'tpbank_evo';
      else if (lowerText.includes('cake')) key = 'cake';
      else if (lowerText.includes('techcombank') || lowerText.includes('tcb')) key = 'techcombank';
      else if (lowerText.includes('shopee')) key = 'shopee';
      else if (lowerText.includes('tiktok')) key = 'tiktok';
      else key = `custom_${Date.now().toString(36)}`;
    }

    const existing = mem.affiliateLinks[key] || {};
    mem.affiliateLinks[key] = {
      name: affiliateName || existing.name || `Chiến dịch ${key.toUpperCase()}`,
      url: targetUrl,
      reward: affiliateReward || existing.reward || 'Nhận ưu đãi & tiền thưởng độc quyền qua link liên kết',
      highlight: cleanInst.replace(targetUrl, '').trim().slice(0, 140) || existing.highlight || 'Link đối tác chính thức',
    };
    learnedLinkInfo = { key, ...mem.affiliateLinks[key] };
  }

  let addedRule = null;
  if (cleanInst && cleanInst.length >= 5) {
    addedRule = {
      id: `rule_${Date.now()}`,
      topic: topic || 'Huấn luyện từ Admin',
      instruction: cleanInst,
      createdAt: new Date().toISOString(),
    };
    // Không thêm trùng lặp y hệt
    const isDup = mem.rules.some(
      (r) => r.instruction.toLowerCase() === cleanInst.toLowerCase()
    );
    if (!isDup) {
      mem.rules.unshift(addedRule);
      mem.rules = mem.rules.slice(0, 50);
    }
  }

  mem.updatedAt = new Date().toISOString();
  await setSetting(MEMORY_SETTING_KEY, JSON.stringify(mem));

  return {
    ok: true,
    addedRule,
    learnedLinkInfo,
    totalRules: mem.rules.length,
    totalLinks: Object.keys(mem.affiliateLinks).length,
    memory: mem,
  };
}

/**
 * Xóa 1 quy tắc trong bộ nhớ Bot
 */
export async function deleteBotMemoryRule(ruleId) {
  const mem = getBotLearnedMemory();
  mem.rules = mem.rules.filter((r) => r.id !== ruleId);
  mem.updatedAt = new Date().toISOString();
  await setSetting(MEMORY_SETTING_KEY, JSON.stringify(mem));
  return { ok: true, memory: mem };
}

/**
 * Tạo chuỗi ngữ cảnh Bộ Nhớ Tự Học để tiêm vào System Prompt của AI
 */
export function buildBotMemoryPromptContext() {
  const mem = getBotLearnedMemory();
  const rulesText = mem.rules
    .slice(0, 15)
    .map((r, idx) => `${idx + 1}. [${r.topic}]: ${r.instruction}`)
    .join('\n');

  const linksText = Object.entries(mem.affiliateLinks)
    .map(
      ([k, v]) =>
        `- ${v.name} (${k}): Link=${v.url} | Ưu đãi=${v.reward}`
    )
    .join('\n');

  return `\n[BỘ NHỚ TỰ HỌC & QUY TẮC DO ADMIN HUẤN LUYỆN (${mem.rules.length} quy tắc)]:\n${rulesText}\n\n[DANH MỤC LINK AFFILIATE / MỞ THẺ ĐÃ HỌC]:\n${linksText}\n`;
}

/**
 * Xây dựng bài viết Flagship chuẩn SEO về So Sánh Thẻ Ngân Hàng & Thẻ Hoàn Tiền (Cashback)
 * có tích hợp Bảng So Sánh 6 Ngân Hàng + Link Kết Hợp (Affiliate Links) + Mẹo Double Cashback
 */
function buildBankCardComparisonArticle({
  customTitle = '',
  customLinks = [],
  affiliateLinksMap = DEFAULT_AFFILIATE_LINKS,
  extraAdminNote = '',
} = {}) {
  const firstCustomUrl = customLinks[0] || '';
  const getLink = (key, idx = 0) => {
    if (customLinks[idx]) return customLinks[idx];
    if (firstCustomUrl && key === 'mbbank') return firstCustomUrl;
    return affiliateLinksMap[key]?.url || DEFAULT_AFFILIATE_LINKS[key]?.url || 'https://cashzone.vn/?utm_source=blog_bank_card';
  };

  const mbLink = getLink('mbbank', 0);
  const vibLink = getLink('vib', 1);
  const vpbLink = getLink('vpbank', 2);
  const evoLink = getLink('tpbank_evo', 3);
  const cakeLink = getLink('cake', 4);
  const tcbLink = getLink('techcombank', 5);

  const title =
    customTitle && customTitle.length > 22
      ? customTitle
      : 'Top 6 Thẻ Ngân Hàng & Thẻ Tín Dụng Hoàn Tiền (Cashback) Đáng Mở Nhất 2026: Bảng So Sánh & Link Mở Thẻ Nhận Thưởng';

  const excerpt =
    'Bảng so sánh chi tiết 6 dòng thẻ ngân hàng và thẻ tín dụng hoàn tiền (Cashback) tốt nhất 2026: MBBank, VIB Cash Back, VPBank StepUp, TPBank EVO, Cake by VPBank và Techcombank. Hướng dẫn mở thẻ eKYC online nhận thưởng tiền mặt và bí quyết nhân đôi hoàn tiền (Double Cashback) lên tới 35% khi kết hợp cùng CashZone.vn.';

  const content = `
<p><strong>Thẻ ngân hàng và thẻ tín dụng hoàn tiền (Cashback)</strong> đang trở thành "vũ khí tài chính" không thể thiếu của người tiêu dùng thông minh trong năm 2026. Thay vì thanh toán bằng tiền mặt hay chuyển khoản thông thường không nhận lại được gì, việc chọn đúng một chiếc thẻ hoàn tiền phù hợp kết hợp cùng nền tảng hoàn tiền <strong>CashZone.vn</strong> giúp bạn <strong>tiết kiệm từ 5.000.000đ đến hơn 24.000.000đ mỗi năm</strong> từ chính những khoản chi tiêu cố định hàng ngày như mua sắm Sộp Pe, TikTok Shop, siêu thị, ăn uống và thanh toán hóa đơn.</p>

<p>Trong bài viết chuyên sâu này, đội ngũ chuyên gia tài chính tiêu dùng của <strong>CashZone</strong> sẽ đặt lên bàn cân <strong>Top 6 thẻ ngân hàng &amp; thẻ tín dụng hoàn tiền tốt nhất hiện nay</strong>, phân tích rõ ưu nhược điểm, điều kiện phê duyệt online (eKYC) và gửi tặng bạn <strong>link đăng ký mở thẻ chính thức nhận tiền thưởng mở mới</strong>.</p>

<div style="background:linear-gradient(135deg,#ecfdf5 0%,#f0fdfa 100%);border:1px solid #6ee7b7;border-radius:18px;padding:18px 22px;margin:22px 0;">
  <div style="font-weight:900;color:#065f46;font-size:15px;margin-bottom:8px;">📌 Tóm Tắt Nhanh Cho Người Bận Rộn (Quick Verdict 2026):</div>
  <ul style="margin:0;padding-left:20px;color:#064e3b;font-size:14px;line-height:1.7;">
    <li>🥇 <strong>Dễ mở nhất &amp; Tặng tiền tươi ngay khi eKYC:</strong> <a href="${mbLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">MBBank (Tặng 30K–50K + Chọn số đẹp 0đ)</a> &amp; <a href="${cakeLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">Cake by VPBank (Hoàn 20% TMĐT, duyệt 2 phút)</a>.</li>
    <li>🛍️ <strong>Đỉnh nhất cho tín đồ Săn Sale Sộp Pe / TikTok Shop:</strong> <a href="${evoLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">TPBank EVO (Hoàn 10% Online)</a> và <a href="${vpbLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">VPBank StepUp / Sộp Pe Platinum</a>.</li>
    <li>💎 <strong>Hoàn tiền tổng lực cao nhất cho chi tiêu gia đình:</strong> <a href="${vibLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">VIB Cash Back (Hoàn tới 10% – Tối đa 24 triệu/năm)</a>.</li>
    <li>📈 <strong>Tối ưu dòng tiền nhàn rỗi &amp; chuyển khoản:</strong> <a href="${tcbLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">Techcombank Everyday (Sinh lời tự động + Hoàn tiền không giới hạn)</a>.</li>
  </ul>
</div>

<h2>1. Bảng So Sánh 6 Thẻ Ngân Hàng &amp; Thẻ Tín Dụng Hoàn Tiền Tốt Nhất 2026</h2>
<p>Để giúp bạn dễ dàng đối chiếu và chọn ngay dòng thẻ phù hợp nhất với thói quen chi tiêu cá nhân, dưới đây là bảng tổng hợp tỷ lệ hoàn tiền, điều kiện mở thẻ và link nhận ưu đãi độc quyền:</p>

<div style="overflow-x:auto;margin:22px 0;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 4px 16px rgba(15,23,42,0.05);">
  <table style="width:100%;border-collapse:collapse;font-size:13.5px;text-align:left;min-width:680px;">
    <thead>
      <tr style="background:#064e3b;color:#ffffff;">
        <th style="padding:13px 14px;font-weight:800;">Ngân Hàng &amp; Dòng Thẻ</th>
        <th style="padding:13px 14px;font-weight:800;">Tỷ Lệ Hoàn Tiền (Cashback)</th>
        <th style="padding:13px 14px;font-weight:800;">Điều Kiện Mở Thẻ</th>
        <th style="padding:13px 14px;font-weight:800;">Ưu Đãi Mở Mới Nổi Bật</th>
        <th style="padding:13px 14px;font-weight:800;text-align:center;">Link Đăng Ký</th>
      </tr>
    </thead>
    <tbody>
      <tr style="border-bottom:1px solid #e2e8f0;background:#ffffff;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">🏦 MBBank<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">Tài khoản số đẹp &amp; Thẻ Hi Collection</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn tới 10% – 15% tại đối tác mua sắm trên App MBBank</td>
        <td style="padding:12px 14px;">Chỉ cần CCCD gắn chip (eKYC 3 phút trên điện thoại)</td>
        <td style="padding:12px 14px;">🎁 Tặng <strong>30.000đ – 50.000đ</strong> tiền mặt + Chọn số tài khoản tứ quý 0đ</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${mbLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#10b981;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Mở Thẻ Ngay</a>
        </td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#f8fafc;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">💳 TPBank EVO<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">Thẻ Tín Dụng Quốc Tế Visa</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn <strong>10%</strong> giao dịch Online (Sộp Pe, TikTok, Lazada)</td>
        <td style="padding:12px 14px;">Duyệt tự động 100% Online trong 15 phút, không cần sao kê lương</td>
        <td style="padding:12px 14px;">🔥 Miễn phí thường niên năm đầu + Hoàn tiền tới 6.000.000đ/năm</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${evoLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#0284c7;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Mở Thẻ EVO</a>
        </td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#ffffff;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">🍰 Cake by VPBank<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">Thẻ Tín Dụng Cake Freedom / Be</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn <strong>20%</strong> Sộp Pe, TikTok Shop, đặt xe Be, ẩm thực</td>
        <td style="padding:12px 14px;">Chỉ cần CCCD, phê duyệt AI trong 2 phút có thẻ ảo dùng ngay</td>
        <td style="padding:12px 14px;">🎁 Hoàn tối đa <strong>1.000.000đ/tháng</strong> + Tặng gói voucher Be/Shopee</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${cakeLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#db2777;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Đăng Ký Cake</a>
        </td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#f8fafc;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">💎 VIB Cash Back<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">Thẻ Tín Dụng Hoàn Tiền Cao Cấp</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn tới <strong>10%</strong> nhóm danh mục đăng ký (Ẩm thực, Giải trí, Y tế)</td>
        <td style="padding:12px 14px;">Đăng ký trực tuyến, hỗ trợ xét duyệt qua lịch sử tín dụng/VNeID</td>
        <td style="padding:12px 14px;">🏆 Hoàn tối đa <strong>24.000.000đ/năm</strong> + Hoàn 100% phí thường niên</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${vibLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#2563eb;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Mở Thẻ VIB</a>
        </td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#ffffff;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">🛍️ VPBank StepUp<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">&amp; VPBank Sộp Pe Platinum</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn <strong>6% – 10%</strong> mua sắm Online, Sộp Pe, ăn uống, siêu thị</td>
        <td style="padding:12px 14px;">Mở thẻ online 100%, thủ tục đơn giản</td>
        <td style="padding:12px 14px;">🎟️ Tặng 4 mã Freeship + Voucher hoàn xu Sộp Pe hàng tháng</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${vpbLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#059669;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Mở VPBank</a>
        </td>
      </tr>
      <tr style="background:#f8fafc;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">📈 Techcombank<br/><span style="font-size:11.5px;color:#64748b;font-weight:500;">Everyday &amp; Sinh Lời Tự Động</span></td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Hoàn <strong>1% – 2%</strong> không giới hạn + Lãi suất sinh lời tự động mỗi ngày</td>
        <td style="padding:12px 14px;">Định danh eKYC nhanh gọn trên App Techcombank Mobile</td>
        <td style="padding:12px 14px;">💰 Tiền để trong tài khoản tự động sinh lời cao hơn lãi không kỳ hạn</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="${tcbLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#dc2626;color:#fff;font-weight:800;padding:7px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">⚡ Mở Techcombank</a>
        </td>
      </tr>
    </tbody>
  </table>
</div>

<h2>2. Đánh Giá Chi Tiết Từng Thẻ Ngân Hàng: Đâu Là Lựa Chọn Tối Ưu Cho Bạn?</h2>
<p>Mỗi ngân hàng đều thiết kế cấu trúc hoàn tiền (MCC - Merchant Category Code) nhắm vào một tệp khách hàng riêng biệt. Dưới đây là phân tích thực chiến giúp bạn chọn đúng thẻ ngay từ lần đầu:</p>

<h3>2.1. MBBank &amp; Thẻ Đa Năng Hi Collection – Quốc Dân Cho Mọi Người Dùng</h3>
<p>Nếu bạn cần một tài khoản ngân hàng <strong>miễn phí toàn bộ phí chuyển khoản, tặng tài khoản số đẹp (trùng số điện thoại hoặc tứ quý)</strong> và nhận ngay tiền thưởng chào mừng từ 30.000đ – 50.000đ khi định danh eKYC thành công, <strong>MBBank</strong> là lựa chọn số 1. Đặc biệt, dòng thẻ <strong>MB Hi Collection</strong> tích hợp 2 trong 1 (vừa là thẻ ATM nội địa, vừa là thẻ tín dụng quốc tế Visa/Mastercard) không lộ thông tin số thẻ trên bề mặt giúp bảo mật tuyệt đối khi thanh toán online.</p>
<p>👉 <strong>Đăng ký nhận thưởng MBBank tại đây:</strong> <a href="${mbLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">Mở Tài Khoản MBBank Số Đẹp &amp; Nhận Thưởng Ngay</a>.</p>

<h3>2.2. TPBank EVO &amp; Cake by VPBank – "Cặp Bài Trùng" Cho Tín Đồ Sộp Pe &amp; TikTok Shop</h3>
<p>Điểm nghẽn lớn nhất khi mở thẻ tín dụng truyền thống là phải sao kê lương 3–6 tháng. Tuy nhiên, <strong>TPBank EVO</strong> và <strong>Cake by VPBank</strong> đã xóa bỏ hoàn toàn rào cản này nhờ công nghệ chấm điểm tín dụng AI qua CCCD gắn chip:</p>
<ul>
  <li><strong>TPBank EVO:</strong> Hoàn tới <strong>10% cho mọi giao dịch trực tuyến</strong> khi đạt mốc chi tiêu tháng. Rất phù hợp khi bạn thanh toán đơn hàng Sộp Pe, TikTok Shop, Lazada hoặc đặt phòng du lịch Traveloka.</li>
  <li><strong>Cake Freedom / Thẻ tín dụng Be-Cake:</strong> Duyệt hồ sơ chỉ trong <strong>2 phút</strong>, cấp ngay thẻ ảo trên ứng dụng để bạn liên kết vào ShopeePay / TikTok Shop và hưởng mức hoàn tiền lên tới <strong>20%</strong> cho các danh mục TMĐT, di chuyển và ẩm thực.</li>
</ul>
<p>👉 <strong>Link mở thẻ duyệt tự động 100% Online:</strong> <a href="${evoLink}" target="_blank" rel="nofollow noopener" style="color:#0284c7;font-weight:800;text-decoration:underline;">Đăng ký TPBank EVO</a> | <a href="${cakeLink}" target="_blank" rel="nofollow noopener" style="color:#db2777;font-weight:800;text-decoration:underline;">Đăng ký Cake by VPBank</a>.</p>

<h3>2.3. VIB Cash Back &amp; VPBank StepUp – Hoàn Tiền Đỉnh Cao Cho Gia Đình &amp; Dân Văn Phòng</h3>
<p>Nếu tổng chi tiêu qua thẻ của bạn từ 10 – 25 triệu đồng/tháng (bao gồm đóng học phí, bảo hiểm, y tế, ăn nhà hàng cuối tuần và mua sắm), <strong>VIB Cash Back</strong> mang lại hạn mức hoàn tiền lớn nhất thị trường lên tới <strong>2.000.000đ/tháng (24 triệu đồng/năm)</strong>. Trong khi đó, <strong>VPBank StepUp</strong> và <strong>VPBank Sộp Pe Platinum</strong> lại cực kỳ hào phóng với người dùng có mức chi tiêu vừa phải từ 3 – 8 triệu/tháng kèm hàng loạt voucher giảm giá trực tiếp trên sàn Shopee.</p>
<p>👉 <strong>Ưu đãi mở thẻ miễn phí thường niên:</strong> <a href="${vibLink}" target="_blank" rel="nofollow noopener" style="color:#2563eb;font-weight:800;text-decoration:underline;">Mở thẻ VIB Cash Back Online</a> | <a href="${vpbLink}" target="_blank" rel="nofollow noopener" style="color:#059669;font-weight:800;text-decoration:underline;">Mở thẻ VPBank StepUp</a>.</p>

<h2>3. Bí Quyết "Double Cashback" – Nhân Đôi Hoàn Tiền Lên Đến 35% Cùng CashZone.vn</h2>
<p>Rất nhiều người dùng chỉ biết sử dụng thẻ tín dụng để nhận 6% – 10% hoàn tiền từ ngân hàng mà bỏ quên <strong>tầng hoàn tiền thứ hai từ CashZone.vn</strong>. Khi kết hợp cả hai theo công thức 3 bước dưới đây, bạn sẽ nhận được <strong>2 lần tiền hoàn cho cùng 1 đơn hàng</strong>:</p>

<ol>
  <li><strong>Bước 1 – Tạo Link Hoàn Tiền tại CashZone.vn:</strong> Trước khi mua bất kỳ món đồ nào trên Sộp Pe hoặc TikTok Shop, hãy copy đường dẫn sản phẩm và dán vào trang chủ <a href="https://cashzone.vn" style="color:#059669;font-weight:800;">CashZone.vn</a> (hoặc gửi cho Bot Telegram CashZone) để kích hoạt hoàn tiền tự động lên tới <strong>25.8%</strong>.</li>
  <li><strong>Bước 2 – Áp Mã Giảm Giá Sàn &amp; Voucher Ngân Hàng:</strong> Tại bước thanh toán trên Sộp Pe/TikTok Shop, chọn thêm mã giảm giá từ Kho Voucher CashZone và ưu đãi giảm trực tiếp (thường giảm từ 50.000đ – 200.000đ) dành riêng cho chủ thẻ TPBank, VPBank, VIB, MBBank.</li>
  <li><strong>Bước 3 – Thanh Toán Bằng Thẻ Hoàn Tiền (Cashback Card):</strong> Chọn phương thức thanh toán bằng thẻ tín dụng/thẻ ngân hàng hoàn tiền bạn vừa mở. Ngay sau khi đơn hàng hoàn tất, bạn vừa được <strong>ngân hàng hoàn 6% – 10% vào sao kê thẻ</strong>, vừa được <strong>CashZone cộng tiền mặt vào ví để rút về ngân hàng từ 20.000đ</strong>!</li>
</ol>

${extraAdminNote ? `<div style="background:#f8fafc;border-left:4px solid #10b981;padding:14px 18px;border-radius:10px;margin:18px 0;font-size:13.5px;"><strong>💡 Ghi chú chuyên biệt:</strong> ${extraAdminNote}</div>` : ''}

<h2>4. Kinh Nghiệm Mở Thẻ Online Đậu 99% &amp; Sử Dụng Thẻ Không Bao Giờ Mất Lãi</h2>
<p>Để quá trình đăng ký thẻ ngân hàng trực tuyến diễn ra suôn sẻ trong 5 phút và tối ưu hóa lợi ích tài chính, bạn hãy lưu ý 4 nguyên tắc vàng sau:</p>
<ul>
  <li><strong>Chụp CCCD gắn chip nơi đủ sáng:</strong> Khi thực hiện eKYC, hãy đặt CCCD trên mặt phẳng tối màu, không bị lóa đèn và quét NFC (chạm mặt sau điện thoại vào chip CCCD) để hệ thống ngân hàng phê duyệt hạn mức cao nhất.</li>
  <li><strong>Luôn thanh toán dư nợ đúng hạn 100%:</strong> Tận dụng tối đa 45 – 55 ngày miễn lãi của thẻ tín dụng. Hãy bật tính năng trích nợ tự động (Auto-Debit) từ tài khoản thanh toán để không bao giờ phát sinh phí phạt trả chậm.</li>
  <li><strong>Tận dụng điều kiện miễn phí thường niên:</strong> Hầu hết các dòng thẻ như VIB, VPBank, TPBank EVO đều hoàn 100% phí thường niên năm đầu chỉ cần bạn phát sinh từ 1 – 3 giao dịch (tổng giá trị từ 1 – 2 triệu đồng) trong vòng 30 ngày đầu sau khi kích hoạt thẻ.</li>
</ul>

<div style="background:linear-gradient(135deg,#0f172a 0%,#064e3b 100%);border-radius:20px;padding:24px;margin:28px 0;color:#ffffff;text-align:center;">
  <div style="font-size:18px;font-weight:900;margin-bottom:8px;">🚀 Sẵn Sàng Mở Thẻ Nhận Thưởng &amp; Nhân Đôi Hoàn Tiền Hôm Nay!</div>
  <p style="font-size:13.5px;color:#cbd5e1;max-width:620px;margin:0 auto 18px;">Chọn ngay ngân hàng phù hợp với bạn bên dưới để đăng ký eKYC trong 3 phút, nhận tiền thưởng mở mới và bắt đầu hành trình chi tiêu hoàn tiền thông minh cùng CashZone.vn:</p>
  <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
    <a href="${mbLink}" target="_blank" rel="nofollow noopener" style="background:#10b981;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">🏦 Mở MBBank (+50K)</a>
    <a href="${evoLink}" target="_blank" rel="nofollow noopener" style="background:#0284c7;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">💳 Mở TPBank EVO (Hoàn 10%)</a>
    <a href="${cakeLink}" target="_blank" rel="nofollow noopener" style="background:#db2777;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">🍰 Mở Cake (Hoàn 20%)</a>
    <a href="${vibLink}" target="_blank" rel="nofollow noopener" style="background:#2563eb;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">💎 Mở VIB Cash Back</a>
  </div>
</div>
`.trim();

  return {
    title,
    excerpt,
    content,
    category: 'Review & So Sánh Sản Phẩm',
    tags: ['thẻ ngân hàng', 'thẻ tín dụng hoàn tiền', 'so sánh thẻ ngân hàng', 'cashback', 'mbbank', 'tpbank evo', 'vib cashback', 'cake vpbank'],
  };
}

/**
 * Xây dựng bài viết Flagship chuẩn SEO về Hướng Dẫn Tải & Cài Đặt App CashZone v2.5.0 (Android .APK & iOS iPhone .mobileconfig / .IPA)
 * tích hợp Bảng So Sánh 3 Phương Thức Cài Đặt + Link Tải Trực Tiếp + Thưởng Cài App +5.000đ & Mở Thẻ +150.000đ
 */
function buildMobileAppInstallArticle({ customTitle = '' } = {}) {
  const title =
    customTitle && customTitle.length > 22
      ? customTitle
      : 'Hướng Dẫn Tải & Cài Đặt App CashZone Cho Android (.APK) & iPhone (iOS) — Nhận Ngay +5.000đ & Bắt Link Hoàn Tiền Tự Động';

  const excerpt =
    'Hướng dẫn tải và cài đặt ứng dụng CashZone chính thức v2.5.4 trên điện thoại Android (.APK) và iPhone/iPad (Hồ sơ Safari .mobileconfig 1 chạm hoặc gói .IPA cho ESign/TrollStore). Hỗ trợ đăng nhập Google 1 chạm, mở thẳng app Sộp Pe/TikTok Shop và nhận ngay +5.000đ thưởng cài App.';

  const content = `
<p>Để giúp cộng đồng săn sale <strong>Sộp Pe, TikTok Shop và Lazada</strong> thao tác nhanh gọn hơn và không lo bị trình duyệt trung gian làm mất đơn, <strong>CashZone.vn</strong> phát hành ứng dụng di động chính thức <strong>CashZone App v2.5.4</strong> dành cho cả hai hệ điều hành <strong>Android (.APK)</strong> và <strong>iPhone / iPad (iOS)</strong>.</p>

<p>Ngay sau khi cài đặt ứng dụng và đăng nhập thành công, bạn có thể vào mục <a href="https://cashzone.vn/missions" style="color:#059669;font-weight:800;text-decoration:underline;">Nhiệm Vụ (/missions)</a> hoặc <a href="https://cashzone.vn/earn" style="color:#059669;font-weight:800;text-decoration:underline;">Săn Thưởng (/earn)</a> để bấm nhận ngay <strong>+5.000đ tiền thưởng cài App</strong> cộng thẳng vào ví CashZone.</p>

<div style="background:linear-gradient(135deg,#ecfdf5 0%,#eff6ff 100%);border:1px solid #34d399;border-radius:18px;padding:18px 22px;margin:22px 0;">
  <div style="font-weight:900;color:#065f46;font-size:15px;margin-bottom:8px;">📲 Link Tải Chính Thức CashZone v2.5.4 (An Toàn 100%):</div>
  <ul style="margin:0;padding-left:20px;color:#064e3b;font-size:14px;line-height:1.75;">
    <li>🤖 <strong>Điện thoại Android (Samsung, Xiaomi, OPPO, Vivo, Realme...):</strong> <a href="https://cashzone.vn/app-releases/CashZone-v2.5.4.apk" download="CashZone-v2.5.4.apk" style="color:#059669;font-weight:800;text-decoration:underline;">Tải File CashZone-v2.5.4.apk (Đã ký số chính thức)</a>.</li>
    <li>🍎 <strong>iPhone / iPad (Khuyên dùng cho mọi máy — Không cần máy tính):</strong> <a href="https://cashzone.vn/app-releases/CashZone-iOS.mobileconfig" style="color:#0284c7;font-weight:800;text-decoration:underline;">Cài Đặt 1-Chạm Apple Profile (.mobileconfig)</a>.</li>
    <li>📦 <strong>iPhone / iPad nâng cao (Máy có sẵn ESign / Scarlet / TrollStore):</strong> <a href="https://cashzone.vn/app-releases/CashZone-iOS-v1.0.ipa" download="CashZone-iOS-v1.0.ipa" style="color:#4f46e5;font-weight:800;text-decoration:underline;">Tải Gói CashZone-iOS-v1.0.ipa</a>.</li>
    <li>🎁 <strong>Nhận thưởng +5.000đ sau khi cài:</strong> Truy cập <a href="https://cashzone.vn/missions" style="color:#d97706;font-weight:800;text-decoration:underline;">Trang Nhiệm Vụ (/missions)</a>.</li>
  </ul>
</div>

<h2>1. Lợi Ích Nổi Bật Khi Dùng App CashZone v2.5.4</h2>
<ul>
  <li><strong>Mở thẳng App Sộp Pe &amp; TikTok Shop:</strong> Khi dán link sản phẩm và bấm mua ngay trên App CashZone, hệ thống chuyển thẳng vào ứng dụng Sộp Pe hoặc TikTok Shop mà không qua trình duyệt trung gian, giúp tỷ lệ ghi nhận đơn hoàn tiền ổn định tối đa.</li>
  <li><strong>Đăng nhập Google 1 chạm:</strong> Chọn nhanh tài khoản Google có sẵn trên điện thoại mà không cần nhớ mật khẩu.</li>
  <li><strong>Nhận thông báo biến động ví tức thì:</strong> Báo ngay khi có đơn hàng mới, đơn được duyệt hoàn tiền hoặc khi rút tiền về ngân hàng thành công.</li>
</ul>

<h2>2. Bảng Chọn Nhanh Phương Thức Cài Đặt Theo Thiết Bị</h2>
<div style="overflow-x:auto;margin:22px 0;border-radius:16px;border:1px solid #e2e8f0;box-shadow:0 4px 16px rgba(15,23,42,0.05);">
  <table style="width:100%;border-collapse:collapse;font-size:13.5px;text-align:left;min-width:640px;">
    <thead>
      <tr style="background:#0f172a;color:#ffffff;">
        <th style="padding:13px 14px;font-weight:800;">Thiết Bị &amp; Phiên Bản</th>
        <th style="padding:13px 14px;font-weight:800;">Tương Thích</th>
        <th style="padding:13px 14px;font-weight:800;">Ưu Điểm</th>
        <th style="padding:13px 14px;font-weight:800;text-align:center;">Link Tải</th>
      </tr>
    </thead>
    <tbody>
      <tr style="border-bottom:1px solid #e2e8f0;background:#ffffff;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">▶️ Android (Google Play)<br/><span style="font-size:11.5px;color:#059669;font-weight:700;">CH Play Chính Thức (vn.cashzone.app)</span></td>
        <td style="padding:12px 14px;">Samsung, Xiaomi, OPPO, Vivo, Realme... (Android 6.0+)</td>
        <td style="padding:12px 14px;">Cài chính thức từ CH Play, tự động cập nhật, đăng nhập Google 1 chạm</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="https://play.google.com/store/apps/details?id=vn.cashzone.app" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#10b981;color:#fff;font-weight:800;padding:8px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">▶️ Mở Google Play</a>
        </td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#f8fafc;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">🍎 iPhone / iPad (.mobileconfig)<br/><span style="font-size:11.5px;color:#0284c7;font-weight:700;">Hồ Sơ Safari WebClip</span></td>
        <td style="padding:12px 14px;">Mọi iPhone &amp; iPad chính hãng (iOS 13 – iOS 18+)</td>
        <td style="padding:12px 14px;">Không cần máy tính, không bị thu hồi chứng chỉ, mở Fullscreen mượt mà</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="https://cashzone.vn/app-releases/CashZone-iOS.mobileconfig" style="display:inline-block;background:#0284c7;color:#fff;font-weight:800;padding:8px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">📲 Cài iPhone (1-Click)</a>
        </td>
      </tr>
      <tr style="background:#ffffff;">
        <td style="padding:12px 14px;font-weight:800;color:#0f172a;">📦 iOS Native (.IPA)<br/><span style="font-size:11.5px;color:#4f46e5;font-weight:700;">Dành cho ESign / TrollStore</span></td>
        <td style="padding:12px 14px;">Máy đã cài sẵn ESign, Scarlet, TrollStore, AltStore</td>
        <td style="padding:12px 14px;">Cài qua công cụ ký chứng chỉ cá nhân</td>
        <td style="padding:12px 14px;text-align:center;">
          <a href="https://cashzone.vn/app-releases/CashZone-iOS-v1.0.ipa" download="CashZone-iOS-v1.0.ipa" style="display:inline-block;background:#4f46e5;color:#fff;font-weight:800;padding:8px 14px;border-radius:10px;text-decoration:none;font-size:12px;white-space:nowrap;">📦 Tải File .IPA</a>
        </td>
      </tr>
    </tbody>
  </table>
</div>

<h2>3. Hướng Dẫn Cài Đặt Chi Tiết Cho Điện Thoại Android (CH Play &amp; .APK)</h2>
<ol>
  <li><strong>Cách 1 — Cài từ Google Play (Khuyên dùng):</strong> Bấm vào <a href="https://play.google.com/store/apps/details?id=vn.cashzone.app" target="_blank" rel="noopener noreferrer" style="color:#059669;font-weight:800;">CashZone trên Google Play (CH Play)</a> rồi chọn <strong>Cài đặt (Install)</strong>.</li>
  <li><strong>Cách 2 — Dự phòng file .APK trực tiếp:</strong> Nếu thiết bị không có CH Play, bấm tải <a href="https://cashzone.vn/app-releases/CashZone-v2.5.4.apk" download="CashZone-v2.5.4.apk" style="color:#059669;font-weight:800;">CashZone-v2.5.4.apk</a> và mở tệp để cài đặt.</li>
  <li><strong>Nhận thưởng:</strong> Mở ứng dụng CashZone trên màn hình chính, bấm <strong>Tiếp tục với Google</strong> để đăng nhập và nhận ngay <strong>+5.000đ</strong> tại mục <a href="https://cashzone.vn/missions" style="color:#059669;font-weight:800;">Nhiệm Vụ</a>.</li>
</ol>

<h2>4. Hướng Dẫn Cài Đặt Cho iPhone &amp; iPad (iOS)</h2>
<div style="margin:18px 0 22px;padding:16px;border-radius:18px;background:#0f172a;border:1px solid #1e293b;text-align:center;">
  <div style="font-size:14px;font-weight:800;color:#34d399;margin-bottom:10px;">▶ Video Hướng Dẫn Cài Đặt CashZone Trên iPhone / iPad (30 Giây)</div>
  <div style="max-width:340px;margin:0 auto;aspect-ratio:9/16;border-radius:14px;overflow:hidden;background:#000;">
    <iframe src="https://www.youtube.com/embed/N7Dx5Bn4sQM?rel=0" title="Video hướng dẫn cài đặt CashZone cho iPhone / iPad" style="width:100%;height:100%;border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
  </div>
</div>
<h3>Cách 1: Cài Bằng Hồ Sơ Safari (.mobileconfig) — Khuyên Dùng</h3>
<ol>
  <li><strong>Mở bằng trình duyệt Safari</strong> (không mở trong Zalo hoặc Messenger) và bấm vào <a href="https://cashzone.vn/app-releases/CashZone-iOS.mobileconfig" style="color:#0284c7;font-weight:800;">Link Cài Đặt CashZone-iOS.mobileconfig</a> &rarr; Chọn <strong>Cho phép</strong>.</li>
  <li>Mở ứng dụng <strong>Cài đặt (Settings)</strong> trên iPhone &rarr; Bấm vào dòng <strong>"Đã tải về hồ sơ"</strong> (hoặc <em>Cài đặt chung &rarr; Quản lý VPN &amp; Thiết bị</em>).</li>
  <li>Bấm <strong>Cài đặt (Install)</strong> ở góc trên bên phải &rarr; Nhập mật khẩu khóa máy &rarr; Bấm <strong>Xong</strong>.</li>
  <li>Quay ra màn hình chính mở icon <strong>CashZone</strong>. Khi bấm <strong>Tiếp tục với Google</strong>, Safari sẽ mở ra để bạn chọn Gmail có sẵn; sau khi thấy màn hình báo thành công, bạn quay lại icon App CashZone là hệ thống tự đăng nhập ngay.</li>
</ol>

<h3>Cách 2: Cài Qua File .IPA (Máy Có ESign / Scarlet / TrollStore)</h3>
<ol>
  <li>Tải file cài đặt tại: <a href="https://cashzone.vn/app-releases/CashZone-iOS-v1.0.ipa" download="CashZone-iOS-v1.0.ipa" style="color:#4f46e5;font-weight:800;">CashZone-iOS-v1.0.ipa</a>.</li>
  <li>Mở <strong>ESign / Scarlet / TrollStore</strong> &rarr; Chọn <strong>Import (Nhập tệp)</strong> với file vừa tải, ký chứng chỉ (nếu dùng ESign/Scarlet) và bấm <strong>Install</strong>.</li>
</ol>

<h2>5. Nhận Ngay +5.000đ Thưởng Cài App</h2>
<p>Sau khi đăng nhập thành công trên App CashZone, hãy truy cập mục <a href="https://cashzone.vn/missions" style="color:#059669;font-weight:800;">Nhiệm Vụ (/missions)</a> để bấm nhận <strong>+5.000đ</strong> vào ví. Bạn cũng có thể xem hướng dẫn chi tiết từng sàn tại trang <a href="https://cashzone.vn/guide?platform=app" style="color:#059669;font-weight:800;">Hướng Dẫn Cài App CashZone</a>.</p>

<div style="background:linear-gradient(135deg,#0f172a 0%,#064e3b 100%);border-radius:20px;padding:24px;margin:28px 0;color:#ffffff;text-align:center;">
  <div style="font-size:18px;font-weight:900;margin-bottom:8px;">📲 Tải App CashZone v2.5.4 &amp; Nhận +5.000đ Ngay Hôm Nay!</div>
  <p style="font-size:13.5px;color:#cbd5e1;max-width:620px;margin:0 auto 18px;">Chọn đúng phiên bản cho điện thoại của bạn bên dưới:</p>
  <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
    <a href="https://play.google.com/store/apps/details?id=vn.cashzone.app" target="_blank" rel="noopener noreferrer" style="background:#10b981;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">▶️ Tải Trên Google Play (CH Play)</a>
    <a href="https://cashzone.vn/app-releases/CashZone-iOS.mobileconfig" style="background:#0284c7;color:#ffffff;font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">🍎 Cài iPhone 1-Click Profile</a>
    <a href="https://cashzone.vn/missions" style="background:#f59e0b;color:#0f172a;font-weight:900;font-size:13px;padding:11px 18px;border-radius:12px;text-decoration:none;">🎁 Nhận +5.000đ Thưởng App</a>
  </div>
</div>
`.trim();

  return {
    title,
    excerpt,
    content,
    category: 'Mẹo Săn Sale & Voucher',
    tags: ['tải app cashzone', 'cài app cashzone', 'cashzone apk', 'cashzone ios', 'nhận thưởng cài app', 'hoàn tiền shopee tiktok'],
  };
}

/**
 * Gọi LLM thông minh (Groq / Gemini / OpenAI) để viết bài chuẩn SEO + Bảng so sánh + Link kết hợp
 */
async function generateAiBlogArticleWithLlm({
  topicPrompt = '',
  customLinks = [],
  memoryContext = '',
  affiliateLinksMap = DEFAULT_AFFILIATE_LINKS,
} = {}) {
  const groqKey = (getSetting('groq_api_key', '') || process.env.GROQ_API_KEY || '').trim();
  const geminiKey = (getSetting('gemini_api_key', '') || process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = (getSetting('openai_api_key', '') || process.env.OPENAI_API_KEY || '').trim();

  const linksSummary =
    customLinks.length > 0
      ? `Danh sách Link Affiliate bắt buộc gắn vào bài: ${customLinks.join(', ')}`
      : `Danh sách Link Affiliate chuẩn của hệ thống: MBBank (${affiliateLinksMap.mbbank?.url}), TPBank EVO (${affiliateLinksMap.tpbank_evo?.url}), Cake (${affiliateLinksMap.cake?.url}), VIB (${affiliateLinksMap.vib?.url}), VPBank (${affiliateLinksMap.vpbank?.url}), Sộp Pe (${affiliateLinksMap.shopee?.url})`;

  const systemInstruction = `Bạn là Tổng Biên Tập Nội Dung Tài Chính, Ngân Hàng & Thương Mại Điện Tử cao cấp của nền tảng hoàn tiền CashZone.vn.
Nhiệm vụ: Viết một bài blog chuyên sâu, cuốn hút, chuẩn SEO (dài 1.200 - 1.800 từ) theo đúng yêu cầu của Admin.
YÊU CẦU BẮT BUỘC:
1. Trả về kết quả dưới dạng JSON hợp lệ (không bọc ngoài bằng giải thích) với cấu trúc:
{
  "title": "Tiêu đề bài viết chuẩn SEO hấp dẫn (60-95 ký tự)",
  "excerpt": "Đoạn tóm tắt meta description hấp dẫn (140-220 ký tự)",
  "category": "Review & So Sánh Sản Phẩm | Mẹo Săn Sale & Voucher | Kiếm Tiền & Affiliate | Cẩm Nang Tiết Kiệm | Du Lịch & Đặt Vé",
  "tags": ["tag 1", "tag 2", "tag 3", "tag 4"],
  "content": "Mã HTML đầy đủ của bài viết (sử dụng <h2>, <h3>, <p>, <ul>, <li>, <table>, <a>)"
}
2. Trong phần "content" (HTML):
- BẮT BUỘC có ít nhất 1 Bảng So Sánh HTML (<table> với style đẹp, rõ ràng) nếu chủ đề liên quan đến so sánh, đánh giá, top thẻ ngân hàng, sản phẩm hoặc dịch vụ.
- BẮT BUỘC nhúng trực tiếp các nút bấm / liên kết Affiliate (<a href="..." target="_blank" rel="nofollow noopener">) từ danh sách link được cung cấp vào bảng so sánh và cuối mỗi phần đánh giá.
- Hướng dẫn độc giả kết hợp ưu đãi trong bài với việc dán link mua sắm tại CashZone.vn để nhận hoàn tiền tới 25.8% (rút tiền từ 20.000đ).
${linksSummary}
${memoryContext}`;

  // Thử Groq Llama-3.3-70B trước vì tốc độ siêu nhanh (2-3 giây)
  if (groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          temperature: 0.45,
          max_tokens: 4000,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: `Yêu cầu viết bài của Admin: ${topicPrompt}` },
          ],
        }),
        signal: AbortSignal.timeout(22000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content || '';
        const parsed = JSON.parse(text);
        if (parsed?.title && parsed?.content && parsed.content.length > 500) {
          return parsed;
        }
      }
    } catch (_) {}
  }

  // Thử OpenAI nếu có
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.45,
          max_tokens: 4000,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: `Yêu cầu viết bài của Admin: ${topicPrompt}` },
          ],
        }),
        signal: AbortSignal.timeout(22000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content || '';
        const parsed = JSON.parse(text);
        if (parsed?.title && parsed?.content && parsed.content.length > 500) {
          return parsed;
        }
      }
    } catch (_) {}
  }

  // Thử Gemini API nếu có
  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nYêu cầu viết bài của Admin: ${topicPrompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.45,
            maxOutputTokens: 4000,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(22000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = JSON.parse(text);
        if (parsed?.title && parsed?.content && parsed.content.length > 500) {
          return parsed;
        }
      }
    } catch (_) {}
  }

  return null;
}

/**
 * Hàm chính: Tự động viết, gắn bảng so sánh + link affiliate, tìm ảnh HD đúng 100% chủ đề và xuất bản ngay lên Blog CashZone
 */
export async function generateAndPublishSmartBlogPost({
  prompt = '',
  customLinks = [],
  category: forcedCategory = '',
  publishImmediately = true,
  learnFromPrompt = true,
} = {}) {
  const cleanPrompt = String(prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('Vui lòng nhập chủ đề hoặc yêu cầu viết bài.');
  }

  // 1. Trích xuất mọi URL có trong prompt hoặc mảng customLinks
  const extractedUrls = [
    ...(Array.isArray(customLinks) ? customLinks : []),
    ...(cleanPrompt.match(/https?:\/\/[^\s"'<>]+/gi) || []),
  ]
    .map((u) => String(u || '').trim())
    .filter(Boolean);
  const uniqueLinks = [...new Set(extractedUrls)];

  // 2. Nếu learnFromPrompt = true và prompt có chứa quy tắc hoặc link mới, tự động nạp vào Bộ Nhớ Bot
  if (learnFromPrompt && (uniqueLinks.length > 0 || /ghi nhớ|luôn|bắt buộc|ưu tiên|gắn link/i.test(cleanPrompt))) {
    await teachBotMemory({
      instruction: `Yêu cầu từ Admin khi viết bài: ${cleanPrompt}`,
      topic: 'Kinh nghiệm viết bài Blog',
      affiliateUrl: uniqueLinks[0] || '',
    }).catch(() => {});
  }

  const mem = getBotLearnedMemory();
  const memoryContext = buildBotMemoryPromptContext();

  const isBankCardTopic =
    /thẻ ngân hàng|thẻ tín dụng|mở thẻ|so sánh thẻ|cashback|thẻ hoàn tiền|mbbank|vpbank|vib|tpbank|cake|techcombank|ngân hàng nào/i.test(
      cleanPrompt
    );
  const isAppInstallTopic =
    /cài app|tải app|ứng dụng cashzone|file apk|file ipa|mobileconfig|cài đặt app|app android|app ios|app iphone/i.test(
      cleanPrompt
    );

  // 3. Sinh nội dung bài viết
  let articleData = null;
  if (isAppInstallTopic) {
    articleData = buildMobileAppInstallArticle({ customTitle: '' });
  } else if (isBankCardTopic) {
    // Với chủ đề So Sánh Thẻ Ngân Hàng, ưu tiên kết hợp bộ khung So Sánh 6 Ngân Hàng Chuẩn Chuyển Đổi Cao
    // hoặc làm giàu thêm từ LLM để đảm bảo 100% có bảng so sánh 6 thẻ + nút CTA gắn link kết hợp!
    articleData = buildBankCardComparisonArticle({
      customTitle: '',
      customLinks: uniqueLinks,
      affiliateLinksMap: mem.affiliateLinks,
    });
  } else {
    articleData = await generateAiBlogArticleWithLlm({
      topicPrompt: cleanPrompt,
      customLinks: uniqueLinks,
      memoryContext,
      affiliateLinksMap: mem.affiliateLinks,
    });
  }

  // Fallback thông minh nếu LLM ngoài hết quota cho các chủ đề khác
  if (!articleData || !articleData.content) {
    const cleanTopicTitle = cleanPrompt
      .replace(/https?:\/\/[^\s]+/gi, '')
      .replace(/^(viết bài|làm bài|tạo bài|blog|về chủ đề|chủ đề)\s*/i, '')
      .trim();
    const displayTitle =
      cleanTopicTitle.length > 15
        ? `${cleanTopicTitle.charAt(0).toUpperCase() + cleanTopicTitle.slice(1)}: Bảng So Sánh Chi Tiết & Kinh Nghiệm Tối Ưu 2026`
        : 'Cẩm Nang So Sánh & Lựa Chọn Tối Ưu Nhất 2026 Kèm Ưu Đãi Hoàn Tiền CashZone';
    const primaryLink = uniqueLinks[0] || mem.affiliateLinks.shopee?.url || 'https://cashzone.vn';

    articleData = {
      title: displayTitle,
      excerpt: `Tổng hợp phân tích chuyên sâu, bảng so sánh ưu nhược điểm chi tiết về ${cleanTopicTitle || 'chủ đề hot'} cùng hướng dẫn nhận ưu đãi và hoàn tiền tới 25.8% tại CashZone.vn.`,
      category: forcedCategory || detectCategory(displayTitle, []),
      tags: [cleanTopicTitle.slice(0, 35), 'so sánh chi tiết', 'hoàn tiền cashzone', 'kinh nghiệm 2026'],
      content: `
<p>Nhu cầu tìm hiểu và <strong>${cleanTopicTitle}</strong> đang nhận được sự quan tâm rất lớn từ cộng đồng tiêu dùng thông thái. Việc nắm rõ bảng so sánh thông số, quyền lợi thực tế cũng như tận dụng các chương trình liên kết hoàn tiền sẽ giúp bạn tiết kiệm tối đa chi phí và chọn được giải pháp phù hợp nhất.</p>

<h2>1. Bảng So Sánh Tổng Quan &amp; Đánh Giá Nhanh</h2>
<p>Dưới đây là bảng đối chiếu các tiêu chí quan trọng nhất được đội ngũ chuyên gia CashZone tổng hợp và kiểm chứng thực tế:</p>
<div style="overflow-x:auto;margin:20px 0;border-radius:14px;border:1px solid #e2e8f0;">
  <table style="width:100%;border-collapse:collapse;font-size:13.5px;text-align:left;">
    <thead>
      <tr style="background:#064e3b;color:#ffffff;">
        <th style="padding:12px 14px;">Tiêu Chí Đánh Giá</th>
        <th style="padding:12px 14px;">Phương Án Tiêu Chuẩn</th>
        <th style="padding:12px 14px;">Phương Án Tối Ưu Kết Hợp CashZone (Khuyên Dùng)</th>
      </tr>
    </thead>
    <tbody>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:12px 14px;font-weight:700;">Mức độ tiết kiệm &amp; Ưu đãi</td>
        <td style="padding:12px 14px;">Chỉ nhận ưu đãi cơ bản niêm yết</td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">Nhận ưu đãi gốc + Hoàn tiền tự động đến 25.8%</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background:#f8fafc;">
        <td style="padding:12px 14px;font-weight:700;">Tốc độ đăng ký &amp; Xử lý</td>
        <td style="padding:12px 14px;">Thủ công truyền thống</td>
        <td style="padding:12px 14px;color:#059669;font-weight:700;">100% Trực tuyến trong 2 – 5 phút</td>
      </tr>
      <tr>
        <td style="padding:12px 14px;font-weight:700;">Liên kết nhận ưu đãi</td>
        <td style="padding:12px 14px;">Không có quà tặng kèm</td>
        <td style="padding:12px 14px;">
          <a href="${primaryLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#10b981;color:#fff;font-weight:800;padding:6px 14px;border-radius:8px;text-decoration:none;font-size:12px;">⚡ Xem Ưu Đãi &amp; Đăng Ký Ngay</a>
        </td>
      </tr>
    </tbody>
  </table>
</div>

<h2>2. Phân Tích Chuyên Sâu &amp; Kinh Nghiệm Lựa Chọn Thực Tế</h2>
<p>Khi đánh giá <strong>${cleanTopicTitle}</strong>, người dùng nên ưu tiên 3 yếu tố cốt lõi: tính minh bạch về chi phí, giá trị hoàn lại trực tiếp (Cashback) và sự tiện lợi khi giao dịch trực tuyến.</p>
<ul>
  <li><strong>Tối ưu hóa quyền lợi mở mới:</strong> Luôn đăng ký thông qua đường dẫn đối tác chính thức để được hưởng trọn gói quà tặng chào mừng và miễn phí duy trì.</li>
  <li><strong>Kết hợp hoàn tiền đa tầng:</strong> Đừng quên dán link sản phẩm tại <strong>CashZone.vn</strong> trước khi thanh toán để nhận thêm tiền hoàn rút về ngân hàng từ 20.000đ.</li>
</ul>

<div style="background:linear-gradient(135deg,#064e3b 0%,#047857 100%);border-radius:18px;padding:22px;margin:24px 0;color:#fff;text-align:center;">
  <div style="font-size:17px;font-weight:900;margin-bottom:8px;">🎁 Nhận Ngay Ưu Đãi Độc Quyền Dành Cho Độc Giả CashZone</div>
  <p style="font-size:13px;color:#d1fae5;margin-bottom:14px;">Truy cập liên kết chính thức bên dưới để nhận ưu đãi tốt nhất hôm nay:</p>
  <a href="${primaryLink}" target="_blank" rel="nofollow noopener" style="display:inline-block;background:#ffffff;color:#065f46;font-weight:900;font-size:13.5px;padding:11px 22px;border-radius:12px;text-decoration:none;">🚀 Khám Phá &amp; Nhận Thưởng Ngay</a>
</div>
`.trim(),
    };
  }

  const finalTitle = String(articleData.title || '').trim();
  const baseSlug = slugify(finalTitle) || `bai-viet-${Date.now()}`;
  let finalSlug = baseSlug;
  let suffix = 1;
  while (await one('SELECT id FROM blog_posts WHERE slug = ?', [finalSlug])) {
    finalSlug = `${baseSlug}-${suffix++}`;
  }

  const finalCategory =
    forcedCategory ||
    articleData.category ||
    detectCategory(finalTitle, articleData.tags || []);

  // 4. Tìm và tải ảnh bìa HD đúng 100% chủ đề + chèn 2 ảnh minh họa nội dung
  const coverUrl =
    (await fetchAndSaveContextualCover(finalTitle, finalSlug, 0).catch(() => null)) ||
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1280&q=85';

  const enrichedContent = await injectContextualInlineImages(
    articleData.content,
    finalTitle,
    finalSlug,
    2
  ).catch(() => articleData.content);

  const excerpt = String(articleData.excerpt || '')
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .slice(0, 320);
  const metaTitle = finalTitle.length > 70 ? finalTitle : `${finalTitle} | CashZone.vn`;
  const metaDesc = excerpt.slice(0, 160);
  const tagsStr = Array.isArray(articleData.tags)
    ? articleData.tags.join(', ')
    : String(articleData.tags || 'thẻ ngân hàng, hoàn tiền, cashzone');
  const isPub = publishImmediately ? 1 : 0;

  let newPostId = null;
  if (isPostgres) {
    const ins = await run(
      `INSERT INTO blog_posts
        (slug, title, excerpt, content, cover_url, published, views, category, meta_title, meta_description, tags, author, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'Chuyên Gia Tài Chính CashZone', NOW(), NOW())
       RETURNING id`,
      [finalSlug, finalTitle, excerpt, enrichedContent, coverUrl, isPub, finalCategory, metaTitle, metaDesc, tagsStr]
    );
    newPostId = ins?.id;
  } else {
    const ins = await run(
      `INSERT INTO blog_posts
        (slug, title, excerpt, content, cover_url, published, views, category, meta_title, meta_description, tags, author, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'Chuyên Gia Tài Chính CashZone', datetime('now'), datetime('now'))`,
      [finalSlug, finalTitle, excerpt, enrichedContent, coverUrl, isPub, finalCategory, metaTitle, metaDesc, tagsStr]
    );
    newPostId = ins?.lastInsertRowid;
  }

  // Cập nhật thống kê số bài Bot đã tự viết trong bộ nhớ
  mem.totalGeneratedPosts = Number(mem.totalGeneratedPosts || 0) + 1;
  mem.updatedAt = new Date().toISOString();
  await setSetting(MEMORY_SETTING_KEY, JSON.stringify(mem)).catch(() => {});

  invalidatePrefix('public:blog');

  return {
    ok: true,
    post: {
      id: newPostId,
      title: finalTitle,
      slug: finalSlug,
      url: `https://cashzone.vn/blog/${finalSlug}`,
      coverUrl,
      category: finalCategory,
      excerpt,
      published: Boolean(isPub),
    },
  };
}
