/**
 * Gửi email — Dual Provider: Resend Primary (cashzone.vn) & Resend Backup (recashvn.com)
 */
import { getSetting } from '../db/schema.js';

export function getSiteUrl() {
  return (
    process.env.SITE_URL ||
    getSetting('site_url', 'https://cashzone.vn')
  ).replace(/\/$/, '');
}

export function isEmailConfigured() {
  if (process.env.RESEND_API_KEY) return true;
  if (process.env.RESEND_API_KEY_2) return true;
  if (process.env.BREVO_API_KEY) return true;
  if (process.env.SMTP_HOST && process.env.SMTP_USER) return true;
  if (process.env.EMAIL_DEV_LOG === '1') return true;
  return false;
}

export async function sendViaResend({ to, subject, html, text, apiKey, fromAddress }) {
  if (!apiKey) return { ok: false, error: 'Chưa cấu hình API Key' };

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        reply_to: process.env.RESEND_REPLY_TO || 'hotro@cashzone.vn',
        subject,
        html,
        text: text || undefined,
        headers: {
          'X-Entity-Ref-ID': `cz-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[email:resend:error]', data);
      return { ok: false, error: data.message || 'Lỗi gửi mail qua Resend' };
    }
    return { ok: true, id: data.id, provider: 'resend', sender: fromAddress };
  } catch (e) {
    console.error('[email:resend:exception]', e.message);
    return { ok: false, error: e.message };
  }
}

export async function sendViaBrevo({ to, subject, html, text }) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, error: 'Chưa cấu hình BREVO_API_KEY' };

  const rawFrom = process.env.BREVO_FROM || 'CashZone.Vn <hotro@recashvn.com>';
  const match = rawFrom.match(/^(.+?)\s*<([^>]+)>$/);
  const senderName = match ? match[1].trim() : 'CashZone.Vn';
  const senderEmail = match ? match[2].trim() : rawFrom.trim();

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        replyTo: { email: process.env.RESEND_REPLY_TO || 'hotro@cashzone.vn', name: 'CashZone.Vn' },
        subject,
        htmlContent: html,
        textContent: text || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[email:brevo:error]', data);
      return { ok: false, error: data.message || 'Lỗi gửi mail qua Brevo API' };
    }
    return { ok: true, id: data.messageId, provider: 'brevo', sender: `${senderName} <${senderEmail}>` };
  } catch (e) {
    console.error('[email:brevo:exception]', e.message);
    return { ok: false, error: e.message };
  }
}

export async function sendViaSmtp({ to, subject, html, text }) {
  try {
    const nodemailer = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: process.env.BREVO_FROM || process.env.RESEND_FROM || 'CashZone <hotro@recashvn.com>',
      to,
      subject,
      html,
      text,
    });
    return { ok: true, provider: 'smtp' };
  } catch (e) {
    console.error('[email:smtp]', e.message);
    return { ok: false, error: e.message };
  }
}

export async function sendEmail({ to, subject, html, text, forceProvider = null }) {
  if (process.env.EMAIL_DEV_LOG === '1' || !isEmailConfigured()) {
    console.log('[email:dev]', { to, subject, text: text || html?.slice(0, 200) });
    if (!isEmailConfigured() && process.env.EMAIL_DEV_LOG !== '1') {
      return { ok: false, skipped: true, reason: 'Email chưa cấu hình Resend' };
    }
    return { ok: true, provider: 'dev-log' };
  }

  let lastError = null;

  // 1. Gửi qua Resend Primary (cashzone.vn)
  const key1 = process.env.RESEND_API_KEY;
  const from1 = process.env.RESEND_FROM || 'CashZone <hotro@cashzone.vn>';
  if (key1 && (!forceProvider || forceProvider === 'resend1')) {
    const res = await sendViaResend({ to, subject, html, text, apiKey: key1, fromAddress: from1 });
    if (res.ok) return res;
    console.warn(`[email] Resend Primary thất bại (${res.error}), tự động xoay vòng sang Backup Key...`);
    lastError = res.error;
  }

  // 2. Xoay vòng (Failover) qua Resend Backup (recashvn.com)
  const key2 = process.env.RESEND_API_KEY_2;
  const from2 = process.env.RESEND_FROM_2 || 'CashZone <hotro@recashvn.com>';
  if (key2 && (!forceProvider || forceProvider === 'resend2')) {
    const res = await sendViaResend({ to, subject, html, text, apiKey: key2, fromAddress: from2 });
    if (res.ok) {
      console.log(`[email] Đã gửi thành công qua Resend Backup (${from2})!`);
      return res;
    }
    console.warn(`[email] Resend Backup cũng thất bại (${res.error}), tự động xoay vòng sang Brevo API...`);
    lastError = res.error;
  }

  // 3. Xoay vòng qua Brevo HTTP API (300 mail/ngày, domain đã xác thực recashvn.com)
  if (process.env.BREVO_API_KEY && (!forceProvider || forceProvider === 'brevo')) {
    const res = await sendViaBrevo({ to, subject, html, text });
    if (res.ok) {
      console.log(`[email] Đã gửi thành công qua Brevo API (${res.sender})!`);
      return res;
    }
    console.warn(`[email] Brevo API thất bại (${res.error}).`);
    lastError = res.error;
  }

  // 4. Dự phòng cuối cùng sang SMTP (Nếu có)
  if (process.env.SMTP_HOST && process.env.SMTP_USER && (!forceProvider || forceProvider === 'smtp')) {
    const res = await sendViaSmtp({ to, subject, html, text });
    if (res.ok) return res;
    lastError = res.error;
  }

  return { ok: false, error: lastError || 'Tất cả cấu hình email đều thất bại' };
}

/**
 * MASTER CORPORATE EMAIL LAYOUT WRAPPER
 * Đồng bộ Header Logo, Phông chữ, Màu sắc & Footer cho toàn bộ email hệ thống
 */
function renderCorporateEmailLayout({ title, contentHtml }) {
  const siteUrl = getSiteUrl();
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title || 'CashZone.Vn')}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="table-layout:fixed;background-color:#f4f6f8">
    <tr>
      <td align="center" style="padding:40px 16px">
        <!-- MAIN CONTAINER -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:540px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 1px 3px rgba(0,0,0,0.04)">
          
          <!-- LOGO HEADER -->
          <tr>
            <td align="center" style="padding:36px 32px 24px;border-bottom:1px solid #f3f4f6">
              <a href="${siteUrl}" target="_blank" style="text-decoration:none">
                <table border="0" cellpadding="0" cellspacing="0" style="margin:0 auto">
                  <tr>
                    <td style="font-size:30px;font-weight:900;letter-spacing:-0.5px;font-family:Arial,sans-serif;line-height:1">
                      <span style="color:#00a870">Cash</span><span style="color:#111827">Zone</span>
                    </td>
                    <td style="padding-left:5px">
                      <span style="background:#ff5722;color:#ffffff;font-size:11px;font-weight:800;padding:3px 6px;border-radius:4px;letter-spacing:0.5px;display:inline-block">.VN</span>
                    </td>
                  </tr>
                </table>
                <div style="font-size:11px;color:#6b7280;font-weight:600;margin-top:6px;letter-spacing:1.5px;text-transform:uppercase">
                  Hoàn Tiền Mua Sắm
                </div>
              </a>
            </td>
          </tr>

          <!-- CONTENT BODY -->
          <tr>
            <td style="padding:36px 32px 32px">
              ${contentHtml}
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td style="padding:24px 32px;background-color:#fafafa;border-top:1px solid #f3f4f6;text-align:center;font-size:12px;color:#6b7280;line-height:1.6">
              <div style="font-weight:600;color:#374151;margin-bottom:4px">
                CashZone.Vn — Nền tảng Hoàn tiền Sộp Pe & TikTok Shop
              </div>
              <div>
                Bộ phận hỗ trợ: <a href="mailto:hotro@cashzone.vn" style="color:#4b5563;text-decoration:underline">hotro@cashzone.vn</a> &bull; Website: <a href="${siteUrl}" style="color:#4b5563;text-decoration:underline">cashzone.vn</a>
              </div>
              <div style="margin-top:12px;font-size:11px;color:#9ca3af">
                Email này được gửi tự động. Vui lòng an tâm nếu bạn không thực hiện yêu cầu này.
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// 1. Email Xác minh tài khoản
export async function sendEmailVerificationCode({ to, name, code, expiresMinutes, magicLink, forceProvider = null }) {
  const safeName = escapeHtml(name || 'Quý khách');
  const ttl = Math.max(1, Math.round(Number(expiresMinutes) || 10));
  const siteUrl = getSiteUrl();
  const subject = code
    ? `Mã OTP xác minh tài khoản của bạn là: ${code} - CashZone.Vn`
    : `Xác minh địa chỉ email tài khoản của bạn - CashZone.Vn`;
  const text = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    `Cảm ơn bạn đã đăng ký tài khoản tại CashZone.Vn.`,
    '',
    ...(magicLink
      ? [
          `Nhấp vào liên kết sau để xác minh địa chỉ email của bạn:`,
          magicLink,
          '',
          `Hoặc sử dụng mã xác thực OTP 6 số: ${code} (Có hiệu lực trong ${ttl} phút)`,
        ]
      : [
          `Mã xác thực OTP của bạn là: ${code} (Có hiệu lực trong ${ttl} phút)`,
        ]),
    '',
    'Trân trọng,',
    'Đội ngũ CashZone.Vn',
    'Bộ phận hỗ trợ: cashzonevn@gmail.com | Website: https://cashzone.vn',
  ].join('\n');
  
  const contentHtml = `
    <h1 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.2px">
      Xác minh địa chỉ email
    </h1>
    
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,<br>
      Cảm ơn bạn đã tạo tài khoản tại CashZone.Vn. Vui lòng xác minh địa chỉ email này để kích hoạt đầy đủ tính năng tài khoản của bạn.
    </p>

    ${magicLink ? `
    <!-- PRIMARY CTA BUTTON -->
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:28px 0">
      <tr>
        <td align="center">
          <a href="${magicLink}" target="_blank" style="display:inline-block;background-color:#00a870;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 32px;border-radius:6px;letter-spacing:0.5px;text-align:center">
            XÁC MINH ĐỊA CHỈ EMAIL
          </a>
        </td>
      </tr>
    </table>

    <!-- DIVIDER -->
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:28px 0 20px">
      <tr>
        <td style="border-bottom:1px solid #e5e7eb;height:1px;line-height:1px;font-size:1px">&nbsp;</td>
        <td style="font-size:12px;color:#9ca3af;padding:0 12px;white-space:nowrap">HOẶC SỬ DỤNG MÃ OTP</td>
        <td style="border-bottom:1px solid #e5e7eb;height:1px;line-height:1px;font-size:1px">&nbsp;</td>
      </tr>
    </table>

    <!-- OTP BOX -->
    <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:18px;text-align:center">
      <div style="font-size:12px;color:#6b7280;font-weight:600;margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px">Mã xác thực dự phòng</div>
      <div style="font-size:28px;font-weight:800;letter-spacing:8px;color:#111827;font-family:'Courier New',Monaco,monospace">${code}</div>
      <div style="font-size:12px;color:#9ca3af;margin-top:6px">Hiệu lực trong ${ttl} phút</div>
    </div>
    ` : `
    <!-- OTP ONLY BOX -->
    <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:24px;text-align:center;margin:24px 0">
      <div style="font-size:12px;color:#6b7280;font-weight:600;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px">Mã xác thực OTP của bạn</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:10px;color:#111827;font-family:'Courier New',Monaco,monospace">${code}</div>
      <div style="font-size:12px;color:#9ca3af;margin-top:8px">Mã có hiệu lực trong ${ttl} phút</div>
    </div>
    `}

    <p style="margin:28px 0 0;font-size:12px;line-height:1.5;color:#9ca3af;border-top:1px solid #f3f4f6;padding-top:20px">
      Nếu liên kết trên không thể nhấp vào, hãy dán đường dẫn sau vào trình duyệt:<br>
      <span style="color:#00a870;word-break:break-all;">${magicLink || '#'}</span>
    </p>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 2. Email Đặt lại mật khẩu
export async function sendPasswordResetEmail({ to, name, resetUrl, forceProvider = null }) {
  const safeName = escapeHtml(name || 'Quý khách');
  const subject = `Yêu cầu đặt lại mật khẩu - CashZone.Vn`;
  const text = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    `Bạn vừa yêu cầu đặt lại mật khẩu tài khoản tại CashZone.Vn.`,
    `Truy cập liên kết sau (hết hạn trong 1 giờ):`,
    resetUrl,
    '',
    'Nếu không phải bạn, vui lòng an tâm bỏ qua email này.',
  ].join('\n');
  
  const contentHtml = `
    <h1 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.2px">
      Đặt lại mật khẩu tài khoản
    </h1>
    
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,<br>
      Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản CashZone.Vn của bạn. Vui lòng nhấp vào nút bên dưới để tiến hành thiết lập mật khẩu mới (Liên kết có hiệu lực trong <strong>1 giờ</strong>):
    </p>

    <!-- PRIMARY CTA BUTTON -->
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:28px 0">
      <tr>
        <td align="center">
          <a href="${resetUrl}" target="_blank" style="display:inline-block;background-color:#00a870;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 32px;border-radius:6px;letter-spacing:0.5px;text-align:center">
            ĐẶT LẠI MẬT KHẨU NGAY
          </a>
        </td>
      </tr>
    </table>

    <p style="margin:28px 0 0;font-size:12px;line-height:1.5;color:#9ca3af;border-top:1px solid #f3f4f6;padding-top:20px">
      Nếu nút bấm trên không hoạt động, dán đường dẫn sau vào trình duyệt:<br>
      <span style="color:#00a870;word-break:break-all;">${resetUrl}</span>
    </p>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 3. Email Mã OTP Rút Tiền
export async function sendWithdrawOtpEmail({ to, name, code, amount, expiresMinutes, forceProvider = null }) {
  const safeName = escapeHtml(name || 'Quý khách');
  const ttl = Math.max(1, Math.round(Number(expiresMinutes) || 10));
  const numAmt = Number(amount || 0);
  const amountStr = numAmt.toLocaleString('vi-VN') + 'đ';
  const subject = numAmt > 0
    ? `Mã OTP ${code} - Xác nhận rút ${amountStr} - CashZone.Vn`
    : `Mã OTP ${code} - Xác nhận giao dịch rút tiền - CashZone.Vn`;

  const text = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    `Bạn đang thực hiện yêu cầu rút ${amountStr} từ ví CashZone.Vn.`,
    `Mã OTP xác nhận của bạn là: ${code} (Có hiệu lực trong ${ttl} phút).`,
    '',
    'Vui lòng không chia sẻ mã này cho bất kỳ ai.',
  ].join('\n');

  const contentHtml = `
    <h1 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.2px">
      Xác thực giao dịch rút tiền
    </h1>
    
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,<br>
      Bạn đang yêu cầu rút <strong>${amountStr}</strong> từ tài khoản CashZone.Vn. Vui lòng nhập mã OTP dưới đây để hoàn tất giao dịch:
    </p>

    <!-- OTP BOX -->
    <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:22px;text-align:center;margin:24px 0">
      <div style="font-size:12px;color:#6b7280;font-weight:600;margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px">Mã OTP giao dịch rút tiền</div>
      <div style="font-size:32px;font-weight:900;letter-spacing:10px;color:#111827;font-family:'Courier New',Monaco,monospace">${code}</div>
      <div style="font-size:12px;color:#9ca3af;margin-top:8px">Mã có hiệu lực trong ${ttl} phút</div>
    </div>

    <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#ef4444;border-top:1px solid #f3f4f6;padding-top:16px">
      ⚠️ Vì lý do an toàn tài chính, tuyệt đối KHÔNG chia sẻ mã OTP này cho bất kỳ ai.
    </p>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 4. Email Thông Báo Đơn Hàng Hoàn Tiền & Đối Soát
export async function sendOrderNotificationEmail({ to, name, order, type = 'pending', forceProvider = null }) {
  const safeName = escapeHtml(name || 'Quý khách');
  const amountStr = Number(order.cashback_amount || 0).toLocaleString('vi-VN') + 'đ';
  const siteUrl = getSiteUrl();
  
  let subject = '';
  let title = '';
  let subtitle = '';
  let badgeColor = '#00a870';
  let statusNoteHtml = '';

  const platformLabel =
    String(order.order_id || '').startsWith('BANK_') || order.platform === 'bank'
      ? 'Chiến dịch Ngân hàng Số'
      : order.platform === 'shopee'
        ? 'Sộp Pe'
        : order.platform === 'tiktok'
          ? 'TikTok Shop'
          : order.platform || 'Sộp Pe';

  if (type === 'pending') {
    subject = `Đơn hàng hoàn tiền mới được ghi nhận - CashZone.Vn`;
    title = 'Ghi nhận đơn hàng mới';
    subtitle = 'Chúng tôi vừa ghi nhận 1 đơn hàng mới mua sắm qua liên kết của bạn.';
    badgeColor = '#f59e0b';
  } else if (type === 'reconciling') {
    subject = `⏳ Đơn hàng #${order.order_id || ''} đang được đối soát - CashZone.Vn`;
    title = 'Đơn hàng đang được đối soát';
    subtitle = 'Yêu cầu của bạn đã được chuyển sang bộ phận đối soát với đối tác. Thời gian kiểm tra dự kiến từ 24h - 48h (hoặc theo kỳ đối soát chiến dịch). Chúng tôi sẽ thông báo ngay khi hoàn tất!';
    badgeColor = '#2563eb';
  } else if (type === 'paid') {
    subject = `🎉 Chúc mừng! Bạn vừa được cộng +${amountStr} vào ví - CashZone.Vn`;
    title = 'Đối soát hoàn tất — Tiền đã vào ví!';
    subtitle = 'Đơn hàng của bạn đã hoàn tất đối soát thành công và tiền thưởng/tiền hoàn đã được cộng vào Ví khả dụng CashZone.';
    badgeColor = '#00a870';
  } else if (type === 'held') {
    subject = `✅ Đơn hàng #${order.order_id || ''} đã đối soát thành công - CashZone.Vn`;
    title = 'Đơn hàng đã được duyệt đối soát';
    subtitle = 'Đơn hàng của bạn đã được đối soát hợp lệ và đang trong thời gian giữ tiền trước khi mở khóa về ví khả dụng.';
    badgeColor = '#2563eb';
  } else if (type === 'rejected') {
    subject = `⚠️ Thông báo kết quả đối soát đơn #${order.order_id || ''} - CashZone.Vn`;
    title = 'Đơn hàng chưa đạt điều kiện đối soát';
    subtitle = 'Rất tiếc, đơn hàng của bạn chưa được đối tác xác nhận hợp lệ trong kỳ đối soát này.';
    badgeColor = '#ef4444';
    if (order.admin_note) {
      statusNoteHtml = `
        <div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:12px 16px;margin:16px 0;font-size:13px;color:#991b1b">
          <strong>Lý do từ bộ phận đối soát:</strong> ${escapeHtml(order.admin_note)}
        </div>`;
    }
  }

  const text = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    subtitle,
    '',
    `Mã đơn hàng: ${order.order_id || 'N/A'}`,
    `Sản phẩm / Chiến dịch: ${order.product_name || 'Đơn hàng mua sắm'}`,
    `Số tiền thưởng/hoàn: ${amountStr}`,
    `Nền tảng: ${platformLabel}`,
    order.admin_note ? `Ghi chú đối soát: ${order.admin_note}` : '',
    '',
    'Trân trọng,',
    'CashZone.Vn',
  ].filter(Boolean).join('\n');

  const contentHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.2px">
      ${title}
    </h1>
    
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,<br>
      ${subtitle}
    </p>

    ${statusNoteHtml}

    <!-- ORDER DETAILS CARD -->
    <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:20px;margin:20px 0">
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size:14px;color:#374151">
        <tr>
          <td style="padding:8px 0;color:#6b7280">Mã đơn hàng:</td>
          <td align="right" style="padding:8px 0;font-weight:700;font-family:monospace">#${escapeHtml(order.order_id || 'N/A')}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#6b7280;border-top:1px dashed #e5e7eb">Sản phẩm / Chiến dịch:</td>
          <td align="right" style="padding:8px 0;font-weight:600;max-width:220px;border-top:1px dashed #e5e7eb">${escapeHtml(order.product_name || 'Đơn hàng mua sắm')}</td>
        </tr>
        <tr>
          <td style="padding:8px 0;color:#6b7280;border-top:1px dashed #e5e7eb">Nền tảng:</td>
          <td align="right" style="padding:8px 0;font-weight:600;border-top:1px dashed #e5e7eb">${escapeHtml(platformLabel)}</td>
        </tr>
        <tr>
          <td style="padding:12px 0 4px;color:#111827;font-weight:700;border-top:1px solid #e5e7eb">Mức thưởng / Tiền hoàn:</td>
          <td align="right" style="padding:12px 0 4px;font-weight:900;font-size:20px;color:${badgeColor};border-top:1px solid #e5e7eb">${amountStr}</td>
        </tr>
      </table>
    </div>

    <!-- CTA BUTTON -->
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:24px 0 8px">
      <tr>
        <td align="center">
          <a href="${siteUrl}/orders" target="_blank" style="display:inline-block;background-color:#111827;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;padding:12px 28px;border-radius:6px;letter-spacing:0.5px">
            XEM TRẠNG THÁI ĐƠN HÀNG
          </a>
        </td>
      </tr>
    </table>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 4b. Email Duyệt Đăng Ký Thử Nghiệm Ứng Dụng Android (Google Play Closed Testing)
export async function sendBetaTesterApprovedEmail({
  to,
  name,
  playStoreUrl = 'https://play.google.com/store/apps/details?id=vn.cashzone.app',
  forceProvider = null,
}) {
  const safeName = escapeHtml(name || 'Bạn');
  const siteUrl = getSiteUrl();
  const subject = `🚀 Chúc mừng! Email của bạn đã được cấp quyền tải App CashZone trên Google Play`;

  const text = [
    `Xin chào ${name || 'Bạn'},`,
    '',
    `Chúc mừng bạn! Email (${to}) của bạn đã được Ban Quản Trị CashZone thêm vào danh sách Người dùng thử nghiệm chính thức trên Google Play (CH Play).`,
    '',
    `CÁC BƯỚC TẢI APP & NHẬN THƯỞNG 20.000Đ:`,
    `1. Đảm bảo ứng dụng CH Play trên điện thoại Android của bạn đang đăng nhập đúng tài khoản Gmail: ${to}`,
    `2. Nhấn vào đường dẫn Google Play chính thức dưới đây để chấp nhận lời mời và cài đặt ứng dụng:`,
    playStoreUrl,
    `3. Mở ứng dụng CashZone, đăng nhập tài khoản và tham gia nhiệm vụ "Thử Thách 21 Ngày Trải Nghiệm App Sớm" tại mục Nhiệm Vụ để nhận ngay 20.000đ vào ví!`,
    '',
    `Trân trọng,`,
    `Đội ngũ CashZone.Vn`,
  ].join('\n');

  const contentHtml = `
    <div style="display:inline-block;background-color:#ecfdf5;color:#059669;font-size:11px;font-weight:800;padding:4px 12px;border-radius:99px;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:14px">
      ✓ ĐÃ KÍCH HOẠT QUYỀN GOOGLE PLAY TESTER
    </div>

    <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;color:#111827;letter-spacing:-0.3px">
      Sẵn sàng tải App CashZone trên CH Play!
    </h1>

    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,<br>
      Tài khoản Gmail <strong>${escapeHtml(to)}</strong> của bạn đã được Admin phê duyệt vào danh sách trải nghiệm sớm ứng dụng <strong>CashZone Android</strong> trên Google Play Store.
    </p>

    <div style="background-color:#f8fafc;border-left:4px solid #00a870;border-radius:0 8px 8px 0;padding:14px 16px;margin:16px 0;font-size:13px;color:#334155;line-height:1.6">
      <div style="font-weight:700;color:#0f172a;margin-bottom:6px">📌 Hướng dẫn 3 bước cài đặt chuẩn:</div>
      <div><strong>Bước 1:</strong> Mở CH Play trên điện thoại Android và kiểm tra đã đăng nhập đúng Gmail <strong>${escapeHtml(to)}</strong>.</div>
      <div style="margin-top:4px"><strong>Bước 2:</strong> Nhấn nút <strong>"Tải App Trên Google Play"</strong> bên dưới (Bấm <em>Trở thành người thử nghiệm / Cài đặt</em> nếu được hỏi).</div>
      <div style="margin-top:4px"><strong>Bước 3:</strong> Mở app CashZone và điểm danh chuỗi <strong>21 Ngày Trải Nghiệm</strong> trong mục Nhiệm vụ để nhận thưởng <strong>+20.000đ</strong>!</div>
    </div>

    <!-- PRIMARY CTA BUTTON -->
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:26px 0">
      <tr>
        <td align="center">
          <a href="${escapeHtml(playStoreUrl)}" target="_blank" style="display:inline-block;background-color:#00a870;color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;padding:14px 32px;border-radius:8px;letter-spacing:0.4px;box-shadow:0 4px 12px rgba(0,168,112,0.25)">
            📲 TẢI APP TRÊN GOOGLE PLAY NGAY
          </a>
        </td>
      </tr>
    </table>

    <!-- REWARD HIGHLIGHT BOX -->
    <div style="background-color:#fffbeb;border:1px dashed #f59e0b;border-radius:10px;padding:16px;text-align:center;margin:20px 0">
      <div style="font-size:14px;font-weight:800;color:#b45309">🎁 ĐẶC QUYỀN TESTER ĐỜI ĐẦU: +20.000Đ TIỀN MẶT</div>
      <div style="font-size:12px;color:#78350f;margin-top:4px;line-height:1.5">
        Duy trì điểm danh đủ chuỗi 21 ngày trải nghiệm app sớm để mở khóa phần thưởng <strong>+20.000đ</strong> cộng thẳng vào số dư rút tiền! (Mỗi thiết bị chỉ áp dụng 1 tài khoản duy nhất).
      </div>
      <div style="margin-top:10px">
        <a href="${siteUrl}/missions" target="_blank" style="font-size:12px;font-weight:700;color:#059669;text-decoration:underline">
          👉 Vào Trung tâm Nhiệm vụ để bắt đầu điểm danh ngày 1 &rarr;
        </a>
      </div>
    </div>

    <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#9ca3af;border-top:1px solid #f3f4f6;padding-top:16px">
      Link trực tiếp CH Play: <a href="${escapeHtml(playStoreUrl)}" style="color:#00a870;word-break:break-all">${escapeHtml(playStoreUrl)}</a>
    </p>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 4b. Email mời tải App CH Play cho chiến dịch Tester (Giao diện chuẩn Google Play Store + Tracking)
export async function sendBetaInviteEmail({
  to,
  name,
  inviteToken,
  rewardAmount = 20000,
  targetDays = 21,
  milestones = [
    { day: 3, reward: 1000 },
    { day: 7, reward: 3000 },
    { day: 14, reward: 6000 },
    { day: 21, reward: 10000 },
  ],
  forceProvider = null,
}) {
  const safeName = escapeHtml(name || 'Bạn');
  const siteUrl = getSiteUrl();
  const safeToken = encodeURIComponent(String(inviteToken || 'preview'));
  const playOptInDirectUrl = 'https://play.google.com/apps/testing/vn.cashzone.app';
  const playStoreDirectUrl = 'https://play.google.com/store/apps/details?id=vn.cashzone.app';
  const missionsUrl = `${siteUrl}/missions?inv=${safeToken}`;
  const rewardStr = Number(rewardAmount || 20000).toLocaleString('vi-VN');
  const iconUrl = `${siteUrl}/icon-192-v2026.png`;

  const subject = `Thông báo kích hoạt quyền trải nghiệm ứng dụng CashZone trên Google Play - CashZone.Vn`;

  const text = [
    `Xin chào ${name || 'Bạn'},`,
    '',
    `Địa chỉ Gmail (${to}) của bạn đã được cập nhật vào danh sách người dùng trải nghiệm ứng dụng CashZone trên Google Play (CH Play).`,
    '',
    `Hướng dẫn cài đặt ứng dụng trên điện thoại Android:`,
    `- Bước 1 (Xác nhận tham gia trên Google Play): ${playOptInDirectUrl}`,
    `- Bước 2 (Tải ứng dụng CashZone trên CH Play): ${playStoreDirectUrl}`,
    '',
    `Lưu ý trước khi cài đặt:`,
    `- Ứng dụng CH Play trên điện thoại Android cần đang đăng nhập đúng tài khoản Gmail: ${to}`,
    `- Sau khi cài đặt và đăng nhập trên ứng dụng Android, bạn có thể tham gia chương trình điểm danh ${targetDays} ngày tại mục Nhiệm vụ (${missionsUrl}) để nhận quà tri ân ${rewardStr}đ vào ví tích lũy.`,
    '',
    `Trân trọng,`,
    `Đội ngũ hỗ trợ CashZone.Vn`,
  ].join('\n');

  const milestoneHtml = (Array.isArray(milestones) ? milestones : [])
    .map(
      (m) => `
      <td align="center" style="width:25%;padding:8px 4px;background-color:#ffffff;border:1px solid #d1fae5;border-radius:8px">
        <div style="font-size:10px;font-weight:700;color:#64748b">Ngày ${Number(m.day)}</div>
        <div style="font-size:13px;font-weight:800;color:#059669;margin-top:2px">+${(Number(m.reward) / 1000).toFixed(0)}.000đ</div>
      </td>`
    )
    .join('<td style="width:6px"></td>');

  const contentHtml = `
    <div style="display:inline-block;background-color:#e6f4ea;color:#01875f;font-size:11px;font-weight:700;padding:5px 12px;border-radius:99px;margin-bottom:14px">
      Thông báo tài khoản &bull; Google Play Early Access
    </div>

    <h1 style="margin:0 0 10px;font-size:20px;font-weight:800;color:#111827;line-height:1.35">
      Tài khoản của bạn đã được mở quyền tải ứng dụng CashZone trên CH Play
    </h1>

    <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>, địa chỉ Gmail <strong>${escapeHtml(to)}</strong> của bạn đã được cập nhật vào danh sách người dùng trải nghiệm ứng dụng <strong>CashZone</strong> trên Google Play. Bạn có thể cài đặt ứng dụng về điện thoại Android và duy trì chuỗi điểm danh <strong>${Number(targetDays)} ngày</strong> để nhận quà tri ân <strong style="color:#01875f">${rewardStr}đ</strong> vào ví tích lũy.
    </p>

    <!-- AUTHENTIC GOOGLE PLAY STORE LISTING CARD -->
    <div style="border:1px solid #e5e7eb;border-radius:18px;padding:20px;background-color:#ffffff;box-shadow:0 4px 16px rgba(15,23,42,0.04);margin:18px 0">
      <!-- Google Play Top Bar (Transparent PNG) -->
      <div style="border-bottom:1px solid #f1f5f9;padding-bottom:12px;margin-bottom:16px">
        <img src="${siteUrl}/chplay-logo-header.png?v=6" alt="Google Play" height="26" style="display:block;height:26px;width:auto;border:0" />
      </div>

      <!-- App Icon & Title Row -->
      <table border="0" cellpadding="0" cellspacing="0" width="100%">
        <tr>
          <td width="80" valign="top">
            <img src="${iconUrl}" alt="CashZone - Mua Sắm Hoàn Tiền" width="72" height="72" style="display:block;width:72px;height:72px;border-radius:16px;border:1px solid #e5e7eb" />
          </td>
          <td valign="top" style="padding-left:14px">
            <div style="font-size:18px;font-weight:800;color:#202124;line-height:1.25;letter-spacing:-0.2px">
              CashZone - Mua Sắm Hoàn Tiền
            </div>
            <div style="font-size:13px;font-weight:700;color:#01875f;margin-top:4px">
              Cashback Team
            </div>
            <div style="font-size:11px;color:#5f6368;margin-top:3px">
              Phiên bản dành cho điện thoại Android (Google Play)
            </div>
          </td>
        </tr>
      </table>

      <!-- Google Play 3-Col Metrics Strip -->
      <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:18px 0 16px;text-align:center">
        <tr>
          <td style="width:33.3%;border-right:1px solid #e5e7eb;padding:4px 0">
            <div style="font-size:13px;font-weight:800;color:#202124">4.9 ★</div>
            <div style="font-size:11px;color:#5f6368;margin-top:2px">Early Access</div>
          </td>
          <td style="width:33.3%;border-right:1px solid #e5e7eb;padding:4px 0">
            <div style="font-size:13px;font-weight:800;color:#202124">3+</div>
            <div style="font-size:11px;color:#5f6368;margin-top:2px">Rated for 3+</div>
          </td>
          <td style="width:33.3%;padding:4px 0">
            <div style="font-size:13px;font-weight:800;color:#01875f">Chuỗi ${Number(targetDays)} ngày</div>
            <div style="font-size:11px;color:#5f6368;margin-top:2px">Quà tri ân ${rewardStr}đ</div>
          </td>
        </tr>
      </table>

      <!-- STEP 1 & STEP 2 WITH ROUNDED GOOGLE PLAY BADGE V5 -->
      <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:16px;margin:14px 0">
        <div style="text-align:center;margin-bottom:14px">
          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:8px">
            Bước 1: Xác nhận tham gia chương trình thử nghiệm
          </div>
          <a href="${playOptInDirectUrl}" target="_blank" style="display:block;background-color:#01875f;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:999px;text-align:center">
            Xác nhận quyền Tester trên Google Play &rarr;
          </a>
        </div>

        <div style="border-top:1px dashed #cbd5e1;padding-top:14px;text-align:center">
          <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:10px">
            Bước 2: Tải ứng dụng CashZone trên CH Play
          </div>
          <div style="text-align:center">
            <a href="${playStoreDirectUrl}" target="_blank" style="display:inline-block;text-decoration:none">
              <img src="${siteUrl}/badge-google-play-v6.png" alt="GET IT ON Google Play" width="196" height="60" style="display:block;width:196px;height:auto;border:0;margin:0 auto" />
            </a>
          </div>
        </div>
      </div>

      <!-- High-Res 3-Screen App Showcase -->
      <div style="margin-top:16px">
        <a href="${missionsUrl}" target="_blank" style="display:block;text-decoration:none">
          <img src="${siteUrl}/cashzone-app-showcase.jpg" alt="Giao diện ứng dụng CashZone trên Android" width="100%" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;border:1px solid #e2e8f0;margin:0 auto" />
        </a>
      </div>

      <!-- MILESTONES STRIP -->
      <div style="margin-top:16px;padding:12px;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px">
        <div style="font-size:11px;font-weight:700;color:#065f46;margin-bottom:8px;text-align:center">
          Mốc điểm danh nhận quà trải nghiệm trên App Android (${Number(targetDays)} ngày)
        </div>
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tr>${milestoneHtml}</tr>
        </table>
      </div>
    </div>

    <!-- IMPORTANT GMAIL NOTE -->
    <div style="background-color:#fffbeb;border-left:4px solid #f59e0b;border-radius:0 10px 10px 0;padding:14px 16px;margin:18px 0;font-size:13px;color:#78350f;line-height:1.6">
      <div style="font-weight:700;color:#92400e;margin-bottom:4px">Lưu ý nhỏ để tải ứng dụng trên CH Play:</div>
      <div>1. Ứng dụng <strong>CH Play</strong> trên điện thoại Android cần đang đăng nhập đúng tài khoản Gmail <strong style="color:#111827">${escapeHtml(to)}</strong>.</div>
      <div style="margin-top:3px">2. Bạn vui lòng bấm <strong>Bước 1</strong> chọn <em>"Become a tester / Trở thành người thử nghiệm"</em> trước, sau đó bấm nút <strong>Google Play (Bước 2)</strong> để cài đặt.</div>
      <div style="margin-top:3px">3. Chương trình điểm danh <strong>${Number(targetDays)} ngày</strong> chỉ ghi nhận khi đăng nhập trực tiếp trên ứng dụng <strong>CashZone Android</strong> (xem tại mục <a href="${missionsUrl}" style="color:#01875f;font-weight:700;text-decoration:underline">Nhiệm vụ CashZone.Vn</a>).</div>
    </div>`;

  const html = renderCorporateEmailLayout({ title: subject, contentHtml });
  return sendEmail({ to, subject, html, text, forceProvider });
}

// 5. Email Marketing / Khuyến mãi
export async function sendMarketingEmail({ to, name, title, content, buttonText, buttonUrl, image, forceProvider = null }) {
  const safeName = escapeHtml(name || 'Quý khách');
  const siteUrl = getSiteUrl();

  const text = [
    `Xin chào ${name || 'Quý khách'},`,
    '',
    title,
    '',
    content,
    '',
    buttonText ? `${buttonText}: ${buttonUrl}` : '',
  ].join('\n');

  const imageHtml = image ? `<div style="text-align:center;margin-bottom:20px"><img src="${escapeHtml(image)}" style="max-width:100%;border-radius:8px;" /></div>` : '';
  const buttonHtml = buttonText && buttonUrl ? `
    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:28px 0 12px">
      <tr>
        <td align="center">
          <a href="${escapeHtml(buttonUrl)}" target="_blank" style="display:inline-block;background-color:#00a870;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 32px;border-radius:6px;letter-spacing:0.5px">
            ${escapeHtml(buttonText)}
          </a>
        </td>
      </tr>
    </table>
  ` : '';

  const contentHtml = `
    ${imageHtml}
    <h1 style="margin:0 0 16px;font-size:18px;font-weight:700;color:#111827;letter-spacing:-0.2px">
      ${escapeHtml(title)}
    </h1>
    
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4b5563">
      Xin chào <strong>${safeName}</strong>,
    </p>

    <div style="font-size:14px;color:#4b5563;line-height:1.6">
      ${content.split('\n').map(p => `<p style="margin:0 0 12px">${escapeHtml(p)}</p>`).join('')}
    </div>
    
    ${buttonHtml}`;

  const html = renderCorporateEmailLayout({ title, contentHtml });
  return sendEmail({ to, subject: title, html, text, forceProvider });
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
