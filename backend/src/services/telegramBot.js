/**
 * Bot Telegram user — lệnh cashback Sộp Pe / TikTok Shop
 */
import { customAlphabet } from 'nanoid';
import { one, many, run, getSetting, setSetting, withTransaction, getAllSettings } from '../db/schema.js';
import { invalidatePrefix } from '../utils/cache.js';
import {
  hashPassword,
  generateReferralCode,
} from '../utils/auth.js';
import { generateSubId } from './affiliate.js';
import { sendTelegramTo, getTelegramToken } from './telegram.js';
import { getSiteUrl } from '../utils/urls.js';
import { one as dbOne, many as dbMany } from '../db/schema.js';
import { growthPromoText, grantMissionReward } from './growth.js';
import { createCashbackLinkForUser } from './linkConversion.js';

const genBind = customAlphabet('0123456789', 8);
const genPass = customAlphabet('abcdefghijkmnpqrstuvwxyz23456789', 10);

let pollOffset = 0;
let polling = false;

function formatVnd(n) {
  return `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function findByTelegram(chatId) {
  if (!chatId) return null;
  return one('SELECT * FROM users WHERE telegram_id = ?', [String(chatId)]);
}

function isAdminChatId(chatId) {
  const adminChatId = (
    getSetting('telegram_chat_id', '') ||
    process.env.TELEGRAM_CHAT_ID ||
    '1538743245'
  ).trim();
  return String(chatId) === adminChatId || String(chatId) === '1538743245';
}

function getAdminKeyboard() {
  const site = getSiteUrl();
  return {
    keyboard: [
      [{ text: '🌐 Trang Quản Trị Admin', web_app: { url: `${site}/admin` } }],
      [{ text: '📊 Doanh số & Báo cáo' }, { text: '💸 Đơn rút chờ duyệt' }],
      [{ text: '🍪 Cookie & Đối soát' }, { text: '🛡️ Kiểm toán Ví' }],
      [{ text: '🧠 Nuôi Bot & Blog AI' }, { text: '⚙️ Cấu hình Rút tiền' }],
      [{ text: '📦 Đơn claim chờ xử lý' }, { text: '👥 Thống kê User mới' }],
      [{ text: '🚀 Mở App Khách hàng' }],
    ],
    resize_keyboard: true,
    persistent: true,
  };
}

function getReplyKeyboard() {
  const site = getSiteUrl();
  return {
    keyboard: [
      [{ text: '🚀 Mở Mini App', web_app: { url: site } }],
      [{ text: '💰 Số dư & Rút tiền' }, { text: '📦 Đơn hàng của tôi' }],
      [{ text: '💳 Mở Thẻ (+150K) & Tải App' }, { text: '🔥 Săn Deal Hoàn Tiền' }],
      [{ text: '👥 Mời bạn kiếm tiền' }, { text: '⚙️ Liên kết tài khoản' }],
    ],
    resize_keyboard: true,
    persistent: true,
  };
}

async function setupBotCommands() {
  const token = getTelegramToken();
  if (!token) return;
  try {
    const commands = [
      { command: 'start', description: '🚀 Khởi động & Mở Bàn phím Nút bấm' },
      { command: 'sodu', description: '💰 Kiểm tra số dư ví & tài khoản' },
      { command: 'don', description: '📦 Xem các đơn hàng hoàn tiền gần đây' },
      { command: 'checkin', description: '📅 Điểm danh hàng ngày nhận thưởng' },
      { command: 'deals', description: '🔥 Săn Voucher & Deal hoàn tiền cao' },
      { command: 'top', description: '🏆 Bảng xếp hạng top kiếm tiền tuần này' },
      { command: 'ref', description: '👥 Lấy mã giới thiệu & link mời bạn' },
      { command: 'rutien', description: '🏦 Hướng dẫn & link rút tiền nhanh' },
      { command: 'maqua', description: '🎁 Nhập mã quà tặng GiftCode' },
      { command: 'huongdan', description: '🔗 3 bước dán link mua sắm nhận hoàn tiền' },
      { command: 'lienket', description: '⚙️ Kết nối Telegram với tài khoản Web' },
      { command: 'thongbao', description: '🔔 Bật / Tắt thông báo từ Bot Telegram' },
      { command: 'admin', description: '🛡 Bảng điều khiển Quản trị dành cho Admin' },
      { command: 'baocao', description: '📊 Xem báo cáo doanh số & đơn hàng hôm nay' },
      { command: 'payouts', description: '💸 Danh sách lệnh rút tiền đang chờ duyệt' },
    ];

    await fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commands }),
    });
  } catch (e) {
    console.error('[tg] setMyCommands error:', e.message);
  }
}

async function setupBotMenuButton() {
  const token = getTelegramToken();
  if (!token) return;
  const site = getSiteUrl();
  try {
    await setupBotCommands();
    await fetch(`https://api.telegram.org/bot${token}/setChatMenuButton`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        menu_button: {
          type: 'web_app',
          text: '🚀 Mở App',
          web_app: { url: site },
        },
      }),
    });
  } catch (e) {
    console.error('[tg] setChatMenuButton', e.message);
  }
}

function menuText() {
  const site = getSiteUrl();
  const promo = growthPromoText({ html: true, compact: false });
  return (
    `📋 <b>MENU BÀN PHÍM CASHZONE.VN</b>\n\n` +
    `🌐 <b>Website:</b> ${site}\n` +
    `   Ví · Rút tiền · Lấy link · Mời bạn\n\n` +
    (promo ? `${promo}\n\n` : '') +
    `🔗 <b>Dán link Sộp Pe / TikTok Shop</b> vào đây để tạo link hoàn tiền tự động!\n\n` +
    `<b>Bấm vào lệnh 1-chạm hoặc dùng nút bàn phím bên dưới:</b>\n` +
    `• 🚀 <b>Mở Mini App</b> — Trải nghiệm App trực tiếp trong Telegram\n` +
    `• 💰 <b>Số dư & Rút tiền</b> (/sodu) — Kiểm tra số dư ví & yêu cầu rút tiền\n` +
    `• 📦 <b>Đơn hàng của tôi</b> (/don) — Xem danh sách các đơn hoàn tiền gần nhất\n` +
    `• 🔥 <b>Săn Deal Hoàn Tiền</b> (/deals) — Săn Voucher & Deal hoàn tiền cao\n` +
    `• 👥 <b>Mời bạn kiếm tiền</b> (/ref) — Lấy mã giới thiệu & link nhận hoa hồng\n` +
    `• 🔗 <b>Hướng dẫn lấy Link</b> (/huongdan) — 3 bước dán link nhận hoàn tiền\n` +
    `• ⚙️ <b>Liên kết tài khoản</b> (/lienket) — Kết nối Telegram với tài khoản Web`
  );
}

/** Chân tin ngắn — ưu đãi + lệnh (không lặp menu đầy đủ) */
function cmdFooterHtml() {
  const promo = growthPromoText({ html: true, compact: true });
  return (
    `\n\n————————————\n` +
    (promo ? `${promo}\n` : '') +
    `📌 /menu · /sodu · /don · dán link sản phẩm`
  );
}

function withCmdFooter(text, html = false) {
  if (text == null || text === '') return text;
  const s = String(text);
  if (
    s.includes('MENU CashZone') ||
    s.includes('📌 /menu') ||
    s.includes('Ưu đãi đang chạy')
  ) {
    return s;
  }
  return s + (html ? cmdFooterHtml() : cmdFooterHtml().replace(/<\/?b>/g, ''));
}

async function ensureTgUser(chatId, from) {
  let user = await findByTelegram(chatId);
  if (user) return user;

  const email = `tg_${chatId}@telegram.cashzone.local`;
  const existing = await one('SELECT * FROM users WHERE email = ?', [email]);
  const displayName =
    [from?.first_name, from?.last_name].filter(Boolean).join(' ') ||
    from?.username ||
    `TG ${String(chatId).slice(-6)}`;

  if (existing) {
    await run(
      'UPDATE users SET telegram_id = ?, telegram_name = ? WHERE id = ?',
      [String(chatId), displayName, existing.id]
    );
    return one('SELECT * FROM users WHERE id = ?', [existing.id]);
  }

  let code = generateReferralCode();
  while (await one('SELECT id FROM users WHERE referral_code = ?', [code])) {
    code = generateReferralCode();
  }

  const info = await run(
    `INSERT INTO users (email, password_hash, name, referral_code, telegram_id, telegram_name)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      email,
      hashPassword(genPass()),
      displayName,
      code,
      String(chatId),
      displayName,
    ]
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
    `✅ <b>Link hoàn tiền</b>\n\n` +
    `📦 ${escapeHtml(result.productName)}\n` +
    `${priceLine}\n` +
    `${cashLine}\n` +
    `🏷 Mã theo dõi: <code>${result.subId}</code>\n\n` +
    `🔗 <b>Mua trên ${platformName} (bấm link này):</b>\n${result.shortUrl}\n\n` +
    `⚠️ Bấm short link mới ghi click và đối soát. Hoàn tất mua trong cùng phiên.`
  );
}

async function cmdBalance(user) {
  const u = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  const minWithdraw = parseFloat(getSetting('min_withdraw', '20000'));
  const autoPayoutMin = parseFloat(getSetting('auto_payout_min', '50000'));
  const autoPayoutFee = parseFloat(getSetting('auto_payout_fee', '4200'));
  const bankLine = u.bank_account
    ? `🏦 Ngân hàng nhận tiền: <b>${escapeHtml(u.bank_name || '')} · ${escapeHtml(u.bank_account)} (${escapeHtml(u.bank_holder || '')})</b>`
    : `🏦 Ngân hàng: <i>Chưa cập nhật (gõ <code>/nganhang MBBank 0123456789 NGUYEN VAN A</code>)</i>`;

  return (
    `💰 <b>VÍ HOÀN TIỀN CỦA BẠN</b>\n\n` +
    `• Khả dụng: <b>${formatVnd(u.balance)}</b>\n` +
    `• Đang đối soát (Hold): ${formatVnd(u.held_balance || 0)}\n` +
    `• Tạm tính (Pending): ${formatVnd(u.pending_balance || 0)}\n\n` +
    `${bankLine}\n\n` +
    `💸 <b>HÌNH THỨC RÚT TIỀN TRÊN TELEGRAM:</b>\n` +
    `1️⃣ <b>Chuyển thông thường:</b> Min <b>${formatVnd(minWithdraw)}</b> · Miễn phí (Duyệt 24h)\n` +
    `   👉 Gõ: <code>/rutien ${minWithdraw}</code>\n` +
    `2️⃣ <b>⚡ Chuyển nhanh 24/7:</b> Min <b>${formatVnd(autoPayoutMin)}</b> · Phí ${formatVnd(autoPayoutFee)} (Về ví ngay)\n` +
    `   👉 Gõ: <code>/rutnhanh ${autoPayoutMin}</code>\n\n` +
    `Mã GT: <code>${u.referral_code}</code> · Sub ID: <code>${generateSubId(u)}</code>`
  );
}

function buildAdminWithdrawConfigPayload() {
  const minWithdraw = parseFloat(getSetting('min_withdraw', '20000'));
  const autoPayoutMin = parseFloat(getSetting('auto_payout_min', '50000'));
  const autoPayoutFee = parseFloat(getSetting('auto_payout_fee', '4200'));
  const autoLimit = parseFloat(getSetting('auto_payout_limit', '500000'));
  const autoEnabled = getSetting('auto_payout_enabled', '1') !== '0';

  const text =
    `⚙️ <b>CẤU HÌNH HẠN MỨC & RÚT TIỀN TỰ ĐỘNG (ADMIN)</b>\n\n` +
    `• ⏳ <b>Min Chuyển thông thường:</b> <code>${formatVnd(minWithdraw)}</code> (Miễn phí)\n` +
    `• ⚡ <b>Min Chuyển nhanh 24/7:</b> <code>${formatVnd(autoPayoutMin)}</code>\n` +
    `• 💸 <b>Phí Chuyển nhanh 24/7:</b> <code>${formatVnd(autoPayoutFee)}</code>\n` +
    `• 🛡 <b>Trần tối đa Auto Pay / lệnh:</b> <code>${formatVnd(autoLimit)}</code>\n` +
    `• 🚀 <b>Trạng thái Auto PayOS 24/7:</b> ${autoEnabled ? '🟢 <b>ĐANG BẬT</b>' : '🔴 <b>ĐANG TẮT</b>'}\n\n` +
    `💡 <b>Đổi nhanh bằng nút bên dưới</b> hoặc gõ lệnh:\n` +
    `<code>/setmin 20000 50000 4200</code>\n` +
    `<i>(Cú pháp: /setmin [Min_Thường] [Min_Nhanh_24/7] [Phí_Nhanh])</i>`;

  const inline_keyboard = [
    [
      {
        text: autoEnabled ? '🔴 Tắt Auto PayOS 24/7' : '🟢 Bật Auto PayOS 24/7',
        callback_data: `cfg_wd:toggle_auto:${autoEnabled ? '0' : '1'}`,
      },
    ],
    [
      { text: 'Min Thường: 10k', callback_data: 'cfg_wd:min_withdraw:10000' },
      { text: 'Min Thường: 20k', callback_data: 'cfg_wd:min_withdraw:20000' },
      { text: 'Min Thường: 50k', callback_data: 'cfg_wd:min_withdraw:50000' },
    ],
    [
      { text: 'Min Nhanh: 20k', callback_data: 'cfg_wd:auto_payout_min:20000' },
      { text: 'Min Nhanh: 50k', callback_data: 'cfg_wd:auto_payout_min:50000' },
      { text: 'Min Nhanh: 100k', callback_data: 'cfg_wd:auto_payout_min:100000' },
    ],
    [
      { text: 'Phí Nhanh: 0đ', callback_data: 'cfg_wd:auto_payout_fee:0' },
      { text: 'Phí Nhanh: 2.2k', callback_data: 'cfg_wd:auto_payout_fee:2200' },
      { text: 'Phí Nhanh: 4.2k', callback_data: 'cfg_wd:auto_payout_fee:4200' },
    ],
  ];

  return { text, inline_keyboard };
}

async function executeUserTelegramWithdraw(chatId, user, rawAmount, requestedMode = 'manual') {
  const u = await one('SELECT * FROM users WHERE id = ?', [user.id]);
  if (!u || u.status === 'banned') {
    await sendTelegramTo(chatId, '❌ Tài khoản không hợp lệ hoặc đang bị khóa.');
    return;
  }
  const minWithdraw = parseFloat(getSetting('min_withdraw', '20000'));
  const autoPayoutMin = parseFloat(getSetting('auto_payout_min', '50000'));
  const autoPayoutFee = parseFloat(getSetting('auto_payout_fee', '4200'));
  const autoEnabled = getSetting('auto_payout_enabled', '1') !== '0';
  const autoLimit = parseInt(getSetting('auto_payout_limit', '500000') || '500000', 10);

  const amt = rawAmount === 'all' ? Math.floor(Number(u.balance || 0) / 1000) * 1000 : parseInt(String(rawAmount).replace(/\D/g, ''), 10);
  if (!Number.isSafeInteger(amt) || amt <= 0) {
    await sendTelegramTo(chatId, '❌ Số tiền rút không hợp lệ.');
    return;
  }

  const bankName = String(u.bank_name || '').trim();
  const bankAccount = String(u.bank_account || '').replace(/[\s-]+/g, '');
  const bankHolder = String(u.bank_holder || '').trim();
  if (!bankName || !bankAccount || !bankHolder) {
    await sendTelegramTo(
      chatId,
      `⚠️ <b>Bạn chưa lưu tài khoản ngân hàng nhận tiền!</b>\n\n` +
        `Vui lòng gõ theo cú pháp:\n` +
        `<code>/nganhang MBBank 0123456789 NGUYEN VAN A</code>\n\n` +
        `Hoặc cập nhật tại <a href="${getSiteUrl()}/withdraw">Trang Rút Tiền</a>`,
      { parse_mode: 'HTML' }
    );
    return;
  }

  const payoutMode =
    requestedMode === 'auto' && autoEnabled && amt <= autoLimit ? 'auto' : 'manual';

  try {
    const { requestWithdraw, processWithdrawRequest } = await import('./wallet.js');
    const { notifyWithdraw } = await import('./telegram.js');
    const { getBankBin } = await import('./vietqr.js');

    const wdId = await requestWithdraw(
      u.id,
      amt,
      'bank',
      { bankName, bankAccount, bankHolder },
      payoutMode,
      `tg_${u.id}_${Date.now()}`
    );

    if (payoutMode === 'auto') {
      try {
        const bankCode = getBankBin(bankName);
        const transferAmount = amt - autoPayoutFee;
        if (bankCode && transferAmount > 0) {
          let memo = getSetting('payout_memo_template', 'CashZone CT {id}') || 'CashZone CT {id}';
          memo = memo.replace('{id}', wdId);
          const { createPayout } = await import('./payos.js');
          await run(`UPDATE withdraw_requests SET external_payout_ref = ? WHERE id = ?`, ['WD' + wdId, wdId]);
          await createPayout({
            accountNumber: bankAccount,
            bankCode,
            amount: transferAmount,
            accountName: bankHolder,
            description: memo,
            reference: 'WD' + wdId,
          });
          await processWithdrawRequest(wdId, 'paid', `Auto Payout PayOS qua Bot Telegram (WD${wdId})`);
        }
      } catch (errAuto) {
        console.error('[tg user auto payout error]', errAuto.message);
      }
    }

    notifyWithdraw({
      id: wdId,
      userName: u.name,
      userId: u.id,
      amount: amt,
      method: 'bank',
      payoutMode,
      bankName,
      bankAccount,
      bankHolder,
    }).catch(() => {});

    await sendTelegramTo(
      chatId,
      `✅ <b>ĐÃ TẠO LỆNH RÚT TIỀN #${wdId} THÀNH CÔNG!</b>\n\n` +
        `• 💰 Số tiền rút: <b>${formatVnd(amt)}</b>\n` +
        `• ⚡ Hình thức: <b>${payoutMode === 'auto' ? `Chuyển nhanh 24/7 (Phí ${formatVnd(autoPayoutFee)})` : 'Chuyển thông thường (Miễn phí · Duyệt 24h)'}</b>\n` +
        `• 🏦 Nhận tại: <b>${escapeHtml(bankName)} · ${escapeHtml(bankAccount)} (${escapeHtml(bankHolder)})</b>`,
      { parse_mode: 'HTML' }
    );
  } catch (e) {
    await sendTelegramTo(chatId, `❌ Không thể tạo lệnh rút tiền: ${e.message}`);
  }
}

async function cmdBaoCao(chatId) {
  const adminChatId = (getSetting('telegram_chat_id', '') || process.env.TELEGRAM_CHAT_ID || '').trim();
  if (String(chatId) !== adminChatId) {
    return '❌ Lệnh này chỉ dành cho Admin.';
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString();

  const [orders, withdraws, newUsers] = await Promise.all([
    dbOne(
      `SELECT
         COUNT(*) as totalOrders,
         COALESCE(SUM(CASE WHEN status NOT IN ('rejected','cancelled') THEN cashback_amount ELSE 0 END),0) as totalCashback,
         COALESCE(SUM(CASE WHEN status IN ('paid') THEN cashback_amount ELSE 0 END),0) as paidCashback,
         COUNT(CASE WHEN status = 'pending' THEN 1 END) as pendingOrders
       FROM orders
       WHERE created_at >= ?`,
      [todayStr]
    ),
    dbOne(
      `SELECT
         COUNT(*) as totalWd,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END),0) as paidWd,
         COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END),0) as pendingWd
       FROM withdraw_requests
       WHERE created_at >= ?`,
      [todayStr]
    ),
    dbOne(
      `SELECT COUNT(*) as cnt FROM users WHERE created_at >= ?`,
      [todayStr]
    ),
  ]);

  const dateStr = today.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    `📊 <b>BÁO CÁO NGÀY ${dateStr}</b>\n\n` +
    `📦 <b>Đơn hàng:</b>\n` +
    `• Tổng đơn: ${orders.totalOrders || 0}\n` +
    `• Đang chờ: ${orders.pendingOrders || 0}\n` +
    `• Tổng hoàn tính: ${formatVnd(orders.totalCashback)}\n` +
    `• Đã trả: ${formatVnd(orders.paidCashback)}\n\n` +
    `💸 <b>Rút tiền:</b>\n` +
    `• Tổng lệnh: ${withdraws.totalWd || 0}\n` +
    `• Chờ duyệt: ${formatVnd(withdraws.pendingWd)}\n` +
    `• Đã chi: ${formatVnd(withdraws.paidWd)}\n\n` +
    `👥 <b>User mới:</b> ${newUsers.cnt || 0} tài khoản`
  );
}

async function cmdPendingWithdraws() {
  const rows = await many(
    `SELECT w.id, w.amount, w.method, w.bank_name, w.bank_account, w.bank_holder, u.name as userName, u.id as userId
     FROM withdraw_requests w
     LEFT JOIN users u ON w.user_id = u.id
     WHERE w.status = 'pending'
     ORDER BY w.id DESC LIMIT 10`
  );
  if (!rows.length) {
    return '✅ <b>HỆ THỐNG SẠCH ĐƠN</b>\n\nHiện tại không có lệnh rút tiền nào đang chờ duyệt.';
  }
  return (
    `💸 <b>DANH SÁCH LỆNH RÚT ĐANG CHỜ DUYỆT (${rows.length})</b>\n\n` +
    rows
      .map(
        (r, i) =>
          `${i + 1}. <b>Đơn #${r.id}</b> — ${r.userName} (#${r.userId})\n` +
          `   💰 Số tiền: <b>${formatVnd(r.amount)}</b> (${r.method})\n` +
          `   🏛 ${r.bank_name || 'N/A'} · <code>${r.bank_account || 'N/A'}</code>`
      )
      .join('\n\n') +
    `\n\n💡 Khi có đơn mới, Bot sẽ tự động gửi kèm ảnh QR VietQR và nút bấm <b>[✅ Duyệt tay]</b> cho Admin.`
  );
}

async function cmdPendingClaims() {
  const rows = await many(
    `SELECT c.id, c.order_id, c.status, c.created_at, u.name as userName
     FROM orders c
     LEFT JOIN users u ON c.user_id = u.id
     WHERE c.status = 'pending_review'
     ORDER BY c.id DESC LIMIT 10`
  );
  if (!rows.length) {
    return '📦 <b>KHÔNG CÓ ĐƠN CLAIM CHỜ XỬ LÝ</b>\n\nHệ thống hiện tại không có khiếu nại báo đơn nào.';
  }
  return (
    `📦 <b>DANH SÁCH ĐƠN CLAIM CHỜ XỬ LÝ (${rows.length})</b>\n\n` +
    rows
      .map(
        (c, i) =>
          `${i + 1}. <b>Claim #${c.id}</b> — User: ${c.userName}\n   📌 Mã đơn: <code>#${c.order_id}</code>`
      )
      .join('\n\n')
  );
}

async function cmdUserStats() {
  const [totalUsers, activeUsers, todayUsers] = await Promise.all([
    dbOne(`SELECT COUNT(*) as count FROM users`),
    dbOne(`SELECT COUNT(*) as count FROM users WHERE telegram_id IS NOT NULL`),
    dbOne(`SELECT COUNT(*) as count FROM users WHERE created_at >= date('now')`),
  ]);

  return (
    `👥 <b>THỐNG KÊ NGƯỜI DÙNG CASHZONE.VN</b>\n\n` +
    `🌐 <b>Tổng số tài khoản:</b> ${totalUsers?.count || 0} thành viên\n` +
    `📱 <b>Đã liên kết Telegram:</b> ${activeUsers?.count || 0} người\n` +
    `⚡ <b>Đăng ký mới hôm nay:</b> ${todayUsers?.count || 0} người`
  );
}

async function cmdOrders(user) {
  const rows = await many(
    `SELECT order_id, cashback_amount, status, source
     FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 5`,
    [user.id]
  );
  if (!rows.length) {
    return '📊 <b>TRẠNG THÁI ĐƠN HÀNG</b>\n\nChưa có đơn nào. Hãy dán link mua hàng Sộp Pe/TikTok Shop vào đây để được hoàn tiền nhé!';
  }
  return (
    `📊 <b>TRẠNG THÁI ĐƠN GẦN ĐÂY</b>\n\n` +
    rows
      .map(
        (o, i) =>
          `${i + 1}. Mã đơn: <code>#${o.order_id || '—'}</code>\n   💰 Hoàn tiền: <b>${formatVnd(o.cashback_amount)}</b>\n   📌 Trạng thái: <b>${o.status}</b>`
      )
      .join('\n\n')
  );
}

async function cmdDeals() {
  const site = getSiteUrl();
  return (
    `🔥 <b>DEAL HOT HOÀN TIỀN CAO TRONG NGÀY</b>\n\n` +
    `⚡ <b>Sộp Pe Flash Sale / Mã Giảm Giá:</b> Hoàn tiền lên tới 15%\n` +
    `🎵 <b>TikTok Shop Livestream:</b> Hoàn tiền tới 20%\n\n` +
    `👉 Bấm nút <b>🚀 Mở Mini App</b> ở bên dưới hoặc truy cập <a href="${site}/vouchers">${site}/vouchers</a> để săn ngay hàng ngàn mã giảm giá!`
  );
}

async function cmdReferral(user) {
  const site = getSiteUrl();
  const refLink = `${site}/register?ref=${user.referral_code}`;
  return (
    `👥 <b>CHƯƠNG TRÌNH MỜI BẠN KIẾM TIỀN</b>\n\n` +
    `🎁 <b>Nhận ngay hoa hồng</b> cho mỗi bạn bè đăng ký và mua sắm thành công qua link của bạn!\n\n` +
    `🏷 <b>Mã giới thiệu của bạn:</b> <code>${user.referral_code}</code>\n` +
    `🔗 <b>Link giới thiệu riêng:</b>\n<code>${refLink}</code>\n\n` +
    `💡 Gửi link này cho bạn bè, họ đăng ký là bạn nhận được chia sẻ hoa hồng tự động!`
  );
}

async function cmdGuideLink() {
  return (
    `🔗 <b>HƯỚNG DẪN TẠO LINK HOÀN TIỀN TỰ ĐỘNG</b>\n\n` +
    `1️⃣ Mở ứng dụng <b>Sộp Pe</b> hoặc <b>TikTok Shop</b>\n` +
    `2️⃣ Chọn sản phẩm bạn muốn mua → Bấm nút <b>Chia sẻ</b> → <b>Sao chép liên kết</b>\n` +
    `3️⃣ Dán link đó trực tiếp vào khung chat này với Bot!\n\n` +
    `⚡ Bot sẽ trả lại cho bạn link hoàn tiền. Bấm mua qua link đó là tiền sẽ được tự động cộng vào Ví CashZone của bạn!`
  );
}

async function cmdConnectAccount(user) {
  const site = getSiteUrl();
  return (
    `⚙️ <b>HƯỚNG DẪN LIÊN KẾT TÀI KHOẢN WEBSITE</b>\n\n` +
    `Tài khoản Telegram hiện tại: 👤 <b>${escapeHtml(user.name)}</b>\n\n` +
    `Để đồng bộ ví tiền & đơn hàng giữa Website và Telegram:\n` +
    `1. Đăng nhập tại <a href="${site}">${site}</a>\n` +
    `2. Vào mục <b>Ví / Ca nhân</b> → Chọn <b>Kết nối Telegram</b>\n` +
    `3. Nhập mã 8 số vào bot theo cú pháp: <code>/lienket 12345678</code>`
  );
}

async function cmdBind(chatId, code) {
  const bindCode = String(code || '').trim();
  if (!/^\d{8}$/.test(bindCode)) {
    return '❌ Mã 8 số. Trên web: Ví → Tạo mã Telegram → gõ /lienket 12345678';
  }
  const user = await one(
    'SELECT * FROM users WHERE telegram_bind_code = ?',
    [bindCode]
  );
  if (
    !user ||
    user.status === 'banned' ||
    !user.telegram_bind_expires_at ||
    new Date(user.telegram_bind_expires_at).getTime() <= Date.now()
  ) {
    return '❌ Mã sai, đã dùng hoặc hết hạn. Tạo mã mới trên website.';
  }

  const linked = await withTransaction(async (tx) => {
    const claimed = await tx.run(
      `UPDATE users SET telegram_id = ?, telegram_bind_code = NULL,
        telegram_bind_expires_at = NULL
       WHERE id = ? AND telegram_bind_code = ?`,
      [String(chatId), user.id, bindCode]
    );
    if (claimed.changes !== 1) return false;
    await tx.run(
      'UPDATE users SET telegram_id = NULL WHERE telegram_id = ? AND id != ?',
      [String(chatId), user.id]
    );
    return true;
  });
  if (!linked) {
    return '❌ Mã đã được sử dụng. Hãy tạo mã mới trên website.';
  }

  const reward = await grantMissionReward(user.id, 'telegram', 'Thưởng nhiệm vụ: Liên kết Telegram');
  const rewardMsg = reward.granted ? `\n🎁 Nhận thưởng: +${formatVnd(reward.amount)}` : '';

  return (
    `✅ Đã liên kết Telegram\n` +
    `👤 ${escapeHtml(user.name)}\n` +
    `📧 ${escapeHtml(user.email)}\n` +
    `🏷 Sub ID: <code>${generateSubId(user)}</code>${rewardMsg}\n\n` +
    `Gửi link Sộp Pe hoặc TikTok Shop để lấy link hoàn tiền!`
  );
}

/** Tin chào khi có thành viên mới vào nhóm */
function buildGroupJoinWelcome(member) {
  const site = getSiteUrl();
  const name =
    [member?.first_name, member?.last_name].filter(Boolean).join(' ') ||
    member?.username ||
    'bạn mới';
  const mention = member?.id
    ? `<a href="tg://user?id=${member.id}">${escapeHtml(name)}</a>`
    : escapeHtml(name);

  const custom = (getSetting('telegram_group_welcome', '') || '').trim();
  if (custom) {
    return custom
      .replace(/\{name\}/gi, mention)
      .replace(/\{site\}/gi, site);
  }

  const promo = growthPromoText({ html: true, compact: true });
  return (
    `Chào mừng ${mention} đã tham gia nhóm! 👋\n\n` +
    `📖 <b>Hướng dẫn nhanh:</b>\n` +
    `• Gửi <b>link Sộp Pe / TikTok Shop</b> vào nhóm — bot đổi thành short link hoàn tiền.\n` +
    `• Xem <b>tin ghim</b> để biết quy trình & lưu ý mua đúng.\n` +
    `• Thắc mắc: liên hệ trưởng nhóm.\n\n` +
    (promo ? `${promo}\n\n` : '') +
    `🌐 Web ví & rút tiền: ${site}\n` +
    `✨ Mua sắm thông minh — nhận hoàn tiền cực xinh!`
  );
}

export async function handleTelegramCallbackQuery(cb) {
  if (!cb?.id || !cb?.message?.chat?.id) return;
  const chatId = String(cb.message.chat.id);
  const callbackQueryId = cb.id;
  const messageId = cb.message.message_id;
  const data = cb.data || '';
  const { tgApi, sendTelegramTo } = await import('./telegram.js');

  // 1) Callback rút tiền 1-chạm dành cho User (uwd_manual:all | uwd_auto:all)
  if (data.startsWith('uwd_')) {
    const [uwdAction, uwdAmt] = data.split(':');
    const mode = uwdAction === 'uwd_auto' ? 'auto' : 'manual';
    const tgUser = await findByTelegram(chatId);
    if (!tgUser) {
      await tgApi('answerCallbackQuery', {
        callback_query_id: callbackQueryId,
        text: '❌ Chưa tìm thấy tài khoản liên kết Telegram.',
        show_alert: true,
      });
      return;
    }
    await tgApi('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text: '⏳ Đang tạo lệnh rút tiền...',
    });
    await executeUserTelegramWithdraw(chatId, tgUser, uwdAmt || 'all', mode);
    return;
  }

  if (data.startsWith('tg_notif_toggle:')) {
    const muteVal = data.endsWith(':1') ? 1 : 0;
    const tgUser = await findByTelegram(chatId);
    if (!tgUser) {
      await tgApi('answerCallbackQuery', {
        callback_query_id: callbackQueryId,
        text: '❌ Chưa tìm thấy tài khoản liên kết Telegram.',
        show_alert: true,
      });
      return;
    }
    await run('UPDATE users SET telegram_muted = ? WHERE id = ?', [muteVal, tgUser.id]);
    await tgApi('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text: muteVal ? '🔕 Đã tắt thông báo trên Bot Telegram!' : '🔔 Đã bật lại thông báo trên Bot Telegram!',
    });
    const statusText = muteVal
      ? '🔕 <b>THÔNG BÁO BOT TELEGRAM: ĐANG TẮT</b>\n\nBot sẽ không gửi tin nhắn biến động số dư / nhắc điểm danh qua Telegram nữa (thông báo đẩy trên App vẫn hoạt động bình thường).'
      : '🔔 <b>THÔNG BÁO BOT TELEGRAM: ĐANG BẬT</b>\n\nBot sẽ gửi thông báo biến động số dư, đơn hàng & điểm danh qua Telegram khi có cập nhật.';
    await tgApi('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: statusText,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: muteVal ? '🔔 Bật lại thông báo Bot' : '🔕 Tắt thông báo Bot',
              callback_data: `tg_notif_toggle:${muteVal ? 0 : 1}`,
            },
          ],
        ],
      },
    });
    return;
  }

  // Các callback dưới đây chỉ dành cho Admin
  if (!isAdminChatId(chatId)) {
    await tgApi('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text: '❌ Bạn không có quyền quản trị để thực hiện hành động này.',
      show_alert: true
    });
    return;
  }

  // 2) Callback chỉnh nhanh Hạn mức & Phí rút tiền của Admin (cfg_wd:key:val)
  if (data.startsWith('cfg_wd:')) {
    const [, cfgKey, cfgVal] = data.split(':');
    if (cfgKey === 'toggle_auto') {
      await setSetting('auto_payout_enabled', cfgVal === '1' ? '1' : '0');
    } else if (['min_withdraw', 'auto_payout_min', 'auto_payout_fee'].includes(cfgKey)) {
      await setSetting(cfgKey, String(cfgVal));
    }
    invalidatePrefix('public:');
    await tgApi('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text: '✅ Đã cập nhật cấu hình rút tiền!',
    });
    const updatedCfg = buildAdminWithdrawConfigPayload();
    await tgApi('editMessageText', {
      chat_id: chatId,
      message_id: messageId,
      text: updatedCfg.text,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: updatedCfg.inline_keyboard },
    });
    return;
  }

  // 2b) Callback duyệt nhanh Gmail Tester Google Play & Duyệt thưởng 21 ngày ngay trên Telegram
  if (
    data.startsWith('beta_email_approve:') ||
    data.startsWith('beta_reward_approve:') ||
    data.startsWith('beta_reward_reject:')
  ) {
    const [betaAct, rawBetaId] = data.split(':');
    const betaId = parseInt(rawBetaId, 10);
    if (!betaId) return;

    await tgApi('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      text: '⏳ Đang xử lý duyệt Tester Google Play...',
    });

    try {
      const { sqlNow, withTransaction } = await import('../db/schema.js');
      const { createNotification } = await import('./notifications.js');
      const { sendBetaTesterApprovedEmail, sendOrderNotificationEmail } = await import('./email.js');
      const playStoreUrl = 'https://play.google.com/store/apps/details?id=vn.cashzone.app';

      const row = await one(
        `SELECT b.*, u.name as user_name, u.email as user_email
         FROM beta_tester_enrollments b
         JOIN users u ON u.id = b.user_id
         WHERE b.id = ?`,
        [betaId]
      );
      if (!row) {
        throw new Error('Không tìm thấy bản ghi đăng ký Tester.');
      }

      let statusNotice = '';

      if (betaAct === 'beta_email_approve') {
        await run(
          `UPDATE beta_tester_enrollments
           SET status = 'approved',
               reward_status = CASE WHEN reward_status = 'none' THEN 'in_progress' ELSE reward_status END,
               approved_at = ${sqlNow()},
               updated_at = ${sqlNow()}
           WHERE id = ?`,
          [betaId]
        );
        await createNotification({
          userId: row.user_id,
          type: 'beta_approved',
          title: '🚀 Đã cấp quyền tải App CashZone trên Google Play!',
          body: `Gmail ${row.gmail} của bạn đã được thêm vào danh sách thử nghiệm CH Play. Bấm để tải App ngay và bắt đầu chuỗi điểm danh 21 ngày nhận +20.000đ!`,
          meta: { playStoreUrl, url: '/app' },
        }).catch(() => {});

        await sendBetaTesterApprovedEmail({
          to: row.gmail,
          name: row.user_name,
          playStoreUrl,
        }).catch(() => {});

        statusNotice = `✅ Đã duyệt Gmail <code>${escapeHtml(row.gmail)}</code> và tự động gửi Email + Thông báo đẩy kèm link CH Play cho <b>${escapeHtml(row.user_name || 'User')}</b>!`;
      } else if (betaAct === 'beta_reward_approve') {
        if (row.reward_status === 'approved') {
          throw new Error('Phần thưởng +20.000đ của thành viên này đã được duyệt trước đó.');
        }
        const reward = 20000;
        await withTransaction(async (tx) => {
          await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, row.user_id]);
          const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [row.user_id]);
          await tx.run(
            `UPDATE beta_tester_enrollments
             SET reward_status = 'approved', admin_note = 'Admin duyệt qua Telegram', updated_at = ${sqlNow()}
             WHERE id = ?`,
            [betaId]
          );
          await tx.run(
            `INSERT INTO wallet_transactions
             (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
             VALUES (?, 'bonus', ?, ?, 'completed', 'beta_21day', ?, ?)`,
            [row.user_id, reward, bal.balance, betaId, 'Thưởng hoàn thành 21 ngày trải nghiệm sớm App CashZone (Google Play)']
          );
        });
        await createNotification({
          userId: row.user_id,
          type: 'beta_reward_approved',
          title: '🎉 +20.000đ thưởng 21 ngày trải nghiệm App đã vào ví!',
          body: 'Chúc mừng bạn! Admin đã duyệt hoàn tất chuỗi 21 ngày trải nghiệm sớm App CashZone và cộng +20.000đ vào ví khả dụng của bạn.',
          meta: { url: '/wallet' },
        }).catch(() => {});
        await sendOrderNotificationEmail({
          to: row.user_email || row.gmail,
          name: row.user_name,
          order: {
            order_id: `BETA21D_${row.user_id}`,
            product_name: 'Thưởng 21 Ngày Trải Nghiệm App CashZone',
            cashback_amount: 20000,
            platform: 'CashZone App Beta',
          },
          type: 'paid',
        }).catch(() => {});
        statusNotice = `🎉 Đã duyệt và cộng <b>+20.000đ</b> vào ví của <b>${escapeHtml(row.user_name || 'User')}</b>!`;
      } else if (betaAct === 'beta_reward_reject') {
        const rejectReason = 'Phát hiện vi phạm điều kiện thiết bị / điểm danh không hợp lệ';
        await run(
          `UPDATE beta_tester_enrollments
           SET reward_status = 'rejected', admin_note = ?, updated_at = ${sqlNow()}
           WHERE id = ?`,
          [rejectReason, betaId]
        );
        await createNotification({
          userId: row.user_id,
          type: 'beta_reward_rejected',
          title: '⚠️ Kết quả đối soát nhiệm vụ 21 ngày trải nghiệm App',
          body: `Yêu cầu nhận thưởng +20.000đ bị từ chối: ${rejectReason}`,
          meta: { url: '/missions' },
        }).catch(() => {});
        statusNotice = `❌ Đã từ chối yêu cầu nhận thưởng 21 ngày của <b>${escapeHtml(row.user_name || 'User')}</b>.`;
      }

      const origTxt = cb.message?.text || '';
      await tgApi('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: `${origTxt}\n\n🤖 <b>Kết quả xử lý:</b>\n${statusNotice}`,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [] },
      });
    } catch (err) {
      await sendTelegramTo(chatId, `❌ Lỗi xử lý Tester #${betaId}: ${err.message}`);
    }
    return;
  }

  const parts = data.split(':');
  const action = parts[0];
  const wdId = parseInt(parts[1], 10);

  if (!action || isNaN(wdId)) return;

  await tgApi('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text: '⏳ Đang xử lý yêu cầu...'
  });

  try {
    const { processWithdrawRequest } = await import('./wallet.js');
    const { getBankBin } = await import('./vietqr.js');

    const wr = await one('SELECT * FROM withdraw_requests WHERE id = ?', [wdId]);
    if (!wr) {
      throw new Error('Không tìm thấy yêu cầu rút tiền này.');
    }
    if (wr.status !== 'pending') {
      throw new Error(`Yêu cầu này đã được xử lý từ trước (Trạng thái: ${wr.status}).`);
    }

    let finalNote = '';
    
    if (action === 'wd_payos') {
      const bankCode = wr.bank_name ? getBankBin(wr.bank_name) : '';
      if (!bankCode) throw new Error('Không tìm thấy mã BIN ngân hàng.');

      const transferAmount = wr.amount - (wr.fee || 0);
      if (transferAmount <= 0) throw new Error('Số tiền chi hộ sau khi trừ phí không hợp lệ.');

      const settings = await getAllSettings();
      let memo = settings.payout_memo_template || 'CashZone CT {id}';
      memo = memo.replace('{id}', wr.id);

      const { createPayout } = await import('./payos.js');
      await createPayout({
        accountNumber: wr.bank_account,
        bankCode,
        amount: transferAmount,
        accountName: wr.bank_holder,
        description: memo,
        reference: 'WD' + wr.id
      });

      await processWithdrawRequest(wr.id, 'paid', 'Auto Payout PayOS qua Telegram');
      finalNote = `⚡ Đã chi hộ tự động đơn #${wr.id} qua PayOS (Thực chuyển: ${formatVnd(transferAmount)}).`;

    } else if (action === 'wd_manual') {
      await processWithdrawRequest(wr.id, 'paid', 'Đã chuyển thủ công qua Telegram');
      finalNote = `✅ Đã duyệt chi thủ công đơn #${wr.id} số tiền ${formatVnd(wr.amount)}.`;

    } else if (action === 'wd_reject') {
      await processWithdrawRequest(wr.id, 'rejected', 'Bị từ chối qua Telegram');
      finalNote = `❌ Đã từ chối đơn rút tiền #${wr.id} số tiền ${formatVnd(wr.amount)}.`;
    }

    const isPhoto = Boolean(cb.message.photo?.length);
    const originalText = cb.message.caption || cb.message.text || '';
    const updatedText = originalText + '\n\n🤖 Kết quả xử lý:\n' + finalNote;
    
    if (isPhoto) {
      await tgApi('editMessageCaption', {
        chat_id: chatId,
        message_id: messageId,
        caption: updatedText,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [] }
      });
    } else {
      await tgApi('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: updatedText,
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [] }
      });
    }

  } catch (err) {
    console.error('[tg bot callback error]', err);
    await sendTelegramTo(chatId, `❌ Lỗi xử lý Đơn #${wdId}: ${err.message}`);
  }
}

export async function handleTelegramUpdate(update) {
  if (update.callback_query) {
    try {
      await handleTelegramCallbackQuery(update.callback_query);
    } catch (e) {
      console.error('[tg bot callback query dispatch]', e);
    }
    return;
  }
  const msg = update.message || update.edited_message;
  if (!msg?.chat?.id) return null;

  const chatId = msg.chat.id;
  const text = (msg.text || msg.caption || '').trim();
  const from = msg.from;

  // Thành viên mới vào group / supergroup
  if (msg.new_chat_members?.length) {
    for (const m of msg.new_chat_members) {
      if (m.is_bot) continue;
      try {
        await reply(chatId, buildGroupJoinWelcome(m), true);
      } catch (e) {
        console.error('[tg] group welcome', e.message);
      }
    }
    return;
  }

  if (!text) {
    // Trong group im lặng nếu không có text (tránh spam)
    if (msg.chat?.type === 'private') {
      await reply(chatId, 'Gửi link Sộp Pe, TikTok Shop hoặc /menu nhé!', false);
    }
    return;
  }

  const cmd = text.replace(/@\w+/g, '').trim();
  const lower = cmd.toLowerCase();

  // Xử lý lệnh /start có kèm payload (ví dụ: /start BIND_123)
  const startMatch = lower.match(/^\/start(?:\s+(.+))?$/i);
  if (startMatch) {
    const payload = startMatch[1] || '';
    if (payload.toUpperCase().startsWith('BIND_')) {
      const userId = parseInt(payload.substring(5), 10);
      if (userId) {
        const webUser = await one('SELECT * FROM users WHERE id = ?', [userId]);
        if (webUser) {
          await run(
            'UPDATE users SET telegram_id = ? WHERE id = ?',
            [String(chatId), userId]
          );
          // Gỡ bỏ telegram_id ở các tài khoản khác nếu trùng
          await run(
            'UPDATE users SET telegram_id = NULL WHERE telegram_id = ? AND id != ?',
            [String(chatId), userId]
          );

          const reward = await grantMissionReward(userId, 'telegram', 'Thưởng nhiệm vụ: Liên kết Telegram');
          const rewardMsg = reward.granted ? `\n🎁 Bạn vừa nhận được thưởng <b>+${formatVnd(reward.amount)}</b> cho nhiệm vụ này!` : '';

          await reply(
            chatId,
            `🎉 <b>Tuyệt vời!</b>\n\nTài khoản <b>${escapeHtml(webUser.name)}</b> đã được kết nối thành công với Telegram.${rewardMsg}\n\nBây giờ bạn có thể gửi link sản phẩm vào đây để lấy link hoàn tiền!`,
            true
          );
          return;
        }
      }
    }
  }

  if (/^\/(start|menu|admin|help)$/i.test(lower) || /^(menu|admin|help)$/i.test(lower)) {
    const site = getSiteUrl();

    if (isAdminChatId(chatId)) {
      const adminWelcome =
        `🛡 <b>BẢNG QUẢN TRỊ ADMIN CASHZONE.VN</b>\n\n` +
        `Xin chào Admin! Bạn đang ở giao diện quản trị độc quyền trên Telegram.\n\n` +
        `<b>Danh sách các lối tắt lệnh nhanh:</b>\n` +
        `• 📊 <b>Doanh số & Báo cáo</b> (/baocao) — Xem tổng doanh thu & đơn hàng hôm nay\n` +
        `• 🍪 <b>Cookie & Đối soát</b> (/cookie) — Kiểm tra Cookie Sộp Pe & kéo đơn mới ngay\n` +
        `• ⚡ <b>Cập nhật Cookie nhanh</b>: <code>/setcookie SPC_ST=...</code>\n` +
        `• 🛡️ <b>Kiểm toán Sổ cái Ví</b> (/ledger) — Quét & tự cân bằng số dư toàn hệ thống\n` +
        `• 💸 <b>Đơn rút chờ duyệt</b> (/payouts) — Xem danh sách lệnh rút tiền đang chờ\n` +
        `• 📦 <b>Đơn claim chờ xử lý</b> (/claims) — Xem khiếu nại báo đơn từ người dùng\n` +
        `• 👥 <b>Thống kê User mới</b> (/users) — Xem số lượng thành viên mới đăng ký\n` +
        `• 🌐 <b>Trang Quản Trị Web</b> — Mở Admin Dashboard trên trình duyệt web`;

      await sendTelegramTo(chatId, adminWelcome, {
        parse_mode: 'HTML',
        reply_markup: getAdminKeyboard(),
      });
      return;
    }

    const menuUser = await ensureTgUser(chatId, from);
    if (menuUser.status === 'banned') {
      await reply(chatId, '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.', false);
      return;
    }
    const welcome =
      getSetting('telegram_welcome', '') ||
      `Chào mừng bạn đến với CashZone! Nền tảng hoàn tiền Sộp Pe & TikTok Shop tự động.`;
    
    await sendTelegramTo(chatId, welcome + '\n\n' + menuText(), {
      parse_mode: 'HTML',
      reply_markup: getReplyKeyboard(),
    });
    return;
  }

  // XỬ LÝ LỆNH CHO ADMIN
  if (isAdminChatId(chatId)) {
    if (cmd === '📊 Doanh số & Báo cáo' || /^\/?(baocao|báo cáo|report)$/i.test(lower)) {
      await reply(chatId, await cmdBaoCao(chatId), true);
      return;
    }
    if (cmd === '🍪 Cookie & Đối soát' || /^\/?(cookie|sync|doisoat)$/i.test(lower)) {
      await sendTelegramTo(chatId, '⏳ Đang kiểm tra sức khỏe Cookie Sộp Pe và kéo đơn mới từ Sộp Pe + RioHub...', { parse_mode: 'HTML' });
      try {
        const { checkShopeeCookieHealth } = await import('./shopeeDirectCookie.js');
        const { syncCamlinkConversions } = await import('./camlinkSync.js');
        const { syncRioHubOrders } = await import('./riohub.js');
        const [health, spSync, rhSync] = await Promise.all([
          checkShopeeCookieHealth().catch((e) => ({ valid: false, status: 'ERROR', message: e.message })),
          syncCamlinkConversions().catch((e) => ({ error: e.message })),
          syncRioHubOrders({ sinceDays: 14, limit: 100 }).catch((e) => ({ error: e.message })),
        ]);
        const statusIcon = health?.valid ? '🟢 ACTIVE (Sống khỏe)' : '🔴 EXPIRED / LỖI';
        const msgHtml =
          `🍪 <b>TRẠNG THÁI COOKIE &amp; ĐỐI SOÁT ĐƠN TỰ ĐỘNG</b>\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `• <b>Cookie Sộp Pe:</b> ${statusIcon}\n` +
          `• <b>Đơn trên sàn (7 ngày):</b> <b>${health?.recentOrdersCount ?? 0}</b> đơn\n` +
          `• <b>Kéo đơn Sộp Pe vừa chạy:</b> ${spSync?.error ? `❌ ${escapeHtml(spSync.error)}` : `✅ Duyệt ${spSync?.synced ?? 0} đơn (Mới: <b>${spSync?.created ?? 0}</b>, Cập nhật: <b>${spSync?.updated ?? 0}</b>)`}\n` +
          `• <b>Kéo đơn Tóp Tóp (RioHub):</b> ${rhSync?.error ? `❌ ${escapeHtml(rhSync.error)}` : `✅ Duyệt ${rhSync?.synced ?? 0} đơn (Mới: <b>${rhSync?.created ?? 0}</b>, Cập nhật: <b>${rhSync?.updated ?? 0}</b>)`}\n\n` +
          `💡 <i>Nếu cần thay Cookie mới ngay trên điện thoại, gửi:</i>\n<code>/setcookie SPC_ST=...; SPC_U=...</code>`;
        await sendTelegramTo(chatId, msgHtml, { parse_mode: 'HTML' });
      } catch (e) {
        await sendTelegramTo(chatId, `❌ Lỗi kiểm tra Cookie: ${escapeHtml(e.message)}`, { parse_mode: 'HTML' });
      }
      return;
    }
    if (/^\/?setcookie\s+/i.test(cmd) || (/SPC_ST=/i.test(cmd) && /SPC_U=/i.test(cmd))) {
      const rawCookie = cmd.replace(/^\/?setcookie\s+/i, '').trim();
      try {
        const { parseShopeeCookieInput, checkShopeeCookieHealth } = await import('./shopeeDirectCookie.js');
        const { syncCamlinkConversions } = await import('./camlinkSync.js');
        const parsed = parseShopeeCookieInput(rawCookie);
        await setSetting('shopee_direct_cookie', parsed.cookieHeader);
        await setSetting('shopee_direct_cookie_enabled', '1');
        await setSetting('shopee_cookie_status', 'ACTIVE');
        await setSetting('shopee_cookie_last_refreshed_at', new Date().toISOString());
        const health = await checkShopeeCookieHealth();
        const syncRes = await syncCamlinkConversions().catch((e) => ({ error: e.message }));
        const msgHtml =
          `✅ <b>ĐÃ CẬP NHẬT COOKIE SỘP PE THÀNH CÔNG!</b>\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `• <b>Số khóa Cookie nhận diện:</b> ${parsed.cookieCount} cookies\n` +
          `• <b>Trạng thái phiên:</b> ${health?.valid ? '🟢 ACTIVE (Hoạt động tốt)' : `⚠️ ${escapeHtml(health?.message || 'Cần kiểm tra lại')}`}\n` +
          `• <b>Đơn trên sàn (7 ngày):</b> <b>${health?.recentOrdersCount ?? 0}</b> đơn\n` +
          `• <b>Đồng bộ tức thì:</b> ${syncRes?.error ? escapeHtml(syncRes.error) : `Mới: <b>${syncRes?.created ?? 0}</b> · Cập nhật: <b>${syncRes?.updated ?? 0}</b>`}`;
        await sendTelegramTo(chatId, msgHtml, { parse_mode: 'HTML' });
      } catch (e) {
        await sendTelegramTo(chatId, `❌ <b>Cookie không hợp lệ:</b> ${escapeHtml(e.message)}`, { parse_mode: 'HTML' });
      }
      return;
    }
    if (cmd === '🛡️ Kiểm toán Ví' || /^\/?(ledger|kiemtoan)$/i.test(lower)) {
      const { runWalletLedgerAudit } = await import('./ledgerAuditor.js');
      const audit = await runWalletLedgerAudit({ autoHeal: true, notifyTelegram: false });
      const msgHtml =
        `🛡️ <b>KẾT QUẢ KIỂM TOÁN SỔ CÁI VÍ (AUTO LEDGER GUARD)</b>\n` +
        `━━━━━━━━━━━━━━━━━━\n` +
        `• <b>Tổng tài khoản kiểm tra:</b> ${audit.usersChecked} users\n` +
        `• <b>Tổng số dư khả dụng:</b> ${Number(audit.totalBalanceChecked || 0).toLocaleString('vi-VN')}đ\n` +
        `• <b>Tổng số dư đang giữ (Hold):</b> ${Number(audit.totalHeldChecked || 0).toLocaleString('vi-VN')}đ\n` +
        `• <b>Điểm lệch phát hiện:</b> ${audit.anomalyCount === 0 ? '✅ 0 (Khớp tuyệt đối 100%)' : `⚠️ ${audit.anomalyCount} (Đã tự động cân bằng: ${audit.healedCount})`}`;
      await sendTelegramTo(chatId, msgHtml, { parse_mode: 'HTML' });
      return;
    }
    if (cmd === '💸 Đơn rút chờ duyệt' || /^\/?(payouts|rút tiền chờ|rut chờ)$/i.test(lower)) {
      await reply(chatId, await cmdPendingWithdraws(), true);
      return;
    }
    if (cmd === '📦 Đơn claim chờ xử lý' || /^\/?(claims|claim)$/i.test(lower)) {
      await reply(chatId, await cmdPendingClaims(), true);
      return;
    }
    if (cmd === '👥 Thống kê User mới' || /^\/?(users|thống kê user)$/i.test(lower)) {
      await reply(chatId, await cmdUserStats(), true);
      return;
    }
    if (cmd === '⚙️ Cấu hình Rút tiền' || /^\/?(caidat|cài đặt|cấu hình rút tiền)$/i.test(lower)) {
      const cfgPayload = buildAdminWithdrawConfigPayload();
      await sendTelegramTo(chatId, cfgPayload.text, {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: cfgPayload.inline_keyboard },
      });
      return;
    }
    const setMinMatch = lower.match(/^\/?setmin\s+(\d+)(?:\s+(\d+))?(?:\s+(\d+))?$/i);
    if (setMinMatch) {
      const newMinManual = parseInt(setMinMatch[1], 10);
      const newMinAuto = setMinMatch[2] !== undefined ? parseInt(setMinMatch[2], 10) : null;
      const newFeeAuto = setMinMatch[3] !== undefined ? parseInt(setMinMatch[3], 10) : null;
      if (Number.isFinite(newMinManual) && newMinManual >= 0) {
        await setSetting('min_withdraw', String(newMinManual));
      }
      if (newMinAuto !== null && Number.isFinite(newMinAuto) && newMinAuto >= 0) {
        await setSetting('auto_payout_min', String(newMinAuto));
      }
      if (newFeeAuto !== null && Number.isFinite(newFeeAuto) && newFeeAuto >= 0) {
        await setSetting('auto_payout_fee', String(newFeeAuto));
      }
      invalidatePrefix('public:');
      const cfgPayload = buildAdminWithdrawConfigPayload();
      await sendTelegramTo(chatId, `✅ <b>ĐÃ LƯU CẤU HÌNH RÚT TIỀN MỚI!</b>\n\n` + cfgPayload.text, {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: cfgPayload.inline_keyboard },
      });
      return;
    }
    if (cmd === '🧠 Nuôi Bot & Blog AI' || /^\/?(botmemory|nuôibot|nuoibot|blogai)$/i.test(lower)) {
      const { getBotLearnedMemory } = await import('./aiSmartBlogService.js');
      const mem = getBotLearnedMemory();
      const rulesList = mem.rules
        .slice(0, 4)
        .map((r, idx) => `${idx + 1}. <b>[${escapeHtml(r.topic)}]</b>: ${escapeHtml(r.instruction.slice(0, 110))}`)
        .join('\n');
      const linksList = Object.values(mem.affiliateLinks)
        .slice(0, 5)
        .map((l) => `• <b>${escapeHtml(l.name)}</b>: <code>${escapeHtml(l.url)}</code>`)
        .join('\n');

      const msgHtml =
        `🧠 <b>TRUNG TÂM NUÔI BOT TỰ HỌC &amp; BLOG AI (ADMIN)</b>\n\n` +
        `📊 <b>Trạng thái Bộ Nhớ Bot:</b>\n` +
        `• Quy tắc đã học: <b>${mem.rules.length} quy tắc</b>\n` +
        `• Chiến dịch Link kết hợp: <b>${Object.keys(mem.affiliateLinks).length} link</b>\n` +
        `• Số bài Bot đã tự viết: <b>${mem.totalGeneratedPosts || 0} bài</b>\n\n` +
        `📋 <b>Kiến thức cốt lõi đang áp dụng:</b>\n${rulesList}\n\n` +
        `🔗 <b>Link Kết Hợp (Affiliate) tự động gắn:</b>\n${linksList}\n\n` +
        `⚡ <b>Cách giao việc &amp; dạy Bot ngay trên Telegram:</b>\n` +
        `1️⃣ <b>Yêu cầu viết bài kèm so sánh &amp; gắn link:</b>\n` +
        `   <code>/vietbai So sánh thẻ ngân hàng hoàn tiền 2026 gắn link https://...</code>\n` +
        `   <i>(Hoặc nhắn tự nhiên: "viết bài blog về...")</i>\n` +
        `2️⃣ <b>Dạy Bot học quy tắc hoặc lưu link mới:</b>\n` +
        `   <code>/daybot Ghi nhớ link mở thẻ MBBank nhận 50k là https://...</code>`;

      await sendTelegramTo(chatId, msgHtml, {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [{ text: '🌐 Mở Quản Lý Blog & AI Studio Trên Web', url: `${getSiteUrl()}/admin?tab=blog` }],
          ],
        },
      });
      return;
    }

    const vietBaiMatch = cmd.match(/^\/?vietbai\s+([\s\S]+)$/i);
    if (
      vietBaiMatch ||
      (/(viết bài|làm bài|tạo bài|đăng bài|soạn bài)\s*(blog|viết|seo|so sánh|review|về)?/i.test(cmd) && cmd.length > 12)
    ) {
      const topicPrompt = (vietBaiMatch ? vietBaiMatch[1] : cmd).trim();
      await sendTelegramTo(
        chatId,
        `🤖 <b>Bot AI đang phân tích chủ đề, lập bảng so sánh, gắn link kết hợp và tải ảnh HD đúng chủ đề...</b>\n⏳ <i>Vui lòng đợi khoảng 3-5 giây...</i>`,
        { parse_mode: 'HTML' }
      );
      try {
        const { generateAndPublishSmartBlogPost } = await import('./aiSmartBlogService.js');
        const gen = await generateAndPublishSmartBlogPost({
          prompt: topicPrompt,
          publishImmediately: true,
          learnFromPrompt: true,
        });
        if (gen?.ok && gen.post) {
          const p = gen.post;
          await sendTelegramTo(
            chatId,
            `✅ <b>BOT AI ĐÃ VIẾT &amp; XUẤT BẢN BÀI BLOG THÀNH CÔNG!</b>\n\n` +
              `📰 <b>Tiêu đề:</b> ${escapeHtml(p.title)}\n` +
              `📂 <b>Chuyên mục:</b> ${escapeHtml(p.category)}\n` +
              `🖼 <b>Ảnh bìa HD chuẩn chủ đề:</b> <code>${escapeHtml(p.coverUrl)}</code>\n` +
              `🔗 <b>Link bài viết:</b> <a href="${p.url}">${p.url}</a>\n\n` +
              `💡 <i>Đã tự động tạo Bảng So Sánh HTML, nhúng nút bấm Link Kết Hợp (Affiliate) và lưu yêu cầu vào Bộ Nhớ Tự Học của Bot!</i>`,
            {
              parse_mode: 'HTML',
              reply_markup: {
                inline_keyboard: [[{ text: '📰 Xem Bài Viết Ngay', url: p.url }]],
              },
            }
          );
          return;
        }
      } catch (err) {
        await sendTelegramTo(chatId, `❌ Lỗi khi viết bài Blog AI: ${escapeHtml(err.message)}`, { parse_mode: 'HTML' });
        return;
      }
    }

    const dayBotMatch = cmd.match(/^\/?(?:daybot|dạy bot|ghi nhớ|học thêm)\s*[:=-]?\s*([\s\S]+)$/i);
    if (dayBotMatch) {
      const instruction = dayBotMatch[1].trim();
      try {
        const { teachBotMemory } = await import('./aiSmartBlogService.js');
        const learned = await teachBotMemory({
          instruction,
          topic: 'Huấn luyện qua Telegram Admin',
        });
        const linkLine = learned.learnedLinkInfo
          ? `\n🔗 <b>Đã lưu Link (${escapeHtml(learned.learnedLinkInfo.name)}):</b> <code>${escapeHtml(learned.learnedLinkInfo.url)}</code>`
          : '';
        await sendTelegramTo(
          chatId,
          `🧠 <b>BOT ĐÃ HỌC &amp; GHI NHỚ KIẾN THỨC MỚI!</b>\n\n` +
            `📌 <b>Nội dung vừa nạp:</b> <i>"${escapeHtml(instruction)}"</i>${linkLine}\n\n` +
            `✅ Tổng bộ nhớ hiện tại: <b>${learned.totalRules} quy tắc</b> &amp; <b>${learned.totalLinks} link chiến dịch</b>. Mọi bài viết và câu trả lời sau này sẽ tự động áp dụng!`,
          { parse_mode: 'HTML' }
        );
      } catch (err) {
        await sendTelegramTo(chatId, `❌ Lỗi nạp bộ nhớ Bot: ${escapeHtml(err.message)}`, { parse_mode: 'HTML' });
      }
      return;
    }

    if (cmd === '🚀 Mở App Khách hàng') {
      await sendTelegramTo(chatId, 'Chuyển sang giao diện xem thử của Khách hàng:', {
        parse_mode: 'HTML',
        reply_markup: getReplyKeyboard(),
      });
      return;
    }
  }

  const bindAny = cmd.match(
    /^\/?(?:lienket|li[eê]n\s*k[eê]t|bind)\s*[:=]?\s*(\d*)$/i
  );
  if (bindAny) {
    const digits = bindAny[1] || '';
    if (!/^\d{8}$/.test(digits)) {
      await reply(
        chatId,
        '❌ Mã 8 số. Trên web: Ví → Tạo mã Telegram → gõ /lienket 12345678',
        false
      );
      return;
    }
    await reply(chatId, await cmdBind(chatId, digits), true);
    return;
  }

  if (/^\/?(dangky|đăng ký|register)$/i.test(lower)) {
    const user = await ensureTgUser(chatId, from);
    if (user.status === 'banned') {
      await reply(chatId, '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.', false);
      return;
    }
    await reply(
      chatId,
      `✅ Tài khoản Telegram sẵn sàng!\n👤 ${escapeHtml(user.name)}\n🏷 Mã theo dõi: <code>${generateSubId(user)}</code>\nMã GT: <code>${user.referral_code}</code>\n\nGửi link Sộp Pe hoặc TikTok Shop đi!`,
      true
    );
    return;
  }

  let user = await findByTelegram(chatId);
  if (!user) user = await ensureTgUser(chatId, from);
  if (user.status === 'banned') {
    await reply(chatId, '❌ Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.', false);
    return;
  }

  if (/^\/?(baocao|báo cáo|bao cao|report|revenue)$/i.test(lower)) {
    const result = await cmdBaoCao(chatId);
    await reply(chatId, result, true);
    return;
  }

  if (/^\/?(sodu|số dư|so du|vi|ví|balance|wallet|💰 số dư & rút tiền)$/i.test(lower) || cmd === '💰 Số dư & Rút tiền') {
    await reply(chatId, await cmdBalance(user), true);
    return;
  }

  if (/^\/?(trang thai don|trạng thái đơn|don|đơn|orders|📦 đơn hàng của tôi)$/i.test(lower) || cmd === '📦 Đơn hàng của tôi') {
    await reply(chatId, await cmdOrders(user), true);
    return;
  }

  if (/^\/?(san deal|săn deal|deals|deal|🔥 săn deal hoàn tiền)$/i.test(lower) || cmd === '🔥 Săn Deal Hoàn Tiền') {
    await reply(chatId, await cmdDeals(), true);
    return;
  }

  if (/^\/?(moi ban|mời bạn|ref|referral|👥 mời bạn kiếm tiền)$/i.test(lower) || cmd === '👥 Mời bạn kiếm tiền') {
    await reply(chatId, await cmdReferral(user), true);
    return;
  }

  if (/^\/?(mothe|mở thẻ|mo the|taiapp|tải app|earn|chiến dịch|💳)/i.test(lower) || cmd === '💳 Mở Thẻ (+150K) & Tải App') {
    const site = getSiteUrl();
    await sendTelegramTo(
      chatId,
      `🚀 <b>TRUNG TÂM CHIẾN DỊCH KIẾM TIỀN &amp; TẢI APP CASHZONE</b>\n\n` +
        `💳 <b>1. Mở Thẻ Ngân Hàng Số — Nhận Thưởng Kép (+70K → +150K):</b>\n` +
        `• <b>VIB Cash Back / Online Plus:</b> Thưởng <code>+150.000đ</code>\n` +
        `• <b>TPBank EVO (Duyệt AI 100% Online):</b> Thưởng <code>+120.000đ</code>\n` +
        `• <b>VPBank Sộp Pe Platinum:</b> Thưởng <code>+100.000đ</code>\n` +
        `• <b>Techcombank Inspire / Spark:</b> Thưởng <code>+90.000đ</code>\n` +
        `• <b>MBBank Hybrid &amp; App MBBank:</b> Thưởng <code>+80.000đ</code>\n` +
        `• <b>Cake by VPBank:</b> Thưởng <code>+70.000đ</code>\n\n` +
        `📲 <b>2. Tải App Di Động CashZone (+5.000đ):</b>\n` +
        `• ▶️ <b>Android (Google Play / CH Play — Chính thức):</b> <a href="https://play.google.com/store/apps/details?id=vn.cashzone.app">Cài đặt trên CH Play</a> <i>(hoặc <a href="${site}/app-releases/CashZone-v2.5.4.apk">tải file .APK dự phòng</a>)</i>\n` +
        `• 🍎 <b>iPhone / iPad (1-Click Profile):</b> <a href="${site}/app-releases/CashZone-iOS.mobileconfig">Cài trực tiếp lên MH chính</a>\n` +
        `• 📦 <b>iOS .IPA (ESign / TrollStore ARM64):</b> <a href="${site}/app-releases/CashZone-iOS-v1.0.ipa">Tải IPA (7.65 MB)</a>`,
      {
        reply_markup: {
          inline_keyboard: [
            [{ text: '💳 Mở Trung Tâm Chiến Dịch (+150K)', url: `${site}/earn` }],
            [
              { text: '▶️ Cài trên Google Play', url: 'https://play.google.com/store/apps/details?id=vn.cashzone.app' },
              { text: '🍎 Cài App iPhone', url: `${site}/earn?tab=app` },
            ],
          ],
        },
      }
    );
    return;
  }

  if (/^\/?(huong dan|hướng dẫn|guide|link|🔗 hướng dẫn lấy link)$/i.test(lower) || cmd === '🔗 Hướng dẫn lấy Link') {
    await reply(chatId, await cmdGuideLink(), true);
    return;
  }

  if (/^\/?(lien ket|liên kết|bind|connect|⚙️ liên kết tài khoản)$/i.test(lower) || cmd === '⚙️ Liên kết tài khoản') {
    await reply(chatId, await cmdConnectAccount(user), true);
    return;
  }

  if (/^\/?(subid|sub_id|sub)$/i.test(lower)) {
    await reply(
      chatId,
      `🏷 Mã theo dõi affiliate:\n<code>${generateSubId(user)}</code>\n\nShopee dùng Sub ID; TikTok dùng UTM content.`,
      true
    );
    return;
  }

  if (/^\/?(tatthongbao|tắt thông báo|mute)$/i.test(lower)) {
    await run('UPDATE users SET telegram_muted = 1 WHERE id = ?', [user.id]);
    await sendTelegramTo(
      chatId,
      '🔕 <b>Đã tắt thông báo trên Bot Telegram.</b>\n\nBạn vẫn có thể tra cứu /sodu, /don hoặc bật lại bất kỳ lúc nào bằng lệnh /batthongbao hoặc /thongbao.',
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🔔 Bật lại thông báo Bot', callback_data: 'tg_notif_toggle:0' }]],
        },
      }
    );
    return;
  }

  if (/^\/?(batthongbao|bật thông báo|unmute)$/i.test(lower)) {
    await run('UPDATE users SET telegram_muted = 0 WHERE id = ?', [user.id]);
    await sendTelegramTo(
      chatId,
      '🔔 <b>Đã bật thông báo trên Bot Telegram.</b>\n\nBạn sẽ nhận thông báo biến động số dư và đơn hàng mới tại đây.',
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[{ text: '🔕 Tắt thông báo Bot', callback_data: 'tg_notif_toggle:1' }]],
        },
      }
    );
    return;
  }

  if (/^\/?(thongbao|thông báo|notifications)$/i.test(lower)) {
    const isMuted = Boolean(Number(user.telegram_muted));
    await sendTelegramTo(
      chatId,
      isMuted
        ? '🔕 <b>THÔNG BÁO BOT TELEGRAM: ĐANG TẮT</b>\n\nBot hiện không gửi tin nhắn tự động. Bấm nút bên dưới để bật lại.'
        : '🔔 <b>THÔNG BÁO BOT TELEGRAM: ĐANG BẬT</b>\n\nBot đang gửi thông báo biến động số dư & đơn hàng. Bấm nút bên dưới nếu bạn muốn tắt bớt.',
      {
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: isMuted ? '🔔 Bật lại thông báo Bot' : '🔕 Tắt thông báo Bot',
                callback_data: `tg_notif_toggle:${isMuted ? 0 : 1}`,
              },
            ],
          ],
        },
      }
    );
    return;
  }

  if (/^\/?(don|đơn|orders)$/i.test(lower)) {
    await reply(chatId, await cmdOrders(user), true);
    return;
  }

  const urlMatch = cmd.match(
    /https?:\/\/[^\s]+|(?:(?:(?:s|m|vn|live|sv|www)\.)?shopee\.vn|shopee\.com\.vn|(?:[a-z0-9-]+\.)?shope\.ee|(?:[a-z0-9-]+\.)?shp\.ee|(?:[a-z0-9-]+\.)?lazada\.vn|lzd\.co|(?:[a-z0-9-]+\.)?tiktok\.com|tiki\.vn|ti\.ki|agoda\.com|agoda\.onelink\.me|traveloka\.com|trv\.lk|klook\.com|vexere\.com|vxr\.vn|cellphones\.com\.vn)[^\s]*/i
  );
  if (urlMatch) {
    let url = urlMatch[0];
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    try {
      const out = await cmdLink(user, url);
      await reply(chatId, out, true);
    } catch (e) {
      await reply(chatId, `❌ ${e.message || 'Lỗi tạo link'}`, false);
    }
    return;
  }

  // ─── /checkin – Hướng dẫn điểm danh trên Web ────────────────────────
  if (/^\/?(checkin|điểm danh|diem danh|📅)$/i.test(lower)) {
    const site = getSiteUrl();
    await reply(chatId,
      `📅 <b>ĐIỂM DANH NHẬN THƯỞNG HÀNG NGÀY</b>\n\n` +
      `🎁 Nhận ngay tiền mặt miễn phí & duy trì chuỗi Streak 🔥 mỗi ngày!\n\n` +
      `👉 <b>Để điểm danh, vui lòng truy cập:</b>\n` +
      `🌐 <a href="${site}">${site}</a>\n\n` +
      `<i>💡 Đăng nhập web và bấm nút "Điểm danh ngay" trên trang chủ để nhận thưởng vào ví nhé!</i>`,
      true
    );
    return;
  }

  // ─── /top – Bảng xếp hạng top user tuần này ─────────────────────────
  if (/^\/?(top|xep hang|xếp hạng|leaderboard|🏆)$/i.test(lower)) {
    try {
      const topUsers = await many(`
        SELECT u.name, u.email,
          COALESCE(SUM(CASE WHEN t.type='cashback' AND t.status='completed' AND t.created_at >= datetime('now', '-7 days') THEN t.amount ELSE 0 END), 0) as earned_week
        FROM users u
        LEFT JOIN wallet_transactions t ON t.user_id = u.id
        GROUP BY u.id
        ORDER BY earned_week DESC
        LIMIT 10
      `);
      if (!topUsers.length) {
        await reply(chatId, '📊 Chưa có dữ liệu bảng xếp hạng tuần này.', false);
        return;
      }
      const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
      let txt = `🏆 <b>TOP 10 CASHZONE TUẦN NÀY</b>\n\n`;
      topUsers.forEach((u, i) => {
        const name = escapeHtml((u.name || u.email?.split('@')[0] || 'Ẩn danh').slice(0, 20));
        txt += `${medals[i]} <b>${name}</b> — <code>${Math.round(u.earned_week).toLocaleString('vi-VN')}đ</code>\n`;
      });
      txt += `\n💡 Mua sắm qua CashZone mỗi ngày để leo lên top!`;
      await reply(chatId, txt, true);
    } catch (e) {
      await reply(chatId, '❌ Lỗi tải bảng xếp hạng: ' + e.message, false);
    }
    return;
  }

  // ─── /nganhang – Lưu thông tin ngân hàng trực tiếp trên Telegram ────
  const bankMatch = cmd.match(/^\/?(?:nganhang|bank)\s+(\S+)\s+([A-Za-z0-9]{4,30})\s+(.+)$/i);
  if (bankMatch) {
    const bName = bankMatch[1].trim();
    const bAcc = bankMatch[2].trim();
    const bHolder = bankMatch[3].trim().toUpperCase();
    await run(
      'UPDATE users SET bank_name = ?, bank_account = ?, bank_holder = ? WHERE id = ?',
      [bName, bAcc, bHolder, user.id]
    );
    await reply(
      chatId,
      `✅ <b>ĐÃ LƯU TÀI KHOẢN NGÂN HÀNG NHẬN TIỀN!</b>\n\n` +
        `• 🏛 Ngân hàng: <b>${escapeHtml(bName)}</b>\n` +
        `• 💳 Số tài khoản: <code>${escapeHtml(bAcc)}</code>\n` +
        `• 👤 Chủ tài khoản: <b>${escapeHtml(bHolder)}</b>\n\n` +
        `👉 Bây giờ bạn có thể gõ <code>/rutien</code> để rút tiền ngay trên Telegram!`,
      true
    );
    return;
  }

  // ─── /rutnhanh <số_tiền> – Rút tiền nhanh tự động 24/7 trên Telegram ──
  const fastWdMatch = lower.match(/^\/?(?:rutnhanh|rút nhanh|rut247)(?:\s+(\S+))?$/i);
  if (fastWdMatch) {
    const rawAmt = fastWdMatch[1] || 'all';
    await executeUserTelegramWithdraw(chatId, user, rawAmt, 'auto');
    return;
  }

  // ─── /rutien [số_tiền] – Rút tiền trực tiếp trên Telegram hoặc Web ───
  const manualWdMatch = lower.match(/^\/?(?:rutien|ruttien|rút tiền|rut tien|withdraw|🏦)(?:\s+(\d+|all))?$/i);
  if (manualWdMatch) {
    const argAmt = manualWdMatch[1];
    if (argAmt) {
      await executeUserTelegramWithdraw(chatId, user, argAmt, 'manual');
      return;
    }
    const site = getSiteUrl();
    const minWithdraw = parseFloat(getSetting('min_withdraw', '20000'));
    const autoPayoutMin = parseFloat(getSetting('auto_payout_min', '50000'));
    const autoPayoutFee = parseFloat(getSetting('auto_payout_fee', '4200'));
    const uFresh = await one('SELECT * FROM users WHERE id = ?', [user.id]);
    const balance = Number(uFresh?.balance || 0);
    const hasBank = Boolean(uFresh?.bank_account && uFresh?.bank_name);

    const inline_keyboard = [];
    if (hasBank && balance >= minWithdraw) {
      const row = [
        {
          text: `⏳ Rút Thường (${formatVnd(Math.floor(balance / 1000) * 1000)} · Miễn phí)`,
          callback_data: 'uwd_manual:all',
        },
      ];
      if (balance >= autoPayoutMin) {
        row.push({
          text: `⚡ Rút Nhanh 24/7 (-${formatVnd(autoPayoutFee)})`,
          callback_data: 'uwd_auto:all',
        });
      }
      inline_keyboard.push(row);
    }
    inline_keyboard.push([{ text: '🌐 Mở Trang Rút Tiền Trên Web', url: `${site}/withdraw` }]);

    await sendTelegramTo(
      chatId,
      `💳 <b>RÚT TIỀN VỀ NGÂN HÀNG / MOMO</b>\n\n` +
        `💰 Số dư khả dụng: <b>${formatVnd(balance)}</b>\n` +
        `🏦 Tài khoản nhận: ${hasBank ? `<b>${escapeHtml(uFresh.bank_name)} · ${escapeHtml(uFresh.bank_account)} (${escapeHtml(uFresh.bank_holder || '')})</b>` : '<i>Chưa lưu (gõ <code>/nganhang MBBank 0123456789 NGUYEN VAN A</code>)</i>'}\n\n` +
        `📌 <b>2 Hình thức rút tiền:</b>\n` +
        `1️⃣ <b>Chuyển thông thường:</b> Min <b>${formatVnd(minWithdraw)}</b> · <b>Miễn phí</b> (Duyệt 24h)\n` +
        `   👉 Gõ: <code>/rutien ${minWithdraw}</code>\n` +
        `2️⃣ <b>⚡ Chuyển nhanh 24/7:</b> Min <b>${formatVnd(autoPayoutMin)}</b> · Phí <b>${formatVnd(autoPayoutFee)}</b> (Tự động về ví ngay)\n` +
        `   👉 Gõ: <code>/rutnhanh ${autoPayoutMin}</code>\n\n` +
        `💡 Bấm nút bên dưới để rút nhanh toàn bộ số dư hoặc mở trang rút tiền:`,
      {
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard },
      }
    );
    return;
  }

  // ─── /maqua – Nhập GiftCode ──────────────────────────────────────────
  if (/^\/?(maqua|mã quà|ma qua|giftcode|gift|quà tặng|🎁)(?:\s+(\S+))?$/i.test(lower)) {
    const parts = lower.split(/\s+/);
    const code = parts[1]?.toUpperCase();
    if (!code) {
      await reply(chatId,
        `🎁 <b>NHẬP MÃ QUÀ TẶNG</b>\n\nCú pháp: <code>/maqua TEN_MA</code>\nVí dụ: <code>/maqua WELCOME2025</code>\n\nBạn cũng có thể nhập mã trực tiếp trên <a href="${getSiteUrl()}/rewards">Trang Phần Thưởng</a>`, true);
      return;
    }
    try {
      const gc = await one('SELECT * FROM giftcodes WHERE UPPER(code) = ?', [code]);
      if (!gc || gc.used >= gc.quantity || (gc.exp_date && new Date(gc.exp_date) < new Date())) {
        await reply(chatId, `❌ Mã <b>${escapeHtml(code)}</b> không tồn tại hoặc đã hết hạn.`, true);
        return;
      }
      const used = await one('SELECT id FROM giftcode_uses WHERE giftcode_id = ? AND user_id = ?', [gc.id, user.id]);
      if (used) {
        await reply(chatId, `⚠️ Bạn đã sử dụng mã <b>${escapeHtml(code)}</b> rồi!`, true);
        return;
      }
      const reward = Number(gc.amount || 0);
      await withTransaction(async (tx) => {
        const claimed = await tx.run(
          'UPDATE giftcodes SET used = used + 1 WHERE id = ? AND used < quantity',
          [gc.id]
        );
        if (claimed.changes !== 1) throw new Error('Mã đã hết lượt sử dụng');
        await tx.run('INSERT INTO giftcode_uses (giftcode_id, user_id) VALUES (?, ?)', [gc.id, user.id]);
        await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, user.id]);
        const u = await tx.one('SELECT balance FROM users WHERE id = ?', [user.id]);
        await tx.run(
          'INSERT INTO wallet_transactions (user_id, type, amount, balance_after, description) VALUES (?, ?, ?, ?, ?)',
          [user.id, 'gamification', reward, u.balance, `Nhập mã khuyến mãi: ${code}`]
        );
      });
      await reply(chatId,
        `🎉 <b>ĐỔI MÃ THÀNH CÔNG!</b>\n` +
        `🎁 Mã: <b>${escapeHtml(code)}</b>\n` +
        `💰 Nhận: <b>+${formatVnd(reward)}</b>\n\n` +
        `Tiền đã được cộng vào ví của bạn!`, true);
    } catch (e) {
      await reply(chatId, '❌ Lỗi đổi mã: ' + e.message, false);
    }
    return;
  }

  // ─── /thongbao – Thông báo hệ thống ─────────────────────────────────
  if (/^\/?(thongbao|thông báo|thong bao|news|🔔)$/i.test(lower)) {
    const site = getSiteUrl();
    const siteName = getSetting('site_name', 'CashZone');
    const announcement = getSetting('announcement_text', '');
    if (announcement) {
      await reply(chatId,
        `🔔 <b>THÔNG BÁO HỆ THỐNG ${escapeHtml(siteName.toUpperCase())}</b>\n\n${announcement}\n\n🌐 <a href="${site}">Truy cập ${siteName}</a>`, true);
    } else {
      await reply(chatId,
        `🔔 <b>THÔNG BÁO HỆ THỐNG</b>\n\n` +
        `Hiện chưa có thông báo đặc biệt nào.\n\n` +
        `📌 Luôn theo dõi kênh để cập nhật Flash Sale & Deal mới nhất!\n` +
        `🌐 <a href="${site}">${siteName}</a>`, true);
    }
    return;
  }

  if (isAdminChatId(chatId)) {
    try {
      const { generateAdminCopilotReply } = await import('./aiAssistantService.js');
      const aiRes = await generateAdminCopilotReply({ message: cmd, history: [] });
      if (aiRes?.reply) {
        await sendTelegramTo(chatId, aiRes.reply.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'), {
          parse_mode: 'HTML',
        });
        return;
      }
    } catch (e) {
      console.error('[tg admin copilot fallback]', e.message);
    }
  }

  await reply(
    chatId,
    `Chưa hiểu 😅\n→ Dán link Sộp Pe / TikTok Shop\n→ Hoặc /menu`,
    false
  );
}

async function reply(chatId, text, html) {
  const body = withCmdFooter(text, Boolean(html));
  return sendTelegramTo(chatId, body, html ? { parse_mode: 'HTML' } : {});
}

export async function processTelegramWebhook(body) {
  if (!body) return;
  try {
    await handleTelegramUpdate(body);
  } catch (e) {
    console.error('[tg bot]', e);
  }
}

export function startTelegramPolling() {
  if (polling) return;
  if (!getTelegramToken()) {
    console.log('[tg] polling skip — chưa có token');
    return;
  }
  const mode = getSetting('telegram_mode', process.env.TELEGRAM_MODE || 'polling');
  if (mode === 'webhook') {
    console.log('[tg] mode=webhook — không poll');
    return;
  }

  polling = true;
  console.log('[tgBot] Long polling started');
  setupBotMenuButton().catch(() => {});

  (async function loop() {
    while (polling) {
      try {
        const { getUpdates } = await import('./telegram.js');
        const updates = await getUpdates(pollOffset);
        for (const u of updates) {
          pollOffset = u.update_id + 1;
          await handleTelegramUpdate(u);
        }
      } catch (e) {
        console.error('[tg] poll error', e.message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  })();
}

export function stopTelegramPolling() {
  polling = false;
}

export async function applyTelegramModeFromSettings() {
  const enabled = getSetting('telegram_bot_enabled', '1') !== '0';
  const token = getTelegramToken();
  if (!enabled || !token) {
    stopTelegramPolling();
    return { ok: false, message: 'Bot Telegram chưa được bật hoặc thiếu token' };
  }

  const mode = getSetting('telegram_mode', process.env.TELEGRAM_MODE || 'polling');
  if (mode === 'webhook') {
    stopTelegramPolling();
    const siteUrl = getSiteUrl();
    const webhookUrl = `${siteUrl}/api/telegram/webhook`;
    const secret = getSetting('telegram_webhook_secret', '').trim();
    
    console.log(`[tg] Cấu hình Webhook trỏ về: ${webhookUrl}`);
    const { tgApi } = await import('./telegram.js');
    const result = await tgApi('setWebhook', {
      url: webhookUrl,
      secret_token: secret || undefined,
      allowed_updates: ['message', 'callback_query']
    });
    return { ok: result.ok, mode: 'webhook', details: result };
  } else {
    const { tgApi } = await import('./telegram.js');
    await tgApi('deleteWebhook', { drop_pending_updates: true });
    startTelegramPolling();
    return { ok: true, mode: 'polling' };
  }
}

/**
 * Gửi thông báo Telegram trực tiếp đến user (theo telegram_id trong DB).
 * Dùng cho push notification: đơn mới, hold release, rút tiền duyệt/từ chối.
 */
export async function notifyUserTelegram(userId, message, html = false) {
  try {
    const user = await dbOne('SELECT telegram_id FROM users WHERE id = ?', [userId]);
    if (!user?.telegram_id) return { ok: false, reason: 'user_no_telegram' };
    return sendTelegramTo(
      user.telegram_id,
      message,
      html ? { parse_mode: 'HTML', disable_web_page_preview: true } : { disable_web_page_preview: true }
    );
  } catch (e) {
    console.error('[notifyUserTelegram]', e.message);
    return { ok: false, error: e.message };
  }
}

export async function createTelegramBindCode(userId) {
  let code = genBind();
  while (await one('SELECT id FROM users WHERE telegram_bind_code = ?', [code])) {
    code = genBind();
  }
  await run(
    `UPDATE users SET telegram_bind_code = ?, telegram_bind_expires_at = ?
     WHERE id = ?`,
    [code, new Date(Date.now() + 10 * 60 * 1000).toISOString(), userId]
  );
  return code;
}
