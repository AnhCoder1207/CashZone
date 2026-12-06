import { Router } from 'express';
import { getSetting, one, many } from '../db/schema.js';
import { requireAuth } from '../middleware/auth.js';
import { limitClaim } from '../middleware/rateLimit.js';
import { recordPendingOrder } from '../services/wallet.js';
import { estimateCommissionRate } from '../services/product.js';
import { evaluateClaimFraud } from '../services/fraud.js';
import { createNotification } from '../services/notifications.js';
import { notifyNewClaim } from '../services/telegram.js';
import { generateSubId, reconcileKey } from '../services/affiliate.js';
import { clientIp } from '../middleware/rateLimit.js';

const router = Router();

router.post('/', requireAuth, limitClaim, async (req, res) => {
  try {
    const {
      orderId,
      orderAmount,
      productName,
      claimNote,
      linkId,
      purchaseTime,
      platform = 'shopee',
      proofImage = null,
      campaignKey = null,
    } = req.body;
    const isBankCampaign =
      Boolean(campaignKey) ||
      platform === 'bank' ||
      String(orderId || '').toUpperCase().startsWith('BANK_');
    const requestedPlatform = isBankCampaign
      ? 'bank'
      : platform === 'tiktok'
        ? 'tiktok'
        : 'shopee';
    const requestedPlatformName = isBankCampaign
      ? 'Chiến dịch Ngân hàng'
      : requestedPlatform === 'tiktok'
        ? 'TikTok Shop'
        : 'Sộp Pe';

    const oid = typeof orderId === 'string' || typeof orderId === 'number'
      ? String(orderId).trim()
      : '';
    if (
      oid.length < 4 ||
      oid.length > 100 ||
      /[\u0000-\u001f\u007f]/.test(oid)
    ) {
      return res.status(400).json({
        error: `Mã đơn ${requestedPlatformName} phải từ 4 đến 100 ký tự`,
      });
    }

    const amount = Number(orderAmount) || 0;
    if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
      return res.status(400).json({ error: 'Giá trị đơn hàng không hợp lệ' });
    }
    const ip = clientIp(req);

    const fraud = await evaluateClaimFraud(req.user, {
      orderId: oid,
      orderAmount: amount || 1000,
      ip,
    });

    if (fraud.block) {
      return res.status(400).json({
        error: fraud.blockReason || 'Yêu cầu không đáp ứng điều kiện khai báo',
        fraudScore: fraud.score,
        fraudFlags: fraud.flags,
      });
    }

    const existing = await one(
      'SELECT id, status, source, platform FROM orders WHERE order_id = ?',
      [oid]
    );
    if (existing) {
      return res.status(400).json({
        error:
          existing.source === 'import'
            ? `Đơn này đã được hệ thống ghi nhận tự động từ báo cáo ${
                existing.platform === 'tiktok' ? 'AccessTrade' : 'Sộp Pe'
              } — không cần khai báo.`
            : 'Mã đơn đã tồn tại trên hệ thống',
        orderDbId: existing.id,
        status: existing.status,
      });
    }

    let resolvedLinkId = null;
    let productImage = null;
    let estRate = (
      await estimateCommissionRate(productName || '', platform)
    ).rate;
    let plat = requestedPlatform;
    const userSubId = generateSubId(req.user);

    if (linkId != null && linkId !== '') {
      const requestedLinkId = Number(linkId);
      if (!Number.isInteger(requestedLinkId) || requestedLinkId <= 0) {
        return res.status(400).json({ error: 'Link hoàn tiền không hợp lệ' });
      }
      const link = await one(
        'SELECT * FROM cashback_links WHERE id = ? AND user_id = ?',
        [requestedLinkId, req.user.id]
      );
      if (!link) {
        return res.status(404).json({
          error: 'Link hoàn tiền không tồn tại hoặc không thuộc tài khoản này',
        });
      }
      resolvedLinkId = link.id;
      productImage = link.product_image;
      if (link.commission_rate) estRate = link.commission_rate;
      if (link.platform) plat = link.platform;
    } else {
      const link = await one(
        `SELECT * FROM cashback_links
         WHERE user_id = ? AND platform = ?
         ORDER BY created_at DESC LIMIT 1`,
        [req.user.id, requestedPlatform]
      );
      if (link) {
        resolvedLinkId = link.id;
        productImage = link.product_image;
        if (link.commission_rate) estRate = link.commission_rate;
        if (link.platform) plat = link.platform;
      }
    }

    const useAmount = amount > 0 ? amount : 0;
    let totalCommission = 0;
    let cashbackAmount = 0;

    if (isBankCampaign) {
      totalCommission = Math.round(useAmount);
      cashbackAmount = Math.round(useAmount);
      plat = 'bank';
    } else {
      totalCommission = useAmount > 0 ? Math.round(useAmount * estRate) : 0;
      const { computeCashbackForUser } = await import('../services/growth.js');
      const growth = await computeCashbackForUser(req.user, totalCommission);
      cashbackAmount = useAmount > 0 ? growth.cashback : 0;
    }

    const safeProofImage =
      typeof proofImage === 'string' && proofImage.length <= 3_500_000
        ? proofImage.trim()
        : null;
    const safeCampaignKey =
      typeof campaignKey === 'string'
        ? campaignKey.trim().slice(0, 60)
        : isBankCampaign
          ? String(oid.split('_')[1] || 'bank').toLowerCase()
          : null;

    const safeProductName =
      typeof productName === 'string'
        ? productName.trim().slice(0, 300)
        : '';
    const safeClaimNote =
      typeof claimNote === 'string' ? claimNote.trim().slice(0, 1000) : '';
    let safePurchaseTime = new Date().toISOString();
    if (purchaseTime) {
      const parsedPurchaseTime = new Date(purchaseTime);
      const purchasedAt = parsedPurchaseTime.getTime();
      if (
        Number.isNaN(purchasedAt) ||
        purchasedAt > Date.now() + 60 * 60 * 1000 ||
        purchasedAt < Date.now() - 2 * 365 * 24 * 60 * 60 * 1000
      ) {
        return res.status(400).json({ error: 'Thời gian mua không hợp lệ' });
      }
      safePurchaseTime = parsedPurchaseTime.toISOString();
    }
    const order = await recordPendingOrder({
      userId: req.user.id,
      linkId: resolvedLinkId,
      orderId: oid,
      productName:
        safeProductName || `Báo thiếu #${oid} (${reconcileKey(userSubId, oid)})`,
      productImage,
      orderAmount: useAmount,
      totalCommission,
      cashbackAmount,
      purchaseTime: safePurchaseTime,
      source: 'claim',
      claimNote:
        (safeClaimNote || 'User báo đơn thiếu') +
        (plat === 'tiktok'
          ? ` · utm_source=${req.user.email} · utm_content=${userSubId}`
          : ` · sub_id=${userSubId}`),
      status: 'pending_review',
      platform: plat,
      fraudScore: fraud.score,
      fraudFlags: fraud.flags,
      proofImage: safeProofImage,
      campaignKey: safeCampaignKey,
    });

    await createNotification({
      roleTarget: 'admin',
      type: 'claim_missing',
      title: 'Báo đơn thiếu',
      body: `${req.user.name} · #${oid} · sub ${userSubId}`,
      meta: { orderId: order.id },
    });

    notifyNewClaim({
      userName: req.user.name,
      userId: req.user.id,
      orderId: oid,
      orderAmount: useAmount,
      cashbackAmount,
      fraudScore: fraud.score,
      fraudFlags: fraud.flags,
      platform: plat,
    }).catch(() => {});

    res.json({
      success: true,
      orderId: order.id,
      cashbackAmount,
      status: 'pending_review',
      subId: userSubId,
      reconcileKey: reconcileKey(userSubId, oid),
      message:
        useAmount > 0
          ? `Đã gửi báo đơn thiếu. Admin sẽ đối soát trên ${
              plat === 'tiktok' ? 'AccessTrade' : 'Sộp Pe Affiliate'
            }.`
          : `Đã gửi mã đơn. Admin sẽ khớp từ báo cáo ${
              plat === 'tiktok' ? 'AccessTrade' : 'Sộp Pe'
            }.`,
      tip: 'Luồng thường: không cần form này.',
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/mine', requireAuth, async (req, res) => {
  const rows = await many(
    `SELECT * FROM orders WHERE user_id = ?
     ORDER BY created_at DESC LIMIT 100`,
    [req.user.id]
  );

  const timelineStatus = {
    pending_review: 1,
    pending: 2,
    held: 3,
    paid: 4,
    rejected: 0,
    cancelled: 0,
    completed: 2,
  };

  const subId = generateSubId(req.user);

  res.json({
    claims: rows.map((o) => ({
      id: o.id,
      orderId: o.order_id,
      platform: o.platform,
      productName: o.product_name,
      productImage: o.product_image,
      orderAmount: o.order_amount,
      cashbackAmount: o.cashback_amount,
      status: o.status,
      source: o.source,
      provider: o.provider_name,
      providerStatus: o.provider_status,
      providerSyncedAt: o.provider_synced_at,
      claimNote: o.claim_note,
      adminNote: o.admin_note,
      fraudScore: o.fraud_score,
      holdUntil: o.hold_until,
      purchaseTime: o.purchase_time,
      createdAt: o.created_at,
      proofImage: o.proof_image || null,
      campaignKey: o.campaign_key || null,
      step: timelineStatus[o.status] ?? 1,
      auto: o.source === 'import',
    })),
    subId,
    reconcileHint: `Sộp Pe: Sub ID = ${subId}. TikTok AccessTrade: utm_source = ${req.user.email}, utm_content = ${subId}.`,
    guide:
      getSetting('claim_guide', '') ||
      'Mua qua link hoàn tiền là đủ. Đơn tự vào khi admin import báo cáo Sộp Pe/AccessTrade.',
    holdDays: parseInt(getSetting('hold_days', '7'), 10),
    claimOptional: true,
  });
});

export default router;
