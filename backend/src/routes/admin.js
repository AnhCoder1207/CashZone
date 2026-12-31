import { birthDateError } from '../utils/birthDate.js';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { Router } from 'express';
import {
  getAllSettings,
  setSetting,
  getSetting,
  one,
  many,
  run,
  sqlNowMinusDays,
  isPostgres,
} from '../db/schema.js';
import { encrypt } from '../utils/crypto.js';
import { getStreakRewards, isCheckinEnabled, formatReferralNotifTemplate } from './gamification.js';
import { requireAdmin, requirePermission } from '../middleware/auth.js';
import { limitAffiliateSyncManual } from '../middleware/rateLimit.js';
import { invalidatePrefix } from '../utils/cache.js';
import {
  canAssignRole,
  canManageRole,
  isStaffRole,
  listPermissions,
  ROLES,
  ROLE_PERMISSIONS,
} from '../services/rbac.js';
import {
  createCampaign,
  listCampaigns,
  sendCampaign,
  getAudienceEmails,
  getAudienceStats,
  buildShopeeVipWinbackCampaignTemplate,
  getCampaignAttributionReport,
  SHOPEE_VIP_GIFT_URL,
} from '../services/marketing.js';
import { sendEmail, isEmailConfigured } from '../services/email.js';
import { isSmsConfigured } from '../services/sms.js';
import {
  approveOrderToHold,
  rejectOrder,
  releaseOneOrder,
  releaseHeldOrders,
  adminSetOrderHold,
  processWithdrawRequest,
  lockWithdrawForPayout,
  withdrawCancelUntil,
} from '../services/wallet.js';
import { describeAffiliateSetup } from '../services/affiliate.js';
import {
  importAffiliateRows,
  previewExportText,
} from '../services/importOrders.js';
import {
  getShopeeSyncStatus,
  syncShopeeConversions,
} from '../services/addLiveTagSync.js';
import { buildUserPayoutQr, getBankBin } from '../services/vietqr.js';
import { sendTelegram } from '../services/telegram.js';
import { isSafeHttpUrl } from '../utils/security.js';
import { syncHighlandsVouchersFromGoogleSheet } from '../services/highlandsSync.js';

const router = Router();

// --- Bộ lọc chuẩn loại bỏ triệt để đơn hàng ảo / buff / demo dùng chung toàn bộ Admin ---
const REAL_ORDER_FILTER = `(source NOT IN ('demo', 'demo_marketing', 'seed') AND (order_id NOT LIKE 'DEMO%' AND order_id NOT LIKE 'TEST%'))`;

router.get('/analytics/ads', requirePermission('admin'), async (req, res) => {
  try {
    const { many } = await import('../db/schema.js');
    const stats = await many(`
      SELECT 
        c.campaign_code as code,
        COUNT(DISTINCT c.id) as clicks,
        COUNT(DISTINCT u.id) as signups
      FROM campaign_clicks c
      LEFT JOIN users u ON u.campaign_code = c.campaign_code
      GROUP BY c.campaign_code
      ORDER BY clicks DESC
    `);
    res.json({ ok: true, stats });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

router.get('/analytics/traffic-attribution', requirePermission('admin'), async (req, res) => {
  try {
    const { getOmnichannelAttributionReport } = await import('../services/attributionService.js');
    const days = parseInt(req.query.days || '30', 10) || 30;
    const report = await getOmnichannelAttributionReport({ days });
    res.json({ ok: true, ...report });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.get('/reconcile/ledger-audit', requirePermission('admin'), async (_req, res) => {
  try {
    const { runWalletLedgerAudit } = await import('../services/ledgerAuditor.js');
    const audit = await runWalletLedgerAudit();
    res.json({ ok: true, ...audit });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.use(requireAdmin);

/**
 * POST /api/admin/highlands/sync
 * Kích hoạt đồng bộ thủ công danh sách voucher Highlands Coffee từ Google Sheet
 */
router.post('/highlands/sync', async (req, res) => {
  try {
    const result = await syncHighlandsVouchersFromGoogleSheet();
    res.json({
      success: true,
      message: `Đã đồng bộ thành công ${result.synced} voucher Highlands Coffee từ Google Sheet!`,
      result,
    });
  } catch (error) {
    console.error('[admin] Highlands sync error:', error.message);
    res.status(500).json({ error: error.message || 'Lỗi khi đồng bộ Google Sheet Highlands' });
  }
});

/**
 * POST /api/admin/reconcile/camlink-sync
 * Kích hoạt đồng bộ thủ công đối soát đơn hàng Sộp Pe từ Camlink API
 */
router.post('/reconcile/camlink-sync', async (req, res) => {
  try {
    const { syncCamlinkConversions } = await import('../services/camlinkSync.js');
    const { startDate, endDate } = req.body || {};
    const result = await syncCamlinkConversions({ startDate, endDate });
    res.json({
      success: true,
      message: `Đã đồng bộ thành công ${result.synced} đơn Sộp Pe trực tiếp bằng Cookie! (Tạo mới: ${result.created}, Cập nhật: ${result.updated})`,
      result,
    });
  } catch (error) {
    console.error('[admin] Sộp Pe cookie sync error:', error.message);
    res.status(500).json({ error: error.message || 'Lỗi khi đồng bộ đối soát đơn Sộp Pe từ Cookie' });
  }
});

/**
 * POST /api/admin/reconcile/riohub-sync
 * Kích hoạt đồng bộ thủ công đối soát đơn hàng TikTok Shop từ RioHub API
 */
router.post('/reconcile/riohub-sync', async (req, res) => {
  try {
    const { syncRioHubOrders } = await import('../services/riohub.js');
    const sinceDays = parseInt(req.body?.sinceDays || '30', 10) || 30;
    const result = await syncRioHubOrders({ sinceDays, limit: 200 });
    if (!result.success) {
      return res.status(400).json({ error: result.error || result.message || 'Lỗi đồng bộ RioHub TikTok' });
    }
    res.json({
      success: true,
      synced: result.synced || 0,
      created: result.created || 0,
      updated: result.updated || 0,
      message: `Đã đồng bộ thành công ${result.synced || 0} đơn TikTok Shop từ RioHub API! (Đơn mới: ${result.created || 0}, Cập nhật: ${result.updated || 0})`,
      result,
    });
  } catch (error) {
    console.error('[admin] RioHub sync error:', error.message);
    res.status(500).json({ error: error.message || 'Lỗi khi đồng bộ đối soát đơn TikTok Shop từ RioHub' });
  }
});

/**
 * GET /api/admin/shopee-direct/status
 * Kiểm tra trạng thái và sức khỏe của Cookie Sộp Pe Direct
 */
router.get('/shopee-direct/status', async (_req, res) => {
  try {
    const { checkShopeeCookieHealth, isShopeeDirectCookieConfigured, isShopeeDirectCookieEnabled } = await import('../services/shopeeDirectCookie.js');
    const health = await checkShopeeCookieHealth();
    res.json({
      success: true,
      configured: isShopeeDirectCookieConfigured(),
      enabled: isShopeeDirectCookieEnabled(),
      health,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/admin/shopee-direct/save-cookie
 * Lưu & xác thực Cookie Sộp Pe Affiliate trực tiếp (Hỗ trợ cả JSON Cookie-Editor hoặc chuỗi Cookie Header phẳng)
 */
router.post('/shopee-direct/save-cookie', async (req, res) => {
  try {
    const { cookie, forceSave = false } = req.body || {};
    if (!cookie || !String(cookie).trim()) {
      return res.status(400).json({ success: false, error: 'Vui lòng dán nội dung Cookie JSON hoặc chuỗi Cookie Header từ affiliate.shopee.vn' });
    }

    const { saveAndValidateShopeeCookie, parseShopeeCookieInput } = await import('../services/shopeeDirectCookie.js');

    try {
      const info = await saveAndValidateShopeeCookie(cookie);
      return res.json({
        success: true,
        message: info.message,
        info,
      });
    } catch (verifyErr) {
      if (forceSave) {
        const parsed = parseShopeeCookieInput(cookie);
        await setSetting('shopee_direct_cookie', parsed.cookieHeader);
        await setSetting('shopee_direct_cookie_enabled', '1');
        await setSetting('shopee_cookie_status', 'ACTIVE');
        await setSetting('shopee_cookie_last_refreshed_at', new Date().toISOString());
        return res.json({
          success: true,
          message: `Đã lưu Cookie (${parsed.cookieCount} khóa). Cảnh báo xác thực trực tiếp: ${verifyErr.message}`,
          info: { ok: true, status: 'ACTIVE', cookieCount: parsed.cookieCount, cookieLength: parsed.cookieHeader.length },
        });
      }
      return res.status(422).json({
        success: false,
        error: verifyErr.message || 'Không thể xác thực Cookie Sộp Pe Affiliate',
      });
    }
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error.message || 'Lỗi khi lưu Cookie Sộp Pe Affiliate',
    });
  }
});

/**
 * POST /api/admin/shopee-direct/test-link
 * Thử nghiệm chuyển đổi link Sộp Pe trực tiếp qua Cookie
 */
router.post('/shopee-direct/test-link', async (req, res) => {
  try {
    const { url, subId } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: 'Vui lòng nhập URL sản phẩm Sộp Pe cần test' });
    }
    const { convertShopeeLinkDirect } = await import('../services/shopeeDirectCookie.js');
    const result = await convertShopeeLinkDirect(url, subId || 'admin_test');
    res.json({
      success: true,
      message: 'Tạo link rút gọn Sộp Pe thành công!',
      result,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/admin/reconcile/shopee-direct-sync
 * Kích hoạt đồng bộ thủ công đơn hàng từ Sộp Pe Direct Cookie
 */
router.post('/reconcile/shopee-direct-sync', async (req, res) => {
  try {
    const { syncShopeeDirectConversions } = await import('../services/shopeeDirectSync.js');
    const { startDate, endDate } = req.body || {};
    const result = await syncShopeeDirectConversions({ startDate, endDate });
    res.json({
      success: true,
      message: `Đã đồng bộ thành công ${result.synced || 0} đơn Sộp Pe qua Cookie Direct! (Tạo mới: ${result.created || 0}, Cập nhật: ${result.updated || 0})`,
      result,
    });
  } catch (error) {
    console.error('[admin] Sộp Pe Direct sync error:', error.message);
    res.status(500).json({ error: error.message || 'Lỗi khi đồng bộ đơn Sộp Pe qua Cookie Direct' });
  }
});

/**
 * POST /api/admin/email/send-pr-upgrade
 * Gửi email PR thông báo nâng cấp hệ thống & Voucher Highlands / The Coffee House cho toàn bộ thành viên
 */
router.post('/email/send-pr-upgrade', async (req, res) => {
  try {
    const users = await many("SELECT id, email, name FROM users WHERE email IS NOT NULL AND email != ''");
    if (!users || users.length === 0) {
      return res.status(400).json({ error: 'Không có tài khoản người dùng nào có email để gửi.' });
    }

    let sent = 0;
    const subject = '[CashZone.Vn] 🔥 Thông Báo Nâng Cấp Hệ Thống 2026: Ra Mắt Cổng Voucher Highlands, The Coffee House & Dán Link 2S';
    
    for (const u of users) {
      const recipientName = u.name || 'Thành viên CashZone';
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
          <div style="text-align: center; padding-bottom: 20px; border-bottom: 2px solid #10b981;">
            <h1 style="color: #10b981; margin: 0;">CashZone.Vn</h1>
            <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Nền tảng Tích lũy Hoàn tiền & Săn Voucher Đồ uống Hàng đầu Việt Nam</p>
          </div>

          <div style="padding: 20px 0; color: #1e293b; line-height: 1.6;">
            <p style="font-size: 16px;">Xin chào <strong>${recipientName}</strong>,</p>
            <p>CashZone trân trọng thông báo đến bạn phiên bản <strong>Nâng Cấp Đột Phá Hệ Thống 2026</strong> với những tính năng mới mượt mà và ưu đãi hấp dẫn chưa từng có:</p>

            <div style="background-color: #f8fafc; border-left: 4px solid #10b981; padding: 15px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin: 0 0 10px 0; color: #0f766e;">🚀 CÁC TÍNH NĂNG NÂNG CẤP MỚI</h3>
              <ul style="margin: 0; padding-left: 20px; color: #334155;">
                <li style="margin-bottom: 8px;"><strong>Hỗ trợ 10+ Sàn TMĐT & Du Lịch:</strong> Hoàn tiền tự động Sộp Pe, TikTok Shop, Lazada, Tiki, Agoda, VeXeRe, Traveloka, CellphoneS...</li>
                <li style="margin-bottom: 8px;"><strong>Tiện Ích Dán Link 2S Toàn Trang:</strong> Tạo link hoàn tiền tức thì trong 2 giây từ bất kỳ trang nào.</li>
                <li style="margin-bottom: 8px;"><strong>Giao Diện Mobile Siêu Mượt:</strong> Tối ưu chuẩn xác trên mọi màn hình di động iOS & Android.</li>
              </ul>
            </div>

            <div style="background-color: #fef2f2; border-left: 4px solid #8b0000; padding: 15px; margin: 20px 0; border-radius: 8px;">
              <h3 style="margin: 0 0 10px 0; color: #8b0000;">☕ CỔNG VOUCHER ĐỒ UỐNG HIGHLANDS & THE COFFEE HOUSE</h3>
              <p style="margin: 0 0 10px 0; font-size: 14px; color: #991b1b;">Săn miễn phí hàng ngàn mã QR Code giảm giá sâu quét trực tiếp tại quầy thu ngân:</p>
              <ul style="margin: 0; padding-left: 20px; color: #7f1d1d;">
                <li>Highlands Coffee: Mua 2 Tặng 1, Giảm 30K bill 135K, Giảm 65K bill 249K.</li>
                <li>The Coffee House: Mua 1 Tặng 1, Giảm 50K hóa đơn đồ uống.</li>
                <li>KOKOMI Masan: Quà tặng đổi quà & vòng quay may mắn Zalo Mini App.</li>
              </ul>
            </div>

            <div style="text-align: center; margin-top: 30px;">
              <a href="https://cashzone.vn/highlands" style="background-color: #10b981; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 12px; display: inline-block; font-size: 16px;">
                TRẢI NGHIỆM NÂNG CẤP & SĂN VOUCHER NGAY
              </a>
            </div>
          </div>

          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #e2e8f0; color: #94a3b8; font-size: 12px;">
            <p>© ${new Date().getFullYear()} CashZone.Vn — Mua sắm thông minh, hoàn tiền siêu tốc.</p>
          </div>
        </div>
      `;

      try {
        await sendEmail({ to: u.email, subject, html: htmlContent });
        sent++;
      } catch (err) {
        console.warn(`[admin-pr] Failed sending email to ${u.email}:`, err.message);
      }
    }

    res.json({
      success: true,
      message: `Đã gửi thành công Email PR Nâng Cấp Hệ Thống tới ${sent}/${users.length} thành viên!`,
      sentCount: sent,
      totalUsers: users.length,
    });
  } catch (error) {
    console.error('[admin-pr] Error sending PR email campaign:', error.message);
    res.status(500).json({ error: error.message || 'Lỗi khi phát chiến dịch Email PR' });
  }
});

const SECRET_SETTING_KEYS = new Set([
  'telegram_bot_token',
  'telegram_webhook_secret',
  'zalo_oa_access_token',
  'zalo_oa_secret',
  'zalo_webhook_verify',
  'facebook_page_token',
  'facebook_verify_token',
  'facebook_app_secret',
  'payos_client_id',
  'payos_api_key',
  'payos_checksum_key',
  'resend_api_key',
  'brevo_api_key',
  'accesstrade_access_key',
  'accesstrade_secret_key',
  'accesstrade_postback_secret',
  'extension_api_key',
  'riohub_api_key',
  'riohub_signing_secret',
  'shopee_camlink_api_key',
  'shopee_direct_cookie',
]);

function safeSettings(settings) {
  const clean = { ...settings };
  const configuredSecrets = {};
  for (const key of SECRET_SETTING_KEYS) {
    configuredSecrets[key] = Boolean(clean[key]);
    if (Object.prototype.hasOwnProperty.call(clean, key)) clean[key] = '';
  }
  return { settings: clean, configuredSecrets };
}

function validateSettingValue(key, value) {
  const text = String(value ?? '');
  const maxLen = key === 'shopee_direct_cookie' || key === 'lucky_wheel_config_json' ? 500000 : 5000;
  if (text.length > maxLen) return `${key} vượt giới hạn độ dài`;

  const ratios = new Set([
    'cashback_share_ratio',
    'default_commission_rate',
    'default_accesstrade_user_commission_rate',
    'f1_rate',
    'f2_rate',
    'growth_new_user_share',
  ]);
  if (ratios.has(key)) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 1) {
      return `${key} phải nằm trong khoảng 0 đến 1`;
    }
  }

  const nonNegativeNumbers = new Set([
    'min_withdraw',
    'withdraw_cancel_minutes',
    'auto_payout_min',
    'auto_payout_fee',
    'growth_f1_referrer_bonus',
    'growth_f1_newuser_bonus',
    'rank_threshold_silver',
    'rank_bonus_silver',
    'rank_reward_silver',
    'rank_threshold_gold',
    'rank_bonus_gold',
    'rank_reward_gold',
    'rank_threshold_diamond',
    'rank_bonus_diamond',
    'rank_reward_diamond',
    'rank_threshold_legend',
    'rank_bonus_legend',
    'rank_reward_legend',
    'referral_campaign_hook_amount',
  ]);
  if (nonNegativeNumbers.has(key)) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 1_000_000_000) {
      return `${key} không hợp lệ`;
    }
  }

  const positiveIntegers = new Set([
    'hold_days',
    'max_claims_per_day',
    'claim_click_window_days',
    'growth_new_user_orders',
    'growth_new_user_days',
    'referral_campaign_target_friends',
  ]);
  if (positiveIntegers.has(key)) {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > 3650) {
      return `${key} phải là số nguyên dương hợp lệ`;
    }
  }

  if (key === 'min_account_age_hours') {
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > 87600) {
      return 'min_account_age_hours phải là số nguyên từ 0 đến 87600';
    }
  }

  const booleanKeys = new Set([
    'auto_approve_claims',
    'public_stats_real',
    'require_click_before_claim',
    'hard_block_no_click',
    'telegram_bot_enabled',
    'enable_shopee',
    'enable_tiktok',
    'enable_lazada',
    'zalo_bot_enabled',
    'zalo_personal_enabled',
    'zalo_personal_allow_group',
    'demo_mode_enabled',
    'facebook_bot_enabled',
    'growth_new_user_enabled',
    'growth_f1_enabled',
    'growth_leaderboard_enabled',
    'email_verify_register_enabled',
    'sms_verify_register_enabled',
    'email_verify_withdraw_enabled',
    'sms_verify_withdraw_enabled',
    'rank_system_enabled',
    'leaderboard_enabled',
    'home_popup_status',
    'interstitial_page_enabled',
    'banner_enabled',
    'broadcast_enabled',
    'lucky_wheel_enabled',
    'shopee_camlink_enabled',
    'shopee_direct_cookie_enabled',
  ]);
  if (booleanKeys.has(key) && !['0', '1'].includes(text)) {
    return `${key} chỉ nhận 0 hoặc 1`;
  }

  const urlKeys = new Set([
    'site_url',
    'public_url',
    'guide_video_url',
    'support_zalo',
    'support_zalo_group',
    'support_telegram',
    'support_facebook',
    'support_messenger',
  ]);
  if (urlKeys.has(key) && text && !isSafeHttpUrl(text)) {
    return `${key} phải là URL HTTPS hợp lệ`;
  }

  if (
    key === 'affiliate_wrapper' &&
    text &&
    (!text.startsWith('https://') || text.length > 1000)
  ) {
    return 'affiliate_wrapper phải bắt đầu bằng https://';
  }
  if (
    key === 'redirect_mode' &&
    !['shopee_an_redir', 'an_redir', 'wrapper', 'direct'].includes(text)
  ) {
    return 'redirect_mode không hợp lệ';
  }
  if (key === 'telegram_mode' && !['polling', 'webhook'].includes(text)) {
    return 'telegram_mode không hợp lệ';
  }
  if (
    key === 'sub_id_format' &&
    !['user_code', 'referral_only'].includes(text)
  ) {
    return 'sub_id_format không hợp lệ';
  }
  if (
    ['telegram_webhook_secret', 'zalo_webhook_verify'].includes(key) &&
    text &&
    !/^[A-Za-z0-9_-]{16,256}$/.test(text)
  ) {
    return `${key} phải dài 16-256 ký tự và chỉ gồm chữ, số, _ hoặc -`;
  }
  if (
    ['facebook_verify_token', 'facebook_app_secret'].includes(key) &&
    text &&
    (text.length < 16 || text.length > 512)
  ) {
    return `${key} phải dài từ 16 đến 512 ký tự`;
  }
  if (
    key === 'support_email' &&
    text &&
    (text.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
  ) {
    return 'support_email không hợp lệ';
  }
  return null;
}

router.get('/stats', requirePermission('stats.read'), async (req, res) => {
  try {
    const { range = 'today', chartRange, startDate, endDate } = req.query;

    // --- Tính điều kiện thời gian cho current stats ---
    let dateCondition = '';
    let prevDateCondition = '';
    
    if (range === 'today' || !range) {
      dateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE` 
        : ` AND date(created_at, '+7 hours') = date('now', '+7 hours')`;
      prevDateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE - INTERVAL '1 day' AND created_at < CURRENT_DATE`
        : ` AND date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day')`;
    } else if (range === 'yesterday') {
      dateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE - INTERVAL '1 day' AND created_at < CURRENT_DATE` 
        : ` AND date(created_at, '+7 hours') = date('now', '+7 hours', '-1 day')`;
      prevDateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE - INTERVAL '2 days' AND created_at < CURRENT_DATE - INTERVAL '1 day'`
        : ` AND date(created_at, '+7 hours') = date('now', '+7 hours', '-2 days')`;
    } else if (range === 'last7') {
      dateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE - INTERVAL '7 days'` 
        : ` AND created_at >= datetime('now', '+7 hours', '-7 days')`;
      prevDateCondition = isPostgres 
        ? ` AND created_at >= CURRENT_DATE - INTERVAL '14 days' AND created_at < CURRENT_DATE - INTERVAL '7 days'`
        : ` AND created_at >= datetime('now', '+7 hours', '-14 days') AND created_at < datetime('now', '+7 hours', '-7 days')`;
    } else if (range === 'thisMonth') {
      dateCondition = isPostgres 
        ? ` AND date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE)` 
        : ` AND strftime('%Y-%m', created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours')`;
      prevDateCondition = isPostgres 
        ? ` AND date_trunc('month', created_at) = date_trunc('month', CURRENT_DATE - INTERVAL '1 month')`
        : ` AND strftime('%Y-%m', created_at, '+7 hours') = strftime('%Y-%m', 'now', '+7 hours', '-1 month')`;
    } else if (range === 'custom' && startDate && endDate) {
      dateCondition = isPostgres
        ? ` AND created_at >= '${startDate} 00:00:00' AND created_at <= '${endDate} 23:59:59'`
        : ` AND date(created_at, '+7 hours') >= '${startDate}' AND date(created_at, '+7 hours') <= '${endDate}'`;
    }
    
    const withDate = (sql, cond = dateCondition) => {
      if (!cond) return sql;
      return sql.includes('WHERE') ? sql + cond : sql + cond.replace(' AND ', ' WHERE ');
    };

    const VALID_ORDER_STATUSES = `('held','paid','pending','pending_review','completed','approved')`;
    const GROSS_COMM_EXPR = `CASE WHEN total_commission > 0 THEN total_commission ELSE ROUND(cashback_amount / 0.7) END`;

    // --- Tính CURRENT STATS (chỉ tính đơn thật) ---
    const totalUsersAllTime = Number((await one('SELECT COUNT(*) as c FROM users'))?.c || 0);
    const newUsersPeriod = Number((await one(withDate('SELECT COUNT(*) as c FROM users')))?.c || 0);
    const users = range === 'all' ? totalUsersAllTime : totalUsersAllTime;

    const orders = Number((await one(withDate(`SELECT COUNT(*) as c FROM orders WHERE ${REAL_ORDER_FILTER}`)))?.c || 0);

    // Hàng đợi vận hành (Backlog thực tế đang chờ xử lý trên toàn hệ thống)
    const pendingReview = Number((await one(`SELECT COUNT(*) as c FROM orders WHERE status IN ('pending', 'pending_review') AND ${REAL_ORDER_FILTER}`))?.c || 0);
    const held = Number((await one(`SELECT COUNT(*) as c FROM orders WHERE status = 'held' AND ${REAL_ORDER_FILTER}`))?.c || 0);
    const pendingWithdraw = Number((await one(`SELECT COUNT(*) as c FROM withdraw_requests WHERE status = 'pending'`))?.c || 0);
    const heldCashback = Number((await one(`SELECT COALESCE(SUM(cashback_amount),0) as s FROM orders WHERE status = 'held' AND ${REAL_ORDER_FILTER}`))?.s || 0);

    const paidCashback = Number((await one(withDate(`SELECT COALESCE(SUM(cashback_amount),0) as s FROM orders WHERE status IN ('paid','completed','approved') AND ${REAL_ORDER_FILTER}`)))?.s || 0);
    const clicks = Number((await one(withDate('SELECT COUNT(*) as c FROM click_logs')))?.c || 0);
    const linksTotal = Number((await one(withDate('SELECT COUNT(*) as c FROM cashback_links')))?.c || 0);

    const todayLinksSql = isPostgres ? `SELECT COUNT(*) as c FROM cashback_links WHERE created_at >= CURRENT_DATE` : `SELECT COUNT(*) as c FROM cashback_links WHERE date(created_at, '+7 hours') = date('now', '+7 hours')`;
    const todayClicksSql = isPostgres ? `SELECT COUNT(*) as c FROM click_logs WHERE created_at >= CURRENT_DATE` : `SELECT COUNT(*) as c FROM click_logs WHERE date(created_at, '+7 hours') = date('now', '+7 hours')`;
    const linksToday = Number((await one(todayLinksSql))?.c || 0);
    const clicksToday = Number((await one(todayClicksSql))?.c || 0);
    
    const gmv = Number((await one(withDate(`SELECT COALESCE(SUM(order_amount),0) as s FROM orders WHERE status IN ${VALID_ORDER_STATUSES} AND ${REAL_ORDER_FILTER}`)))?.s || 0);
    const commissionEst = Number((await one(withDate(`SELECT COALESCE(SUM(${GROSS_COMM_EXPR}),0) as s FROM orders WHERE status IN ${VALID_ORDER_STATUSES} AND ${REAL_ORDER_FILTER}`)))?.s || 0);
    const userCashbackEst = Number((await one(withDate(`SELECT COALESCE(SUM(cashback_amount),0) as s FROM orders WHERE status IN ${VALID_ORDER_STATUSES} AND ${REAL_ORDER_FILTER}`)))?.s || 0);
    const platformProfitEst = Math.max(0, commissionEst - userCashbackEst);
    
    const byPlatform = await many(
      withDate(`SELECT platform, COUNT(*) as c, COALESCE(SUM(cashback_amount),0) as cashback FROM orders WHERE ${REAL_ORDER_FILTER}`) + ` GROUP BY platform`
    );

    const visits = Number((await one(withDate('SELECT COUNT(*) as c FROM campaign_clicks')))?.c || 0);
    const todayVisitsSql = isPostgres ? `SELECT COUNT(*) as c FROM campaign_clicks WHERE created_at >= CURRENT_DATE` : `SELECT COUNT(*) as c FROM campaign_clicks WHERE date(created_at, '+7 hours') = date('now', '+7 hours')`;
    const visitsToday = Number((await one(todayVisitsSql))?.c || 0);

    const topTrafficSources = await many(
      withDate(`SELECT campaign_code as source, COUNT(*) as clicks FROM campaign_clicks`) + ` GROUP BY campaign_code ORDER BY clicks DESC LIMIT 5`
    );

    // --- Tính PREVIOUS STATS (chỉ tính đơn thật) ---
    const prevStats = {
      users: 0, orders: 0, pendingReview: 0, held: 0, pendingWithdraw: 0,
      paidCashback: 0, heldCashback: 0, clicks: 0, linksTotal: 0, gmv: 0, commissionEst: 0,
      visits: 0
    };
    if (prevDateCondition) {
      prevStats.users = Number((await one(withDate('SELECT COUNT(*) as c FROM users', prevDateCondition)))?.c || 0);
      prevStats.orders = Number((await one(withDate(`SELECT COUNT(*) as c FROM orders WHERE ${REAL_ORDER_FILTER}`, prevDateCondition)))?.c || 0);
      prevStats.pendingReview = pendingReview;
      prevStats.held = held;
      prevStats.pendingWithdraw = pendingWithdraw;
      prevStats.paidCashback = Number((await one(withDate(`SELECT COALESCE(SUM(cashback_amount),0) as s FROM orders WHERE status IN ('paid','completed','approved') AND ${REAL_ORDER_FILTER}`, prevDateCondition)))?.s || 0);
      prevStats.heldCashback = heldCashback;
      prevStats.clicks = Number((await one(withDate('SELECT COUNT(*) as c FROM click_logs', prevDateCondition)))?.c || 0);
      prevStats.linksTotal = Number((await one(withDate('SELECT COUNT(*) as c FROM cashback_links', prevDateCondition)))?.c || 0);
      prevStats.gmv = Number((await one(withDate(`SELECT COALESCE(SUM(order_amount),0) as s FROM orders WHERE status IN ${VALID_ORDER_STATUSES} AND ${REAL_ORDER_FILTER}`, prevDateCondition)))?.s || 0);
      prevStats.commissionEst = Number((await one(withDate(`SELECT COALESCE(SUM(${GROSS_COMM_EXPR}),0) as s FROM orders WHERE status IN ${VALID_ORDER_STATUSES} AND ${REAL_ORDER_FILTER}`, prevDateCondition)))?.s || 0);
      prevStats.visits = Number((await one(withDate('SELECT COUNT(*) as c FROM campaign_clicks', prevDateCondition)))?.c || 0);
    }
    
    // --- Tính CHART DATA theo chartRange (loại bỏ đơn ảo) ---
    let chartSql = '';
    const actualChartRange = chartRange || 'last7';
    if (actualChartRange === 'today') {
      chartSql = isPostgres
        ? `SELECT to_char(created_at, 'HH24:00') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE created_at >= CURRENT_DATE AND ${REAL_ORDER_FILTER}
           GROUP BY to_char(created_at, 'HH24:00') ORDER BY d`
        : `SELECT strftime('%H:00', created_at, '+7 hours') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE date(created_at, '+7 hours') = date('now', '+7 hours') AND ${REAL_ORDER_FILTER}
           GROUP BY strftime('%H:00', created_at, '+7 hours') ORDER BY d`;
    } else if (actualChartRange === 'last30') {
      chartSql = isPostgres
        ? `SELECT to_char(created_at, 'YYYY-MM-DD') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE created_at >= CURRENT_DATE - INTERVAL '30 days' AND ${REAL_ORDER_FILTER}
           GROUP BY to_char(created_at, 'YYYY-MM-DD') ORDER BY d`
        : `SELECT date(created_at, '+7 hours') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE created_at >= datetime('now', '+7 hours', '-30 days') AND ${REAL_ORDER_FILTER}
           GROUP BY date(created_at, '+7 hours') ORDER BY d`;
    } else if (actualChartRange === 'thisYear') {
      chartSql = isPostgres
        ? `SELECT to_char(created_at, 'YYYY-MM') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE date_trunc('year', created_at) = date_trunc('year', CURRENT_DATE) AND ${REAL_ORDER_FILTER}
           GROUP BY to_char(created_at, 'YYYY-MM') ORDER BY d`
        : `SELECT strftime('%Y-%m', created_at, '+7 hours') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE strftime('%Y', created_at, '+7 hours') = strftime('%Y', 'now', '+7 hours') AND ${REAL_ORDER_FILTER}
           GROUP BY strftime('%Y-%m', created_at, '+7 hours') ORDER BY d`;
    } else { // last7
      chartSql = isPostgres
        ? `SELECT to_char(created_at, 'YYYY-MM-DD') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE created_at >= CURRENT_DATE - INTERVAL '7 days' AND ${REAL_ORDER_FILTER}
           GROUP BY to_char(created_at, 'YYYY-MM-DD') ORDER BY d`
        : `SELECT date(created_at, '+7 hours') as d, COUNT(*) as orders, COALESCE(SUM(cashback_amount),0) as cashback
           FROM orders WHERE created_at >= datetime('now', '+7 hours', '-7 days') AND ${REAL_ORDER_FILTER}
           GROUP BY date(created_at, '+7 hours') ORDER BY d`;
    }
    const chartData = await many(chartSql);

    // Fetch recent pending orders & withdrawals for dashboard (chỉ đơn thật)
    const recentPendingOrders = await many(`
      SELECT o.id, o.user_id, o.platform, o.order_id, o.total_commission as commission_est, o.cashback_amount as cashback_est, o.status, o.created_at, u.email as user_email, u.name as user_name
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      WHERE o.status IN ('pending_review', 'held') AND ${REAL_ORDER_FILTER}
      ORDER BY o.created_at DESC
      LIMIT 5
    `);

    const recentPendingWithdrawals = await many(`
      SELECT w.id, w.user_id, w.amount, w.status, w.created_at, w.method, w.bank_name, u.email as user_email, u.name as user_name
      FROM withdraw_requests w
      LEFT JOIN users u ON w.user_id = u.id
      WHERE w.status = 'pending'
      ORDER BY w.created_at DESC
      LIMIT 5
    `);

    // --- Blog Stats ---
    const blogTotalPosts = Number((await one('SELECT COUNT(*) as c FROM blog_posts WHERE published = 1'))?.c || 0);
    const blogViewsAllTime = Number((await one('SELECT COALESCE(SUM(views), 0) as s FROM blog_posts WHERE published = 1'))?.s || 0);

    const todayBlogViewsSql = isPostgres 
      ? `SELECT COUNT(*) as c FROM blog_views WHERE created_at >= CURRENT_DATE` 
      : `SELECT COUNT(*) as c FROM blog_views WHERE date(created_at, '+7 hours') = date('now', '+7 hours')`;
    const blogViewsToday = Number((await one(todayBlogViewsSql))?.c || 0);

    const periodBlogViewsSql = withDate('SELECT COUNT(*) as c FROM blog_views');
    const blogViewsPeriod = Number((await one(periodBlogViewsSql))?.c || 0);

    const todayBlogClicksSql = isPostgres 
      ? `SELECT COUNT(*) as c FROM blog_affiliate_clicks WHERE created_at >= CURRENT_DATE` 
      : `SELECT COUNT(*) as c FROM blog_affiliate_clicks WHERE date(created_at, '+7 hours') = date('now', '+7 hours')`;
    const blogClicksToday = Number((await one(todayBlogClicksSql))?.c || 0);

    const periodBlogClicksSql = withDate('SELECT COUNT(*) as c FROM blog_affiliate_clicks');
    const blogClicksPeriod = Number((await one(periodBlogClicksSql))?.c || 0);

    const topBlogPosts = await many(`
      SELECT id, slug, title, views, category, cover_url, created_at
      FROM blog_posts
      WHERE published = 1
      ORDER BY views DESC
      LIMIT 5
    `);

    const blogCategories = await many(`
      SELECT category, COUNT(*) as post_count, COALESCE(SUM(views), 0) as total_views
      FROM blog_posts
      WHERE published = 1
      GROUP BY category
      ORDER BY post_count DESC
    `);

    res.json({
      users,
      totalUsersAllTime,
      newUsersPeriod,
      orders,
      pendingReview,
      held,
      pendingWithdraw,
      paidCashback,
      heldCashback,
      clicks,
      clicksToday,
      linksTotal,
      linksToday,
      visits,
      visitsToday,
      topTrafficSources,
      gmv,
      commissionEst,
      userCashbackEst,
      platformProfitEst,
      byPlatform,
      last7: chartData, // frontend is currently expecting 'last7' array for chart data
      prevStats,
      setup: describeAffiliateSetup(),
      holdDays: parseInt(getSetting('hold_days', '7'), 10),
      recentPendingOrders,
      recentPendingWithdrawals,
      blogStats: {
        totalPosts: blogTotalPosts,
        viewsAllTime: blogViewsAllTime,
        viewsToday: blogViewsToday,
        viewsPeriod: blogViewsPeriod,
        clicksToday: blogClicksToday,
        clicksPeriod: blogClicksPeriod,
        topPosts: topBlogPosts,
        categories: blogCategories,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/settings', requirePermission('settings.read'), async (_req, res) => {
  const s = await getAllSettings();
  res.json({ ...safeSettings(s), setup: describeAffiliateSetup() });
});

router.put('/settings', requirePermission('settings.write'), async (req, res) => {
  const allowed = [
    'banner_enabled',
    'broadcast_enabled',
    'checkin_reward_normal',
    'checkin_reward_day7',
    'mission_reward_telegram',
    'mission_reward_first_order',
    'cashback_share_ratio',
    'default_commission_rate',
    'f1_rate',
    'f2_rate',
    'min_withdraw',
    'withdraw_cancel_minutes',
    'public_stats_real',
    'site_name',
    'redirect_mode',
    'affiliate_wrapper',
    'shopee_affiliate_id',
    'auto_approve_claims',
    'claim_guide',
    'sub_id_format',
    'hold_days',
    'max_claims_per_day',
    'require_click_before_claim',
    'hard_block_no_click',
    'min_account_age_hours',
    'claim_click_window_days',
    'telegram_bot_token',
    'telegram_chat_id',
    'telegram_bot_enabled',
    'telegram_mode',
    'telegram_webhook_secret',
    'telegram_welcome',
    'telegram_group_welcome',
    'admin_bank_bin',
    'admin_bank_account',
    'admin_bank_name',
    'admin_bank_holder',
    'support_zalo',
    'support_zalo_group',
    'support_telegram',
    'support_telegram_bot',
    'support_phone',
    'support_email',
    'support_facebook',
    'support_messenger',
    'auto_payout_enabled',
    'auto_payout_limit',
    'payout_memo_template',
    'payos_client_id',
    'payos_api_key',
    'payos_checksum_key',
    'guide_video_url',
    'google_client_id',
    'enable_shopee',
    'enable_tiktok',
    'enable_lazada',
    'site_url',
    'public_url',
    'gsc_verification',
    'admin_momo_phone',
    'f1_rate',
    'f2_rate',
    'zalo_oa_access_token',
    'zalo_oa_secret',
    'zalo_app_id',
    'zalo_webhook_verify',
    'zalo_bot_enabled',
    'zalo_welcome',
    'zalo_group_welcome',
    'zalo_personal_enabled',
    'zalo_personal_allow_group',
    'demo_mode_enabled',
    'facebook_bot_enabled',
    'facebook_page_token',
    'facebook_verify_token',
    'facebook_app_secret',
    'facebook_welcome',
    /** Growth programs */
    'growth_new_user_enabled',
    'growth_new_user_orders',
    'growth_new_user_days',
    'growth_new_user_share',
    'growth_f1_enabled',
    'growth_f1_referrer_bonus',
    'growth_f1_newuser_bonus',
    'growth_reg_referrer_bonus',
    'growth_reg_newuser_bonus',
    'checkin_reward_normal',
    'checkin_reward_day7',
    'mission_reward_telegram',
    'mission_reward_first_order',
    'max_withdraw_per_day',
    'growth_leaderboard_enabled',
    // --- General Settings (CMSNT port) ---
    'site_description',
    'site_logo',
    'site_favicon',
    'maintenance_mode',
    'maintenance_message',
    'footer_copyright',
    'footer_terms_url',
    'footer_privacy_url',
    'youtube_link',
    'tiktok_link',
    'theme_color',
    'payos_client_id',
    'payos_api_key',
    'payos_checksum_key',
    'payout_memo_template',
    'auto_payout_enabled',
    'auto_payout_limit',
    'auto_payout_min',
    'auto_payout_fee',
    // --- VIP Rank & Leaderboard Settings ---
    'rank_system_enabled',
    'leaderboard_enabled',
    'membership_vip_theme',
    'rank_threshold_silver',
    'rank_bonus_silver',
    'rank_reward_silver',
    'rank_threshold_gold',
    'rank_bonus_gold',
    'rank_reward_gold',
    'rank_threshold_diamond',
    'rank_bonus_diamond',
    'rank_reward_diamond',
    'rank_threshold_legend',
    'rank_bonus_legend',
    'rank_reward_legend',
    'default_theme',
    'home_popup_status',
    'home_popup_content',
    'shopee_app_id',
    'accesstrade_access_key',
    'accesstrade_secret_key',
    'accesstrade_auto_sync_enabled',
    'riohub_api_key',
    'riohub_signing_secret',
    'riohub_creator_username',
    'riohub_enabled',
    'shopee_camlink_api_key',
    'shopee_camlink_enabled',
    'shopee_direct_cookie',
    'shopee_direct_cookie_enabled',
    'tiktok_provider_primary',
    'tiktok_cashback_share_ratio',
    'cashback_share_ratio',
    'growth_new_user_enabled',
    'growth_new_user_orders',
    'growth_new_user_days',
    'growth_new_user_share',
    'growth_marketing_banner_text',
    'smtp_host',
    'smtp_port',
    'smtp_user',
    'smtp_pass',
    // --- Email Provider Dual Failover Settings ---
    'resend_api_key',
    'resend_from',
    'brevo_api_key',
    'brevo_from',
    'brevo_enabled',
    'email_primary_provider',
    'zalo_bot_enabled',
    'facebook_bot_enabled',
    'email_verify_register_enabled',
    'sms_verify_register_enabled',
    'email_verify_withdraw_enabled',
    'sms_verify_withdraw_enabled',
    // --- AccessTrade & Highlands Admin Keys ---
    'default_accesstrade_user_commission_rate',
    'accesstrade_publisher_id',
    'accesstrade_highlands_campaign_id',
    'accesstrade_default_campaign_id',
    'highlands_sheet_url',
    'at_cid_agoda',
    'at_cid_vexere',
    'at_cid_traveloka',
    'at_cid_klook',
    'at_cid_highlands',
    'at_cid_cellphones',
    'at_cid_lazada',
    'at_cid_tiki',
    'at_cid_thecoffeehouse',
    'at_cid_kokomi',
    'interstitial_page_enabled',
    'google_client_secret',
    'affiliate_tax_rate',
    'lucky_wheel_enabled',
    'lucky_wheel_config_json',
    'referral_campaign_hook_amount',
    'referral_campaign_target_friends',
    'referral_campaign_title',
    'referral_campaign_rule_text',
    'referral_notif_pending_title',
    'referral_notif_pending_body',
    'referral_notif_approved_title',
    'referral_notif_approved_body',
    'referral_notif_rejected_title',
    'referral_notif_rejected_body',
  ];
  const currentSettings = await getAllSettings();
  const updates = [];
  for (const key of allowed) {
    if (req.body[key] === undefined) continue;
    if (SECRET_SETTING_KEYS.has(key) && req.body[key] === null) {
      updates.push([key, '']);
      continue;
    }
    if (
      SECRET_SETTING_KEYS.has(key) &&
      (req.body[key] === true || req.body[key] === 'true' || String(req.body[key] || '').trim() === '')
    ) {
      continue;
    }
    const invalid = validateSettingValue(key, req.body[key]);
    if (invalid) return res.status(400).json({ error: invalid });
    
    if (key.startsWith('payos_') && req.body[key]) {
      updates.push([key, encrypt(String(req.body[key]))]);
    } else if (key === 'shopee_direct_cookie' && req.body[key]) {
      try {
        const { parseShopeeCookieInput } = await import('../services/shopeeDirectCookie.js');
        const parsed = parseShopeeCookieInput(String(req.body[key]));
        updates.push([key, parsed.cookieHeader]);
      } catch {
        updates.push([key, String(req.body[key]).trim()]);
      }
      updates.push(['shopee_cookie_status', 'ACTIVE']);
      updates.push(['shopee_cookie_last_refreshed_at', new Date().toISOString()]);
    } else {
      updates.push([key, req.body[key]]);
    }
  }

  const candidate = { ...currentSettings, ...Object.fromEntries(updates) };
  const telegramWebhookSecret = String(
    candidate.telegram_webhook_secret ||
      process.env.TELEGRAM_WEBHOOK_SECRET ||
      ''
  );
  if (
    candidate.telegram_bot_enabled !== '0' &&
    candidate.telegram_mode === 'webhook' &&
    telegramWebhookSecret.length < 16
  ) {
    return res.status(400).json({
      error: 'Cần Telegram webhook secret tối thiểu 16 ký tự trước khi bật webhook',
    });
  }
  const facebookAppSecret = String(
    candidate.facebook_app_secret || process.env.FACEBOOK_APP_SECRET || ''
  );
  if (
    candidate.facebook_bot_enabled === '1' &&
    facebookAppSecret.length < 16
  ) {
    return res.status(400).json({
      error: 'Cần Facebook App Secret hợp lệ trước khi bật Messenger bot',
    });
  }
  const zaloAccessToken = String(
    candidate.zalo_oa_access_token || process.env.ZALO_OA_ACCESS_TOKEN || ''
  );
  const zaloWebhookSecret = String(
    candidate.zalo_webhook_verify || process.env.ZALO_WEBHOOK_SECRET || ''
  );
  if (
    candidate.zalo_bot_enabled === '1' &&
    zaloAccessToken &&
    zaloWebhookSecret.length < 16
  ) {
    return res.status(400).json({
      error: 'Cần Zalo webhook secret tối thiểu 16 ký tự trước khi bật OA bot',
    });
  }

  for (const [key, value] of updates) {
    await setSetting(key, value);
  }
  // Tự động đồng bộ cấu hình chiến dịch giới thiệu bạn bè sang bảng missions
  try {
    const hookAmt = Math.max(1000, Math.floor(Number(getSetting('referral_campaign_hook_amount', '50000')) || 50000));
    const targetFriends = Math.max(1, Math.floor(Number(getSetting('referral_campaign_target_friends', '5')) || 5));
    const shortHook = hookAmt >= 1000 ? `${Math.round(hookAmt / 1000)}K` : `${hookAmt}đ`;
    const perFriendAmt = Math.round(hookAmt / targetFriends);
    const ruleText =
      getSetting('referral_campaign_rule_text', '') ||
      `Giới thiệu thành công ${targetFriends} người bạn đăng ký và có đơn hàng hợp lệ để nhận gói thưởng +${hookAmt.toLocaleString('vi-VN')}đ (tương đương +${perFriendAmt.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`;
    const primaryRef = await one("SELECT id FROM missions WHERE target_type = 'referral_count' ORDER BY id ASC LIMIT 1");
    if (primaryRef) {
      await run(
        `UPDATE missions SET title = ?, description = ?, reward_amount = ?, target_count = ? WHERE id = ?`,
        [`Đại sứ CashZone (Mời ${targetFriends} bạn nhận ${shortHook})`, ruleText, hookAmt, targetFriends, primaryRef.id]
      );
    }
  } catch (e) {}

  // Xoá cache config sau khi lưu settings để frontend nhận dữ liệu mới nhất
  invalidatePrefix('public:');

  // Áp dụng bật/tắt Zalo personal ngay sau khi lưu
  let zca = null;
  try {
    const { applyZcaFromSettings } = await import('../services/zcaPersonal.js');
    zca = await applyZcaFromSettings();
  } catch (e) {
    zca = { ok: false, error: e.message };
  }

  // Áp dụng bật/tắt Telegram Webhook/Polling ngay sau khi lưu
  let telegramSetup = null;
  try {
    const { applyTelegramModeFromSettings } = await import('../services/telegramBot.js');
    telegramSetup = await applyTelegramModeFromSettings();
  } catch (e) {
    telegramSetup = { ok: false, error: e.message };
  }

  res.json({
    ...safeSettings(await getAllSettings()),
    success: true,
    zca,
    telegramSetup,
  });
});

/** Admin: trạng thái + bật/tắt nhanh Zalo personal */
router.get(
  '/zalo-personal/status',
  requirePermission('settings.read'),
  async (_req, res) => {
  try {
    const { zcaStatus } = await import('../services/zcaPersonal.js');
    res.json(zcaStatus());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
  }
);

router.post('/email/marketing', requirePermission('settings.write'), async (req, res) => {
  try {
    const { title, content, buttonText, buttonUrl, image, testEmail } = req.body;
    const { sendMarketingEmail } = await import('../services/email.js');
    
    if (testEmail) {
      await sendMarketingEmail({
        to: testEmail,
        name: 'Admin Test',
        title,
        content,
        buttonText,
        buttonUrl,
        image
      });
      return res.json({ success: true, message: 'Đã gửi email test thành công' });
    }

    // Gửi thực tế sẽ gọi job queue hoặc lặp qua users, nhưng hiện tại chỉ demo hoặc cho list nhỏ
    const users = await many('SELECT id, name, email FROM users WHERE email IS NOT NULL');
    let sent = 0;
    for (const u of users) {
      try {
        await sendMarketingEmail({
          to: u.email,
          name: u.name,
          title,
          content,
          buttonText,
          buttonUrl,
          image
        });
        sent++;
      } catch (err) {
        // bỏ qua
      }
    }

    res.json({ success: true, sent });
  } catch (e) {
    console.error('Lỗi gửi email marketing:', e);
    res.status(500).json({ error: 'Không thể gửi email' });
  }
});

router.post(
  '/zalo-personal/toggle',
  requirePermission('settings.write'),
  async (req, res) => {
  try {
    const { zcaStatus, stopZcaPersonal, startZcaPersonal } = await import(
      '../services/zcaPersonal.js'
    );

    const enabled =
      req.body?.enabled === true ||
      req.body?.enabled === 1 ||
      req.body?.enabled === '1';
    await setSetting('zalo_personal_enabled', enabled ? '1' : '0');

    if (req.body?.allowGroup !== undefined) {
      const g =
        req.body.allowGroup === true ||
        req.body.allowGroup === 1 ||
        req.body.allowGroup === '1';
      await setSetting('zalo_personal_allow_group', g ? '1' : '0');
    }
    if (req.body?.welcome !== undefined) {
      await setSetting('zalo_welcome', String(req.body.welcome || ''));
    }

    let action;
    if (!enabled) {
      stopZcaPersonal();
      action = 'stopped';
    } else {
      stopZcaPersonal();
      const api = await startZcaPersonal();
      action = api ? 'started' : 'start_failed';
    }

    res.json({
      ok: true,
      action,
      zalo_personal_enabled: getSetting('zalo_personal_enabled', '0'),
      zalo_personal_allow_group: getSetting('zalo_personal_allow_group', '0'),
      status: zcaStatus(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
  }
);

router.post(
  '/zalo-personal/restart',
  requirePermission('settings.write'),
  async (_req, res) => {
  try {
    const { stopZcaPersonal, startZcaPersonal, zcaStatus } = await import(
      '../services/zcaPersonal.js'
    );
    stopZcaPersonal();
    const api = await startZcaPersonal();
    res.json({ ok: Boolean(api), status: zcaStatus() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
  }
);

router.post(
  '/telegram/test',
  requirePermission('telegram.use'),
  async (_req, res) => {
    const r = await sendTelegram('✅ CashZone: test Telegram OK');
    res.json(r);
  }
);

/** Email / SMS status + test */
router.get('/comms/status', requirePermission('settings.read'), async (_req, res) => {
  res.json({
    email: { provider: 'resend', ready: isEmailConfigured() },
    sms: {
      configured: isSmsConfigured(),
      provider: process.env.SMS_PROVIDER || 'mock',
    },
  });
});

router.post(
  '/email/test',
  requirePermission('email.test'),
  async (req, res) => {
    try {
      if (!isEmailConfigured()) {
        return res.status(400).json({
          error:
            'Chưa cấu hình email. Cần cài đặt RESEND_API_KEY hoặc BREVO_API_KEY.',
        });
      }
      const to = req.body?.to || req.user.email;
      const r = await sendEmail({
        to,
        subject: '[CashZone.Vn] Test Email Hệ Thống Dual Provider',
        text: 'Kiểm tra hệ thống gửi mail chuyển mạch tự động Resend & Brevo thành công.',
        html: '<p><b>CashZone.Vn</b> — Test gửi mail tự động thành công!</p>',
      });
      res.json(r);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

router.post(
  '/email/test-provider',
  requirePermission('email.test'),
  async (req, res) => {
    try {
      const { provider, to } = req.body || {};
      if (!['resend', 'brevo', 'smtp'].includes(provider)) {
        return res.status(400).json({ error: 'Provider phải là resend, brevo hoặc smtp' });
      }
      const recipient = to || req.user.email;
      const domain = provider === 'resend' ? 'cashzone.vn' : provider === 'brevo' ? 'recashvn.com' : 'smtp';
      const r = await sendEmail({
        to: recipient,
        subject: `[CashZone.Vn] Test Kênh Gửi Mail ${provider.toUpperCase()} (${domain})`,
        text: `Kiểm tra gửi email trực tiếp qua nhà cung cấp ${provider.toUpperCase()} (Tên miền: ${domain}) thành công!`,
        html: `<div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2 style="color: #00a870;">CashZone.Vn — Kênh ${provider.toUpperCase()}</h2>
          <p>Email này được gửi trực tiếp qua API của <b>${provider.toUpperCase()}</b> với tên miền đại diện <b>${domain}</b>.</p>
          <p style="color: #6b7280; font-size: 13px;">Thời gian: ${new Date().toLocaleString('vi-VN')}</p>
        </div>`,
      });
      res.json(r);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

/** Marketing */
router.get(
  '/marketing/campaigns',
  requirePermission('marketing.read'),
  async (req, res) => {
    const [campaigns, audienceStats, attribution] = await Promise.all([
      listCampaigns(),
      getAudienceStats(),
      getCampaignAttributionReport(req.query?.campaignId || null).catch(() => null),
    ]);
    res.json({
      campaigns,
      optedInCount: audienceStats.optedIn,
      audienceStats,
      attribution,
      templates: {
        shopeeVipWinback: buildShopeeVipWinbackCampaignTemplate(),
      },
    });
  }
);

router.get(
  '/marketing/analytics',
  requirePermission('marketing.read'),
  async (req, res) => {
    try {
      const report = await getCampaignAttributionReport(req.query?.campaignId || null);
      res.json(report);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

router.post(
  '/marketing/campaigns',
  requirePermission('marketing.send'),
  async (req, res) => {
    try {
      const c = await createCampaign({
        subject: req.body.subject,
        bodyHtml: req.body.bodyHtml,
        bodyText: req.body.bodyText,
        audience: req.body.audience || 'opted_in',
        createdBy: req.user.id,
      });
      res.json({ campaign: c });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

router.post(
  '/marketing/campaigns/:id/send',
  requirePermission('marketing.send'),
  async (req, res) => {
    try {
      const r = await sendCampaign(Number(req.params.id), {
        testEmail: req.body?.testEmail || null,
      });
      res.json(r);
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

router.post(
  '/marketing/shopee-vip-blast',
  requirePermission('marketing.send'),
  async (req, res) => {
    try {
      const {
        sendWebNotification = true,
        sendTelegramBroadcast = true,
        sendEmailSegment = '',
      } = req.body || {};

      let webNotifiedCount = 0;
      let telegramSentCount = 0;
      let emailResult = null;

      if (sendWebNotification) {
        const title = '🎁 Quyền lợi thành viên: Nhận Gói Sộp Pe VIP 3 Tháng (0Đ) + Hoàn Tiền CashZone';
        const body =
          'Tài khoản của bạn đủ điều kiện kích hoạt 3 tháng Sộp Pe VIP (nhận Freeship + Voucher VIP mỗi ngày). Kích hoạt xong nhớ dán link Sộp Pe vào CashZone.vn trước khi mua để nhận thêm hoàn tiền mặt về ví nhé!';
        const meta = JSON.stringify({ url: '/blog/nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone' });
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
        const cRow = await one(`SELECT COUNT(*) AS c FROM users WHERE COALESCE(status, 'active') = 'active'`);
        webNotifiedCount = Number(cRow?.c || 0);
      }

      if (sendTelegramBroadcast) {
        const tgUsers = await many(
          `SELECT id, name, telegram_id FROM users
           WHERE telegram_id IS NOT NULL AND TRIM(telegram_id) != '' AND COALESCE(status, 'active') = 'active'`
        );
        const tgText =
          `🎁 *QUÀ TẶNG THÀNH VIÊN CASHZONE: GÓI SHOPEE VIP 3 THÁNG MIỄN PHÍ (0Đ)!*\n\n` +
          `🔥 Bấm nhận ngay 3 tháng Sộp Pe VIP (Freeship + Voucher VIP mỗi ngày):\n` +
          `👉 ${SHOPEE_VIP_GIFT_URL}\n\n` +
          `💡 *Bí kíp Nhân Đôi Tiền Hoàn (Double-Dipping):*\n` +
          `1️⃣ Bấm link trên kích hoạt Sộp Pe VIP 0đ\n` +
          `2️⃣ Copy link món đồ trên Sộp Pe -> Dán vào https://cashzone.vn/links để nhận thêm *tiền hoàn* rút về Bank/MoMo từ 20.000đ!\n\n` +
          `📖 Xem hướng dẫn chi tiết: https://cashzone.vn/blog/nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone`;
        for (const u of tgUsers) {
          try {
            const r = await sendTelegram(u.telegram_id, tgText);
            if (r?.ok) telegramSentCount++;
          } catch {
            /* ignore single failure */
          }
        }
      }

      if (sendEmailSegment) {
        const tpl = buildShopeeVipWinbackCampaignTemplate();
        const c = await createCampaign({
          subject: tpl.subject,
          bodyHtml: tpl.bodyHtml,
          bodyText: tpl.bodyText,
          audience: sendEmailSegment,
          createdBy: req.user.id,
        });
        emailResult = await sendCampaign(c.id);
      }

      res.json({
        ok: true,
        webNotifiedCount,
        telegramSentCount,
        emailResult,
      });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

/** Staff / RBAC */
router.get('/rbac', async (req, res) => {
  res.json({
    roles: ROLES,
    permissions: ROLE_PERMISSIONS,
    me: {
      role: req.user.role,
      permissions: listPermissions(req.user.role),
    },
  });
});

router.get('/staff', requirePermission('staff.read'), async (_req, res) => {
  const rows = await many(
    `SELECT id, email, phone, name, role, status, created_at FROM users
     WHERE role IN ('super_admin','admin','finance','support')
     ORDER BY CASE role
       WHEN 'super_admin' THEN 1
       WHEN 'admin' THEN 2
       WHEN 'finance' THEN 3
       WHEN 'support' THEN 4
       ELSE 5
     END, id ASC`
  );
  res.json({ staff: rows, roles: ROLES, rolePermissions: ROLE_PERMISSIONS });
});

router.post(
  '/staff/assign',
  requirePermission('users.role'),
  async (req, res) => {
    try {
      const identifier = String(req.body.identifier || '').trim();
      const role = String(req.body.role || '').trim();
      if (!identifier) {
        return res.status(400).json({ error: 'Vui lòng nhập Email, Số điện thoại hoặc ID tài khoản nhân sự' });
      }
      if (!ROLES.includes(role)) {
        return res.status(400).json({ error: `Role hợp lệ: ${ROLES.join(', ')}` });
      }
      if (!canAssignRole(req.user.role, role)) {
        return res.status(403).json({ error: 'Tài khoản của bạn không đủ thẩm quyền gán quyền này' });
      }
      let target = null;
      if (/^\d+$/.test(identifier) && identifier.length <= 8) {
        target = await one('SELECT * FROM users WHERE id = ?', [Number(identifier)]);
      }
      if (!target) {
        target = await one(
          'SELECT * FROM users WHERE LOWER(email) = LOWER(?) OR phone = ?',
          [identifier, identifier.replace(/\s+/g, '')]
        );
      }
      if (!target) {
        return res.status(404).json({ error: `Không tìm thấy tài khoản nào khớp với "${identifier}"` });
      }
      if (Number(target.id) === Number(req.user.id)) {
        return res.status(400).json({ error: 'Không thể tự thay đổi quyền hạn của chính mình' });
      }
      if (target.role === 'super_admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'Không thể thay đổi quyền của Super Admin' });
      }
      if (target.role !== 'user' && !canManageRole(req.user.role, target.role)) {
        return res.status(403).json({ error: 'Không được sửa tài khoản cùng hoặc cao quyền hơn' });
      }
      await run('UPDATE users SET role = ? WHERE id = ?', [role, target.id]);
      res.json({
        success: true,
        id: target.id,
        name: target.name,
        email: target.email,
        phone: target.phone,
        role,
        message: `Đã cập nhật quyền [${role.toUpperCase()}] cho ${target.name || target.email}`,
      });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

router.post(
  '/users/:id/role',
  requirePermission('users.role'),
  async (req, res) => {
    try {
      const role = String(req.body.role || '').trim();
      if (!ROLES.includes(role)) {
        return res.status(400).json({ error: `role hợp lệ: ${ROLES.join(', ')}` });
      }
      if (!canAssignRole(req.user.role, role)) {
        return res.status(403).json({ error: 'Không được gán role này' });
      }
      const target = await one('SELECT * FROM users WHERE id = ?', [
        req.params.id,
      ]);
      if (!target) return res.status(404).json({ error: 'User không tồn tại' });
      if (Number(target.id) === Number(req.user.id)) {
        return res.status(400).json({ error: 'Không tự thay đổi role chính mình' });
      }
      if (
        target.role === 'super_admin' &&
        req.user.role !== 'super_admin'
      ) {
        return res.status(403).json({ error: 'Không đổi super_admin' });
      }
      if (!canManageRole(req.user.role, target.role)) {
        return res.status(403).json({ error: 'Không được sửa tài khoản cùng hoặc cao quyền hơn' });
      }
      await run('UPDATE users SET role = ? WHERE id = ?', [role, target.id]);
      res.json({ success: true, id: target.id, role });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }
);

/** Ops checklist (static) */
router.get('/ops/checklist', async (_req, res) => {
  res.json({
    title: 'Quy trình vận hành hàng ngày/tuần',
    steps: [
      {
        n: 1,
        title: 'Export CSV Sộp Pe Affiliate',
        detail:
          'Portal affiliate.shopee.vn → Báo cáo hoa hồng → Tải AffiliateCommissionReport_*.csv (UTF-8)',
      },
      {
        n: 2,
        title: 'Import CSV trên Admin',
        detail:
          'Tab Import CSV → dán nội dung file → Preview → Import (auto hold). Kiểm tra Sub_id1 map user (U{id}_{code}).',
      },
      {
        n: 3,
        title: 'Duyệt / hold / nhả ví',
        detail:
          'Tab Đơn: duyệt claim (nếu có). Import thường auto-hold. Tab KPI → Nhả hold đến hạn hoặc nhả tay.',
      },
      {
        n: 4,
        title: 'Xử lý rút tiền',
        detail:
          'Tab Rút tiền: xem VietQR STK **user** (admin quét chuyển cho user) → Đã chuyển / Từ chối. STK admin chỉ fallback khi thiếu BIN user.',
      },
      {
        n: 5,
        title: 'Đối soát & hỗ trợ',
        detail:
          'Telegram notify, ban user spam, kiểm tra clicks. Backup Supabase chạy tự động (GitHub Actions).',
      },
    ],
  });
});

router.get('/orders', requirePermission('orders.read'), async (req, res) => {
  try {
    const { classifyOrderPlatformAndProvider } = await import('./wallet.js');
    const { resolveOrderProductMedia } = await import('../services/blogProductMatcher.js');
    const status = req.query.status;
    const platform = req.query.platform ? String(req.query.platform).trim().toLowerCase() : null;
    const provider = req.query.provider ? String(req.query.provider).trim().toLowerCase() : null;
    const userId = req.query.userId ? Number(req.query.userId) : null;
    const search = req.query.search ? req.query.search.trim() : null;
    const startDate = req.query.startDate || null;
    const endDate = req.query.endDate || null;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(500, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const realFilterAliased = `COALESCE(o.source, '') NOT IN ('demo', 'demo_marketing', 'seed') AND COALESCE(o.order_id, '') NOT LIKE 'DEMO%'`;

    let baseQuery = `SELECT o.*, u.name as user_name, u.email as user_email, l.product_image as link_product_image, l.original_url as link_original_url, l.affiliate_url as link_affiliate_url FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN cashback_links l ON l.id = o.link_id`;
    let countQuery = `SELECT COUNT(*) as total FROM orders o JOIN users u ON u.id = o.user_id WHERE ${realFilterAliased}`;
    let whereClauses = [realFilterAliased];
    let params = [];

    if (userId) {
      whereClauses.push('o.user_id = ?');
      params.push(userId);
    }
    if (status) {
      whereClauses.push('o.status = ?');
      params.push(status);
    }
    if (platform === 'tiktok') {
      whereClauses.push(`(LOWER(COALESCE(o.platform, '')) = 'tiktok' OR LOWER(COALESCE(o.provider_name, '')) = 'riohub' OR LOWER(COALESCE(o.source, '')) LIKE '%riohub%')`);
    } else if (platform === 'shopee') {
      whereClauses.push(`((o.platform IS NULL OR LOWER(o.platform) = 'shopee') AND LOWER(COALESCE(o.provider_name, '')) != 'riohub' AND LOWER(COALESCE(o.source, '')) NOT LIKE '%riohub%')`);
    } else if (platform === 'partner') {
      whereClauses.push(`(o.platform IS NOT NULL AND LOWER(o.platform) NOT IN ('shopee', 'tiktok'))`);
    }
    if (provider) {
      whereClauses.push(`(LOWER(COALESCE(o.provider_name, '')) = ? OR LOWER(COALESCE(o.source, '')) LIKE ?)`);
      params.push(provider, `%${provider}%`);
    }
    if (search) {
      whereClauses.push('(o.order_id LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR o.product_name LIKE ?)');
      const sVal = `%${search}%`;
      params.push(sVal, sVal, sVal, sVal);
    }
    const orderDateExpr = isPostgres
      ? `((o.created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)`
      : `date(o.created_at, '+7 hours')`;
    const orderDateExprUnaliased = isPostgres
      ? `((created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)`
      : `date(created_at, '+7 hours')`;

    if (startDate) {
      whereClauses.push(isPostgres ? `${orderDateExpr} >= ?::date` : `${orderDateExpr} >= ?`);
      params.push(startDate);
    }
    if (endDate) {
      whereClauses.push(isPostgres ? `${orderDateExpr} <= ?::date` : `${orderDateExpr} <= ?`);
      params.push(endDate);
    }

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
      if (whereClauses.length > 1) {
        countQuery += ' AND ' + whereClauses.slice(1).join(' AND ');
      }
    }

    baseQuery += ` ORDER BY o.created_at DESC, o.id DESC LIMIT ${limit} OFFSET ${offset}`;

    // Tính số lượng theo sàn trong khoảng ngày đang lọc
    let platformCountWhere = [REAL_ORDER_FILTER];
    let platformCountParams = [];
    if (startDate) {
      platformCountWhere.push(isPostgres ? `${orderDateExprUnaliased} >= ?::date` : `${orderDateExprUnaliased} >= ?`);
      platformCountParams.push(startDate);
    }
    if (endDate) {
      platformCountWhere.push(isPostgres ? `${orderDateExprUnaliased} <= ?::date` : `${orderDateExprUnaliased} <= ?`);
      platformCountParams.push(endDate);
    }

    const summaryQuery = `
      SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('rejected', 'cancelled') THEN o.order_amount ELSE 0 END), 0) as total_gmv,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('rejected', 'cancelled') THEN (CASE WHEN o.total_commission > 0 THEN o.total_commission ELSE ROUND(o.cashback_amount / 0.7) END) ELSE 0 END), 0) as total_commission,
        COALESCE(SUM(CASE WHEN o.status NOT IN ('rejected', 'cancelled') THEN o.cashback_amount ELSE 0 END), 0) as total_cashback,
        COALESCE(SUM(CASE WHEN o.status IN ('pending', 'pending_review', 'completed') THEN 1 ELSE 0 END), 0) as pending_count,
        COALESCE(SUM(CASE WHEN o.status = 'held' THEN 1 ELSE 0 END), 0) as held_count,
        COALESCE(SUM(CASE WHEN o.status IN ('paid', 'approved') THEN 1 ELSE 0 END), 0) as paid_count,
        COALESCE(SUM(CASE WHEN o.status IN ('rejected', 'cancelled') THEN 1 ELSE 0 END), 0) as rejected_count
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE ${whereClauses.join(' AND ')}
    `;

    const [rows, countRow, platformBreakdownRow, summaryRow] = await Promise.all([
      many(baseQuery, params),
      one(countQuery, params),
      one(
        `
        SELECT
          COUNT(*) as total,
          COALESCE(SUM(CASE WHEN LOWER(COALESCE(platform, '')) = 'tiktok' OR LOWER(COALESCE(provider_name, '')) = 'riohub' OR LOWER(COALESCE(source, '')) LIKE '%riohub%' THEN 1 ELSE 0 END), 0) as tiktok,
          COALESCE(SUM(CASE WHEN (platform IS NULL OR LOWER(platform) = 'shopee') AND LOWER(COALESCE(provider_name, '')) != 'riohub' AND LOWER(COALESCE(source, '')) NOT LIKE '%riohub%' THEN 1 ELSE 0 END), 0) as shopee,
          COALESCE(SUM(CASE WHEN platform IS NOT NULL AND LOWER(platform) NOT IN ('shopee', 'tiktok') THEN 1 ELSE 0 END), 0) as partner
        FROM orders
        WHERE ${platformCountWhere.join(' AND ')}
      `,
        platformCountParams
      ),
      one(summaryQuery, params),
    ]);
    const total = countRow?.total || 0;

    const orders = [];
    for (const o of rows) {
      const clicks = await one(
        `SELECT COUNT(*) as c FROM click_logs WHERE user_id = ? AND created_at >= ${sqlNowMinusDays(14)}`,
        [o.user_id]
      );
      let fraudFlags = [];
      try {
        fraudFlags = o.fraud_flags ? JSON.parse(o.fraud_flags) : [];
      } catch {
        fraudFlags = [];
      }
      const meta = classifyOrderPlatformAndProvider(o);
      const media = resolveOrderProductMedia(o);
      const grossComm =
        Number(o.total_commission || 0) > 0
          ? Number(o.total_commission)
          : Math.round(Number(o.cashback_amount || 0) / 0.7);
      orders.push({
        id: o.id,
        orderId: o.order_id,
        userId: o.user_id,
        userName: o.user_name,
        userEmail: o.user_email,
        platform: meta.platform,
        platformGroup: meta.platformGroup,
        platformLabel: meta.platformLabel,
        providerLabel: meta.providerLabel,
        productName: o.product_name,
        productImage: media.productImage,
        productUrl: media.productUrl,
        orderAmount: o.order_amount,
        cashbackAmount: o.cashback_amount,
        totalCommission: grossComm,
        platformProfit: Math.max(0, grossComm - Number(o.cashback_amount || 0)),
        status: o.status,
        source: o.source,
        provider: o.provider_name,
        providerStatus: o.provider_status,
        providerSyncedAt: o.provider_synced_at,
        claimNote: o.claim_note,
        adminNote: o.admin_note,
        fraudScore: o.fraud_score,
        fraudFlags,
        holdUntil: o.hold_until,
        recentClicks: Number(clicks?.c || 0),
        purchaseTime: o.purchase_time,
        createdAt: o.created_at,
      });
    }
    const totalComm = Number(summaryRow?.total_commission || 0);
    const totalCb = Number(summaryRow?.total_cashback || 0);
    res.json({
      orders,
      total,
      page,
      limit,
      platformCounts: {
        all: Number(platformBreakdownRow?.total || 0),
        shopee: Number(platformBreakdownRow?.shopee || 0),
        tiktok: Number(platformBreakdownRow?.tiktok || 0),
        partner: Number(platformBreakdownRow?.partner || 0),
      },
      summary: {
        totalOrders: Number(summaryRow?.total_orders || 0),
        totalGmv: Number(summaryRow?.total_gmv || 0),
        totalCommission: totalComm,
        totalCashback: totalCb,
        platformProfit: Math.max(0, totalComm - totalCb),
        pendingCount: Number(summaryRow?.pending_count || 0),
        heldCount: Number(summaryRow?.held_count || 0),
        paidCount: Number(summaryRow?.paid_count || 0),
        rejectedCount: Number(summaryRow?.rejected_count || 0),
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/orders/:id/approve', requirePermission('orders.approve'), async (req, res) => {
  try {
    const order = await approveOrderToHold(
      req.params.id,
      req.body.note || 'Admin duyệt'
    );
    res.json({
      success: true,
      status: order.status,
      holdUntil: order.hold_until,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/orders/:id/reject', requirePermission('orders.reject'), async (req, res) => {
  try {
    await rejectOrder(req.params.id, req.body.note || 'Không khớp đối soát');
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/orders/:id/clawback', requirePermission('orders.reject'), async (req, res) => {
  try {
    const { clawbackOrder } = await import('../services/wallet.js');
    const order = await clawbackOrder(req.params.id, req.body.reason || req.body.note || 'Thu hồi hoàn tiền do đơn bị huỷ/trả hàng');
    res.json({ success: true, status: order.status });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/orders/:id/release', requirePermission('orders.release'), async (req, res) => {
  try {
    const order = await releaseOneOrder(req.params.id, { force: true });
    res.json({ success: true, status: order.status });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/** Admin chỉnh / đưa lại hold: body { holdDays?, holdUntil?, note? } */
router.post('/orders/:id/set-hold', requirePermission('orders.approve'), async (req, res) => {
  try {
    const order = await adminSetOrderHold(req.params.id, {
      holdDays: req.body.holdDays,
      holdUntil: req.body.holdUntil,
      note: req.body.note,
    });
    res.json({
      success: true,
      status: order.status,
      holdUntil: order.hold_until,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/hold/release-due', requirePermission('orders.release'), async (_req, res) => {
  const r = await releaseHeldOrders();
  res.json({ success: true, ...r });
});

router.get('/withdrawals', requirePermission('withdraw.read'), async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
  const offset = (page - 1) * limit;
  const search = req.query.search ? req.query.search.trim() : null;
  const status = req.query.status || null;
  const startDate = req.query.startDate || null;
  const endDate = req.query.endDate || null;

  let baseQuery = `SELECT w.*, u.name as user_name, u.email as user_email FROM withdraw_requests w JOIN users u ON u.id = w.user_id`;
  let countQuery = `SELECT COUNT(*) as total FROM withdraw_requests w JOIN users u ON u.id = w.user_id WHERE 1=1`;
  let whereClauses = [];
  let params = [];

  if (search) {
    whereClauses.push('(u.name LIKE ? OR u.email LIKE ? OR w.bank_account LIKE ? OR w.bank_holder LIKE ? OR w.momo_phone LIKE ?)');
    const sVal = `%${search}%`;
    params.push(sVal, sVal, sVal, sVal, sVal);
  }
  if (status) {
    whereClauses.push('w.status = ?');
    params.push(status);
  }
  const withdrawDateExpr = isPostgres
    ? `((w.created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)`
    : `date(w.created_at, '+7 hours')`;
  if (startDate) {
    whereClauses.push(isPostgres ? `${withdrawDateExpr} >= ?::date` : `${withdrawDateExpr} >= ?`);
    params.push(startDate);
  }
  if (endDate) {
    whereClauses.push(isPostgres ? `${withdrawDateExpr} <= ?::date` : `${withdrawDateExpr} <= ?`);
    params.push(endDate);
  }

  if (whereClauses.length > 0) {
    baseQuery += ' WHERE ' + whereClauses.join(' AND ');
    countQuery += ' AND ' + whereClauses.join(' AND ');
  }

  baseQuery += ` ORDER BY w.created_at DESC LIMIT ${limit} OFFSET ${offset}`;

  const [rows, countRow] = await Promise.all([
    many(baseQuery, params),
    one(countQuery, params)
  ]);
  const total = countRow?.total || 0;

  const settings = await getAllSettings();
  const memoTemplate = settings.payout_memo_template || 'CashZone CT {id}';
  res.json({
    withdrawals: rows.map((w) => ({
      id: w.id,
      userId: w.user_id,
      userName: w.user_name,
      userEmail: w.user_email,
      amount: w.amount,
      method: w.method,
      bankName: w.bank_name,
      bankAccount: w.bank_account,
      bankHolder: w.bank_holder,
      momoPhone: w.momo_phone,
      status: w.status,
      vietqrUrl: buildUserPayoutQr(w),
      createdAt: w.created_at,
      payoutMode: w.payout_mode || 'manual',
      fee: w.fee || 0,
      cancelUntil: withdrawCancelUntil(w),
    })),
    total, page, limit
  });
});

/** Giữ lệnh trước khi chuyển tiền: từ đây khách không tự hủy được nữa. */
router.post('/withdrawals/:id/lock', requirePermission('withdraw.process'), async (req, res) => {
  try {
    await lockWithdrawForPayout(Number(req.params.id));
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/withdrawals/:id/process', requirePermission('withdraw.process'), async (req, res) => {
  try {
    const { status, note, method } = req.body;
    let finalNote = note;

    if (status === 'paid' && method === 'payos') {
      const wr = await one('SELECT * FROM withdraw_requests WHERE id = ?', [req.params.id]);
      if (!wr || wr.status !== 'pending') throw new Error('Yêu cầu không hợp lệ hoặc đã được xử lý');

      const settings = await getAllSettings();
      let memo = settings.payout_memo_template || 'CashZone CT {id}';
      memo = memo.replace('{id}', wr.id);

      const bankCode = wr.bank_name ? getBankBin(wr.bank_name) : '';
      if (!bankCode) throw new Error('Không tìm thấy mã BIN ngân hàng tương ứng');

      const { createPayout } = await import('../services/payos.js');
      const transferAmount = wr.amount - (wr.fee || 0);
      if (transferAmount <= 0) throw new Error('Số tiền chuyển khoản sau khi trừ phí phải lớn hơn 0');
      await lockWithdrawForPayout(wr.id);

      await createPayout({
        accountNumber: wr.bank_account,
        bankCode,
        amount: transferAmount,
        accountName: wr.bank_holder,
        description: memo,
        reference: 'WD' + wr.id
      });
      finalNote = 'Đã chi hộ qua PayOS tự động. ' + (note || '');
    }

    const request = await processWithdrawRequest(req.params.id, status, finalNote);
    res.json({ success: true, status: request.status });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/import-preview', requirePermission('import.run'), async (req, res) => {
  try {
    const csv = req.body.csv;
    const platform = req.body.platform === 'tiktok' ? 'tiktok' : 'shopee';
    if (typeof csv !== 'string' || !csv.trim()) {
      return res
        .status(400)
        .json({ error: 'Dán nội dung CSV (AffiliateCommissionReport)' });
    }
    const preview = await previewExportText(csv, { platform });
    res.json({ success: true, ...preview });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/shopee-sync', requirePermission('import.run'), async (_req, res) => {
  try {
    res.json(await getShopeeSyncStatus());
  } catch (e) {
    console.error('shopee-sync status', e);
    res.status(500).json({ error: 'Không đọc được trạng thái đồng bộ Sộp Pe' });
  }
});

router.post(
  '/shopee-sync/run',
  requirePermission('import.run'),
  limitAffiliateSyncManual,
  async (req, res) => {
  try {
    const { syncCamlinkConversions } = await import('../services/camlinkSync.js');
    const result = await syncCamlinkConversions({
      startDate: req.body?.from || req.body?.startDate,
      endDate: req.body?.to || req.body?.endDate,
    });
    res.json({
      success: true,
      message: `Đồng bộ Sộp Pe Cookie thành công! ${result.synced} đơn (Tạo mới: ${result.created}, Cập nhật: ${result.updated})`,
      result,
    });
  } catch (e) {
    console.error('shopee-sync run', e);
    res.status(500).json({
      error: e.message || 'Không đồng bộ được đơn Sộp Pe từ Cookie',
    });
  }
  }
);

router.post(
  '/accesstrade-sync/run',
  requirePermission('import.run'),
  limitAffiliateSyncManual,
  async (req, res) => {
    try {
      const { syncAccessTradeTransactions } = await import('../services/accessTradeSync.js');
      const result = await syncAccessTradeTransactions(req.body?.sinceDays || 7);
      if (!result.ok) {
        return res.status(502).json({ error: result.reason || 'Lỗi đồng bộ AccessTrade' });
      }
      res.json(result);
    } catch (e) {
      console.error('accesstrade-sync run', e);
      res.status(502).json({
        error: e.message || 'Không đồng bộ được AccessTrade',
      });
    }
  }
);

router.post('/import-orders', requirePermission('import.run'), async (req, res) => {
  try {
    const opts = {
      autoHold: req.body.autoHold !== false && req.body.autoCredit !== false,
      onlyCompleted: req.body.onlyCompleted !== false,
      platform: req.body.platform === 'tiktok' ? 'tiktok' : 'shopee',
    };

    let result;
    if (typeof req.body.filePath === 'string' && req.body.filePath.trim()) {
      return res.status(400).json({
        error: 'Không nhận đường dẫn file trên máy chủ. Hãy tải hoặc dán nội dung CSV.',
      });
    } else if (typeof req.body.csv === 'string' && req.body.csv.trim()) {
      result = await importAffiliateRows(req.body.csv, opts);
    } else if (Array.isArray(req.body.orders) && req.body.orders.length) {
      result = await importAffiliateRows(req.body.orders, opts);
    } else {
      return res.status(400).json({
        error: 'Gửi csv (text) hoặc orders[]',
        hint:
          'Hỗ trợ báo cáo Sộp Pe Affiliate hoặc CSV AccessTrade có order/transaction, commission và utm_source/utm_content.',
      });
    }

    res.json({ success: true, ...result });
  } catch (e) {
    console.error('import-orders', e);
    res.status(400).json({ error: e.message });
  }
});

router.get('/clicks', requirePermission('users.read'), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;
    const search = req.query.search ? req.query.search.trim() : null;
    const startDate = req.query.startDate || null;
    const endDate = req.query.endDate || null;

    let baseQuery = `SELECT c.*, u.name as user_name, l.product_name, l.short_code, l.sub_id FROM click_logs c LEFT JOIN users u ON u.id = c.user_id LEFT JOIN cashback_links l ON l.id = c.link_id`;
    let countQuery = `SELECT COUNT(*) as total FROM click_logs c LEFT JOIN users u ON u.id = c.user_id LEFT JOIN cashback_links l ON l.id = c.link_id WHERE 1=1`;
    let whereClauses = [];
    let params = [];

    if (search) {
      whereClauses.push('(u.name LIKE ? OR l.product_name LIKE ? OR l.short_code LIKE ? OR l.sub_id LIKE ?)');
      const sVal = `%${search}%`;
      params.push(sVal, sVal, sVal, sVal);
    }
    const clickDateExpr = isPostgres
      ? `((c.created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)`
      : `date(c.created_at, '+7 hours')`;
    if (startDate) {
      whereClauses.push(isPostgres ? `${clickDateExpr} >= ?::date` : `${clickDateExpr} >= ?`);
      params.push(startDate);
    }
    if (endDate) {
      whereClauses.push(isPostgres ? `${clickDateExpr} <= ?::date` : `${clickDateExpr} <= ?`);
      params.push(endDate);
    }

    if (whereClauses.length > 0) {
      baseQuery += ' WHERE ' + whereClauses.join(' AND ');
      countQuery += ' AND ' + whereClauses.join(' AND ');
    }

    baseQuery += ` ORDER BY c.created_at DESC LIMIT ${limit} OFFSET ${offset}`;

    const [rows, countRow] = await Promise.all([
      many(baseQuery, params),
      one(countQuery, params)
    ]);
    const total = countRow?.total || 0;

    res.json({
      clicks: rows.map((c) => ({
        id: c.id,
        userName: c.user_name,
        productName: c.product_name,
        shortCode: c.short_code,
        subId: c.sub_id,
        platform: c.platform,
        ip: c.ip,
        createdAt: c.created_at,
      })),
      total, page, limit
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/users', requirePermission('users.read'), async (req, res) => {
  const { generateSubId } = await import('../services/affiliate.js');
  
  const search = req.query.search ? `%${req.query.search.trim()}%` : null;
  const role = req.query.role || null;
  const status = req.query.status || null;
  const startDate = req.query.startDate || null;
  const endDate = req.query.endDate || null;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;

  try {
    let query = `SELECT id, email, phone, name, role, status, balance, pending_balance, held_balance,
                        referral_code, avatar_url, last_ip, last_login_ip, last_login_device, last_login_at, created_at FROM users WHERE 1=1`;
    let countQuery = `SELECT COUNT(*) as total FROM users WHERE 1=1`;
    const params = [];
    const countParams = [];

    if (search) {
      const searchSql = ` AND (id = ? OR name LIKE ? OR email LIKE ? OR phone LIKE ? OR referral_code LIKE ?)`;
      const searchVal = parseInt(req.query.search, 10) || -1;
      query += searchSql;
      countQuery += searchSql;
      params.push(searchVal, search, search, search, search);
      countParams.push(searchVal, search, search, search, search);
    }

    if (role) {
      query += ` AND role = ?`;
      countQuery += ` AND role = ?`;
      params.push(role);
      countParams.push(role);
    }

    if (status) {
      query += ` AND status = ?`;
      countQuery += ` AND status = ?`;
      params.push(status);
      countParams.push(status);
    }

    const userDateExpr = isPostgres
      ? `((created_at::timestamptz AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)`
      : `date(created_at, '+7 hours')`;
    if (startDate) {
      const sSql = isPostgres ? ` AND ${userDateExpr} >= ?::date` : ` AND ${userDateExpr} >= ?`;
      query += sSql;
      countQuery += sSql;
      params.push(startDate);
      countParams.push(startDate);
    }

    if (endDate) {
      const eSql = isPostgres ? ` AND ${userDateExpr} <= ?::date` : ` AND ${userDateExpr} <= ?`;
      query += eSql;
      countQuery += eSql;
      params.push(endDate);
      countParams.push(endDate);
    }

    query += ` ORDER BY id DESC LIMIT ? OFFSET ?`;
    params.push(limit, offset);

    const totalRow = await one(countQuery, countParams);
    const total = totalRow ? totalRow.total : 0;
    const users = await many(query, params);

    res.json({
      success: true,
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        phone: u.phone || null,
        name: u.name,
        role: u.role,
        status: u.status,
        balance: u.balance,
        pendingBalance: u.pending_balance,
        heldBalance: u.held_balance,
        referralCode: u.referral_code,
        affSubId: generateSubId(u),
        avatarUrl: u.avatar_url || null,
        lastIp: u.last_login_ip || u.last_ip || null,
        lastDevice: u.last_login_device || '💻 Chrome / Web Browser',
        lastLoginAt: u.last_login_at || u.created_at,
        createdAt: u.created_at,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Chi tiết user + đơn + link (đối soát) */
router.get('/users/:id/detail', requirePermission('users.read'), async (req, res) => {
  try {
    const { generateSubId } = await import('../services/affiliate.js');
    const { shortLinkUrl } = await import('../utils/urls.js');
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ error: 'user id không hợp lệ' });

    const u = await one(
      `SELECT id, email, phone, name, role, status, balance, pending_balance, held_balance,
              referral_code, telegram_id, zalo_id, admin_notes, bank_name, bank_account, bank_holder,
              momo_phone, referred_by, avatar_url, date_of_birth, created_at
       FROM users WHERE id = ?`,
      [id]
    );
    if (!u) return res.status(404).json({ error: 'Không tìm thấy user' });

    let referrer = null;
    if (u.referred_by) {
      referrer = await one('SELECT id, name, email FROM users WHERE id = ?', [u.referred_by]);
    }

    const { resolveOrderProductMedia } = await import('../services/blogProductMatcher.js');
    const { classifyOrderPlatformAndProvider } = await import('./wallet.js');
    const orders = await many(
      `SELECT o.id, o.user_id, o.link_id, o.order_id, o.conversion_id, o.product_name, o.product_image, o.order_amount, o.total_commission, o.cashback_amount,
              o.status, o.source, o.provider_name, o.provider_status, o.provider_synced_at, o.claim_note, o.admin_note,
              o.hold_until, o.platform, o.purchase_time, o.created_at,
              l.product_image as link_product_image, l.original_url as link_original_url, l.affiliate_url as link_affiliate_url
       FROM orders o
       LEFT JOIN cashback_links l ON l.id = o.link_id
       WHERE o.user_id = ?
         AND COALESCE(o.source, '') NOT IN ('demo', 'demo_marketing', 'seed')
         AND COALESCE(o.order_id, '') NOT LIKE 'DEMO%'
       ORDER BY o.id DESC LIMIT 200`,
      [id]
    );
    const links = await many(
      `SELECT id, short_code, sub_id, product_name, product_price, estimated_cashback,
              clicks, original_url, affiliate_url, created_at
       FROM cashback_links WHERE user_id = ? ORDER BY id DESC LIMIT 50`,
      [id]
    );
    const orderStats = await one(
      `SELECT
         COUNT(*) as total,
         COALESCE(SUM(CASE WHEN status = 'held' THEN 1 ELSE 0 END),0) as held,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END),0) as paid,
         COALESCE(SUM(CASE WHEN status = 'pending' OR status = 'pending_review' THEN 1 ELSE 0 END),0) as pending,
         COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END),0) as rejected,
         COALESCE(SUM(CASE WHEN status != 'rejected' THEN cashback_amount ELSE 0 END),0) as cashbackSum
       FROM orders WHERE user_id = ? AND ${REAL_ORDER_FILTER}`,
      [id]
    );
    const clickCount = await one(
      `SELECT COUNT(*) as c FROM click_logs WHERE user_id = ?`,
      [id]
    );
    const sessions = await many(
      `SELECT id, ip_address, device_info, user_agent, created_at
       FROM user_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 20`,
      [id]
    );

    res.json({
      user: {
        id: u.id,
        email: u.email,
        phone: u.phone || null,
        name: u.name,
        role: u.role,
        status: u.status,
        balance: u.balance,
        pendingBalance: u.pending_balance,
        heldBalance: u.held_balance,
        referralCode: u.referral_code,
        affSubId: generateSubId(u),
        telegramId: u.telegram_id || null,
        zaloId: u.zalo_id || null,
        momoPhone: u.momo_phone || null,
        referredBy: u.referred_by || null,
        referrerName: referrer ? referrer.name : null,
        referrerEmail: referrer ? referrer.email : null,
        bankName: u.bank_name || '',
        bankAccount: u.bank_account || '',
        bankHolder: u.bank_holder || '',
        adminNotes: u.admin_notes || '',
        avatarUrl: u.avatar_url || null,
        dateOfBirth: u.date_of_birth || null,
        createdAt: u.created_at,
      },
      stats: {
        ordersTotal: Number(orderStats?.total || 0),
        ordersHeld: Number(orderStats?.held || 0),
        ordersPaid: Number(orderStats?.paid || 0),
        ordersPending: Number(orderStats?.pending || 0),
        ordersRejected: Number(orderStats?.rejected || 0),
        cashbackSum: Number(orderStats?.cashbackSum || 0),
        clicksTotal: Number(clickCount?.c || 0),
        linksTotal: links.length,
      },
      orders: orders.map((o) => {
        const media = resolveOrderProductMedia(o);
        const meta = classifyOrderPlatformAndProvider(o);
        const grossComm =
          Number(o.total_commission || 0) > 0
            ? Number(o.total_commission)
            : Math.round(Number(o.cashback_amount || 0) / 0.7);
        return {
          id: o.id,
          orderId: o.order_id,
          productName: o.product_name,
          productImage: media.productImage,
          productUrl: media.productUrl,
          orderAmount: o.order_amount,
          totalCommission: grossComm,
          cashbackAmount: o.cashback_amount,
          status: o.status,
          source: o.source,
          provider: o.provider_name,
          providerStatus: o.provider_status,
          providerSyncedAt: o.provider_synced_at,
          claimNote: o.claim_note,
          adminNote: o.admin_note,
          holdUntil: o.hold_until,
          platform: meta.platform,
          platformLabel: meta.platformLabel,
          providerLabel: meta.providerLabel,
          purchaseTime: o.purchase_time,
          createdAt: o.created_at,
        };
      }),
      links: links.map((l) => ({
        id: l.id,
        shortCode: l.short_code,
        shortUrl: l.short_code ? shortLinkUrl(l.short_code) : null,
        subId: l.sub_id,
        productName: l.product_name,
        productPrice: l.product_price,
        estimatedCashback: l.estimated_cashback,
        clicks: l.clicks,
        createdAt: l.created_at,
      })),
      sessions: sessions.map((s) => ({
        id: s.id,
        ipAddress: s.ip_address,
        deviceInfo: s.device_info,
        userAgent: s.user_agent,
        createdAt: s.created_at,
      })),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.post(
  '/users/:id/ban',
  requirePermission('users.ban'),
  async (req, res) => {
    const status = req.body.status === 'active' ? 'active' : 'banned';
    const target = await one('SELECT role FROM users WHERE id = ?', [
      req.params.id,
    ]);
    if (target?.role === 'super_admin' && req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Không ban super_admin' });
    }
    if (!target) return res.status(404).json({ error: 'User không tồn tại' });
    if (
      Number(req.params.id) === Number(req.user.id) ||
      !canManageRole(req.user.role, target.role)
    ) {
      return res.status(403).json({ error: 'Không được khóa chính mình hoặc tài khoản cùng/cao quyền hơn' });
    }
    await run('UPDATE users SET status = ? WHERE id = ?', [
      status,
      req.params.id,
    ]);
    res.json({ success: true, status });
  }
);

router.post('/users/:id/anonymize', requirePermission('users.update'), async (req, res) => {
  try {
    const userId = req.params.id;
    const target = await one('SELECT * FROM users WHERE id = ?', [userId]);
    if (!target) return res.status(404).json({ error: 'User không tồn tại' });
    if (target.role === 'super_admin') return res.status(403).json({ error: 'Không thể xóa tài khoản Super Admin' });

    await run(
      `UPDATE users 
       SET status = 'banned',
           name = 'Đã xóa tài khoản',
           email = ?,
           phone = NULL,
           bank_account = NULL,
           bank_holder = NULL,
           momo_phone = NULL,
           admin_notes = ?
       WHERE id = ?`,
      [`deleted_user_${userId}_${Date.now()}@cashzone.vn`, `Đã xóa & ẩn danh tài khoản bởi Admin vào ${new Date().toISOString()}`, userId]
    );

    res.json({ success: true, message: `Đã xóa và ẩn danh tài khoản #${userId} thành công!` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/users/:id', requirePermission('users.update'), async (req, res) => {
  try {
    const { name, phone, email, bankName, bankAccount, bankHolder, momoPhone, adminNotes, dateOfBirth, avatarUrl } = req.body;
    const dateError = birthDateError(dateOfBirth);
    if (dateError) return res.status(400).json({ error: dateError });

    await run(
      `UPDATE users SET
        name = COALESCE(?, name),
        phone = COALESCE(?, phone),
        email = COALESCE(?, email),
        bank_name = COALESCE(?, bank_name),
        bank_account = COALESCE(?, bank_account),
        bank_holder = COALESCE(?, bank_holder),
        momo_phone = COALESCE(?, momo_phone),
        admin_notes = ?,
        date_of_birth = CASE WHEN ? = 1 THEN ? ELSE date_of_birth END,
        avatar_url = ?
       WHERE id = ?`,
      [name, phone, email, bankName, bankAccount, bankHolder, momoPhone, adminNotes, dateOfBirth === undefined ? 0 : 1, dateOfBirth || null, avatarUrl || null, req.params.id]
    );
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Admin upload Avatar cho bất kỳ thành viên nào
const AVATAR_DIR = path.join(process.cwd(), 'data/avatars');
if (!fs.existsSync(AVATAR_DIR)) fs.mkdirSync(AVATAR_DIR, { recursive: true });

const adminAvatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const allowed = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    if (!allowed.includes(ext)) return cb(new Error('Chỉ hỗ trợ JPG, PNG, GIF, WebP'));
    cb(null, `user_${req.params.id}_${Date.now()}${ext}`);
  },
});

const uploadAdminAvatar = multer({
  storage: adminAvatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Chỉ cho phép upload ảnh'));
    }
    cb(null, true);
  },
});

router.post('/users/:id/avatar', requirePermission('users.update'), (req, res) => {
  uploadAdminAvatar.single('avatar')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Lỗi upload ảnh' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Chưa chọn ảnh' });
    }
    try {
      const userId = req.params.id;
      const oldUser = await one('SELECT avatar_url FROM users WHERE id = ?', [userId]);
      if (oldUser?.avatar_url?.includes('/api/avatars/')) {
        const oldFile = path.join(AVATAR_DIR, path.basename(oldUser.avatar_url));
        if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
      }

      const publicUrl = `/api/avatars/${req.file.filename}`;
      await run('UPDATE users SET avatar_url = ? WHERE id = ?', [publicUrl, userId]);
      res.json({ success: true, avatarUrl: publicUrl });
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: 'Lỗi lưu ảnh đại diện' });
    }
  });
});

router.post('/users/:id/balance', requirePermission('users.update'), async (req, res) => {
  const { withTransaction } = await import('../db/schema.js');
  const { createNotification } = await import('../services/notifications.js');
  const targetId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const note = req.body.note || 'Admin điều chỉnh số dư';
  const type = req.body.type || 'balance'; // balance, pending, held

  if (!targetId || !amount || isNaN(amount)) {
    return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
  }

  try {
    let finalNewVal = 0;
    await withTransaction(async (tx) => {
      let balanceColumn = 'balance';
      let txType = amount >= 0 ? 'admin_add' : 'admin_deduct';
      
      if (type === 'pending') {
        balanceColumn = 'pending_balance';
        txType = amount >= 0 ? 'admin_pending_add' : 'admin_pending_deduct';
      } else if (type === 'held') {
        balanceColumn = 'held_balance';
        txType = amount >= 0 ? 'admin_held_add' : 'admin_held_deduct';
      }

      const u = await tx.one(`SELECT ${balanceColumn} as val FROM users WHERE id = ?`, [targetId]);
      if (!u) throw new Error('User không tồn tại');
      
      const newVal = Number(u.val || 0) + amount;
      if (newVal < 0) throw new Error('Số dư không thể âm');
      finalNewVal = newVal;

      await tx.run(`UPDATE users SET ${balanceColumn} = ? WHERE id = ?`, [newVal, targetId]);
      await tx.run(
        'INSERT INTO wallet_transactions (user_id, type, amount, balance_after, description) VALUES (?, ?, ?, ?, ?)',
        [targetId, txType, amount, newVal, note]
      );
    });

    const walletLabel =
      type === 'pending' ? 'Chờ duyệt' : type === 'held' ? 'Tạm giữ' : 'Số dư khả dụng';
    const signStr = amount >= 0 ? `+${amount.toLocaleString('vi-VN')}đ` : `${amount.toLocaleString('vi-VN')}đ`;

    await createNotification({
      userId: targetId,
      type: 'wallet_balance_change',
      title: `💰 Biến động số dư: ${signStr} (${walletLabel})`,
      body: `Ví CashZone vừa cập nhật ${signStr} (${note}). ${walletLabel} hiện tại: ${finalNewVal.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        amount,
        balanceType: type,
        balanceAfter: finalNewVal,
        note,
        timestamp: Date.now(),
      },
    }).catch(() => {});

    res.json({ success: true, balanceAfter: finalNewVal });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/users/:id/transactions', requirePermission('users.read'), async (req, res) => {
  try {
    const rows = await many('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100', [req.params.id]);
    res.json({ success: true, data: rows });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// --- REFERRALS (GROWTH REWARDS) ---
router.get('/referrals/tree', requirePermission('users.read'), async (_req, res) => {
  try {
    const rows = await many(`
      SELECT u.id as user_id, u.name as user_name, u.email as user_email, u.phone as user_phone, u.created_at as registered_at,
             ru.id as referrer_id, ru.name as referrer_name, ru.email as referrer_email, ru.referral_code as ref_code,
             (SELECT COUNT(*) FROM orders WHERE user_id = u.id AND status IN ('held','paid')) as qualified_orders,
             (SELECT COUNT(*) FROM orders WHERE user_id = u.id) as total_orders
      FROM users u
      JOIN users ru ON u.referred_by = ru.id
      ORDER BY u.id DESC LIMIT 500
    `);
    res.json({ success: true, data: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/referrals', requirePermission('users.read'), async (req, res) => {
  try {
    const query = `
      SELECT r.*,
             u.name as user_name, u.email as user_email,
             ru.name as ref_name, ru.email as ref_email
      FROM growth_rewards r
      JOIN users u ON r.user_id = u.id
      LEFT JOIN users ru ON r.reference_user_id = ru.id
      ORDER BY r.id DESC LIMIT 500
    `;
    const rows = await many(query);
    res.json({ success: true, data: rows });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/referrals/:id/approve', requirePermission('users.update'), async (req, res) => {
  const { withTransaction } = await import('../db/schema.js');
  const { createNotification } = await import('../services/notifications.js');
  try {
    let newRefBalance = 0;
    let notifyPayload = null;
    await withTransaction(async (tx) => {
      const reward = await tx.one('SELECT * FROM growth_rewards WHERE id = ?', [req.params.id]);
      if (!reward) throw new Error('Không tìm thấy yêu cầu');
      if (reward.status !== 'pending') throw new Error('Chỉ duyệt yêu cầu ở trạng thái pending');
      
      const userId = reward.user_id;
      const amount = Number(reward.amount) || 0;
      
      if (amount > 0) {
        await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [amount, userId]);
        const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [userId]);
        newRefBalance = Number(bal?.balance || 0);
        
        let desc = 'Thưởng mời bạn bè';
        if (reward.kind === 'f1_newuser') desc = 'Thưởng thành viên mới (mã giới thiệu)';
        
        await tx.run(
          `INSERT INTO wallet_transactions (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
           VALUES (?, 'growth_f1', ?, ?, 'completed', 'order', ?, ?)`,
          [userId, amount, newRefBalance, reward.reference_order_id, desc]
        );
      }
      
      await tx.run('UPDATE growth_rewards SET status = ? WHERE id = ?', ['approved', req.params.id]);
      notifyPayload = { userId, amount, reward };
    });

    if (notifyPayload) {
      await createNotification({
        userId: notifyPayload.userId,
        type: 'growth_f1',
        title:
          notifyPayload.reward.kind === 'f1_referrer'
            ? `🎉 Thưởng mời bạn bè: +${notifyPayload.amount.toLocaleString('vi-VN')}đ!`
            : `🎉 Thưởng thành viên mới: +${notifyPayload.amount.toLocaleString('vi-VN')}đ!`,
        body: `Ví CashZone vừa cộng +${notifyPayload.amount.toLocaleString('vi-VN')}đ từ chương trình mời bạn bè. Số dư khả dụng hiện tại: ${newRefBalance.toLocaleString('vi-VN')}đ.`,
        meta: {
          url: '/wallet',
          orderId: notifyPayload.reward.reference_order_id,
          kind: notifyPayload.reward.kind,
          amount: notifyPayload.amount,
          balanceAfter: newRefBalance,
          timestamp: Date.now(),
        },
      }).catch(() => {});
    }
    res.json({ success: true, balanceAfter: newRefBalance });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/referrals/:id/reject', requirePermission('users.update'), async (req, res) => {
  try {
    const { admin_note } = req.body;
    const reward = await one('SELECT status FROM growth_rewards WHERE id = ?', [req.params.id]);
    if (!reward) throw new Error('Không tìm thấy yêu cầu');
    if (reward.status !== 'pending') throw new Error('Chỉ từ chối yêu cầu pending');
    
    await run('UPDATE growth_rewards SET status = ?, admin_note = ? WHERE id = ?', ['rejected', admin_note || '', req.params.id]);
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ================= GAMIFICATION & REWARDS ADMIN =================

router.get('/gamification/overview', requirePermission('settings.read'), async (req, res) => {
  try {
    const streakRewards = await getStreakRewards();
    const checkinEnabled = await isCheckinEnabled();
    
    // Stats
    const today = new Date().toISOString().split('T')[0];
    const todayCheckinsRow = await one('SELECT COUNT(*) as c, SUM(reward_amount) as total FROM checkin_logs WHERE date = ?', [today]);
    const allTimeCheckinsRow = await one('SELECT COUNT(*) as c, SUM(reward_amount) as total FROM checkin_logs');
    const missionsClaimedRow = await one('SELECT COUNT(*) as c FROM user_missions WHERE is_claimed = 1');
    
    const missions = await many('SELECT * FROM missions ORDER BY id ASC');
    const pendingMissions = await many(
      `SELECT um.*, u.name as user_name, u.email as user_email, u.phone as user_phone,
              m.title as mission_title, m.reward_amount, m.target_count,
              (SELECT COUNT(*) FROM users f1 WHERE f1.referred_by = um.user_id) as total_f1,
              (SELECT COUNT(DISTINCT f1.id) FROM users f1 JOIN orders o ON o.user_id = f1.id AND o.status IN ('held','paid') WHERE f1.referred_by = um.user_id) as qualified_f1_with_orders
       FROM user_missions um
       JOIN users u ON um.user_id = u.id
       JOIN missions m ON um.mission_id = m.id
       WHERE m.target_type = 'referral_count' OR um.approval_status = 'pending_admin'
       ORDER BY CASE WHEN um.approval_status = 'pending_admin' THEN 0 ELSE 1 END, um.id DESC`
    ).catch(() => []);

    const hookAmount = Math.max(1000, Math.floor(Number(getSetting('referral_campaign_hook_amount', '50000')) || 50000));
    const targetFriends = Math.max(1, Math.floor(Number(getSetting('referral_campaign_target_friends', '5')) || 5));
    const perFriendAmt = Math.round(hookAmount / targetFriends);

    res.json({
      checkinEnabled,
      streakRewards,
      referralCampaign: {
        hookAmount,
        targetFriends,
        perFriendEquivalent: perFriendAmt,
        title:
          getSetting(
            'referral_campaign_title',
            `Giới thiệu bạn bè nhận ${hookAmount.toLocaleString('vi-VN')}đ`
          ) || `Giới thiệu bạn bè nhận ${hookAmount.toLocaleString('vi-VN')}đ`,
        ruleText:
          getSetting(
            'referral_campaign_rule_text',
            `Nhận gói thưởng +${hookAmount.toLocaleString('vi-VN')}đ khi mời đủ ${targetFriends} người bạn đăng ký và phát sinh đơn hàng hợp lệ (tương đương +${perFriendAmt.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`
          ) ||
          `Nhận gói thưởng +${hookAmount.toLocaleString('vi-VN')}đ khi mời đủ ${targetFriends} người bạn đăng ký và phát sinh đơn hàng hợp lệ (tương đương +${perFriendAmt.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`,
        notifPendingTitle:
          getSetting('referral_notif_pending_title', 'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳') ||
          'Yêu cầu thưởng giới thiệu đang chờ đối soát ⏳',
        notifPendingBody:
          getSetting(
            'referral_notif_pending_body',
            'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.'
          ) ||
          'Bạn đã đạt mốc mời đủ {target} bạn bè! Admin đang đối soát đơn hàng hợp lệ để duyệt cộng +{reward} vào ví của bạn.',
        notifApprovedTitle:
          getSetting('referral_notif_approved_title', 'Thưởng giới thiệu bạn bè đã được duyệt! 🎉') ||
          'Thưởng giới thiệu bạn bè đã được duyệt! 🎉',
        notifApprovedBody:
          getSetting(
            'referral_notif_approved_body',
            'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.'
          ) ||
          'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.',
        notifRejectedTitle:
          getSetting('referral_notif_rejected_title', 'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️') ||
          'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️',
        notifRejectedBody:
          getSetting(
            'referral_notif_rejected_body',
            'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!'
          ) ||
          'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!',
      },
      stats: {
        todayCheckins: Number(todayCheckinsRow?.c || 0),
        todayRewardAmount: Number(todayCheckinsRow?.total || 0),
        allTimeCheckins: Number(allTimeCheckinsRow?.c || 0),
        allTimeRewardAmount: Number(allTimeCheckinsRow?.total || 0),
        missionsClaimedCount: Number(missionsClaimedRow?.c || 0)
      },
      missions,
      pendingMissions
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/gamification/rewards', requirePermission('settings.write'), async (req, res) => {
  try {
    const { rewards, enabled } = req.body;
    if (Array.isArray(rewards) && rewards.length === 7) {
      const sanitized = rewards.map(r => Math.max(0, Math.floor(Number(r) || 0)));
      await setSetting('checkin_rewards_json', JSON.stringify(sanitized));
    }
    if (typeof enabled !== 'undefined') {
      await setSetting('checkin_enabled', enabled ? '1' : '0');
    }
    res.json({ success: true, message: 'Đã cập nhật cấu hình thưởng điểm danh thành công!' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/gamification/missions', requirePermission('settings.write'), async (req, res) => {
  try {
    const { id, title, description, reward_amount, target_type, target_count, icon, status } = req.body;
    const rewardVal = Math.floor(Number(reward_amount) || 0);
    const targetVal = Number(target_count) || 1;
    if (id) {
      // Update existing
      await run(
        `UPDATE missions SET title = ?, description = ?, reward_amount = ?, target_type = ?, target_count = ?, icon = ?, status = ? WHERE id = ?`,
        [title, description, rewardVal, target_type, targetVal, icon || 'gift', status || 'active', id]
      );
    } else {
      // Insert new
      await run(
        `INSERT INTO missions (title, description, reward_amount, target_type, target_count, icon, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [title, description, rewardVal, target_type, targetVal, icon || 'gift', status || 'active']
      );
    }
    // Nếu là nhiệm vụ giới thiệu bạn bè chính, đồng bộ ngược lại cấu hình referral_campaign_* và xoá cache
    if (target_type === 'referral_count') {
      await setSetting('referral_campaign_hook_amount', String(rewardVal));
      await setSetting('referral_campaign_target_friends', String(targetVal));
      if (description) await setSetting('referral_campaign_rule_text', String(description));
      invalidatePrefix('public:');
    }
    res.json({ success: true, message: 'Đã cập nhật nhiệm vụ & đồng bộ toàn hệ thống thành công!' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/** POST /api/admin/referral-campaign/sync — Lưu cấu hình Chiến dịch Giới thiệu (5 người = 50K) + Đồng bộ Thông báo Chuông */
router.post('/referral-campaign/sync', requirePermission('settings.write'), async (req, res) => {
  try {
    const {
      hookAmount = 50000,
      targetFriends = 5,
      title = '',
      ruleText = '',
      notifPendingTitle = '',
      notifPendingBody = '',
      notifApprovedTitle = '',
      notifApprovedBody = '',
      notifRejectedTitle = '',
      notifRejectedBody = '',
      broadcastNotify = false,
    } = req.body || {};

    const cleanHook = Math.max(1000, Math.floor(Number(hookAmount) || 50000));
    const cleanTarget = Math.max(1, Math.floor(Number(targetFriends) || 5));
    const shortHook = cleanHook >= 1000 ? `${Math.round(cleanHook / 1000)}K` : `${cleanHook}đ`;
    const perFriend = Math.round(cleanHook / cleanTarget);

    const finalTitle = title.trim() || `Giới thiệu bạn bè nhận ${cleanHook.toLocaleString('vi-VN')}đ`;
    const finalRule =
      ruleText.trim() ||
      `Nhận gói thưởng +${cleanHook.toLocaleString('vi-VN')}đ khi mời đủ ${cleanTarget} người bạn đăng ký và phát sinh đơn hàng hợp lệ (tương đương +${perFriend.toLocaleString('vi-VN')}đ/người, Admin đối soát duyệt tay).`;

    await setSetting('referral_campaign_hook_amount', String(cleanHook));
    await setSetting('referral_campaign_target_friends', String(cleanTarget));
    await setSetting('referral_campaign_title', finalTitle);
    await setSetting('referral_campaign_rule_text', finalRule);
    await setSetting('growth_f1_referrer_bonus', String(perFriend));

    if (notifPendingTitle.trim()) await setSetting('referral_notif_pending_title', notifPendingTitle.trim());
    if (notifPendingBody.trim()) await setSetting('referral_notif_pending_body', notifPendingBody.trim());
    if (notifApprovedTitle.trim()) await setSetting('referral_notif_approved_title', notifApprovedTitle.trim());
    if (notifApprovedBody.trim()) await setSetting('referral_notif_approved_body', notifApprovedBody.trim());
    if (notifRejectedTitle.trim()) await setSetting('referral_notif_rejected_title', notifRejectedTitle.trim());
    if (notifRejectedBody.trim()) await setSetting('referral_notif_rejected_body', notifRejectedBody.trim());

    // Đồng bộ trực tiếp vào nhiệm vụ referral_count chính
    const primaryRef = await one("SELECT id FROM missions WHERE target_type = 'referral_count' ORDER BY id ASC LIMIT 1");
    if (primaryRef) {
      await run(
        `UPDATE missions SET title = ?, description = ?, reward_amount = ?, target_count = ? WHERE id = ?`,
        [`Đại sứ CashZone (Mời ${cleanTarget} bạn nhận ${shortHook})`, finalRule, cleanHook, cleanTarget, primaryRef.id]
      );
    }

    invalidatePrefix('public:');

    let broadcastCount = 0;
    if (broadcastNotify) {
      const bTitle = `🎁 Cập nhật: ${finalTitle} (Mốc ${cleanTarget} bạn bè)`;
      const bBody = finalRule;
      const meta = JSON.stringify({ url: '/referrals' });
      await run(
        `INSERT INTO notifications (user_id, type, title, body, meta, is_read)
         SELECT id, 'system', ?, ?, ?, 0 FROM users WHERE COALESCE(status, 'active') = 'active'`,
        [bTitle, bBody, meta]
      );
      const cRow = await one(`SELECT COUNT(*) as c FROM users WHERE COALESCE(status, 'active') = 'active'`);
      broadcastCount = Number(cRow?.c || 0);
    }

    res.json({
      success: true,
      broadcastCount,
      message: broadcastNotify
        ? `Đã đồng bộ cấu hình (${cleanTarget} bạn = +${cleanHook.toLocaleString('vi-VN')}đ) và phát thông báo chuông tới ${broadcastCount} thành viên!`
        : `Đã lưu & đồng bộ cấu hình giới thiệu (${cleanTarget} bạn = +${cleanHook.toLocaleString('vi-VN')}đ) trên toàn hệ thống!`,
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/gamification/giftcodes', requirePermission('settings.read'), async (req, res) => {
  try {
    const codes = await many('SELECT * FROM giftcodes ORDER BY id DESC');
    res.json({ success: true, data: codes });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/gamification/giftcodes', requirePermission('settings.write'), async (req, res) => {
  try {
    const { code, amount, quantity, exp_date } = req.body;
    if (!code || !amount || !quantity) throw new Error('Vui lòng điền đủ mã, số lượng và số tiền');
    await run(
      `INSERT INTO giftcodes (code, amount, quantity, exp_date) VALUES (?, ?, ?, ?)`,
      [code.trim().toUpperCase(), Number(amount), Number(quantity), exp_date || null]
    );
    res.json({ success: true, message: 'Thêm mã thưởng thành công' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.delete('/gamification/giftcodes/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    await run(`DELETE FROM giftcodes WHERE id = ?`, [req.params.id]);
    res.json({ success: true, message: 'Đã xoá mã thưởng' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ================= BANNERS & STORE (PHASE 2 & 3) =================

router.get('/banners', requirePermission('settings.read'), async (req, res) => {
  try {
    const data = await many('SELECT * FROM banners ORDER BY id DESC');
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/banners', requirePermission('settings.write'), async (req, res) => {
  try {
    const { image_url, target_url, active } = req.body;
    if (!image_url) throw new Error('Cần có link ảnh banner');
    await run(
      'INSERT INTO banners (image_url, target_url, active) VALUES (?, ?, ?)',
      [image_url, target_url || '', active !== undefined ? active : 1]
    );
    res.json({ success: true, message: 'Thêm banner thành công' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.delete('/banners/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    await run('DELETE FROM banners WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Đã xoá banner' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/store-items', requirePermission('settings.read'), async (req, res) => {
  try {
    const data = await many('SELECT * FROM store_items ORDER BY id DESC');
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/store-items', requirePermission('settings.write'), async (req, res) => {
  try {
    const { name, type, price, image, active } = req.body;
    if (!name || !price) throw new Error('Cần điền tên và giá');
    await run(
      'INSERT INTO store_items (name, type, price, image, active) VALUES (?, ?, ?, ?, ?)',
      [name, type || 'cash', Number(price), image || '', active !== undefined ? active : 1]
    );
    res.json({ success: true, message: 'Thêm phần thưởng thành công' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.delete('/store-items/:id', requirePermission('settings.write'), async (req, res) => {
  try {
    await run('DELETE FROM store_items WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Đã xoá phần thưởng' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
router.post('/broadcast', requirePermission('settings.write'), async (req, res) => {
  try {
    const { title, message, url } = req.body;
    if (!title || !message) throw new Error('Cần nhập Tiêu đề và Nội dung');
    const meta = JSON.stringify({ url: url || '' });
    await run(
      `INSERT INTO notifications (user_id, type, title, body, meta, is_read) 
       SELECT id, 'system', ?, ?, ?, 0 FROM users`,
      [title, message, meta]
    );
    
    res.json({ success: true, message: 'Đã gửi thông báo đến toàn bộ người dùng' });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/audit-logs', requirePermission('settings.read'), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(500, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const [logs, countRow] = await Promise.all([
      many(`
        SELECT wt.*, u.name as user_name, u.phone as user_phone
        FROM wallet_transactions wt
        LEFT JOIN users u ON wt.user_id = u.id
        ORDER BY wt.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `),
      one(`SELECT COUNT(*) as total FROM wallet_transactions`)
    ]);
    const total = countRow?.total || 0;
    res.json({ success: true, data: logs, total, page, limit });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/reconcile/csv', requirePermission('orders.approve'), async (req, res) => {
  try {
    const { csvText } = req.body;
    if (!csvText || typeof csvText !== 'string') {
      return res.status(400).json({ error: 'Nội dung CSV không được để trống' });
    }

    const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV rỗng hoặc không có dữ liệu' });
    }

    const headers = lines[0].split(/[,\t;]/).map(h => h.trim().toLowerCase().replace(/"/g, ''));
    let orderIdIdx = headers.findIndex(h => h.includes('order') || h.includes('đơn') || h.includes('id') || h === 'mã');
    let statusIdx = headers.findIndex(h => h.includes('status') || h.includes('trạng') || h.includes('state'));

    if (orderIdIdx === -1) orderIdIdx = 0;
    if (statusIdx === -1) statusIdx = headers.length > 1 ? 1 : 0;

    let processed = 0;
    let approved = 0;
    let rejected = 0;
    let notFound = 0;
    let skipped = 0;
    const errors = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const cols = line.split(/[,\t;]/).map(c => c.trim().replace(/"/g, ''));
      if (cols.length <= Math.max(orderIdIdx, statusIdx)) {
        skipped++;
        continue;
      }

      const rawOrderId = cols[orderIdIdx];
      const rawStatus = cols[statusIdx].toLowerCase();

      if (!rawOrderId) {
        skipped++;
        continue;
      }

      const order = await one('SELECT id, status FROM orders WHERE order_id = ?', [rawOrderId]);
      if (!order) {
        notFound++;
        continue;
      }

      const isCompleted = ['completed', 'approved', 'paid', 'success', 'hoàn thành', 'đã trả', 'thành công', 'đã thanh toán', 'phát sinh', 'đã phê duyệt', 'đã giao', 'giao thành công'].some(s => rawStatus.includes(s));
      const isCancelled = ['cancelled', 'rejected', 'failed', 'hủy', 'bị hủy', 'từ chối', 'thất bại', 'trả hàng'].some(s => rawStatus.includes(s));

      try {
        if (isCompleted) {
          if (order.status === 'pending' || order.status === 'pending_review') {
            await approveOrderToHold(order.id, 'Duyệt đối soát tự động');
            await releaseOneOrder(order.id, { force: true });
            approved++;
          } else if (order.status === 'held') {
            await releaseOneOrder(order.id, { force: true });
            approved++;
          } else {
            skipped++;
          }
        } else if (isCancelled) {
          if (order.status === 'pending' || order.status === 'pending_review' || order.status === 'held') {
            await rejectOrder(order.id, 'Hủy đối soát tự động');
            rejected++;
          } else {
            skipped++;
          }
        } else {
          skipped++;
        }
        processed++;
      } catch (err) {
        errors.push(`Đơn #${rawOrderId}: ${err.message}`);
      }
    }

    res.json({
      success: true,
      stats: {
        totalRows: lines.length - 1,
        processed,
        approved,
        rejected,
        notFound,
        skipped,
        errorCount: errors.length
      },
      errors: errors.slice(0, 50)
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** GET /api/admin/pending-missions — Danh sách nhiệm vụ chờ Admin duyệt */
router.get('/pending-missions', requirePermission('settings.read'), async (req, res) => {
  try {
    const items = await many(
      `SELECT um.*, u.name as user_name, u.email as user_email, u.phone as user_phone, m.title as mission_title, m.reward_amount
       FROM user_missions um
       JOIN users u ON um.user_id = u.id
       JOIN missions m ON um.mission_id = m.id
       WHERE um.approval_status = 'pending_admin'
       ORDER BY um.created_at DESC`
    );
    res.json({ items });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/approve-mission — Admin bấm Duyệt đối soát nhiệm vụ giới thiệu -> cộng thưởng hoặc mở khóa cho User */
router.post('/approve-mission', requirePermission('settings.write'), async (req, res) => {
  try {
    const { id } = req.body || {};
    if (!id) return res.status(400).json({ error: 'Thiếu ID nhiệm vụ chờ duyệt' });
    const um = await one(
      `SELECT um.*, m.title as mission_title, m.reward_amount, m.target_count
       FROM user_missions um
       JOIN missions m ON m.id = um.mission_id
       WHERE um.id = ?`,
      [id]
    );
    if (!um) return res.status(404).json({ error: 'Không tìm thấy bản ghi nhiệm vụ' });
    if (um.is_claimed) {
      return res.json({ success: true, message: 'Nhiệm vụ này đã được duyệt và cộng thưởng trước đó.' });
    }

    const reward = Number(um.reward_amount || 50000);
    const targetCount = Number(um.target_count || 5);
    let newMissionBal = 0;
    await withTransaction(async (tx) => {
      await tx.run('UPDATE users SET balance = balance + ? WHERE id = ?', [reward, um.user_id]);
      const bal = await tx.one('SELECT balance FROM users WHERE id = ?', [um.user_id]);
      newMissionBal = Number(bal?.balance || 0);
      await tx.run(
        `UPDATE user_missions SET approval_status = 'approved', is_completed = 1, is_claimed = 1, claimed_at = ${sqlNow()} WHERE id = ?`,
        [id]
      );
      await tx.run(
        `INSERT INTO wallet_transactions
         (user_id, type, amount, balance_after, status, reference_type, reference_id, description)
         VALUES (?, 'bonus', ?, ?, 'completed', 'mission', ?, ?)`,
        [um.user_id, reward, newMissionBal, um.mission_id, `Admin đối soát & duyệt thưởng: ${um.mission_title}`]
      );
    });

    const appTitle = formatReferralNotifTemplate(
      getSetting('referral_notif_approved_title', 'Thưởng giới thiệu bạn bè đã được duyệt! 🎉'),
      { target: targetCount, reward, title: um.mission_title }
    );
    const appBodyBase = formatReferralNotifTemplate(
      getSetting(
        'referral_notif_approved_body',
        'Chúc mừng! Admin đã đối soát đủ điều kiện {target} bạn bè và cộng +{reward} vào ví của bạn.'
      ),
      { target: targetCount, reward, title: um.mission_title }
    );

    await createNotification({
      userId: um.user_id,
      type: 'mission_reward',
      title: appTitle,
      body: `${appBodyBase} Số dư khả dụng hiện tại: ${newMissionBal.toLocaleString('vi-VN')}đ.`,
      meta: {
        url: '/wallet',
        missionId: um.mission_id,
        reward,
        balanceAfter: newMissionBal,
        timestamp: Date.now(),
      },
    }).catch(() => {});

    res.json({ success: true, message: `Đã đối soát và cộng +${reward.toLocaleString('vi-VN')}đ vào ví thành viên!` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/reject-mission — Admin từ chối nhiệm vụ */
router.post('/reject-mission', requirePermission('settings.write'), async (req, res) => {
  try {
    const { id, reason } = req.body || {};
    if (!id) return res.status(400).json({ error: 'Thiếu ID nhiệm vụ' });
    const um = await one(
      `SELECT um.*, m.title as mission_title, m.reward_amount, m.target_count
       FROM user_missions um
       JOIN missions m ON m.id = um.mission_id
       WHERE um.id = ?`,
      [id]
    );
    await run(
      `UPDATE user_missions SET approval_status = 'rejected' WHERE id = ?`,
      [id]
    );
    if (um) {
      const targetCount = Number(um.target_count || 5);
      const reward = Number(um.reward_amount || 50000);
      const rejTitle = formatReferralNotifTemplate(
        getSetting('referral_notif_rejected_title', 'Yêu cầu thưởng giới thiệu chưa đạt điều kiện ⚠️'),
        { target: targetCount, reward, title: um.mission_title }
      );
      const rejBody =
        reason ||
        formatReferralNotifTemplate(
          getSetting(
            'referral_notif_rejected_body',
            'Yêu cầu nhận thưởng +{reward} (mốc {target} bạn bè) chưa đủ điều kiện đơn hàng thực tế. Hãy nhắc bạn bè mua sắm qua CashZone nhé!'
          ),
          { target: targetCount, reward, title: um.mission_title }
        );
      await createNotification({
        userId: um.user_id,
        type: 'mission_reward',
        title: rejTitle,
        body: rejBody,
      }).catch(() => {});
    }
    res.json({ success: true, message: 'Đã từ chối thưởng nhiệm vụ & gửi thông báo cho thành viên' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ================= ACCOUNT DELETION MANAGEMENT (STORE COMPLIANCE) =================

/** GET /api/admin/account-deletions — Danh sách yêu cầu xóa tài khoản */
router.get('/account-deletions', requirePermission('users.read'), async (req, res) => {
  try {
    const items = await many(
      `SELECT r.*, u.name as user_name, u.email as user_email, u.phone as user_phone, u.status as user_status
       FROM account_deletion_requests r
       LEFT JOIN users u ON r.user_id = u.id OR u.email = r.target_identifier OR u.phone = r.target_identifier
       ORDER BY r.id DESC LIMIT 200`
    );
    res.json({ success: true, items });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/account-deletions/:id/approve — Phê duyệt xóa tài khoản & ẩn danh dữ liệu */
router.post('/account-deletions/:id/approve', requirePermission('users.update'), async (req, res) => {
  try {
    const reqId = req.params.id;
    const item = await one('SELECT * FROM account_deletion_requests WHERE id = ?', [reqId]);
    if (!item) return res.status(404).json({ error: 'Yêu cầu không tồn tại' });
    if (item.status === 'approved') return res.status(400).json({ error: 'Yêu cầu này đã được phê duyệt trước đó' });

    // Target user ID or lookup
    let targetUserId = item.user_id;
    if (!targetUserId && item.target_identifier) {
      const u = await one('SELECT id FROM users WHERE email = ? OR phone = ?', [item.target_identifier, item.target_identifier]);
      targetUserId = u?.id;
    }

    if (targetUserId) {
      // Soft-delete / Anonymize user sensitive data in compliance with GDPR & App Stores
      await run(
        `UPDATE users 
         SET status = 'banned',
             name = 'Đã xóa tài khoản',
             email = ?,
             phone = NULL,
             bank_account = NULL,
             bank_holder = NULL,
             momo_phone = NULL,
             admin_notes = ?
         WHERE id = ?`,
        [`deleted_user_${targetUserId}_${Date.now()}@cashzone.vn`, `Đã duyệt xóa tài khoản theo yêu cầu Store Compliance vào ${new Date().toISOString()}`, targetUserId]
      );
    }

    await run(
      `UPDATE account_deletion_requests SET status = 'approved', updated_at = (datetime('now')) WHERE id = ?`,
      [reqId]
    );

    res.json({ success: true, message: 'Đã phê duyệt và xóa/ẩn danh dữ liệu tài khoản thành công!' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/account-deletions/:id/reject — Từ chối yêu cầu xóa tài khoản */
router.post('/account-deletions/:id/reject', requirePermission('users.update'), async (req, res) => {
  try {
    const reqId = req.params.id;
    const { admin_notes } = req.body || {};
    await run(
      `UPDATE account_deletion_requests SET status = 'rejected', admin_notes = ?, updated_at = (datetime('now')) WHERE id = ?`,
      [admin_notes || 'Không chấp nhận yêu cầu', reqId]
    );
    res.json({ success: true, message: 'Đã từ chối yêu cầu xóa tài khoản' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/blog/auto-generate — Tự động tìm chủ đề HOT và xuất bản ngay 1 bài viết Blog */
router.post('/blog/auto-generate', requirePermission('blog.create'), async (_req, res) => {
  try {
    const { publishDailyHotTopic } = await import('../services/autoBlogPublisher.js');
    const result = await publishDailyHotTopic();
    if (!result.success) {
      return res.status(500).json({ error: result.error || 'Không thể tự động xuất bản bài viết' });
    }
    res.json({
      success: true,
      message: `Đã xuất bản thành công bài viết HOT: "${result.post.title}"`,
      post: result.post,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** POST /api/admin/blog/smart-generate — Bot AI tự viết bài chuẩn SEO + Bảng so sánh + Gắn link kết hợp & Xuất bản ngay */
router.post('/blog/smart-generate', requirePermission('blog.create'), async (req, res) => {
  try {
    const { prompt, customLinks, category, publishImmediately = true } = req.body || {};
    const { generateAndPublishSmartBlogPost } = await import('../services/aiSmartBlogService.js');
    const result = await generateAndPublishSmartBlogPost({
      prompt,
      customLinks,
      category,
      publishImmediately: Boolean(publishImmediately),
      learnFromPrompt: true,
    });
    res.json({
      success: true,
      message: `Bot AI đã tự viết, gắn link kết hợp và xuất bản bài viết: "${result.post.title}"`,
      post: result.post,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/ai/memory — Xem Bộ Nhớ Tự Học của Bot AI (Quy tắc + Danh mục Link Affiliate) */
router.get('/ai/memory', requirePermission('stats.read'), async (_req, res) => {
  try {
    const { getBotLearnedMemory } = await import('../services/aiSmartBlogService.js');
    res.json({ ok: true, memory: getBotLearnedMemory() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/admin/ai/memory — Dạy Bot học thêm quy tắc mới hoặc cập nhật Link Affiliate kết hợp */
router.post('/ai/memory', requirePermission('blog.create'), async (req, res) => {
  try {
    const { teachBotMemory } = await import('../services/aiSmartBlogService.js');
    const result = await teachBotMemory(req.body || {});
    res.json({
      success: true,
      message: 'Đã nạp kiến thức & link mới vào Bộ Nhớ Tự Học của Bot AI thành công!',
      ...result,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** DELETE /api/admin/ai/memory/:ruleId — Xóa 1 quy tắc trong Bộ Nhớ Tự Học của Bot */
router.delete('/ai/memory/:ruleId', requirePermission('blog.create'), async (req, res) => {
  try {
    const { deleteBotMemoryRule } = await import('../services/aiSmartBlogService.js');
    const result = await deleteBotMemoryRule(req.params.ruleId);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/autoblog/status — Kiểm tra kết nối với AutoBlog Localhost */
router.get('/autoblog/status', requirePermission('stats.read'), async (_req, res) => {
  try {
    const { checkAutoBlogStatus } = await import('../services/autoblogBridge.js');
    const status = await checkAutoBlogStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ online: false, error: err.message });
  }
});

/** POST /api/admin/autoblog/sync — Kéo bài viết từ AutoBlog sang CashZone Blog */
router.post('/autoblog/sync', requirePermission('blog.create'), async (req, res) => {
  try {
    const { limit = 20, forceUpdate = false } = req.body || {};
    const { syncPostsFromAutoBlog } = await import('../services/autoblogBridge.js');
    const result = await syncPostsFromAutoBlog({ limit: Number(limit), forceUpdate: Boolean(forceUpdate) });
    if (!result.success) {
      return res.status(500).json({ error: result.error || 'Lỗi khi đồng bộ bài viết' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/autoblog/google-trends — Lấy danh sách xu hướng Google Trends VN thời gian thực */
router.get('/autoblog/google-trends', requirePermission('stats.read'), async (_req, res) => {
  try {
    const { getGoogleTrendsFromAutoBlog } = await import('../services/autoblogBridge.js');
    const result = await getGoogleTrendsFromAutoBlog();
    res.json(result);
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message, trends: [] });
  }
});

/** POST /api/admin/autoblog/enqueue — Thêm 1 hoặc nhiều từ khóa / URL cào vào hàng đợi AutoBlog */
router.post('/autoblog/enqueue', requirePermission('blog.create'), async (req, res) => {
  try {
    const { items, keyword, url, mode = 'cashzone_seo', articlesPerKeyword = 3 } = req.body || {};
    const { enqueueToAutoBlog } = await import('../services/autoblogBridge.js');
    const result = await enqueueToAutoBlog({ items, keyword, url, mode, articlesPerKeyword });
    if (!result.success) {
      return res.status(500).json({ error: result.error || 'Lỗi khi thêm vào hàng đợi' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/admin/autoblog/keys — Thêm/Kích hoạt Gemini API Key cho AutoBlog */
router.post('/autoblog/keys', requirePermission('blog.create'), async (req, res) => {
  try {
    const { keys, label } = req.body || {};
    const { addKeysToAutoBlog } = await import('../services/autoblogBridge.js');
    const result = await addKeysToAutoBlog({ keys, label });
    if (!result.success) {
      return res.status(400).json({ error: result.error || 'Key không hợp lệ hoặc không thể lưu' });
    }
    res.json(result.data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/autoblog/queue — Lấy danh sách hàng đợi cào bài Live */
router.get('/autoblog/queue', requirePermission('stats.read'), async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 20;
    const { getAutoBlogQueue } = await import('../services/autoblogBridge.js');
    const result = await getAutoBlogQueue(limit);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message, queue: [] });
  }
});

/** POST /api/admin/autoblog/queue/:id/retry — Thử lại tác vụ cào bài bị lỗi */
router.post('/autoblog/queue/:id/retry', requirePermission('blog.create'), async (req, res) => {
  try {
    const { retryAutoBlogQueueItem } = await import('../services/autoblogBridge.js');
    const result = await retryAutoBlogQueueItem(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** DELETE /api/admin/autoblog/queue/:id — Xóa tác vụ khỏi hàng đợi */
router.delete('/autoblog/queue/:id', requirePermission('blog.create'), async (req, res) => {
  try {
    const { deleteAutoBlogQueueItem } = await import('../services/autoblogBridge.js');
    const result = await deleteAutoBlogQueueItem(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/autoblog/settings — Lấy cấu hình tự động cào tin và chế độ duyệt */
router.get('/autoblog/settings', requirePermission('stats.read'), async (_req, res) => {
  try {
    const { getAutoBlogSettings } = await import('../services/autoblogBridge.js');
    const result = await getAutoBlogSettings();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message, settings: {} });
  }
});

/** POST /api/admin/autoblog/settings — Cập nhật cấu hình tự động cào tin và chế độ duyệt */
router.post('/autoblog/settings', requirePermission('blog.create'), async (req, res) => {
  try {
    const { updateAutoBlogSettings } = await import('../services/autoblogBridge.js');
    const result = await updateAutoBlogSettings(req.body);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/system/github-backup-status — Xem trạng thái Auto-Backup GitHub */
router.get('/system/github-backup-status', requirePermission('stats.read'), async (_req, res) => {
  try {
    const { getGitHubBackupStatus } = await import('../services/githubBackupService.js');
    res.json(getGitHubBackupStatus());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/admin/system/github-backup — Chạy Sao lưu Code + Database lên GitHub ngay lập tức (1-Click) */
router.post('/system/github-backup', requirePermission('settings.write'), async (_req, res) => {
  try {
    const { runGitHubAutoBackup } = await import('../services/githubBackupService.js');
    const result = await runGitHubAutoBackup({ reason: 'manual_admin', notifyTelegram: true });
    if (!result.ok && !result.skipped) {
      return res.status(500).json({ error: result.error || 'Sao lưu GitHub thất bại' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** GET /api/admin/system/error-logs — Xem danh sách lỗi hệ thống & Prompt đẩy cho AI Fix */
router.get('/system/error-logs', requirePermission('stats.read'), async (req, res) => {
  try {
    const { getSystemErrorLogs } = await import('../services/selfHealingWatchdog.js');
    const logs = await getSystemErrorLogs(req.query.limit || 30);
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: err.message, logs: [] });
  }
});

/** POST /api/admin/system/error-logs/clear — Đánh dấu đã xử lý toàn bộ lỗi hệ thống */
router.post('/system/error-logs/clear', requirePermission('settings.write'), async (_req, res) => {
  try {
    const { clearSystemErrorLogs } = await import('../services/selfHealingWatchdog.js');
    const result = await clearSystemErrorLogs();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/** POST /api/admin/ai-copilot — ⚡ CashZone Ops AI: Trợ lý Quản trị, Đối soát & Phân tích chuyên sâu cho Admin */
router.post('/ai-copilot', requirePermission('stats.read'), async (req, res) => {
  try {
    const { generateAdminCopilotReply } = await import('../services/aiAssistantService.js');
    const result = await generateAdminCopilotReply({
      message: String(req.body?.message || '').slice(0, 1000),
      history: Array.isArray(req.body?.history) ? req.body.history : [],
      adminUser: req.user || null,
    });
    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message || 'Lỗi xử lý CashZone Ops AI',
    });
  }
});

export default router;

