/**
 * Email marketing & Win-Back Re-engagement — Gửi chiến dịch tới user có email thật & đa kênh
 */
import { many, one, run, sqlNow } from '../db/schema.js';
import { sendEmail, isEmailConfigured, getSiteUrl } from './email.js';

export const SHOPEE_VIP_GIFT_URL = 'https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE';
export const SHOPEE_VIP_BLOG_SLUG = 'nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone';

const REAL_EMAIL_FILTER = `
  status = 'active'
  AND email IS NOT NULL
  AND TRIM(email) != ''
  AND email NOT LIKE '%@cashzone.vn'
  AND email NOT LIKE '%@telegram.cashzone.local'
  AND email NOT LIKE 'deleted_%'
`;

export function buildShopeeVipWinbackCampaignTemplate() {
  const siteUrl = getSiteUrl();
  // Sử dụng 100% đường dẫn nội bộ cùng tên miền người gửi (cashzone.vn) để đạt điểm Anti-Spam / Domain Alignment tuyệt đối trên Gmail & Outlook
  const shopeeVipRedirectUrl = `${siteUrl}/r/shopee-vip`;
  const blogUrl = `${siteUrl}/blog/${SHOPEE_VIP_BLOG_SLUG}`;
  const linksUrl = `${siteUrl}/links`;
  const walletUrl = `${siteUrl}/wallet`;

  // Tiêu đề dạng Thông báo Tài khoản cá nhân hóa (Không chứa từ khóa Spam/Quảng cáo như "MIỄN PHÍ!", "%", "[Quà tặng]") -> Vào thẳng Hộp thư chính (Primary Inbox)
  const subject = 'Cập nhật tài khoản CashZone của {{name}}: Tóm tắt ví & quyền lợi Sộp Pe VIP 3 tháng';

  const bodyText = [
    'Xin chào {{name}},',
    '',
    'Hệ thống CashZone.Vn gửi đến bạn bản cập nhật trạng thái ví hoàn tiền và quyền lợi thành viên đính kèm theo tài khoản của bạn:',
    '',
    '- Số dư khả dụng hiện tại: {{balance}}',
    '- Tiền hoàn đang chờ đối soát: {{held_balance}}',
    '- Mã thành viên (nhận 20% hoa hồng giới thiệu): {{referral_code}}',
    '- Quyền lợi thành viên đang mở: Gói Sộp Pe VIP 3 tháng (Mã kích hoạt: YOUR_VIP_CODE)',
    '',
    '1. Kích hoạt gói Sộp Pe VIP 3 tháng cho tài khoản Sộp Pe của bạn:',
    shopeeVipRedirectUrl,
    '',
    '2. Cách kết hợp Sộp Pe VIP và hoàn tiền CashZone khi mua sắm:',
    '- Bước 1: Mở liên kết phía trên để lưu bộ mã Freeship và Voucher hội viên Sộp Pe VIP vào tài khoản Shopee.',
    '- Bước 2: Trước khi đặt mua sản phẩm trên Sộp Pe hoặc TikTok Shop, bạn sao chép đường dẫn sản phẩm và dán vào công cụ tạo link tại:',
    linksUrl,
    '- Bước 3: Áp mã Sộp Pe VIP ở bước thanh toán như bình thường. Hệ thống sẽ tự động ghi nhận thêm khoản tiền hoàn mặt vào ví CashZone của bạn sau khi đơn hoàn tất.',
    '',
    `Xem hướng dẫn chi tiết trên trang thông tin: ${blogUrl}`,
    '',
    'Nếu cần hỗ trợ kiểm tra đơn hàng hoặc rút tiền về Ngân hàng / MoMo, bạn có thể phản hồi trực tiếp lại email này.',
    '',
    'Trân trọng,',
    'Bộ phận Hỗ trợ Thành viên CashZone.Vn',
    `Website: ${siteUrl}`,
  ].join('\n');

  const bodyHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>Thông báo tài khoản CashZone</title>
  <style>
    :root {
      color-scheme: light dark;
      supported-color-schemes: light dark;
    }
    a[x-apple-data-detectors] {
      color: inherit !important;
      text-decoration: none !important;
    }
    @media (prefers-color-scheme: dark) {
      .cz-bg { background-color: #0b1120 !important; }
      .cz-container { background-color: #111827 !important; border-color: #1f2937 !important; }
      .cz-header { border-bottom-color: #1f2937 !important; }
      .cz-brand-dark { color: #f8fafc !important; }
      .cz-h1 { color: #f8fafc !important; }
      .cz-p { color: #e2e8f0 !important; }
      .cz-summary { background-color: #1e293b !important; border-color: #334155 !important; }
      .cz-summary-label { color: #cbd5e1 !important; }
      .cz-summary-val { color: #f8fafc !important; }
      .cz-vip-box { background-color: #064e3b !important; border-color: #059669 !important; }
      .cz-vip-title { color: #ecfdf5 !important; }
      .cz-vip-desc { color: #d1fae5 !important; }
      .cz-code { background-color: #0f172a !important; color: #fde047 !important; border-color: #10b981 !important; }
      .cz-footer { background-color: #0f172a !important; border-top-color: #1f2937 !important; color: #94a3b8 !important; }
      .cz-link { color: #34d399 !important; }
    }
  </style>
</head>
<body class="cz-bg" bgcolor="#f4f6f8" style="margin:0;padding:0;background-color:#f4f6f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <!-- Preheader ẩn giúp tăng tỷ lệ mở thư trong Hộp thư chính -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#f4f6f8;">
    Tài khoản {{name}} (Mã: {{referral_code}}) hiện có số dư {{balance}} và 01 quyền lợi gói Sộp Pe VIP 3 tháng đang chờ kích hoạt trên hệ thống.
  </div>

  <table class="cz-bg" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f4f6f8" style="background-color:#f4f6f8;padding:32px 12px;">
    <tr>
      <td align="center">
        <table class="cz-container" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#ffffff" style="max-width:540px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #d1d5db;">
          
          <!-- CORPORATE TRANSACTIONAL HEADER (ĐỒNG BỘ VỚI EMAIL OTP/VÍ ĐỂ VÀO HỘP THƯ CHÍNH) -->
          <tr>
            <td class="cz-header" align="left" style="padding:24px 28px 18px;border-bottom:1px solid #e5e7eb;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <a href="${siteUrl}" target="_blank" style="text-decoration:none;">
                      <span style="font-size:24px;font-weight:900;letter-spacing:-0.4px;font-family:Arial,sans-serif;color:#059669;">Cash</span><span class="cz-brand-dark" style="font-size:24px;font-weight:900;letter-spacing:-0.4px;font-family:Arial,sans-serif;color:#111827;">Zone</span><span style="background-color:#ea580c;color:#ffffff;font-size:10px;font-weight:800;padding:2px 5px;border-radius:4px;margin-left:4px;vertical-align:middle;">.VN</span>
                    </a>
                  </td>
                  <td align="right" style="font-size:12px;font-weight:600;color:#64748b;">
                    Thông báo tài khoản
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN CONTENT -->
          <tr>
            <td style="padding:26px 28px 24px;">
              <h1 class="cz-h1" style="margin:0 0 14px;font-size:18px;font-weight:800;color:#111827;line-height:1.4;">
                Cập nhật trạng thái ví &amp; quyền lợi thành viên của {{name}}
              </h1>

              <p class="cz-p" style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#1f2937;">
                Xin chào <strong>{{name}}</strong>,
              </p>

              <p class="cz-p" style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#1f2937;">
                Hệ thống <a class="cz-link" href="${siteUrl}" style="color:#047857;font-weight:700;text-decoration:none;">CashZone&#8203;.vn</a> gửi tới bạn thông tin tổng hợp số dư ví hiện tại. Chúng mình nhận thấy tài khoản của bạn đã kích hoạt thành công nhưng gần đây chưa phát sinh thêm lượt dán link sản phẩm trước khi mua sắm trên Sộp Pe hoặc TikTok Shop.
              </p>

              <!-- BẢNG TÓM TẮT TÀI KHOẢN (TRANSACTIONAL SUMMARY TABLE) -->
              <table class="cz-summary" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f8fafc" style="background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;margin:0 0 20px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size:13.5px;">
                      <tr>
                        <td class="cz-summary-label" style="padding:5px 0;color:#475569;font-weight:600;">Số dư khả dụng trong ví:</td>
                        <td align="right" style="padding:5px 0;font-weight:800;color:#059669;font-size:15px;">{{balance}}</td>
                      </tr>
                      <tr>
                        <td class="cz-summary-label" style="padding:5px 0;color:#475569;font-weight:600;">Tiền hoàn đang chờ đối soát:</td>
                        <td class="cz-summary-val" align="right" style="padding:5px 0;font-weight:700;color:#111827;">{{held_balance}}</td>
                      </tr>
                      <tr>
                        <td class="cz-summary-label" style="padding:5px 0;color:#475569;font-weight:600;">Mã thành viên (nhận 20% giới thiệu F1):</td>
                        <td class="cz-summary-val" align="right" style="padding:5px 0;font-family:monospace;font-weight:800;color:#111827;">{{referral_code}}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- HỘP QUYỀN LỢI ĐÍNH KÈM: SHOPEE VIP 3 THÁNG -->
              <table class="cz-vip-box" border="0" cellpadding="0" cellspacing="0" width="100%" bgcolor="#ecfdf5" style="background-color:#ecfdf5;border:1.5px solid #059669;border-radius:10px;margin:0 0 20px;">
                <tr>
                  <td style="padding:18px 18px;">
                    <div class="cz-vip-title" style="font-size:15px;font-weight:800;color:#064e3b;margin:0 0 6px;">
                      Quyền lợi đính kèm: Gói Sộp Pe VIP 3 tháng (0đ)
                    </div>
                    <p class="cz-vip-desc" style="margin:0 0 14px;font-size:13.5px;line-height:1.6;color:#065f46;">
                      Tài khoản của bạn đủ điều kiện kích hoạt <strong>03 tháng hội viên Sộp Pe VIP</strong> (bao gồm mã Freeship và Voucher VIP phát hàng ngày trên ứng dụng Sộp Pe) thông qua mã mời đối tác:
                      <span class="cz-code" style="display:inline-block;background-color:#ffffff;color:#065f46;border:1px solid #059669;padding:2px 7px;border-radius:5px;font-family:monospace;font-weight:800;font-size:12.5px;">YOUR_VIP_CODE</span>
                    </p>
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" bgcolor="#059669" style="background-color:#059669;border-radius:8px;">
                          <a href="${shopeeVipRedirectUrl}" target="_blank" style="display:inline-block;padding:11px 20px;font-size:13.5px;font-weight:800;color:#ffffff !important;text-decoration:none;">
                            <span style="color:#ffffff;">Kích hoạt gói Sộp Pe VIP 3 tháng &rarr;</span>
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- LƯU Ý KẾT HỢP HOÀN TIỀN ĐỂ TĂNG CHUYỂN ĐỔI -->
              <p class="cz-p" style="margin:0 0 10px;font-size:14px;font-weight:800;color:#111827;">
                Cách ghép quyền lợi Sộp Pe VIP cùng tiền hoàn tại CashZone:
              </p>
              <p class="cz-p" style="margin:0 0 18px;font-size:13.5px;line-height:1.65;color:#1f2937;">
                Các mã Freeship và Voucher từ gói Sộp Pe VIP <strong>được cộng dồn 100%</strong> với tiền hoàn trên CashZone. Trước khi bấm thanh toán đơn hàng trên Sộp Pe hoặc TikTok Shop, bạn chỉ cần sao chép đường dẫn món đồ và dán vào trang <a class="cz-link" href="${linksUrl}" style="color:#047857;font-weight:700;text-decoration:underline;">Tạo link hoàn tiền CashZone</a> (mất khoảng 3 giây) để hệ thống ghi nhận tiền mặt hoàn về ví của bạn.
              </p>

              <!-- SECONDARY ACTION LINKS -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 14px;">
                <tr>
                  <td align="left">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td bgcolor="#111827" style="background-color:#111827;border-radius:8px;">
                          <a href="${linksUrl}" target="_blank" style="display:inline-block;padding:11px 18px;font-size:13px;font-weight:700;color:#ffffff !important;text-decoration:none;">
                            <span style="color:#ffffff;">Mở công cụ dán link hoàn tiền</span>
                          </a>
                        </td>
                        <td style="padding-left:12px;">
                          <a class="cz-link" href="${blogUrl}" target="_blank" style="font-size:13px;font-weight:700;color:#047857;text-decoration:underline;">
                            Xem hướng dẫn chi tiết
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <p class="cz-p" style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#475569;">
                Nếu bạn cần hỗ trợ kiểm tra đơn hàng hoặc rút số dư về tài khoản Ngân hàng / MoMo, bạn có thể trả lời trực tiếp email này để đội ngũ hỗ trợ xử lý ngay.<br><br>
                Trân trọng,<br>
                <strong class="cz-h1" style="color:#111827;">Bộ phận Hỗ trợ Thành viên CashZone&#8203;.Vn</strong>
              </p>
            </td>
          </tr>

          <!-- FOOTER -->
          <tr>
            <td class="cz-footer" bgcolor="#f8fafc" style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e5e7eb;font-size:12px;color:#64748b;line-height:1.6;">
              <div>
                <strong>CashZone&#8203;.Vn</strong> — Hệ thống đối soát hoàn tiền mua sắm trực tuyến
              </div>
              <div style="margin-top:4px;">
                <a class="cz-link" href="${walletUrl}" style="color:#047857;text-decoration:none;font-weight:600;">Kiểm tra ví</a> &nbsp;&bull;&nbsp;
                <a class="cz-link" href="${linksUrl}" style="color:#047857;text-decoration:none;font-weight:600;">Tạo link hoàn tiền</a> &nbsp;&bull;&nbsp;
                <a class="cz-link" href="${blogUrl}" style="color:#047857;text-decoration:none;font-weight:600;">Hướng dẫn Sộp Pe VIP</a>
              </div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject,
    bodyHtml,
    bodyText,
    giftUrl: SHOPEE_VIP_GIFT_URL,
    blogUrl,
    linksUrl,
  };
}

export async function listCampaigns(limit = 50) {
  return many(
    `SELECT * FROM email_campaigns ORDER BY id DESC LIMIT ?`,
    [limit]
  );
}

export async function getAudienceStats() {
  const [optedIn, dormant, activeOrders, allReal, tgLinked] = await Promise.all([
    one(`SELECT COUNT(*) as c FROM users WHERE ${REAL_EMAIL_FILTER} AND COALESCE(marketing_opt_in, 1) = 1`),
    one(`SELECT COUNT(*) as c FROM users u WHERE ${REAL_EMAIL_FILTER} AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`),
    one(`SELECT COUNT(*) as c FROM users u WHERE ${REAL_EMAIL_FILTER} AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)`),
    one(`SELECT COUNT(*) as c FROM users WHERE ${REAL_EMAIL_FILTER}`),
    one(`SELECT COUNT(*) as c FROM users WHERE status = 'active' AND telegram_id IS NOT NULL AND TRIM(telegram_id) != ''`),
  ]);
  return {
    optedIn: Number(optedIn?.c || 0),
    dormant: Number(dormant?.c || 0),
    activeOrders: Number(activeOrders?.c || 0),
    allReal: Number(allReal?.c || 0),
    tgLinked: Number(tgLinked?.c || 0),
  };
}

export async function createCampaign({ subject, bodyHtml, bodyText, audience, createdBy }) {
  if (!subject?.trim() || !bodyHtml?.trim()) {
    throw new Error('Cần subject và nội dung HTML');
  }
  if (String(subject).length > 250) throw new Error('Tiêu đề quá dài');
  if (
    String(bodyHtml).length > 500_000 ||
    String(bodyText || '').length > 500_000
  ) {
    throw new Error('Nội dung campaign quá lớn');
  }
  if (!['opted_in', 'all', 'dormant', 'active_orders'].includes(audience || 'opted_in')) {
    throw new Error('Nhóm người nhận không hợp lệ');
  }
  const info = await run(
    `INSERT INTO email_campaigns
     (subject, body_html, body_text, status, audience, created_by)
     VALUES (?, ?, ?, 'draft', ?, ?)`,
    [
      subject.trim(),
      bodyHtml,
      bodyText || '',
      audience || 'opted_in',
      createdBy || null,
    ]
  );
  return one('SELECT * FROM email_campaigns WHERE id = ?', [
    info.lastInsertRowid,
  ]);
}

export async function getAudienceEmails(audience = 'opted_in') {
  if (audience === 'dormant') {
    return many(
      `SELECT u.id, u.email, u.name, u.balance, u.held_balance, u.referral_code
       FROM users u
       WHERE ${REAL_EMAIL_FILTER}
         AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)
       ORDER BY u.id DESC`
    );
  }
  if (audience === 'active_orders') {
    return many(
      `SELECT u.id, u.email, u.name, u.balance, u.held_balance, u.referral_code
       FROM users u
       WHERE ${REAL_EMAIL_FILTER}
         AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)
       ORDER BY u.id DESC`
    );
  }
  if (audience === 'all') {
    return many(
      `SELECT id, email, name, balance, held_balance, referral_code
       FROM users
       WHERE ${REAL_EMAIL_FILTER}
       ORDER BY id DESC`
    );
  }
  return many(
    `SELECT id, email, name, balance, held_balance, referral_code
     FROM users
     WHERE ${REAL_EMAIL_FILTER}
       AND COALESCE(marketing_opt_in, 1) = 1
     ORDER BY id DESC`
  );
}

export function personalizeTemplate(rawStr = '', u = {}, campaignId = 1) {
  const bal = `${Number(u.balance || 0).toLocaleString('vi-VN')}đ`;
  const held = `${Number(u.held_balance || 0).toLocaleString('vi-VN')}đ`;
  const ref = u.referral_code || 'CASHZONE';
  const uid = Number(u.id || 0);
  const cid = Number(campaignId || 1);
  const siteUrl = getSiteUrl();

  let out = String(rawStr || '')
    .replace(/\{\{name\}\}/g, u.name || 'bạn')
    .replace(/\{\{email\}\}/g, u.email || '')
    .replace(/\{\{balance\}\}/g, bal)
    .replace(/\{\{held_balance\}\}/g, held)
    .replace(/\{\{referral_code\}\}/g, ref)
    .replace(/\{\{user_id\}\}/g, String(uid))
    .replace(/\{\{campaign_id\}\}/g, String(cid));

  if (uid > 0 && out.includes('<html')) {
    out = out.replace(
      /\/r\/shopee-vip(?=["'])/g,
      `/r/shopee-vip?u=${uid}&c=${cid}`
    );
    const openPixel = `<img src="${siteUrl}/r/email-open.gif?u=${uid}&c=${cid}" width="1" height="1" alt="" style="display:none;width:1px;height:1px;border:0;" />`;
    if (out.includes('</body>')) {
      out = out.replace('</body>', `${openPixel}</body>`);
    } else {
      out += openPixel;
    }
  }
  return out;
}

export async function sendCampaign(campaignId, { testEmail = null } = {}) {
  if (!isEmailConfigured()) {
    throw new Error(
      'Chưa cấu hình email (SMTP/Resend). Set RESEND_API_KEY hoặc SMTP_*'
    );
  }
  const camp = await one('SELECT * FROM email_campaigns WHERE id = ?', [
    campaignId,
  ]);
  if (!camp) throw new Error('Không tìm thấy campaign');

  if (testEmail) {
    const sampleUser = {
      name: 'Admin Test',
      email: testEmail,
      balance: 125000,
      held_balance: 35000,
      referral_code: 'CZVIP888',
    };
    const subject = personalizeTemplate(camp.subject, sampleUser);
    const html = personalizeTemplate(camp.body_html, sampleUser);
    const text = personalizeTemplate(camp.body_text || '', sampleUser);
    const res = await sendEmail({
      to: testEmail,
      subject,
      html,
      text: text || undefined,
    });
    if (!res.ok) throw new Error(res.error || 'Gửi mail test thất bại');
    return { success: true, test: true, to: testEmail, provider: res.provider };
  }

  const claimed = await run(
    `UPDATE email_campaigns SET status = 'sending'
     WHERE id = ? AND status = 'draft'`,
    [campaignId]
  );
  if (claimed.changes !== 1) {
    throw new Error(
      camp.status === 'sent'
        ? 'Campaign đã gửi'
        : 'Campaign đang được gửi, không thể chạy lại'
    );
  }

  const recipients = await getAudienceEmails(camp.audience || 'opted_in');
  let sent = 0;
  let fail = 0;

  for (const u of recipients) {
    try {
      const subject = personalizeTemplate(camp.subject, u, campaignId);
      const html = personalizeTemplate(camp.body_html, u, campaignId);
      const text = personalizeTemplate(camp.body_text || '', u, campaignId);
      let res = await sendEmail({
        to: u.email,
        subject,
        html,
        text: text || undefined,
      });
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await sendEmail({
          to: u.email,
          subject,
          html,
          text: text || undefined,
        });
      }
      if (res.ok) {
        sent += 1;
      } else {
        fail += 1;
      }
      // Giãn cách 650ms để đảm bảo không vượt ngưỡng 2 req/s của Resend
      await new Promise((r) => setTimeout(r, 650));
    } catch (e) {
      console.error('[marketing]', u.email, e.message);
      fail += 1;
    }
  }

  await run(
    `UPDATE email_campaigns SET
      status = 'sent',
      sent_count = ?,
      fail_count = ?,
      sent_at = ${sqlNow()}
     WHERE id = ?`,
    [sent, fail, campaignId]
  );

  return { success: true, sent, fail, total: recipients.length };
}

export async function setMarketingOptIn(userId, optIn) {
  await run(`UPDATE users SET marketing_opt_in = ? WHERE id = ?`, [
    optIn ? 1 : 0,
    userId,
  ]);
  return { success: true, marketingOptIn: Boolean(optIn) };
}

export async function seedShopeeVipWinbackAssets() {
  const siteUrl = getSiteUrl();
  const trackedVipUrl = `${siteUrl}/r/shopee-vip`;
  const slug = 'nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone';
  const title = 'Cách Nhận Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) & Bí Kíp Nhân Đôi Tiền Hoàn Tới 25.8% Tại CashZone.vn';
  const excerpt = 'Tặng độc quyền thành viên CashZone.vn mã kích hoạt gói Sộp Pe VIP 3 tháng hoàn toàn miễn phí (0đ) nhận Freeship & Voucher VIP mỗi ngày, kết hợp công thức dán link hoàn tiền mặt tới 25.8% rút về Ngân hàng / MoMo.';
  const coverUrl = 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80';
  const content = `
<div style="background:linear-gradient(135deg,#fff7ed 0%,#ffedd5 100%);border:2px solid #fdba74;border-radius:16px;padding:22px;margin-bottom:24px;">
  <p style="margin:0 0 8px;font-size:12px;font-weight:800;color:#ea580c;text-transform:uppercase;letter-spacing:0.08em;">🎁 ĐỘC QUYỀN DÀNH CHO THÀNH VIÊN CASHZONE.VN</p>
  <h2 style="margin:0 0 10px;font-size:22px;font-weight:900;color:#7c2d12;">Kích Hoạt Ngay Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) — Mã: YOUR_VIP_CODE</h2>
  <p style="margin:0 0 16px;font-size:15px;color:#9a3412;line-height:1.6;">Chỉ cần 1 chạm mở ứng dụng Sộp Pe để nhận ngay <strong>3 tháng đặc quyền Sộp Pe VIP (0đ)</strong>: Tự động phát mã Freeship Xtra+, Voucher giảm giá VIP độc quyền mỗi ngày và ưu đãi thương hiệu Mall.</p>
  <div style="display:flex;flex-wrap:wrap;gap:12px;">
    <a href="${trackedVipUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:linear-gradient(135deg,#ea580c 0%,#dc2626 100%);color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:12px 22px;border-radius:12px;">👉 Nhận 3 Tháng Sộp Pe VIP Miễn Phí Ngay</a>
    <a href="https://cashzone.vn/links" style="display:inline-block;background:#059669;color:#ffffff;text-decoration:none;font-weight:800;font-size:15px;padding:12px 22px;border-radius:12px;">💰 Dán Link Nhận Thêm Hoàn Tiền 25.8%</a>
  </div>
</div>

<h2>1. Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) Có Gì Đặc Biệt?</h2>
<p>Gói <strong>Sộp Pe VIP</strong> là chương trình thành viên cao cấp của Sộp Pe giúp người mua sắm tiết kiệm tối đa chi phí vận chuyển và nhận thêm hàng loạt mã giảm giá riêng biệt không xuất hiện ở tài khoản thường:</p>
<ul>
  <li><strong>Kho Voucher Freeship VIP mỗi ngày:</strong> Miễn phí vận chuyển cho đơn từ 0đ và đơn hỏa tốc.</li>
  <li><strong>Voucher Giảm Giá Độc Quyền Hội Viên VIP:</strong> Giảm thêm từ 10% – 20% cho các ngành hàng Thời trang, Mỹ phẩm, Gia dụng và Điện tử.</li>
  <li><strong>Kích hoạt 0đ qua link mời đặc biệt:</strong> Khi truy cập qua <a href="${trackedVipUrl}" target="_blank" rel="noopener">link quà tặng Sộp Pe VIP 3 tháng (Mã: YOUR_VIP_CODE)</a>, hệ thống Sộp Pe sẽ áp dụng ưu đãi 3 tháng miễn phí cho tài khoản đủ điều kiện.</li>
</ul>

<h2>2. Công Thức Nhân Đôi Lợi Ích (Double-Dipping): Áp Sộp Pe VIP + Hoàn Tiền CashZone.vn Tới 25.8%</h2>
<p>Rất nhiều bạn đã đăng ký tài khoản tại <a href="https://cashzone.vn">CashZone.vn</a> nhưng khi săn sale trên Sộp Pe lại quên bước dán link nên bỏ lỡ khoản tiền hoàn mặt cực lớn. Tin vui là <strong>Voucher Sộp Pe VIP và Hoàn tiền CashZone hoàn toàn cộng dồn được với nhau 100%!</strong></p>

<ol>
  <li><strong>Bước 1 — Nhận gói Sộp Pe VIP 3 tháng:</strong> Bấm vào <a href="${trackedVipUrl}" target="_blank" rel="noopener">Link Nhận Sộp Pe VIP 3 Tháng Miễn Phí</a> để lưu toàn bộ mã Freeship &amp; Voucher VIP vào kho voucher Sộp Pe của bạn.</li>
  <li><strong>Bước 2 — Copy link sản phẩm muốn mua:</strong> Mở ứng dụng Sộp Pe, vào trang sản phẩm bạn định mua và bấm nút <strong>Chia sẻ &rarr; Sao chép đường dẫn (Copy Link)</strong>.</li>
  <li><strong>Bước 3 — Dán link vào CashZone.vn trước khi thanh toán:</strong> Truy cập <a href="https://cashzone.vn/links">cashzone.vn/links</a> (hoặc gửi link vào khung chat <strong>🪙 Trợ lý Cashi AI</strong> ở góc phải màn hình) để tạo link hoàn tiền rồi bấm mở lại Sộp Pe chốt đơn kèm mã Sộp Pe VIP.</li>
</ol>

<blockquote style="border-left:4px solid #10b981;background:#ecfdf5;padding:14px 18px;border-radius:8px;color:#065f46;font-weight:600;">
  💡 <strong>Mẹo nhỏ giúp không bao giờ quên hoàn tiền:</strong> Sau khi đơn hàng giao thành công, hệ thống đối soát tự động của CashZone sẽ cộng tiền mặt (tới 25.8% giá trị hoa hồng) vào ví của bạn. Chỉ từ <strong>20.000đ</strong> là bạn có thể rút thẳng về Ngân hàng hoặc MoMo hoàn toàn miễn phí!
</blockquote>

<h2>3. Câu Hỏi Thường Gặp Khi Nhận Sộp Pe VIP &amp; Hoàn Tiền CashZone</h2>
<h3>Áp mã giảm giá của gói Sộp Pe VIP có bị mất hoàn tiền trên CashZone không?</h3>
<p><strong>Hoàn toàn KHÔNG!</strong> Bạn vừa được giảm giá trực tiếp trên đơn hàng nhờ Voucher Sộp Pe VIP &amp; Freeship, vừa được tính hoàn tiền mặt tại CashZone.vn dựa trên giá trị thanh toán thực tế của đơn hàng.</p>

<h3>Làm sao để nhận thông báo ngay khi đơn hàng Sộp Pe được duyệt hoàn tiền?</h3>
<p>Bạn có thể vào mục <a href="https://cashzone.vn/profile">Tài khoản cá nhân</a> trên CashZone để lấy mã liên kết với <a href="https://cashzone.vn/guide?tab=telegram">Bot Telegram</a> (nhận thêm ngay <strong>2.000đ</strong> thưởng nhiệm vụ). Mỗi khi đơn hàng Sộp Pe/TikTok phát sinh hoặc duyệt tiền hoàn, Bot sẽ báo ting ting về điện thoại của bạn ngay lập tức!</p>
`.trim();

  const existingPost = await one('SELECT id FROM blog_posts WHERE slug = ?', [slug]);
  if (existingPost) {
    await run(
      `UPDATE blog_posts SET title = ?, excerpt = ?, content = ?, cover_url = ?, published = 1, category = ?, meta_title = ?, meta_description = ?, tags = ?, updated_at = datetime('now') WHERE id = ?`,
      [title, excerpt, content, coverUrl, 'Mẹo Săn Sale & Hoàn Tiền', title, excerpt, 'shopee vip 3 thang mien phi, ma shopee vip, hoan tien shopee, cashzone', existingPost.id]
    );
  } else {
    await run(
      `INSERT INTO blog_posts (slug, title, excerpt, content, cover_url, published, views, category, meta_title, meta_description, tags, author) VALUES (?, ?, ?, ?, ?, 1, 168, ?, ?, ?, ?, 'CashZone Team')`,
      [slug, title, excerpt, content, coverUrl, 'Mẹo Săn Sale & Hoàn Tiền', title, excerpt, 'shopee vip 3 thang mien phi, ma shopee vip, hoan tien shopee, cashzone']
    );
  }

  const existingVoucher = await one('SELECT id FROM vouchers WHERE code = ?', ['YOUR_VIP_CODE']);
  if (existingVoucher) {
    await run(
      `UPDATE vouchers SET title = ?, description = ?, discount_label = ?, deep_link = ?, sort_order = 0, active = 1 WHERE id = ?`,
      [
        '🎁 Tặng Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) — Freeship & Voucher Độc Quyền',
        'Kích hoạt ngay 3 tháng Sộp Pe VIP 0đ nhận Freeship Xtra+ và Voucher VIP mỗi ngày. Kết hợp dán link tại CashZone nhận thêm hoàn tiền tới 25.8%!',
        '3 Tháng VIP 0Đ',
        trackedVipUrl,
        existingVoucher.id,
      ]
    );
  } else {
    await run(
      `INSERT INTO vouchers (platform, code, title, description, discount_label, min_order, max_discount, deep_link, expires_at, used_percent, sort_order, active) VALUES ('shopee', 'YOUR_VIP_CODE', ?, ?, '3 Tháng VIP 0Đ', 0, 300000, ?, '2026-12-31', 42, 0, 1)`,
      [
        '🎁 Tặng Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) — Freeship & Voucher Độc Quyền',
        'Kích hoạt ngay 3 tháng Sộp Pe VIP 0đ nhận Freeship Xtra+ và Voucher VIP mỗi ngày. Kết hợp dán link tại CashZone nhận thêm hoàn tiền tới 25.8%!',
        trackedVipUrl,
      ]
    );
  }

  const tpl = buildShopeeVipWinbackCampaignTemplate();
  const existingCamp = await one(`SELECT id FROM email_campaigns WHERE subject LIKE '%Sộp Pe VIP%' LIMIT 1`);
  if (!existingCamp) {
    await run(
      `INSERT INTO email_campaigns (subject, body_html, body_text, audience, status) VALUES (?, ?, ?, 'dormant', 'draft')`,
      [tpl.subject, tpl.bodyHtml, tpl.bodyText]
    );
  } else {
    await run(
      `UPDATE email_campaigns SET subject = ?, body_html = ?, body_text = ? WHERE id = ? AND status = 'draft'`,
      [tpl.subject, tpl.bodyHtml, tpl.bodyText, existingCamp.id]
    );
  }

  return { ok: true, slug, voucherCode: 'YOUR_VIP_CODE' };
}

export async function runShopeeVipOmnichannelBlast({ audience = 'opted_in' } = {}) {
  await seedShopeeVipWinbackAssets();
  const tpl = buildShopeeVipWinbackCampaignTemplate();

  let camp = await one(`SELECT * FROM email_campaigns WHERE status = 'draft' ORDER BY id DESC LIMIT 1`);
  if (!camp) {
    camp = await createCampaign({
      subject: tpl.subject,
      bodyHtml: tpl.bodyHtml,
      bodyText: tpl.bodyText,
      audience,
      createdBy: 1,
    });
  } else {
    await run(
      `UPDATE email_campaigns SET subject = ?, body_html = ?, body_text = ?, audience = ? WHERE id = ?`,
      [tpl.subject, tpl.bodyHtml, tpl.bodyText, audience, camp.id]
    );
  }

  // 1. Gửi thông báo Chuông trên Web cho toàn bộ thành viên đang hoạt động
  const title = '🎁 Quyền lợi thành viên: Nhận Gói Sộp Pe VIP 3 Tháng (0Đ) + Hoàn Tiền CashZone';
  const body =
    'Tài khoản của bạn đủ điều kiện kích hoạt 3 tháng Sộp Pe VIP (nhận Freeship + Voucher VIP mỗi ngày). Kích hoạt xong nhớ dán link Sộp Pe vào CashZone.vn trước khi mua để nhận thêm hoàn tiền mặt về ví nhé!';
  const meta = JSON.stringify({ url: `/blog/${SHOPEE_VIP_BLOG_SLUG}` });
  await run(
    `INSERT INTO notifications (user_id, type, title, body, meta, is_read)
     SELECT u.id, 'system', ?, ?, ?, 0
     FROM users u
     WHERE COALESCE(u.status, 'active') = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM notifications n
         WHERE n.user_id = u.id AND n.title = ? AND n.created_at >= datetime('now', '-1 day')
       )`,
    [title, body, meta, title]
  );
  const webRow = await one(`SELECT COUNT(*) AS c FROM users WHERE COALESCE(status, 'active') = 'active'`);

  // 2. Gửi thông báo qua Telegram Bot
  const { sendTelegram } = await import('./telegram.js');
  const tgUsers = await many(
    `SELECT id, name, telegram_id FROM users
     WHERE telegram_id IS NOT NULL AND TRIM(telegram_id) != '' AND COALESCE(status, 'active') = 'active'`
  );
  let tgSent = 0;
  const tgText =
    `🎁 *CẬP NHẬT QUYỀN LỢI THÀNH VIÊN CASHZONE: GÓI SHOPEE VIP 3 THÁNG (0Đ)*\n\n` +
    `👉 Kích hoạt ngay 3 tháng Sộp Pe VIP (Freeship + Voucher VIP mỗi ngày):\n` +
    `https://cashzone.vn/r/shopee-vip\n\n` +
    `💡 *Cách ghép ưu đãi:* Sau khi lưu mã Sộp Pe VIP, trước khi đặt đơn bạn nhớ dán link sản phẩm vào https://cashzone.vn/links để nhận thêm tiền hoàn mặt về ví Ngân hàng/MoMo nhé!\n\n` +
    `📖 Xem hướng dẫn chi tiết: https://cashzone.vn/blog/${SHOPEE_VIP_BLOG_SLUG}`;
  for (const u of tgUsers) {
    try {
      const r = await sendTelegram(u.telegram_id, tgText);
      if (r?.ok) tgSent++;
    } catch {
      /* ignore */
    }
  }

  // 3. Gửi chiến dịch Email cá nhân hóa tới toàn bộ email thật trong tệp
  const emailRes = await sendCampaign(camp.id);

  return {
    campaignId: camp.id,
    audience,
    webNotifiedCount: Number(webRow?.c || 0),
    telegramSentCount: tgSent,
    telegramTotal: tgUsers.length,
    emailResult: emailRes,
  };
}

let trackingTableReady = false;

export async function ensureCampaignTrackingTable() {
  if (trackingTableReady) return;
  await run(`
    CREATE TABLE IF NOT EXISTS email_campaign_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_id INTEGER DEFAULT 1,
      user_id INTEGER,
      event_type TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT,
      matched_by TEXT DEFAULT 'anonymous',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_email_camp_events_cid ON email_campaign_events(campaign_id, event_type)`).catch(() => {});
  await run(`CREATE INDEX IF NOT EXISTS idx_email_camp_events_uid ON email_campaign_events(user_id, event_type)`).catch(() => {});
  trackingTableReady = true;
}

function extractClientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  if (xff) {
    const first = String(xff).split(',')[0].trim();
    if (first) return first.replace(/^::ffff:/, '');
  }
  const cf = req?.headers?.['cf-connecting-ip'] || req?.headers?.['x-real-ip'];
  if (cf) return String(cf).trim().replace(/^::ffff:/, '');
  return String(req?.ip || req?.socket?.remoteAddress || '').replace(/^::ffff:/, '');
}

/**
 * Thuật toán nhận diện & quy thuộc thành viên (Multi-Signal Attribution):
 * 1. Qua tham số định danh ?u=<user_id> trong link (`uid_token`)
 * 2. Qua địa chỉ IP & Phiên đăng nhập gần nhất (`ip_session_match`) — giúp nhận diện chính xác cả các email đã gửi ở Campaign #1!
 */
export async function recordCampaignEvent({
  req,
  eventType = 'shopee_vip_click',
  campaignId = null,
  explicitUserId = null,
}) {
  try {
    await ensureCampaignTrackingTable();
    const ip = extractClientIp(req);
    const ua = String(req?.headers?.['user-agent'] || '').slice(0, 300);
    const cid = Number(campaignId || req?.query?.c || req?.query?.cid || 1) || 1;
    let uid = Number(explicitUserId || req?.query?.u || req?.query?.uid || 0) || null;
    let matchedBy = uid ? 'uid_token' : 'anonymous';

    if (!uid && ip && ip !== '127.0.0.1' && ip !== '::1') {
      const matchedUser = await one(
        `SELECT id FROM users
         WHERE last_ip = ? OR last_login_ip = ? OR register_ip = ?
         ORDER BY last_login_at DESC, id DESC LIMIT 1`,
        [ip, ip, ip]
      );
      if (matchedUser?.id) {
        uid = matchedUser.id;
        matchedBy = 'ip_user_match';
      } else {
        const matchedSession = await one(
          `SELECT user_id FROM user_sessions
           WHERE ip_address = ?
           ORDER BY id DESC LIMIT 1`,
          [ip]
        );
        if (matchedSession?.user_id) {
          uid = matchedSession.user_id;
          matchedBy = 'ip_session_match';
        }
      }
    }

    await run(
      `INSERT INTO email_campaign_events (campaign_id, user_id, event_type, ip_address, user_agent, matched_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cid, uid, eventType, ip || null, ua || null, matchedBy]
    );

    if (uid && eventType === 'shopee_vip_click') {
      await run(
        `UPDATE users SET last_touch_channel = 'email', last_touch_source = 'shopee_vip_campaign', last_touch_campaign = ? WHERE id = ?`,
        [`camp_${cid}`, uid]
      ).catch(() => {});
    }

    return { ok: true, userId: uid, campaignId: cid, matchedBy };
  } catch (e) {
    console.error('[campaign-attribution]', e.message);
    return { ok: false, error: e.message };
  }
}

/**
 * Thuật toán Phân tích Hiệu quả Chiến dịch & Phễu Chuyển đổi Sộp Pe VIP (5-Stage Attribution Funnel)
 */
export async function getCampaignAttributionReport(campaignId = null) {
  await ensureCampaignTrackingTable();

  let camp = null;
  if (campaignId) {
    camp = await one('SELECT * FROM email_campaigns WHERE id = ?', [Number(campaignId)]);
  }
  if (!camp) {
    camp = await one(
      `SELECT * FROM email_campaigns WHERE status = 'sent' ORDER BY id DESC LIMIT 1`
    );
  }
  if (!camp) {
    camp = await one(`SELECT * FROM email_campaigns ORDER BY id DESC LIMIT 1`);
  }

  const cid = camp?.id || 1;
  // Mốc thời gian bắt đầu tính tương tác sau khi gửi chiến dịch (lùi nhẹ 10 phút để bao phủ cả thời gian gửi)
  const sentAtRaw = camp?.sent_at || camp?.created_at || new Date(Date.now() - 3600 * 1000).toISOString();
  const baselineRow = await one(`SELECT datetime(?, '-15 minutes') AS baseline`, [sentAtRaw]).catch(() => null);
  const baselineTime = baselineRow?.baseline || sentAtRaw;

  const recipients = await getAudienceEmails(camp?.audience || 'opted_in');

  // Lấy toàn bộ sự kiện trực tiếp từ bảng email_campaign_events
  const rawEvents = await many(
    `SELECT e.*, u.name AS user_name, u.email AS user_email
     FROM email_campaign_events e
     LEFT JOIN users u ON e.user_id = u.id
     WHERE e.campaign_id = ? OR e.created_at >= ?
     ORDER BY e.id DESC`,
    [cid, baselineTime]
  );

  // Lấy tín hiệu hoạt động của thành viên sau khi chiến dịch được gửi đi
  const [recentSessions, recentCheckins, recentLinks, recentOrders, readNotifs] = await Promise.all([
    many(
      `SELECT user_id, MAX(created_at) AS last_at, COUNT(*) AS cnt
       FROM user_sessions WHERE created_at >= ? GROUP BY user_id`,
      [baselineTime]
    ).catch(() => []),
    many(
      `SELECT user_id, MAX(created_at) AS last_at, COUNT(*) AS cnt
       FROM checkin_logs WHERE created_at >= ? GROUP BY user_id`,
      [baselineTime]
    ).catch(() => []),
    many(
      `SELECT user_id, MAX(created_at) AS last_at, COUNT(*) AS cnt
       FROM cashback_links WHERE user_id IS NOT NULL AND created_at >= ? GROUP BY user_id`,
      [baselineTime]
    ).catch(() => []),
    many(
      `SELECT user_id, MAX(created_at) AS last_at, COUNT(*) AS cnt, SUM(order_amount) AS gmv, SUM(cashback_amount) AS cashback
       FROM orders WHERE user_id IS NOT NULL AND created_at >= ? GROUP BY user_id`,
      [baselineTime]
    ).catch(() => []),
    many(
      `SELECT user_id, MAX(created_at) AS last_at
       FROM notifications WHERE is_read = 1 AND created_at >= ? GROUP BY user_id`,
      [baselineTime]
    ).catch(() => []),
  ]);

  const sessionMap = new Map(recentSessions.map((r) => [Number(r.user_id), r]));
  const checkinMap = new Map(recentCheckins.map((r) => [Number(r.user_id), r]));
  const linkMap = new Map(recentLinks.map((r) => [Number(r.user_id), r]));
  const orderMap = new Map(recentOrders.map((r) => [Number(r.user_id), r]));
  const notifReadMap = new Map(readNotifs.map((r) => [Number(r.user_id), r]));

  const openByUser = new Map();
  const vipClickByUser = new Map();
  let totalVipClicksAll = 0;
  let anonymousVipClicks = 0;

  for (const ev of rawEvents) {
    if (ev.event_type === 'shopee_vip_click') {
      totalVipClicksAll++;
      if (ev.user_id) {
        const prev = vipClickByUser.get(Number(ev.user_id)) || { count: 0, lastAt: ev.created_at, matchedBy: ev.matched_by };
        prev.count += 1;
        vipClickByUser.set(Number(ev.user_id), prev);
      } else {
        anonymousVipClicks++;
      }
    } else if (ev.event_type === 'email_open') {
      if (ev.user_id) {
        const prev = openByUser.get(Number(ev.user_id)) || { count: 0, lastAt: ev.created_at };
        prev.count += 1;
        openByUser.set(Number(ev.user_id), prev);
      }
    }
  }

  let openedOrReadCount = 0;
  let activatedVipUsersCount = 0;
  let returnedActiveUsersCount = 0;
  let convertedLinkOrOrderUsersCount = 0;
  let postSendLinksTotal = 0;
  let postSendOrdersTotal = 0;
  let postSendGmvTotal = 0;

  const userRows = recipients.map((u) => {
    const uid = Number(u.id);
    const openInfo = openByUser.get(uid);
    const vipInfo = vipClickByUser.get(uid);
    const sessInfo = sessionMap.get(uid);
    const chkInfo = checkinMap.get(uid);
    const lnkInfo = linkMap.get(uid);
    const ordInfo = orderMap.get(uid);
    const ntfInfo = notifReadMap.get(uid);

    const hasVipClick = Boolean(vipInfo?.count > 0);
    const hasLinkOrOrder = Boolean((lnkInfo?.cnt || 0) > 0 || (ordInfo?.cnt || 0) > 0);
    const hasReturnedWeb = Boolean(
      sessInfo || chkInfo || hasLinkOrOrder || ntfInfo
    );
    const hasOpened = Boolean(openInfo || hasVipClick || hasReturnedWeb);

    if (hasOpened) openedOrReadCount++;
    if (hasVipClick) activatedVipUsersCount++;
    if (hasReturnedWeb) returnedActiveUsersCount++;
    if (hasLinkOrOrder) convertedLinkOrOrderUsersCount++;

    postSendLinksTotal += Number(lnkInfo?.cnt || 0);
    postSendOrdersTotal += Number(ordInfo?.cnt || 0);
    postSendGmvTotal += Number(ordInfo?.gmv || 0);

    // Tính Điểm Tương Tác & Chuyển Đổi (Engagement Score 0 - 100)
    let score = 10; // Đã nhận email
    if (hasOpened) score += 20;
    if (hasVipClick) score += 35;
    if (hasReturnedWeb) score += 15;
    if (hasLinkOrOrder) score += 20;
    score = Math.min(100, score);

    let stageLabel = '⏳ Đã gửi mail (Chờ mở)';
    let stageTone = 'slate';
    if (hasVipClick && hasLinkOrOrder) {
      stageLabel = '🔥 Đã kích hoạt Sộp Pe VIP & Tạo đơn/link';
      stageTone = 'emerald';
    } else if (hasVipClick) {
      stageLabel = '🎁 Đã kích hoạt gói Sộp Pe VIP 3 tháng';
      stageTone = 'orange';
    } else if (hasLinkOrOrder) {
      stageLabel = '⚡ Đã quay lại dán link / Mua hàng';
      stageTone = 'emerald';
    } else if (hasReturnedWeb || hasOpened) {
      stageLabel = '👋 Đã mở thông báo / Truy cập lại Web';
      stageTone = 'blue';
    }

    const actions = [];
    if (vipInfo) actions.push(`Bấm nhận Sộp Pe VIP (${vipInfo.count} lần)`);
    if (openInfo) actions.push(`Mở đọc Email (${openInfo.count} lần)`);
    if (ntfInfo) actions.push('Đọc chuông thông báo');
    if (sessInfo) actions.push(`Truy cập Web (${sessInfo.cnt} phiên)`);
    if (chkInfo) actions.push('Điểm danh nhận thưởng');
    if (lnkInfo) actions.push(`Tạo ${lnkInfo.cnt} link hoàn tiền`);
    if (ordInfo) actions.push(`Phát sinh ${ordInfo.cnt} đơn hàng (${Number(ordInfo.gmv || 0).toLocaleString('vi-VN')}đ)`);

    const lastActivityAt =
      vipInfo?.lastAt ||
      ordInfo?.last_at ||
      lnkInfo?.last_at ||
      sessInfo?.last_at ||
      openInfo?.lastAt ||
      ntfInfo?.last_at ||
      null;

    return {
      userId: uid,
      name: u.name || 'Thành viên',
      email: u.email,
      balance: Number(u.balance || 0),
      heldBalance: Number(u.held_balance || 0),
      hasOpened,
      hasVipClick,
      vipClickCount: vipInfo?.count || 0,
      matchedBy: vipInfo?.matchedBy || null,
      hasReturnedWeb,
      hasLinkOrOrder,
      linksCreated: Number(lnkInfo?.cnt || 0),
      ordersCreated: Number(ordInfo?.cnt || 0),
      score,
      stageLabel,
      stageTone,
      actionsSummary: actions.length > 0 ? actions.join(' · ') : 'Chưa phát sinh tương tác mới',
      lastActivityAt,
    };
  });

  // Sắp xếp ưu tiên những thành viên đã kích hoạt Sộp Pe VIP hoặc đã hoạt động lên đầu bảng
  userRows.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.lastActivityAt && b.lastActivityAt) return b.lastActivityAt.localeCompare(a.lastActivityAt);
    if (a.lastActivityAt) return -1;
    if (b.lastActivityAt) return 1;
    return b.userId - a.userId;
  });

  const sentCount = Number(camp?.sent_count || recipients.length || 0);
  const pct = (num) => (sentCount > 0 ? Math.min(100, Math.round((num / sentCount) * 1000) / 10) : 0);

  return {
    campaign: camp
      ? {
          id: camp.id,
          subject: camp.subject,
          audience: camp.audience,
          status: camp.status,
          sentCount,
          failCount: Number(camp.fail_count || 0),
          sentAt: camp.sent_at || camp.created_at,
        }
      : null,
    funnel: {
      sentCount,
      openedOrReadCount,
      openRatePct: pct(openedOrReadCount),
      activatedVipUsersCount,
      totalVipClicksAll,
      anonymousVipClicks,
      vipActivationRatePct: pct(activatedVipUsersCount + anonymousVipClicks),
      returnedActiveUsersCount,
      returnRatePct: pct(returnedActiveUsersCount),
      convertedLinkOrOrderUsersCount,
      conversionRatePct: pct(convertedLinkOrOrderUsersCount),
      postSendLinksTotal,
      postSendOrdersTotal,
      postSendGmvTotal,
    },
    recentEvents: rawEvents.slice(0, 20),
    users: userRows,
  };
}
