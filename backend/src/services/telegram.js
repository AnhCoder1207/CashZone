/**
 * Telegram Bot API
 * - Admin notify (chat_id cố định)
 * - User bot (chat_id = từng user)
 */
import { getSetting, many } from '../db/schema.js';

function clockVn(iso) {
  return new Date(iso).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

export function getTelegramToken() {
  return (
    getSetting('telegram_bot_token', '') ||
    process.env.TELEGRAM_BOT_TOKEN ||
    ''
  ).trim();
}

export function isTelegramBotEnabled() {
  const enabled = getSetting('telegram_bot_enabled', '1') !== '0';
  return enabled && Boolean(getTelegramToken());
}

async function tgApi(method, body) {
  const token = getTelegramToken();
  if (!token) return { ok: false, skipped: true, reason: 'Chưa có TELEGRAM_BOT_TOKEN' };

  const url = `https://api.telegram.org/bot${token}/${method}`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    return data;
  } catch (e) {
    console.error('[tg]', method, e.message);
    return { ok: false, error: e.message };
  }
}

/** Gửi tin tới 1 chat (user hoặc group admin) */
export async function sendTelegramTo(chatId, text, extra = {}) {
  if (!chatId) return { ok: false, error: 'Thiếu chatId' };
  const msgText = String(text).slice(0, 4000);
  const autoHtml = !extra.parse_mode && /<(b|i|u|s|code|pre|a)\b/i.test(msgText);
  const data = await tgApi('sendMessage', {
    chat_id: chatId,
    text: msgText,
    disable_web_page_preview: true,
    ...(autoHtml ? { parse_mode: 'HTML' } : {}),
    ...extra,
  });
  return { ok: Boolean(data.ok), data };
}

/** Notify admin (chat_id cấu hình) */
export async function sendTelegram(text, extra = {}) {
  const chatId = (
    getSetting('telegram_chat_id', '') ||
    process.env.TELEGRAM_CHAT_ID ||
    ''
  ).trim();
  if (!getTelegramToken() || !chatId) {
    return { ok: false, skipped: true, reason: 'Telegram admin chưa cấu hình' };
  }
  return sendTelegramTo(chatId, text, extra);
}

export function notifyNewClaim(payload) {
  const lines = [
    '🧾 CLAIM / BÁO ĐƠN',
    `User: ${payload.userName} (#${payload.userId})`,
    `Mã đơn: ${payload.orderId}`,
    `Giá trị: ${Number(payload.orderAmount || 0).toLocaleString('vi-VN')}đ`,
    `Hoàn: ${Number(payload.cashbackAmount || 0).toLocaleString('vi-VN')}đ`,
    `Fraud: ${payload.fraudScore || 0}`,
  ];
  return sendTelegram(lines.join('\n'));
}

export async function sendTelegramPhoto(photoUrl, caption, extra = {}) {
  const chatId = (
    getSetting('telegram_chat_id', '') ||
    process.env.TELEGRAM_CHAT_ID ||
    ''
  ).trim();
  if (!getTelegramToken() || !chatId) {
    return { ok: false, skipped: true, reason: 'Telegram admin chưa cấu hình' };
  }
  const data = await tgApi('sendPhoto', {
    chat_id: chatId,
    photo: photoUrl,
    caption: String(caption).slice(0, 1024),
    parse_mode: 'HTML',
    ...extra,
  });
  return { ok: Boolean(data.ok), data };
}

export async function notifyWithdraw(payload) {
  const amountStr = Number(payload.amount).toLocaleString('vi-VN');
  const memoContent = `RUT ${payload.id} CASHZONE`;
  
  const lines = [
    `💸 <b>YÊU CẦU RÚT TIỀN MỚI #${payload.id || ''}</b>`,
    `👤 <b>User:</b> ${payload.userName} (ID: <code>${payload.userId}</code>)`,
    `💰 <b>Số tiền:</b> <code>${payload.amount}</code> (${amountStr}đ)`,
    `🏦 <b>Phương thức:</b> ${payload.method === 'bank' ? 'Chuyển Khoản Ngân Hàng' : 'Ví MoMo'}`,
  ];

  if (payload.method === 'bank') {
    const cleanBankCode = String(payload.bankName || 'BANK').split('-')[0].trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const aiCopyString = `${cleanBankCode} ${payload.bankAccount} ${payload.amount} ${memoContent}`;
    
    lines.push(
      ``,
      `📋 <b>THÔNG TIN CHUYỂN KHOẢN (Bấm để Copy):</b>`,
      `🏛 Ngân hàng: <code>${payload.bankName || 'N/A'}</code>`,
      `💳 Số tài khoản: <code>${payload.bankAccount || 'N/A'}</code>`,
      `👤 Chủ tài khoản: <code>${payload.bankHolder || 'N/A'}</code>`,
      `💵 Số tiền CK: <code>${payload.amount}</code>`,
      `📝 Nội dung CK: <code>${memoContent}</code>`,
      ``,
      `⚡️ <b>CHUỖI DÁN AI APP BANKING (1-Chạm dán tự điền):</b>`,
      `<code>${aiCopyString}</code>`
    );
  } else {
    const momoAiString = `${payload.momoPhone} ${payload.amount} ${memoContent}`;
    lines.push(
      ``,
      `📱 <b>THÔNG TIN CHUYỂN VÍ MOMO (Bấm trực tiếp chữ số để Copy):</b>`,
      `📱 <b>SỐ MOMO:</b> <code>${payload.momoPhone}</code>`,
      `💵 <b>Số tiền:</b> <code>${payload.amount}</code> (${amountStr}đ)`,
      `📝 <b>Nội dung CK:</b> <code>${memoContent}</code>`,
      ``,
      `⚡️ <b>CHUỖI DÁN TỰ ĐỘNG CHUYỂN MOMO (1-Chạm Copy):</b>`,
      `<code>${momoAiString}</code>`
    );
  }

  if (payload.cancelUntil) {
    lines.push(
      ``,
      `⏳ Khách còn tự hủy được đến <b>${clockVn(payload.cancelUntil)}</b>. Hãy chuyển sau giờ đó, hoặc bấm <b>Giữ lệnh</b> trước khi chuyển.`
    );
  }

  const inline_keyboard = [];
  const actionRow = [];

  if (payload.method === 'bank' && payload.payoutMode === 'auto') {
    actionRow.push({ text: '⚡ Auto PayOS', callback_data: `wd_payos:${payload.id}` });
  }
  actionRow.push({ text: '✅ Duyệt Chuyển Tiền', callback_data: `wd_manual:${payload.id}` });
  actionRow.push({ text: '❌ Từ Chối', callback_data: `wd_reject:${payload.id}` });
  inline_keyboard.push(actionRow);
  if (payload.cancelUntil) {
    inline_keyboard.unshift([
      { text: '🔒 Giữ lệnh để chuyển ngay', callback_data: `wd_lock:${payload.id}` },
    ]);
  }

  // Nếu là Ngân hàng -> Tạo ảnh QR VietQR chuẩn dựa trên getBankBin
  if (payload.method === 'bank' && payload.bankName && payload.bankAccount) {
    try {
      const { getBankBin } = await import('./vietqr.js');
      const bankBin = getBankBin(payload.bankName) || '970422'; // Default MB
      const qrUrl = `https://img.vietqr.io/image/${bankBin}-${encodeURIComponent(payload.bankAccount)}-compact2.png?amount=${payload.amount}&addInfo=${encodeURIComponent(memoContent)}&accountName=${encodeURIComponent(payload.bankHolder || '')}`;
      
      const photoResult = await sendTelegramPhoto(qrUrl, lines.join('\n'), {
        reply_markup: { inline_keyboard }
      });
      if (photoResult.ok) return photoResult;
    } catch (e) {
      console.error('[tg notifyWithdraw photo error]', e.message);
    }
  }

  // Fallback: Gửi tin nhắn Text nếu gửi ảnh QR không thành công
  return sendTelegram(lines.join('\n'), {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard }
  });
}

export function notifyHoldReleased(count, totalAmount) {
  return sendTelegram(
    `✅ HOLD RELEASE\n${count} đơn → ví\nTổng: ${Number(totalAmount).toLocaleString('vi-VN')}đ`
  );
}

/**
 * Nhắc nhở định kỳ mỗi 30 phút các yêu cầu rút tiền của User mà Admin chưa chuyển khoản (tránh bị trôi tin nhắn)
 */
export async function notifyPendingWithdrawalsReminder() {
  if (!isTelegramBotEnabled()) {
    return { ok: false, skipped: true, reason: 'Telegram bot disabled' };
  }

  // Lệnh khách còn tự hủy được thì chưa nhắc chuyển tiền
  const { withdrawCancelUntil } = await import('./wallet.js');
  const pendingRows = await many(
    `SELECT w.id, w.user_id, w.amount, w.fee, w.method, w.bank_name, w.bank_account, w.bank_holder, w.momo_phone, w.created_at,
            w.status, w.external_payout_ref,
            u.name as user_name, u.email as user_email
     FROM withdraw_requests w
     LEFT JOIN users u ON w.user_id = u.id
     WHERE w.status = 'pending'
     ORDER BY w.id ASC
     LIMIT 15`
  );
  const rows = pendingRows.filter((row) => !withdrawCancelUntil(row));

  if (!rows || rows.length === 0) {
    return { ok: true, count: 0, skipped: true };
  }

  const totalPendingAmount = rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const payoutMode = getSetting('payout_mode', 'manual');
  const nowMs = Date.now();

  const formatWaitTime = (createdAt) => {
    if (!createdAt) return 'vừa tạo';
    const createdMs = new Date(
      String(createdAt).includes('T') ? createdAt : `${createdAt}Z`
    ).getTime();
    if (!Number.isFinite(createdMs)) return 'đang chờ';
    const diffMin = Math.max(1, Math.round((nowMs - createdMs) / 60000));
    if (diffMin < 60) return `${diffMin} phút`;
    const hours = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    return mins > 0 ? `${hours}h ${mins}p` : `${hours} giờ`;
  };

  const lines = [
    `🔔 <b>[NHẮC DUYỆT RÚT TIỀN — ĐỊNH KỲ 30 PHÚT]</b>`,
    `⚠️ Hiện có <b>${rows.length} lệnh rút tiền</b> của User chưa được chuyển khoản!`,
    `💰 Tổng số tiền chờ thanh toán: <b>${totalPendingAmount.toLocaleString('vi-VN')}đ</b>`,
    `━━━━━━━━━━━━━━━━━━`,
  ];

  const inline_keyboard = [];
  const displayRows = rows.slice(0, 6);

  for (let i = 0; i < displayRows.length; i++) {
    const r = displayRows[i];
    const amountNum = Number(r.amount || 0);
    const amountStr = amountNum.toLocaleString('vi-VN');
    const memoContent = `RUT ${r.id} CASHZONE`;
    const waitStr = formatWaitTime(r.created_at);
    const safeUser = String(r.user_name || r.user_email || `User #${r.user_id}`).replace(/[<>&]/g, '');

    if (r.method === 'bank') {
      const cleanBankCode = String(r.bank_name || 'BANK')
        .split('-')[0]
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      const aiCopyString = `${cleanBankCode} ${r.bank_account || ''} ${amountNum} ${memoContent}`;
      lines.push(
        `${i + 1}. <b>Đơn #${r.id}</b> · 👤 ${safeUser} (#${r.user_id}) · ⏳ <i>Chờ ${waitStr}</i>`,
        `   💵 <b>${amountStr}đ</b> — 🏛 <code>${r.bank_name || 'Ngân hàng'}</code>`,
        `   💳 STK: <code>${r.bank_account || 'N/A'}</code> (${String(r.bank_holder || 'N/A').replace(/[<>&]/g, '')})`,
        `   ⚡️ Copy CK nhanh: <code>${aiCopyString}</code>`
      );
    } else {
      const momoCopyString = `${r.momo_phone || ''} ${amountNum} ${memoContent}`;
      lines.push(
        `${i + 1}. <b>Đơn #${r.id}</b> · 👤 ${safeUser} (#${r.user_id}) · ⏳ <i>Chờ ${waitStr}</i>`,
        `   💵 <b>${amountStr}đ</b> — 📱 MoMo: <code>${r.momo_phone || 'N/A'}</code>`,
        `   ⚡️ Copy MoMo nhanh: <code>${momoCopyString}</code>`
      );
    }

    // Thêm hàng nút bấm duyệt nhanh ngay trên tin nhắn nhắc nhở cho 4 đơn đầu tiên
    if (i < 4) {
      const rowBtns = [];
      if (r.method === 'bank' && payoutMode === 'auto') {
        rowBtns.push({ text: `⚡ PayOS #${r.id}`, callback_data: `wd_payos:${r.id}` });
      }
      rowBtns.push({ text: `✅ Duyệt #${r.id} (${amountStr}đ)`, callback_data: `wd_manual:${r.id}` });
      rowBtns.push({ text: `❌ Từ chối #${r.id}`, callback_data: `wd_reject:${r.id}` });
      inline_keyboard.push(rowBtns);
    }
  }

  if (rows.length > displayRows.length) {
    lines.push(`\n<i>...và còn ${rows.length - displayRows.length} lệnh rút tiền khác đang chờ xử lý.</i>`);
  }

  const siteUrl = (getSetting('site_url', '') || process.env.SITE_URL || 'https://cashzone.vn').replace(/\/$/, '');
  inline_keyboard.push([
    { text: '🏦 Mở Quản Lý Rút Tiền Trên Web', url: `${siteUrl}/admin?tab=withdrawals` },
  ]);

  const sendRes = await sendTelegram(lines.join('\n'), {
    parse_mode: 'HTML',
    reply_markup: { inline_keyboard },
  });

  return {
    ok: Boolean(sendRes?.ok),
    count: rows.length,
    totalPendingAmount,
  };
}

let getMeCache = { token: '', expiresAt: 0, value: null };

export async function getMe() {
  const token = getTelegramToken();
  if (!token) return null;
  if (getMeCache.token === token && getMeCache.expiresAt > Date.now()) {
    return getMeCache.value;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    const value = data.ok ? data.result : null;
    getMeCache = {
      token,
      expiresAt: Date.now() + (value ? 60_000 : 15_000),
      value,
    };
    return value;
  } catch {
    getMeCache = { token, expiresAt: Date.now() + 15_000, value: null };
    return null;
  }
}

export async function getUpdates(offset) {
  const token = getTelegramToken();
  if (!token) return [];
  try {
    const url = new URL(`https://api.telegram.org/bot${token}/getUpdates`);
    url.searchParams.set('timeout', '25');
    url.searchParams.set('allowed_updates', JSON.stringify(['message', 'callback_query']));
    if (offset) url.searchParams.set('offset', String(offset));
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(35000) });
    const data = await res.json();
    return data.ok ? data.result || [] : [];
  } catch (e) {
    if (e.name !== 'TimeoutError' && e.name !== 'AbortError') {
      console.error('[tg] getUpdates', e.message);
    }
    return [];
  }
}

export { tgApi };
