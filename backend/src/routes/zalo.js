import { Router } from 'express';
import { parseZaloWebhook, sendZaloText, isZaloEnabled } from '../services/zalo.js';
import { processAndReply, createBindCode } from '../services/zaloBot.js';
import {
  zcaStatus,
  isZcaOnline,
  sendZcaText,
  startZcaPersonal,
  stopZcaPersonal,
} from '../services/zcaPersonal.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { generateSubId } from '../services/affiliate.js';
import { getSetting, one, many, run } from '../db/schema.js';
import { timingSafeEqualString } from '../utils/security.js';

const router = Router();

/**
 * Zalo webhook verification (một số setup dùng GET)
 * GET /api/zalo/webhook?verify=xxx
 */
router.get('/webhook', async (req, res) => {
  const expected = String(
    getSetting('zalo_webhook_verify', '') ||
      process.env.ZALO_WEBHOOK_SECRET ||
      ''
  );
  const q = req.query.verify || req.query.challenge || req.query.code;
  if (q && expected.length >= 16 && timingSafeEqualString(expected, q)) {
    return res.status(200).send(q);
  }
  if (q) {
    return res
      .status(expected.length < 16 ? 503 : 403)
      .json({ error: 'Zalo webhook verification không hợp lệ' });
  }
  // Zalo đôi khi chỉ cần 200
  res.status(200).json({
    ok: true,
    service: 'CashZone Zalo Bot',
    enabled: isZaloEnabled(),
  });
});

/**
 * Nhận event từ Zalo OA
 * POST /api/zalo/webhook
 */
router.post('/webhook', async (req, res) => {
  try {
    if (getSetting('zalo_bot_enabled', '1') !== '1') {
      return res.status(200).json({ ok: true, disabled: true });
    }
    const expected = String(
      getSetting('zalo_webhook_verify', '') ||
        process.env.ZALO_WEBHOOK_SECRET ||
        ''
    );
    const received =
      req.get('x-zalo-webhook-secret') || req.query.verify || '';
    if (
      expected.length < 16 ||
      !timingSafeEqualString(expected, received)
    ) {
      return res.status(expected.length < 16 ? 503 : 401).json({
        error:
          expected.length < 16
            ? 'Zalo webhook chưa cấu hình secret đủ mạnh'
            : 'Webhook signature không hợp lệ',
      });
    }
    res.status(200).json({ ok: true });

    const parsed = parseZaloWebhook(req.body);
    if (!parsed) {
      console.log('[zalo] webhook ignore (empty parse)', JSON.stringify(req.body)?.slice(0, 200));
      return;
    }

    console.log(
      `[zalo] event=${parsed.eventName} from=${parsed.zaloUserId} textLength=${(parsed.text || '').length}`
    );

    await processAndReply({
      zaloUserId: parsed.zaloUserId,
      text: parsed.text,
      eventName: parsed.eventName,
    });
  } catch (e) {
    console.error('[zalo] webhook error', e);
  }
});

/** Trạng thái Zalo personal (zca-js) — public light */
router.get('/personal/status', (_req, res) => {
  const s = zcaStatus();
  res.json({
    enabled: s.enabled,
    online: s.online,
    allowGroup: s.allowGroup,
    hasCredentials: s.hasCredentials,
    warning: s.warning,
  });
});

/** Admin: chi tiết + restart listener */
router.get('/personal/admin-status', requirePermission('settings.read'), async (req, res) => {
  res.json(zcaStatus());
});

router.post('/personal/restart', requirePermission('settings.write'), async (req, res) => {
  stopZcaPersonal();
  const api = await startZcaPersonal();
  res.json({ ok: Boolean(api), status: zcaStatus() });
});

/** User web: tạo mã liên kết Zalo */
router.post('/bind-code', requireAuth, async (req, res) => {
  const code = await createBindCode(req.user.id);
  const viaPersonal = isZcaOnline();
  res.json({
    code,
    instruction: viaPersonal
      ? `Nhắn acc bot Zalo (đã kết bạn): lienket ${code}`
      : `Nhắn acc bot Zalo: lienket ${code} (bot cần online — admin bật Zalo Bot)`,
    expiresNote: 'Mã 8 số, dùng 1 lần và hết hạn sau 10 phút.',
    personalOnline: viaPersonal,
    howTo: [
      '1. Kết bạn acc bot Zalo (nếu chưa)',
      `2. Gửi tin: lienket ${code}`,
      '3. Thấy ✅ Đã liên kết → ví web = ví Zalo',
    ],
  });
});

/** User web: trạng thái liên kết */
router.get('/bind-status', requireAuth, async (req, res) => {
  const u = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({
    linked: Boolean(u.zalo_id),
    zaloId: u.zalo_id ? `${String(u.zalo_id).slice(0, 4)}***` : null,
    zaloName: u.zalo_name || null,
    bindCode: u.zalo_bind_code || null,
    affSubId: generateSubId(u),
    botEnabled: getSetting('zalo_bot_enabled', '0') === '1',
    personalOnline: isZcaOnline(),
  });
});

/** Admin: test gửi tin Zalo */
router.post('/test', requirePermission('telegram.use'), async (req, res) => {
  const { zaloUserId, text } = req.body;
  if (!zaloUserId) {
    return res.status(400).json({ error: 'Cần zaloUserId (user id trên Zalo OA)' });
  }
  const msg = text || '✅ Test bot CashZone OK';
  let r;
  if (isZcaOnline()) {
    r = await sendZcaText(zaloUserId, msg);
    r = { ...r, via: 'zca_personal' };
  } else {
    r = await sendZaloText(zaloUserId, msg);
    r = { ...r, via: 'oa' };
  }
  res.json(r);
});

/** Admin: xem user đã gắn Zalo */
router.get('/linked-users', requirePermission('users.read'), async (req, res) => {
  const rows = await many(
    `SELECT id, name, email, zalo_id, zalo_name, balance, referral_code
     FROM users WHERE zalo_id IS NOT NULL AND zalo_id != ''
     ORDER BY id DESC LIMIT 100`
  );
  res.json({
    users: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      zaloId: u.zalo_id,
      zaloName: u.zalo_name,
      balance: u.balance,
      affSubId: generateSubId(u),
    })),
  });
});

export default router;
