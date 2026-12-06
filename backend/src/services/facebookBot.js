/**
 * Facebook Messenger bot — cashback commands (mirror Telegram/Zalo)
 */
import { customAlphabet } from 'nanoid';
import { one, many, run, getSetting, withTransaction } from '../db/schema.js';
import {
  hashPassword,
  generateReferralCode,
} from '../utils/auth.js';
import { generateSubId } from './affiliate.js';
import { sendFacebookText, isFacebookBotEnabled } from './facebook.js';
import { getSiteUrl } from '../utils/urls.js';
import { growthPromoText } from './growth.js';
import { createCashbackLinkForUser } from './linkConversion.js';

const genBind = customAlphabet('0123456789', 8);
const genPass = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 10);

function formatVnd(n) {
  return `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;
}

function menuText() {
  const site = getSiteUrl();
  const promo = growthPromoText({ compact: false });
  return (
    `📋 MENU CashZone (Messenger)\n\n` +
    `🌐 Website: ${site}\n` +
    `   Ví · rút tiền · lấy link · mời bạn\n\n` +
    (promo ? `${promo}\n\n` : '') +
    `🔗 Gửi link Sộp Pe / TikTok Shop — lấy link hoàn tiền\n` +
    `💰 sodu — số dư ví\n` +
    `🏷 subid — mã tracking\n` +
    `📦 don — đơn gần đây\n` +
    `🔑 lienket 12345678 — gắn TK web (mã 8 số Dashboard)\n` +
    `📝 dangky — tạo TK nhanh\n` +
    `❓ menu — menu này\n\n` +
    `Liên kết web:\n` +
    `1) Mở ${site} → đăng ký/login\n` +
    `2) Dashboard → Tạo mã Facebook\n` +
    `3) Gửi: lienket 12345678\n` +
    `→ Cùng ví với website`
  );
}

function cmdFooter() {
  const promo = growthPromoText({ compact: true });
  return (
    `\n\n————————————\n` +
    (promo ? `${promo}\n\n` : '') +
    `📌 menu · sodu · don · dán link sản phẩm`
  );
}

function withCmdFooter(text) {
  if (text == null || text === '') return text;
  const s = String(text);
  if (
    s.includes('MENU CashZone') ||
    s.includes('📌 menu') ||
    s.includes('Ưu đãi đang chạy')
  ) {
    return s;
  }
  return s + cmdFooter();
}

async function findByFb(psid) {
  if (!psid) return null;
  return one('SELECT * FROM users WHERE facebook_psid = ?', [String(psid)]);
}

async function ensureFbUser(psid, displayName) {
  let user = await findByFb(psid);
  if (user) return user;

  const email = `fb_${psid}@facebook.cashzone.local`;
  const existing = await one('SELECT * FROM users WHERE email = ?', [email]);
  const name =
    (displayName && String(displayName).trim()) ||
    `FB ${String(psid).slice(-6)}`;

  if (existing) {
    await run(
      'UPDATE users SET facebook_psid = ?, facebook_name = ? WHERE id = ?',
      [String(psid), name, existing.id]
    );
    return one('SELECT * FROM users WHERE id = ?', [existing.id]);
  }

  let code = generateReferralCode();
  while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
    code = generateReferralCode();
  }

  const info = await run(
    `INSERT INTO users (email, password_hash, name, referral_code, facebook_psid, facebook_name)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [email, hashPassword(genPass()), name, code, String(psid), name]
  );

  return one('SELECT * FROM users WHERE id = ?', [info.lastInsertRowid]);
}

async function cmdLink(user, url) {
  const result = await createCashbackLinkForUser(user, url);
  const platformName =
    result.platform === 'tiktok' ? 'TikTok Shop' : 'Sộp Pe';
  const priceLine =
    result.productPrice != null
      ? `💰 Giá: ${formatVnd(result.productPrice)}`
      : '💰 Giá: đang cập nhật';
  const cashLine =
    result.estimatedCashback != null
      ? `🎁 Hoàn dự kiến: ~${formatVnd(result.estimatedCashback)}`
      : '🎁 Hoàn: theo hoa hồng Aff';

  return (
    `✅ Link hoàn tiền\n\n` +
    `📦 ${result.productName || 'Sản phẩm'}\n` +
    `${priceLine}\n` +
    `${cashLine}\n` +
    `🏷 Mã theo dõi: ${result.subId}\n\n` +
    `🔗 Mua trên ${platformName} (short link):\n${result.shortUrl}\n\n` +
    `⚠️ Bấm short link mới ghi click. Hoàn tất mua trong cùng phiên.`
  );
}

async function cmdBalance(user) {
  const u = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  return (
    `💰 VÍ CỦA BẠN\n\n` +
    `Khả dụng: ${formatVnd(u.balance)}\n` +
    `Đang hold: ${formatVnd(u.held_balance || 0)}\n` +
    `Chờ duyệt: ${formatVnd(u.pending_balance || 0)}\n\n` +
    `Mã GT: ${u.referral_code}\n` +
    `Sub ID: ${generateSubId(u)}`
  );
}

async function cmdOrders(user) {
  const rows = await many(
    `SELECT order_id, cashback_amount, status, source
     FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 5`,
    [user.id]
  );
  if (!rows.length) {
    return '📦 Chưa có đơn. Mua qua link hoàn tiền → admin import báo cáo Aff.';
  }
  return (
    `📦 ĐƠN GẦN ĐÂY\n\n` +
    rows
      .map(
        (o, i) =>
          `${i + 1}. #${o.order_id || '—'} · ${formatVnd(o.cashback_amount)} · ${o.status}`
      )
      .join('\n')
  );
}

async function cmdBind(psid, code) {
  const bindCode = String(code || '').trim();
  if (!/^\d{8}$/.test(bindCode)) {
    return '❌ Mã 8 số. Web → Dashboard → Tạo mã Facebook → gửi: lienket 12345678';
  }
  const user = await one(
    'SELECT * FROM users WHERE facebook_bind_code = ?',
    [bindCode]
  );
  if (
    !user ||
    user.status === 'banned' ||
    !user.facebook_bind_expires_at ||
    new Date(user.facebook_bind_expires_at).getTime() <= Date.now()
  ) {
    return '❌ Mã sai, đã dùng hoặc hết hạn. Tạo mã mới trên website.';
  }

  const linked = await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE users SET facebook_psid = ?, facebook_bind_code = NULL,
        facebook_bind_expires_at = NULL
       WHERE id = ? AND facebook_bind_code = ?`,
      [String(psid), user.id, bindCode]
    );
    if (claimed.changes !== 1) return false;
    await tx.run(
      'UPDATE users SET facebook_psid = NULL WHERE facebook_psid = ? AND id != ?',
      [String(psid), user.id]
    );
    return true;
  });
  if (!linked) {
    return '❌ Mã đã được sử dụng. Hãy tạo mã mới trên website.';
  }

  return (
    `✅ Đã liên kết Facebook Messenger\n` +
    `👤 ${user.name}\n` +
    `📧 ${user.email}\n` +
    `🏷 Sub ID: ${generateSubId(user)}\n\n` +
    `Gửi link Sộp Pe hoặc TikTok Shop để lấy link hoàn tiền!`
  );
}

export async function handleFacebookMessage({ psid, text, name }) {
  const out = await handleFacebookMessageCore({ psid, text, name });
  return withCmdFooter(out);
}

async function handleFacebookMessageCore({ psid, text, name }) {
  if (!psid) return null;
  const raw = (text || '').trim();
  if (!raw) {
    return 'Gửi link Sộp Pe, TikTok Shop hoặc gõ menu nhé!';
  }

  const cmd = raw.replace(/@\w+/g, '').trim();
  const lower = cmd.toLowerCase();

  if (
    /^(menu|help|start|\/start|\/menu|\/help|xin chào|hi|hello)$/i.test(lower)
  ) {
    const menuUser = await ensureFbUser(psid, name);
    if (menuUser.status === 'banned') {
      return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
    }
    const welcome =
      getSetting('facebook_welcome', '') ||
      'Chào bạn! CashZone trên Messenger — dán link Sộp Pe / TikTok Shop để lấy link hoàn tiền.';
    return welcome + '\n\n' + menuText();
  }

  const bindM = cmd.match(
    /^(?:\/)?(?:lienket|li[eê]n\s*k[eê]t|bind)\s*[:=]?\s*(\d{8})$/i
  );
  if (bindM) return cmdBind(psid, bindM[1]);

  if (/^(?:\/)?(?:dangky|đăng\s*ký|register)$/i.test(lower)) {
    const user = await ensureFbUser(psid, name);
    if (user.status === 'banned') {
      return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
    }
    return (
      `✅ Tài khoản Messenger sẵn sàng!\n` +
      `👤 ${user.name}\n` +
      `🏷 Sub ID: ${generateSubId(user)}\n` +
      `Mã GT: ${user.referral_code}\n\n` +
      `Gửi link Sộp Pe hoặc TikTok Shop đi!`
    );
  }

  let user = await findByFb(psid);
  if (!user) user = await ensureFbUser(psid, name);
  if (user.status === 'banned') {
    return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
  }

  if (/^(?:\/)?(?:sodu|số\s*dư|so\s*du|balance|wallet)$/i.test(lower)) {
    return cmdBalance(user);
  }
  if (/^(?:\/)?(?:subid|sub_id|sub)$/i.test(lower)) {
    return `🏷 Sub ID:\n${generateSubId(user)}`;
  }
  if (/^(?:\/)?(?:don|đơn|orders)$/i.test(lower)) {
    return cmdOrders(user);
  }

  const urlMatch = cmd.match(
    /https?:\/\/[^\s]+|(?:(?:(?:s|m|vn|live|sv|www)\.)?shopee\.vn|shopee\.com\.vn|(?:[a-z0-9-]+\.)?shope\.ee|(?:[a-z0-9-]+\.)?shp\.ee|(?:[a-z0-9-]+\.)?lazada\.vn|lzd\.co|(?:[a-z0-9-]+\.)?tiktok\.com|tiki\.vn|ti\.ki|agoda\.com|agoda\.onelink\.me|traveloka\.com|trv\.lk|klook\.com|vexere\.com|vxr\.vn|cellphones\.com\.vn)[^\s]*/i
  );
  if (urlMatch) {
    let url = urlMatch[0];
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      return await cmdLink(user, url);
    } catch (e) {
      return `❌ ${e.message || 'Lỗi tạo link'}`;
    }
  }

  return `Chưa hiểu 😅\n→ Dán link Sộp Pe / TikTok Shop\n→ Hoặc gõ menu`;
}

export async function processFacebookMessagingEvent(event) {
  if (!isFacebookBotEnabled()) return;
  const psid = event?.sender?.id;
  if (!psid) return;

  // message text
  const text =
    event.message?.text ||
    event.message?.quick_reply?.payload ||
    event.postback?.payload ||
    event.postback?.title ||
    '';

  // ignore echoes / delivery
  if (event.message?.is_echo) return;

  try {
    const reply = await handleFacebookMessage({
      psid,
      text,
      name: null,
    });
    if (reply) await sendFacebookText(psid, reply);
  } catch (e) {
    console.error('[fb bot]', e.message);
  }
}

export async function createFacebookBindCode(userId) {
  let code = genBind();
  while (await one('SELECT id FROM users WHERE facebook_bind_code = ?', [code])) {
    code = genBind();
  }
  await run(
    `UPDATE users SET facebook_bind_code = ?, facebook_bind_expires_at = ?
     WHERE id = ?`,
    [code, new Date(Date.now() + 10 * 60 * 1000).toISOString(), userId]
  );
  return code;
}
