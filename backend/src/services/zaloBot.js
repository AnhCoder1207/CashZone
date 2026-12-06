/**
 * Zalo cashback bot logic (plain text).
 * Dùng chung cho:
 *  - Zalo OA OpenAPI (webhook)
 *  - zca-js personal account (listener)
 *
 * ⚠️ Personal (zca-js) là unofficial — rủi ro khóa acc. Nên dùng ACC PHỤ.
 */
import { customAlphabet } from 'nanoid';
import { one, run, many, getSetting, withTransaction } from '../db/schema.js';
import {
  hashPassword,
  generateReferralCode,
} from '../utils/auth.js';
import { generateSubId } from './affiliate.js';
import { sendZaloText } from './zalo.js';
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
    `📋 MENU CashZone\n\n` +
    `🌐 Website: ${site}\n` +
    `   Ví · rút tiền · lấy link · mời bạn\n\n` +
    (promo ? `${promo}\n\n` : '') +
    `🔗 Gửi link Sộp Pe / TikTok Shop — lấy link hoàn tiền\n` +
    `💰 sodu — số dư ví\n` +
    `🏷 subid — mã tracking Aff\n` +
    `📦 don — đơn gần đây\n` +
    `🔑 lienket 12345678 — gắn TK web (mã 8 số từ Dashboard)\n` +
    `📝 dangky — tạo TK nhanh (chỉ bot; login web cần liên kết)\n` +
    `❓ menu — menu này\n\n` +
    `Liên kết web:\n` +
    `1) Mở ${site} → đăng ký/login\n` +
    `2) Dashboard → Tạo mã Zalo\n` +
    `3) Gửi: lienket 12345678\n` +
    `→ Cùng ví / sub_id với website\n\n` +
    `Mẹo: chỉ cần dán link shopee.vn!`
  );
}

/** Chân trang lệnh — gắn dưới mọi tin (trừ menu đầy đủ) */
function cmdFooter() {
  const promo = growthPromoText({ compact: true });
  return (
    `\n\n————————————\n` +
    (promo ? `${promo}\n\n` : '') +
    `📌 Lệnh bot (gõ):\n` +
    `• menu — xem hướng dẫn\n` +
    `• sodu — số dư ví\n` +
    `• don — đơn gần đây\n` +
    `• subid — mã tracking Aff\n` +
    `• lienket 12345678 — gắn TK web\n` +
    `• dangky — tạo TK nhanh trên bot\n` +
    `🔗 Hoặc dán link Sộp Pe / TikTok Shop để lấy short link hoàn tiền`
  );
}

function withCmdFooter(text) {
  if (text == null || text === '') return text;
  const s = String(text);
  if (
    s.includes('📋 MENU CashZone') ||
    s.includes('📌 Lệnh bot') ||
    s.includes('🎁 Ưu đãi đang chạy')
  ) {
    return s;
  }
  // Giữ dưới giới hạn Zalo ~1900 ký tự
  const footer = cmdFooter();
  const max = 1900;
  if (s.length + footer.length <= max) return s + footer;
  const cut = Math.max(0, max - footer.length - 20);
  return s.slice(0, cut) + '…' + footer;
}

async function findByZalo(zaloUserId) {
  if (!zaloUserId) return null;
  return one('SELECT * FROM users WHERE zalo_id = ?', [String(zaloUserId)]);
}

async function ensureZaloUser(zaloUserId, displayName) {
  let user = await findByZalo(zaloUserId);
  if (user) return user;

  const email = `zalo_${zaloUserId}@zalo.cashzone.local`;
  const existing = await one('SELECT * FROM users WHERE email = ?', [email]);
  const name =
    (displayName && String(displayName).trim()) ||
    `Zalo ${String(zaloUserId).slice(-6)}`;

  if (existing) {
    await run('UPDATE users SET zalo_id = ?, zalo_name = ? WHERE id = ?', [
      String(zaloUserId),
      name,
      existing.id,
    ]);
    return one('SELECT * FROM users WHERE id = ?', [existing.id]);
  }

  let code = generateReferralCode();
  while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
    code = generateReferralCode();
  }

  const info = await run(
    `INSERT INTO users (email, password_hash, name, referral_code, zalo_id, zalo_name)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [email, hashPassword(genPass()), name, code, String(zaloUserId), name]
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
    `🔗 Mua trên ${platformName} (bấm link này):\n${result.shortUrl}\n\n` +
    `⚠️ Bấm short link mới ghi click và đối soát. Hoàn tất mua trong cùng phiên.`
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
          `${i + 1}. #${o.order_id || '—'} · ${formatVnd(o.cashback_amount)} · ${o.status}${
            o.source === 'import' ? ' (auto)' : ''
          }`
      )
      .join('\n')
  );
}

async function cmdBind(zaloUserId, code) {
  const bindCode = String(code || '').trim();
  if (!/^\d{8}$/.test(bindCode)) {
    return '❌ Mã 8 số. Trên web: Ví → Tạo mã Zalo → nhắn: lienket 12345678';
  }
  const user = await one('SELECT * FROM users WHERE zalo_bind_code = ?', [
    bindCode,
  ]);
  if (
    !user ||
    user.status === 'banned' ||
    !user.zalo_bind_expires_at ||
    new Date(user.zalo_bind_expires_at).getTime() <= Date.now()
  ) {
    return '❌ Mã sai, đã dùng hoặc hết hạn. Tạo mã mới trên website.';
  }

  const linked = await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE users SET zalo_id = ?, zalo_bind_code = NULL,
        zalo_bind_expires_at = NULL
       WHERE id = ? AND zalo_bind_code = ?`,
      [String(zaloUserId), user.id, bindCode]
    );
    if (claimed.changes !== 1) return false;
    await tx.run(
      'UPDATE users SET zalo_id = NULL WHERE zalo_id = ? AND id != ?',
      [String(zaloUserId), user.id]
    );
    return true;
  });
  if (!linked) {
    return '❌ Mã đã được sử dụng. Hãy tạo mã mới trên website.';
  }

  return (
    `✅ Đã liên kết Zalo\n` +
    `👤 ${user.name}\n` +
    `📧 ${user.email}\n` +
    `🏷 Sub ID: ${generateSubId(user)}\n\n` +
    `Gửi link Sộp Pe hoặc TikTok Shop để lấy link hoàn tiền!`
  );
}

/**
 * Xử lý 1 tin nhắn Zalo → trả chuỗi reply (không gửi).
 * Mọi tin (trừ menu đầy đủ) đều có chân trang lệnh bot.
 */
export async function handleZaloMessage({
  zaloUserId,
  text,
  displayName,
  eventName,
}) {
  if (!zaloUserId) return null;

  const out = await handleZaloMessageCore({
    zaloUserId,
    text,
    displayName,
    eventName,
  });
  return withCmdFooter(out);
}

async function handleZaloMessageCore({
  zaloUserId,
  text,
  displayName,
  eventName,
}) {
  const raw = (text || '').trim();
  if (!raw) {
    return 'Gửi link Sộp Pe, TikTok Shop hoặc gõ menu nhé!';
  }

  const cmd = raw.replace(/@\w+/g, '').trim();
  const lower = cmd.toLowerCase();

  if (
    /^(menu|help|start|\/start|\/menu|\/help)$/i.test(lower) ||
    lower === 'hi' ||
    lower === 'hello' ||
    lower === 'xin chào'
  ) {
    const menuUser = await ensureZaloUser(zaloUserId, displayName);
    if (menuUser.status === 'banned') {
      return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
    }
    const site = getSiteUrl();
    const welcome =
      getSetting('zalo_welcome', '') ||
      `Chào bạn! CashZone — dán link Sộp Pe / TikTok Shop để lấy link hoàn tiền.\n🌐 Web: ${site}`;
    return welcome + '\n\n' + menuText();
  }

  const bindAny = cmd.match(
    /^(?:\/)?(?:lienket|li[eê]n\s*k[eê]t|bind)\s*[:=]?\s*(\d*)$/i
  );
  if (bindAny) {
    const digits = bindAny[1] || '';
    if (!/^\d{8}$/.test(digits)) {
      return '❌ Mã 8 số. Trên web: Ví → Tạo mã Zalo → nhắn: lienket 12345678';
    }
    return cmdBind(zaloUserId, digits);
  }

  if (/^(?:\/)?(?:dangky|đăng\s*ký|register)$/i.test(lower)) {
    const user = await ensureZaloUser(zaloUserId, displayName);
    if (user.status === 'banned') {
      return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
    }
    return (
      `✅ Tài khoản Zalo sẵn sàng!\n` +
      `👤 ${user.name}\n` +
      `🏷 Sub ID: ${generateSubId(user)}\n` +
      `Mã GT: ${user.referral_code}\n\n` +
      `Gửi link Sộp Pe hoặc TikTok Shop đi!`
    );
  }

  let user = await findByZalo(zaloUserId);
  if (!user) user = await ensureZaloUser(zaloUserId, displayName);
  if (user.status === 'banned') {
    return '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.';
  }

  if (/^(?:\/)?(?:sodu|số\s*dư|so\s*du|vi|ví|balance|wallet)$/i.test(lower)) {
    return cmdBalance(user);
  }

  if (/^(?:\/)?(?:subid|sub_id|sub)$/i.test(lower)) {
    return (
      `🏷 Mã theo dõi affiliate:\n${generateSubId(user)}\n\n` +
      `Sộp Pe dùng Sub ID; TikTok dùng UTM content.`
    );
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

  // OA stub path: empty event without text
  if (eventName && !text) {
    return getSetting('zalo_welcome', '') || menuText();
  }

  return `Chưa hiểu 😅\n→ Dán link Sộp Pe / TikTok Shop\n→ Hoặc gõ menu`;
}

/**
 * OA webhook: xử lý + gửi qua OpenAPI (nếu có token).
 */
export async function processAndReply({ zaloUserId, text, eventName, displayName }) {
  const reply = await handleZaloMessage({
    zaloUserId,
    text,
    eventName,
    displayName,
  });
  if (reply && zaloUserId) {
    // Ưu tiên zca personal nếu đang online
    try {
      const { isZcaOnline, sendZcaText } = await import('./zcaPersonal.js');
      if (isZcaOnline()) {
        await sendZcaText(zaloUserId, reply);
        return reply;
      }
    } catch {
      /* fall through OA */
    }
    await sendZaloText(zaloUserId, reply);
  }
  return reply;
}

export async function createBindCode(userId) {
  let code = genBind();
  while (await one('SELECT id FROM users WHERE zalo_bind_code = ?', [code])) {
    code = genBind();
  }
  await run(
    `UPDATE users SET zalo_bind_code = ?, zalo_bind_expires_at = ?
     WHERE id = ?`,
    [code, new Date(Date.now() + 10 * 60 * 1000).toISOString(), userId]
  );
  return code;
}
