import { Router } from 'express';
import { one, many, run, withTransaction, sqlNow, sqlNowMinusDays, getSetting } from '../db/schema.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import {
  requestWithdraw,
  creditOrderCashback,
  recordPendingOrder,
  releaseHeldOrders,
  processWithdrawRequest,
  cancelWithdrawByUser,
  withdrawCancelUntil,
  withdrawalCancellation,
} from '../services/wallet.js';
import { notifyWithdraw, sendTelegram } from '../services/telegram.js';
import { sendEmailOtp, verifyEmailOtp } from '../services/emailOtp.js';
import { getBankBin } from '../services/vietqr.js';

import { calculateUserRank } from '../services/rank.js';

const router = Router();

function maybeRelease() {
  releaseHeldOrders().catch(() => {});
}

export function classifyOrderPlatformAndProvider(o) {
  const rawPlatform = String(o.platform || '').trim().toLowerCase();
  const rawSource = String(o.source || '').trim().toLowerCase();
  const rawProvider = String(o.provider_name || o.provider || '').trim().toLowerCase();
  const rawProduct = String(o.product_name || o.productName || '').toLowerCase();

  let platform = rawPlatform || 'shopee';
  if (
    platform === 'tiktok' ||
    platform === 'tiktokshop' ||
    rawProvider === 'riohub' ||
    rawSource.includes('riohub') ||
    rawSource.includes('tiktok')
  ) {
    platform = 'tiktok';
  } else if (
    platform === 'shopee' ||
    rawProvider === 'camlink' ||
    rawProvider === 'shopee_direct' ||
    rawProvider === 'addlivetag' ||
    rawSource.includes('camlink') ||
    rawSource.includes('shopee')
  ) {
    platform = 'shopee';
  } else if (platform === 'dienmayxanh' || platform === 'dmx' || rawProduct.includes('điện máy xanh') || rawProduct.includes('dienmayxanh')) {
    platform = 'dienmayxanh';
  } else if (platform === 'thegioididong' || platform === 'tgdd' || rawProduct.includes('thế giới di động') || rawProduct.includes('thegioididong')) {
    platform = 'thegioididong';
  } else if (platform === 'fptshop' || rawProduct.includes('fpt shop') || rawProduct.includes('fptshop')) {
    platform = 'fptshop';
  } else if (platform === 'cellphones' || rawProduct.includes('cellphones')) {
    platform = 'cellphones';
  } else if (platform === 'highlands' || rawProduct.includes('highlands')) {
    platform = 'highlands';
  } else if (platform === 'thecoffeehouse' || rawProduct.includes('coffee house')) {
    platform = 'thecoffeehouse';
  } else if (platform === 'klook' || rawProduct.includes('klook')) {
    platform = 'klook';
  } else if (platform === 'lazada' || rawProduct.includes('lazada')) {
    platform = 'lazada';
  } else if (platform === 'agoda' || rawProduct.includes('agoda')) {
    platform = 'agoda';
  } else if (platform === 'vexere' || rawProduct.includes('vexere') || rawProduct.includes('vé xe')) {
    platform = 'vexere';
  } else if (platform === 'traveloka' || rawProduct.includes('traveloka')) {
    platform = 'traveloka';
  } else if (platform === 'tiki' || rawProduct.includes('tiki')) {
    platform = 'tiki';
  }

  const platformGroup =
    platform === 'shopee' ? 'shopee' : platform === 'tiktok' ? 'tiktok' : 'partner';

  const platformLabels = {
    shopee: 'Sộp Pe',
    tiktok: 'Tóp Tóp Sốp',
    dienmayxanh: 'Điện Máy Xanh',
    thegioididong: 'Thế Giới Di Động',
    fptshop: 'FPT Shop',
    lazada: 'Là Zá Đà',
    tiki: 'Tiki',
    agoda: 'Agoda',
    vexere: 'VeXeRe',
    traveloka: 'Traveloka',
    klook: 'Klook',
    highlands: 'Highlands Coffee',
    thecoffeehouse: 'The Coffee House',
    cellphones: 'CellphoneS',
  };
  const platformLabel = platformLabels[platform] || 'Đối Tác Liên Kết';

  let providerLabel = 'Tự động đối soát';
  if (rawProvider === 'riohub' || rawSource.includes('riohub')) {
    providerLabel = 'TikTok RioHub Official';
  } else if (rawProvider === 'shopee_direct' || rawProvider === 'camlink' || rawSource.includes('camlink') || rawSource.includes('shopee_direct')) {
    providerLabel = 'Sộp Pe Cookie';
  } else if (rawProvider === 'shopee_direct' || rawSource.includes('shopee_direct')) {
    providerLabel = 'Sộp Pe Direct Portal';
  } else if (rawProvider === 'addlivetag' || rawSource.includes('addlivetag')) {
    providerLabel = 'Sộp Pe AddLiveTag';
  } else if (rawProvider === 'accesstrade' || rawSource.includes('accesstrade')) {
    providerLabel = platform === 'tiktok' ? 'TikTok AccessTrade' : `${platformLabel} AccessTrade`;
  } else if (rawSource === 'claim' || rawSource === 'manual_claim') {
    providerLabel = 'Gửi mã đơn (Claim)';
  } else if (rawSource.includes('csv') || rawSource.includes('import')) {
    providerLabel = 'Đối soát báo cáo CSV';
  } else if (platform === 'tiktok') {
    providerLabel = 'TikTok Affiliate';
  } else if (platform === 'shopee') {
    providerLabel = 'Sộp Pe Affiliate';
  }

  return {
    platform,
    platformGroup,
    platformLabel,
    providerLabel,
  };
}

router.get('/summary', requireAuth, async (req, res) => {
  try {
    maybeRelease();
    const u = await one('SELECT * FROM users WHERE id = ?', [req.user.id]);
    const orderStats = await one(
      `SELECT
         COUNT(*) as totalOrders,
         COALESCE(SUM(CASE WHEN platform = 'tiktok' OR provider_name = 'riohub' THEN 1 ELSE 0 END),0) as tiktokOrders,
         COALESCE(SUM(CASE WHEN (platform IS NULL OR platform = 'shopee') AND COALESCE(provider_name, '') != 'riohub' THEN 1 ELSE 0 END),0) as shopeeOrders,
         COALESCE(SUM(CASE WHEN status IN ('pending','completed','pending_review') THEN cashback_amount ELSE 0 END),0) as pendingCashback,
         COALESCE(SUM(CASE WHEN status = 'held' THEN cashback_amount ELSE 0 END),0) as heldCashback,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN cashback_amount ELSE 0 END),0) as paidCashback
       FROM orders WHERE user_id = ?`,
      [u.id]
    );
    const refCount = await one(
      'SELECT COUNT(*) as c FROM users WHERE referred_by = ?',
      [u.id]
    );
    const referralEarn = await one(
      `SELECT COALESCE(SUM(amount),0) as total FROM wallet_transactions
       WHERE user_id = ? AND type IN ('referral_f1','referral_f2') AND status = 'completed'`,
      [u.id]
    );

    res.json({
      balance: u.balance,
      pendingBalance: u.pending_balance,
      heldBalance: u.held_balance || 0,
      totalOrders: Number(orderStats?.totalOrders || 0),
      shopeeOrders: Number(orderStats?.shopeeOrders || 0),
      tiktokOrders: Number(orderStats?.tiktokOrders || 0),
      paidCashback: Number(orderStats?.paidCashback || 0),
      heldCashback: Number(orderStats?.heldCashback || 0),
      referralCount: Number(refCount?.c || 0),
      referralEarn: Number(referralEarn?.total || 0),
      referralCode: u.referral_code,
      holdDays: parseInt(getSetting('hold_days', '7'), 10),
      rankInfo: calculateUserRank(u),
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.get('/transactions', requireAuth, async (req, res) => {
  const rows = await many(
    `SELECT * FROM wallet_transactions WHERE user_id = ?
     ORDER BY created_at DESC LIMIT 100`,
    [req.user.id]
  );
  res.json({
    transactions: rows.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      balanceAfter: t.balance_after,
      status: t.status,
      description: t.description,
      createdAt: t.created_at,
    })),
  });
});

router.get('/orders', requireAuth, async (req, res) => {
  const { resolveOrderProductMedia } = await import('../services/blogProductMatcher.js');
  const rows = await many(
    `SELECT o.*, l.product_image as link_product_image, l.original_url as link_original_url, l.affiliate_url as link_affiliate_url
     FROM orders o
     LEFT JOIN cashback_links l ON l.id = o.link_id
     WHERE o.user_id = ?
       AND COALESCE(o.source, '') NOT IN ('demo', 'demo_marketing', 'seed')
       AND COALESCE(o.order_id, '') NOT LIKE 'DEMO%'
     ORDER BY COALESCE(o.purchase_time, o.created_at) DESC, o.id DESC LIMIT 200`,
    [req.user.id]
  );

  const emptyBucket = () => ({
    count: 0,
    tracking: 0,
    waiting: 0,
    held: 0,
    paid: 0,
    issue: 0,
    cashbackTotal: 0,
    paidCashback: 0,
    heldCashback: 0,
    waitingCashback: 0,
  });
  const platformStats = {
    all: emptyBucket(),
    shopee: emptyBucket(),
    tiktok: emptyBucket(),
    partner: emptyBucket(),
  };

  const matchedLinkIds = new Set();
  const recentOrderNames = new Set();

  const realOrders = rows.map((o) => {
    if (o.link_id) matchedLinkIds.add(Number(o.link_id));
    if (o.product_name) {
      recentOrderNames.add(String(o.product_name).trim().toLowerCase().slice(0, 48));
    }
    const meta = classifyOrderPlatformAndProvider(o);
    const media = resolveOrderProductMedia(o);
    const cb = Number(o.cashback_amount || 0);
    const st = o.status;
    const isWaiting = ['pending_review', 'pending', 'completed'].includes(st);
    const isHeld = st === 'held';
    const isPaid = st === 'paid' || st === 'approved';
    const isIssue = st === 'rejected' || st === 'cancelled';

    for (const key of ['all', meta.platformGroup]) {
      const b = platformStats[key];
      if (!b) continue;
      b.count++;
      if (!isIssue) b.cashbackTotal += cb;
      if (isWaiting) {
        b.waiting++;
        b.waitingCashback += cb;
      } else if (isHeld) {
        b.held++;
        b.heldCashback += cb;
      } else if (isPaid) {
        b.paid++;
        b.paidCashback += cb;
      } else if (isIssue) {
        b.issue++;
      }
    }

    let cleanProductName = String(o.product_name || '').replace(/Shopee/gi, 'Sộp Pe');
    const claimMatch = cleanProductName.match(/^Báo thiếu\s+#([A-Za-z0-9_-]+)/i);
    if (claimMatch) {
      cleanProductName = `Đơn khai báo hoàn tiền #${claimMatch[1].toUpperCase()}`;
    }

    return {
      id: o.id,
      orderId: o.order_id,
      platform: meta.platform,
      platformGroup: meta.platformGroup,
      platformLabel: meta.platformLabel,
      providerLabel: 'Tích lũy tự động',
      productName: cleanProductName,
      productImage: media.productImage,
      productUrl: media.productUrl,
      orderAmount: o.order_amount,
      cashbackAmount: o.cashback_amount,
      status: o.status,
      isVirtualTracking: false,
      providerStatus: o.provider_status,
      providerSyncedAt: o.provider_synced_at,
      claimNote: o.claim_note,
      adminNote: o.admin_note,
      holdUntil: o.hold_until,
      purchaseTime: o.purchase_time,
      completeTime: o.complete_time,
      createdAt: o.created_at,
    };
  });

  // Pre-Order / Click-to-Order Tracking: Hiển thị các link sản phẩm hợp lệ user vừa tạo trong 14 ngày gần đây
  // ở trạng thái "Đang chờ sàn ghi nhận đơn" (đã lọc trùng & bỏ link lỗi scrape, không cộng vào số dư hay doanh thu Admin)
  const linkRows = await many(
    `SELECT id, platform, original_url, affiliate_url, short_code, item_id, product_name, product_image, product_price, estimated_cashback, created_at
     FROM cashback_links
     WHERE user_id = ?
       AND created_at >= ${sqlNowMinusDays(14)}
     ORDER BY created_at DESC, id DESC
     LIMIT 60`,
    [req.user.id]
  );

  const trackingOrders = [];
  const seenTrackingKeys = new Set();
  const JUNK_NAME_RE = /^(đăng nhập|login|shopee|sộp pe|tiktok|tóp tóp|lazada|là zá đà|sản phẩm|highlands coffee voucher)/i;

  for (const lk of linkRows) {
    if (matchedLinkIds.has(Number(lk.id))) continue;
    const rawTitle = String(lk.product_name || '').trim().replace(/Shopee/gi, 'Sộp Pe');
    const estCb = Math.round(Number(lk.estimated_cashback || 0));

    // Bỏ qua các link không lấy được thông tin sản phẩm thật (ví dụ dính trang Đăng nhập hoặc không có ảnh & không có tiền hoàn)
    if (!rawTitle || rawTitle.length < 10 || JUNK_NAME_RE.test(rawTitle)) continue;
    if (!lk.product_image && estCb <= 0) continue;

    const normName = rawTitle.toLowerCase().slice(0, 48);
    if (recentOrderNames.has(normName)) continue;

    // Chống trùng lặp khi user dán cùng 1 sản phẩm nhiều lần
    const dedupeKey = lk.item_id
      ? `${lk.platform || 'sp'}_${lk.item_id}`
      : `${lk.platform || 'sp'}_${normName}`;
    if (seenTrackingKeys.has(dedupeKey)) continue;
    seenTrackingKeys.add(dedupeKey);

    const meta = classifyOrderPlatformAndProvider({
      platform: lk.platform || 'shopee',
      source: 'link_tracking',
    });
    const codePrefix =
      meta.platformGroup === 'shopee'
        ? 'SHP'
        : meta.platformGroup === 'tiktok'
        ? 'TTS'
        : 'CZ';
    const rawCode = String(lk.short_code || lk.id).replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    for (const key of ['all', meta.platformGroup]) {
      const b = platformStats[key];
      if (!b) continue;
      b.count++;
      b.tracking++;
    }

    trackingOrders.push({
      id: `trk_${lk.id}`,
      linkId: lk.id,
      orderId: `${codePrefix}${rawCode}`,
      platform: meta.platform,
      platformGroup: meta.platformGroup,
      platformLabel: meta.platformLabel,
      providerLabel: 'Đang theo dõi từ link',
      productName: rawTitle,
      productImage: lk.product_image || null,
      productUrl: lk.affiliate_url || lk.original_url || null,
      orderAmount: Number(lk.product_price || 0),
      cashbackAmount: estCb,
      status: 'tracking',
      isVirtualTracking: true,
      providerStatus: 'awaiting_platform',
      providerSyncedAt: null,
      claimNote: null,
      adminNote: null,
      holdUntil: null,
      purchaseTime: lk.created_at,
      completeTime: null,
      createdAt: lk.created_at,
    });
  }

  const orders = [...realOrders, ...trackingOrders].sort((a, b) => {
    const ta = new Date(a.purchaseTime || a.createdAt || 0).getTime() || 0;
    const tb = new Date(b.purchaseTime || b.createdAt || 0).getTime() || 0;
    return tb - ta;
  });

  res.json({
    orders,
    platformStats,
  });
});

router.post('/lookup-bank-account', requireAuth, async (req, res) => {
  try {
    const { bin, bankName, accountNumber } = req.body || {};
    if (!accountNumber || accountNumber.trim().length < 5) {
      return res.status(400).json({ error: 'Số tài khoản không hợp lệ' });
    }
    const targetBin = bin || getBankBin(bankName);
    if (!targetBin) {
      return res.status(400).json({ error: 'Chưa chọn ngân hàng hợp lệ' });
    }

    // Tự động gọi API tra cứu Napas 247 VietQR (https://api.vietqr.io/v2/lookup)
    const fetchRes = await fetch('https://api.vietqr.io/v2/lookup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-client-id': 'cashzone-app',
        'x-api-key': 'cashzone-lookup-key'
      },
      body: JSON.stringify({
        bin: String(targetBin),
        accountNumber: String(accountNumber).trim()
      }),
      signal: AbortSignal.timeout(3000) // Timeout 3 giây chống nghẽn
    }).catch(() => null);

    if (fetchRes && fetchRes.ok) {
      const data = await fetchRes.json().catch(() => null);
      if (data && data.code === '00' && data.data && data.data.accountName) {
        return res.json({
          success: true,
          accountName: String(data.data.accountName).toUpperCase(),
          bin: targetBin
        });
      }
    }

    // Nếu VietQR không tìm thấy hoặc API không phản hồi -> Trả về thông báo để người dùng tự nhập thủ công
    return res.json({
      success: false,
      accountName: null,
      message: 'Không tìm thấy tên tự động. Vui lòng tự nhập tên chủ tài khoản thủ công.'
    });
  } catch (e) {
    console.error('[lookup-bank-account]', e.message);
    res.json({ success: false, accountName: null, message: 'Lỗi kết nối tra cứu.' });
  }
});

router.post('/withdraw/send-otp', requireAuth, async (req, res) => {
  try {
    const { amount } = req.body || {};
    const withdrawOtpEnabled = (getSetting('email_verify_withdraw_enabled', '1') !== '0');
    if (!withdrawOtpEnabled) {
      return res.json({ success: true, skipped: true, message: 'Xác minh OTP rút tiền đang được tắt bởi Admin' });
    }
    const r = await sendEmailOtp(req.user.email, req.user.name, 'withdraw', amount);
    res.json(r);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/withdraw', requireAuth, async (req, res) => {
  try {
    const { amount, method, otp } = req.body;
    const withdrawOtpEnabled = (getSetting('email_verify_withdraw_enabled', '1') !== '0');
    if (withdrawOtpEnabled) {
      if (!otp) {
        return res.status(400).json({ error: 'Vui lòng nhập mã OTP để xác thực rút tiền.' });
      }
      await verifyEmailOtp(req.user.email, otp, 'withdraw');
    }
    const amt = Number(amount);
    if (!Number.isSafeInteger(amt) || amt <= 0) {
      return res.status(400).json({ error: 'Số tiền không hợp lệ' });
    }
    if (!['bank', 'momo'].includes(method)) {
      return res.status(400).json({ error: 'Phương thức: bank hoặc momo' });
    }

    const paymentInfo = {
      bankName: String(req.body.bankName || req.user.bank_name || '').trim(),
      bankAccount: String(
        req.body.bankAccount || req.user.bank_account || ''
      ).replace(/[\s-]+/g, ''),
      bankHolder: String(
        req.body.bankHolder || req.user.bank_holder || ''
      ).trim(),
      momoPhone: String(
        req.body.momoPhone || req.user.momo_phone || req.user.phone || ''
      ).replace(/[\s-]+/g, ''),
    };

    if (
      method === 'bank' &&
      (
        !/^[A-Za-z0-9]{3,35}$/.test(paymentInfo.bankAccount) ||
        !paymentInfo.bankHolder ||
        paymentInfo.bankHolder.length > 100 ||
        !paymentInfo.bankName ||
        paymentInfo.bankName.length > 80 ||
        /[\u0000-\u001f\u007f]/.test(
          `${paymentInfo.bankName}${paymentInfo.bankHolder}`
        )
      )
    ) {
      return res.status(400).json({ error: 'Thông tin ngân hàng không hợp lệ' });
    }

    // Anti-fraud: 1 Số tài khoản ngân hàng chỉ được rút tiền cho 1 tài khoản CashZone duy nhất
    if (method === 'bank' && paymentInfo.bankAccount) {
      const duplicateBank = await one(
        `SELECT id, email FROM users WHERE bank_account = ? AND bank_name = ? AND id != ? AND status != 'banned'`,
        [paymentInfo.bankAccount, paymentInfo.bankName, req.user.id]
      );
      if (duplicateBank) {
        return res.status(400).json({
          error: 'Số tài khoản ngân hàng này đã được liên kết với một tài khoản khác. Mỗi số tài khoản ngân hàng chỉ được sử dụng cho 1 tài khoản duy nhất!'
        });
      }
    }

    if (
      method === 'momo' &&
      !/^(?:\+84|0)\d{9,10}$/.test(paymentInfo.momoPhone)
    ) {
      return res.status(400).json({ error: 'Số MoMo không hợp lệ' });
    }

    // Anti-fraud: 1 Số ví MoMo chỉ được rút tiền cho 1 tài khoản CashZone duy nhất
    if (method === 'momo' && paymentInfo.momoPhone) {
      const duplicateMomo = await one(
        `SELECT id, email FROM users WHERE (momo_phone = ? OR phone = ?) AND id != ? AND status != 'banned'`,
        [paymentInfo.momoPhone, paymentInfo.momoPhone, req.user.id]
      );
      if (duplicateMomo) {
        return res.status(400).json({
          error: 'Số ví MoMo này đã được liên kết với một tài khoản khác. Mỗi số ví MoMo chỉ được sử dụng cho 1 tài khoản duy nhất!'
        });
      }
    }

    const autoEnabled = await getSetting('auto_payout_enabled');
    const autoLimit = parseInt((await getSetting('auto_payout_limit')) || '0', 10);
    let payoutMode =
      req.body.payoutMode === 'auto' &&
      method === 'bank' &&
      autoEnabled === '1' &&
      amt <= autoLimit
        ? 'auto'
        : 'manual';
    const idempotencyKey =
      req.headers['x-idempotency-key'] || req.body.idempotencyKey || null;

    const id = await requestWithdraw(
      req.user.id,
      amt,
      method,
      paymentInfo,
      payoutMode,
      idempotencyKey
    );

    if (
      method === 'bank' &&
      payoutMode === 'auto' &&
      paymentInfo.bankName &&
      paymentInfo.bankAccount
    ) {
      try {
        const bankCode = paymentInfo.bankName ? getBankBin(paymentInfo.bankName) : '';
        if (bankCode) {
          let memo = (await getSetting('payout_memo_template')) || 'CashZone CT {id}';
          memo = memo.replace('{id}', id);
          const { createPayout } = await import('../services/payos.js');
          const autoFee = parseInt((await getSetting('auto_payout_fee')) || '4200', 10);
          const transferAmount = amt - (Number.isFinite(autoFee) ? autoFee : 4200);
          if (transferAmount > 0) {
            await run(
              `UPDATE withdraw_requests SET external_payout_ref = ? WHERE id = ?`,
              ['WD' + id, id]
            );
            await createPayout({
              accountNumber: paymentInfo.bankAccount,
              bankCode,
              amount: transferAmount,
              accountName: paymentInfo.bankHolder,
              description: memo,
              reference: 'WD' + id,
            });
            await processWithdrawRequest(id, 'paid', `Auto Payout PayOS (WD${id})`);
          } else {
            await processWithdrawRequest(id, 'pending', 'Số tiền sau phí <= 0, chuyển duyệt tay');
          }
        } else {
          await processWithdrawRequest(id, 'pending', 'Không tìm thấy BIN ngân hàng, chuyển duyệt tay');
        }
      } catch (err) {
        console.error('Auto Payout Failed for WD', id, err.message);
        await run(
          `UPDATE withdraw_requests SET admin_note = ? WHERE id = ? AND status = 'processing_payout'`,
          [`[CẢNH BÁO KIỂM TRA PAYOS WD${id}] Lỗi Auto Payout: ${String(err.message || '').slice(0, 200)}`, id]
        );
      }
    }

    try {
      await notifyWithdraw({
        id,
        userName: req.user.name,
        userId: req.user.id,
        amount: amt,
        method,
        payoutMode,
        cancelUntil: withdrawCancelUntil(
          await one('SELECT * FROM withdraw_requests WHERE id = ?', [id])
        ),
        ...paymentInfo,
      });
    } catch (errTg) {
      console.error('[wallet] notifyWithdraw error:', errTg.message);
    }
    
    res.json({ success: true, withdrawId: id });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/store/redeem', requireAuth, async (req, res) => {
  try {
    const { itemId } = req.body;
    const item = await one('SELECT * FROM store_items WHERE id = ? AND active = 1', [itemId]);
    if (!item) throw new Error('Vật phẩm không tồn tại hoặc đã ngừng bán');
    
    // Yêu cầu rút tiền nội bộ với method = 'store', bank_name ghi nhận tên vật phẩm
    const withdrawId = await requestWithdraw(req.user.id, item.price, 'store', {
      bankName: `Store: ${item.name}`
    });
    
    // Gửi notif cho admin (tuỳ chọn)
    notifyWithdraw({
      userName: req.user.name,
      userId: req.user.id,
      amount: item.price,
      method: 'store',
      bankName: item.name
    }).catch(() => {});
    
    res.json({ success: true, message: `Bạn đã đổi thành công ${item.name}`, withdrawId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/withdrawals', requireAuth, async (req, res) => {
  const rows = await many(
    `SELECT * FROM withdraw_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json({
    withdrawals: rows.map((w) => ({
      id: w.id,
      amount: w.amount,
      fee: Number(w.fee || 0),
      method: w.method,
      payoutMode: w.payout_mode || 'manual',
      bankName: w.bank_name || '',
      bankAccount: w.bank_account || '',
      bankHolder: w.bank_holder || '',
      momoPhone: w.momo_phone || '',
      status: w.status,
      adminNote: w.admin_note || '',
      createdAt: w.created_at,
      processedAt: w.processed_at,
      ...withdrawalCancellation(w),
    })),
  });
});

/** Khách tự hủy lệnh rút đang chờ, trong thời hạn Admin đặt. */
router.post('/withdrawals/:id/cancel', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new Error('Mã lệnh rút không hợp lệ');
    const result = await cancelWithdrawByUser(id, req.user.id);
    sendTelegram(
      `⛔ <b>KHÔNG CHUYỂN LỆNH RÚT #${result.id}</b>\nKhách vừa tự hủy, ${result.amount.toLocaleString('vi-VN')}đ đã về lại ví của khách.`,
      { parse_mode: 'HTML' }
    ).catch(() => {});
    res.json({ success: true, ...result });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/referrals', requireAuth, async (req, res) => {
  const f1 = await many(
    `SELECT id, name, email, created_at,
      (SELECT COUNT(*) FROM users u2 WHERE u2.referred_by = users.id) as f2Count
     FROM users WHERE referred_by = ? ORDER BY created_at DESC`,
    [req.user.id]
  );

  res.json({
    referralCode: req.user.referral_code,
    f1: f1.map((u) => ({
      id: u.id,
      name: u.name,
      email: String(u.email || '').replace(/(.{2}).+(@.+)/, '$1***$2'),
      f2Count: u.f2Count || u.f2count || 0,
      joinedAt: u.created_at,
    })),
  });
});

function isDemoModeOn() {
  return (
    process.env.NODE_ENV !== 'production' &&
    getSetting('demo_mode_enabled', '0') === '1'
  );
}

/** Chỉ khi Admin bật demo_mode_enabled=1 */
router.post('/demo-order', requireAuth, async (req, res) => {
  if (!isDemoModeOn()) {
    return res.status(403).json({
      error: 'Chế độ demo đang tắt. Admin → Cấu hình → demo_mode_enabled=1',
    });
  }
  try {
    const requestedAmount = Number(req.body.orderAmount);
    const amount =
      Number.isFinite(requestedAmount) && requestedAmount > 0
        ? Math.min(requestedAmount, 10_000_000)
        : 250000;
    const requestedCommission = Number(req.body.commission);
    const commission =
      Number.isFinite(requestedCommission) && requestedCommission > 0
        ? Math.min(requestedCommission, amount)
        : Math.round(amount * 0.14);
    const share = parseFloat(
      getSetting('cashback_share_ratio', process.env.CASHBACK_SHARE_RATIO || '0.70')
    );
    const cashback = Math.round(commission * share);

    const order = await recordPendingOrder({
      userId: req.user.id,
      linkId: req.body.linkId || null,
      orderId: `DEMO${Date.now()}`,
      conversionId: `CONV${Date.now()}`,
      productName: req.body.productName || 'Đơn demo Sộp Pe',
      productImage: req.body.productImage || null,
      orderAmount: amount,
      totalCommission: commission,
      cashbackAmount: cashback,
      purchaseTime: new Date().toISOString(),
      source: 'demo',
    });

    res.json({ success: true, order, cashback, demoMode: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Chỉ demo_mode + đơn source=demo của chính user */
router.post('/orders/:id/complete', requireAuth, async (req, res) => {
  try {
    if (!isDemoModeOn()) {
      return res.status(403).json({
        error:
          'Chế độ demo tắt. Đơn thật: admin import báo cáo Affiliate — không cần xác nhận.',
      });
    }
    const order = await one('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn' });
    if (order.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Không có quyền' });
    }
    if (order.source !== 'demo') {
      return res.status(403).json({
        error: 'Chỉ đơn demo mới tự xác nhận. Đơn thật do import Aff.',
      });
    }
    if (order.status === 'paid') {
      return res.status(400).json({ error: 'Đơn đã được thanh toán' });
    }
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'Đơn đã hủy' });
    }
    if (!['pending', 'completed'].includes(order.status)) {
      return res.status(400).json({
        error: `Không thể hoàn tất đơn ở trạng thái ${order.status}`,
      });
    }

    const completed = await run(
      `UPDATE orders SET status = 'completed', complete_time = ${sqlNow()}, updated_at = ${sqlNow()}
       WHERE id = ? AND status = ?`,
      [order.id, order.status]
    );
    if (completed.changes !== 1) {
      return res.status(409).json({ error: 'Đơn vừa được xử lý bởi yêu cầu khác' });
    }

    await creditOrderCashback(order.id);
    const updated = await one('SELECT * FROM orders WHERE id = ?', [order.id]);
    const user = await one(
      'SELECT balance, pending_balance FROM users WHERE id = ?',
      [order.user_id]
    );
    res.json({
      success: true,
      order: {
        id: updated.id,
        status: updated.status,
        cashbackAmount: updated.cashback_amount,
      },
      balance: user.balance,
      pendingBalance: user.pending_balance,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

router.post(
  '/admin/withdrawals/:id/process',
  requirePermission('withdraw.process'),
  async (req, res) => {
  try {
    const { status, note } = req.body;
    const request = await processWithdrawRequest(req.params.id, status, note);
    res.json({ success: true, status: request.status });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
  }
);

export default router;
