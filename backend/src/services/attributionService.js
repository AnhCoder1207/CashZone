import crypto from 'node:crypto';
import { one, many, run } from '../db/schema.js';

export const CHANNEL_GROUPS = {
  PAID_ADS: 'paid_ads',
  BLOG_SEO: 'blog_seo',
  REFERRAL: 'referral',
  ORGANIC_SEARCH: 'organic_search',
  SOCIAL_COMMUNITY: 'social_community',
  DIRECT: 'direct',
};

export function hashIp(ip) {
  return crypto
    .createHash('sha256')
    .update(String(ip || '0.0.0.0'))
    .digest('hex')
    .slice(0, 16);
}

/**
 * Phân loại tự động 6 nhóm nguồn Traffic (Zero-Ambiguity Channel Grouping)
 */
export function classifyTrafficChannel({
  landingPath = '/',
  referrer = '',
  utmSource = '',
  utmMedium = '',
  utmCampaign = '',
  clickId = '',
  referralCode = '',
  campaignCode = '',
} = {}) {
  const pathStr = String(landingPath || '/').toLowerCase();
  const refStr = String(referrer || '').toLowerCase();
  const mediumStr = String(utmMedium || '').toLowerCase();
  const srcStr = String(utmSource || '').toLowerCase();
  const cidStr = String(clickId || '').trim();
  const refCodeStr = String(referralCode || '').trim();
  const cCode = String(campaignCode || '').toLowerCase();

  // 1. Quảng cáo trả phí (Paid Ads: fbclid, ttclid, gclid, utm_medium=cpc/ads/paid)
  if (
    cidStr ||
    ['cpc', 'ppc', 'ads', 'paid', 'paid_social', 'display', 'cpm'].includes(mediumStr) ||
    cCode.startsWith('ads_') ||
    cCode.startsWith('fb_ads') ||
    cCode.startsWith('tiktok_ads') ||
    cCode.startsWith('gg_ads')
  ) {
    return CHANNEL_GROUPS.PAID_ADS;
  }

  // 2. Blog SEO Traffic (Landing page bắt đầu bằng /blog)
  if (pathStr.startsWith('/blog')) {
    return CHANNEL_GROUPS.BLOG_SEO;
  }

  // 3. KOC & Referral (Có mã giới thiệu ?ref=...)
  if (refCodeStr || mediumStr === 'referral' || srcStr === 'referral' || cCode.startsWith('ref_')) {
    return CHANNEL_GROUPS.REFERRAL;
  }

  // 4. Google / Bing / Cốc Cốc Organic Search
  if (
    refStr.includes('google.') ||
    refStr.includes('bing.com') ||
    refStr.includes('coccoc.com') ||
    refStr.includes('yahoo.com') ||
    refStr.includes('duckduckgo.com') ||
    mediumStr === 'organic'
  ) {
    return CHANNEL_GROUPS.ORGANIC_SEARCH;
  }

  // 5. Social & Cộng đồng Săn Sale (Zalo, Telegram, Facebook tự nhiên, TikTok bio)
  if (
    refStr.includes('zalo.me') ||
    refStr.includes('t.me') ||
    refStr.includes('telegram.') ||
    refStr.includes('facebook.com') ||
    refStr.includes('fb.com') ||
    refStr.includes('tiktok.com') ||
    refStr.includes('threads.net') ||
    ['zalo', 'telegram', 'facebook', 'tiktok', 'social'].includes(srcStr)
  ) {
    return CHANNEL_GROUPS.SOCIAL_COMMUNITY;
  }

  // 6. Trực tiếp / Bookmark / PWA App
  return CHANNEL_GROUPS.DIRECT;
}

/**
 * Ghi nhận sự kiện truy cập vào bảng traffic_attribution_events (Chống F5 spam 30 phút)
 */
export async function recordTrafficEvent({
  visitorId,
  userId = null,
  campaignCode = null,
  utmSource = null,
  utmMedium = null,
  utmCampaign = null,
  utmContent = null,
  utmTerm = null,
  clickId = null,
  referralCode = null,
  referrer = null,
  landingPath = '/',
  ip = '',
  userAgent = '',
} = {}) {
  const vid = String(visitorId || '').trim().slice(0, 64) || `anon_${hashIp(ip)}`;
  const ipHash = hashIp(ip);
  const pathClean = String(landingPath || '/').trim().slice(0, 300) || '/';

  const channelGroup = classifyTrafficChannel({
    landingPath: pathClean,
    referrer,
    utmSource,
    utmMedium,
    utmCampaign,
    clickId,
    referralCode,
    campaignCode,
  });

  // Nếu là bài viết blog (/blog/:slug), tự động tìm post_id để đo lường bài viết sinh đơn
  let postId = null;
  const blogMatch = pathClean.match(/^\/blog\/([^/?#]+)/i);
  if (blogMatch && blogMatch[1]) {
    const slug = decodeURIComponent(blogMatch[1]).trim();
    const post = await one('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1', [slug]);
    if (post?.id) postId = post.id;
  }

  const dedup = await one(
    `SELECT id FROM traffic_attribution_events
     WHERE visitor_id = ? AND channel_group = ? AND landing_path = ?
       AND created_at >= datetime('now', '-30 minutes')
     LIMIT 1`,
    [vid, channelGroup, pathClean]
  );

  if (!dedup) {
    await run(
      `INSERT INTO traffic_attribution_events
       (visitor_id, user_id, channel_group, campaign_code, utm_source, utm_medium, utm_campaign,
        utm_content, utm_term, click_id, referrer, landing_path, post_id, ip_hash, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        vid,
        userId || null,
        channelGroup,
        campaignCode || utmCampaign || channelGroup,
        utmSource || null,
        utmMedium || null,
        utmCampaign || null,
        utmContent || null,
        utmTerm || null,
        clickId || null,
        referrer ? String(referrer).slice(0, 500) : null,
        pathClean,
        postId,
        ipHash,
        String(userAgent || '').slice(0, 300),
      ]
    );
  }

  return { visitorId: vid, channelGroup, postId };
}

/**
 * Gắn thông tin First-Touch & Last-Touch cho User ngay sau khi đăng ký thành công
 */
export async function bindUserAttribution(userId, payload = {}, clientIp = '') {
  if (!userId) return;
  try {
    const attr = payload.attribution || payload || {};
    const vid = String(attr.visitorId || payload.visitorId || '').trim().slice(0, 64) || null;
    const ipHash = hashIp(clientIp);

    // Tìm lịch sử chạm trong DB theo visitor_id hoặc ip_hash
    const firstEvent = await one(
      `SELECT * FROM traffic_attribution_events
       WHERE (visitor_id = ? OR ip_hash = ?)
       ORDER BY created_at ASC LIMIT 1`,
      [vid || 'NONE', ipHash]
    );

    const lastEvent = await one(
      `SELECT * FROM traffic_attribution_events
       WHERE (visitor_id = ? OR ip_hash = ?)
       ORDER BY created_at DESC LIMIT 1`,
      [vid || 'NONE', ipHash]
    );

    const ftChannel =
      attr.firstTouch?.channel ||
      firstEvent?.channel_group ||
      (payload.referralCode ? CHANNEL_GROUPS.REFERRAL : null) ||
      classifyTrafficChannel({
        landingPath: attr.firstTouch?.path || '/',
        referrer: attr.firstTouch?.referrer || '',
        utmSource: attr.firstTouch?.source || '',
        campaignCode: payload.campaignCode || '',
      });

    const ftSource =
      attr.firstTouch?.source ||
      firstEvent?.utm_source ||
      firstEvent?.referrer ||
      payload.campaignCode ||
      ftChannel;

    const ftCampaign =
      attr.firstTouch?.campaign ||
      firstEvent?.utm_campaign ||
      firstEvent?.campaign_code ||
      payload.campaignCode ||
      null;

    const ftPath =
      attr.firstTouch?.path ||
      firstEvent?.landing_path ||
      '/';

    const ltChannel =
      attr.lastTouch?.channel ||
      lastEvent?.channel_group ||
      ftChannel;

    const ltSource =
      attr.lastTouch?.source ||
      lastEvent?.utm_source ||
      ftSource;

    const ltCampaign =
      attr.lastTouch?.campaign ||
      lastEvent?.utm_campaign ||
      ftCampaign;

    const ltPath =
      attr.lastTouch?.path ||
      lastEvent?.landing_path ||
      ftPath;

    const effectiveCampaignCode =
      payload.campaignCode || ftCampaign || ftChannel || 'direct';

    await run(
      `UPDATE users SET
         campaign_code = COALESCE(campaign_code, ?),
         visitor_id = COALESCE(visitor_id, ?),
         first_touch_channel = COALESCE(first_touch_channel, ?),
         first_touch_source = COALESCE(first_touch_source, ?),
         first_touch_campaign = COALESCE(first_touch_campaign, ?),
         first_touch_path = COALESCE(first_touch_path, ?),
         first_touch_at = COALESCE(first_touch_at, datetime('now')),
         last_touch_channel = COALESCE(last_touch_channel, ?),
         last_touch_source = COALESCE(last_touch_source, ?),
         last_touch_campaign = COALESCE(last_touch_campaign, ?),
         last_touch_path = COALESCE(last_touch_path, ?)
       WHERE id = ?`,
      [
        String(effectiveCampaignCode).slice(0, 80),
        vid,
        ftChannel,
        String(ftSource || '').slice(0, 150),
        ftCampaign ? String(ftCampaign).slice(0, 120) : null,
        String(ftPath || '/').slice(0, 250),
        ltChannel,
        String(ltSource || '').slice(0, 150),
        ltCampaign ? String(ltCampaign).slice(0, 120) : null,
        String(ltPath || '/').slice(0, 250),
        userId,
      ]
    );

    if (vid) {
      await run(
        `UPDATE traffic_attribution_events SET user_id = ? WHERE visitor_id = ? AND user_id IS NULL`,
        [userId, vid]
      );
    }
  } catch (err) {
    console.warn('[attribution] bindUserAttribution warning:', err.message);
  }
}

/**
 * Báo cáo tổng hợp Omnichannel Attribution & Funnel cho Admin Dashboard
 */
export async function getOmnichannelAttributionReport({ days = 30 } = {}) {
  const numDays = Math.min(365, Math.max(1, parseInt(days, 10) || 30));
  const sinceExpr = `datetime('now', '-${numDays} days')`;

  // 1. Funnel tổng thể
  const totalTrafficRow = await one(
    `SELECT COUNT(*) as visits, COUNT(DISTINCT visitor_id) as uniqueVisitors
     FROM traffic_attribution_events WHERE created_at >= ${sinceExpr}`
  );
  const legacyClicksRow = await one(
    `SELECT COUNT(*) as clicks FROM campaign_clicks WHERE created_at >= ${sinceExpr}`
  );
  const blogViewsRow = await one(
    `SELECT COUNT(*) as views FROM blog_views WHERE created_at >= ${sinceExpr}`
  );
  const linksCreatedRow = await one(
    `SELECT COUNT(*) as links, COUNT(DISTINCT user_id) as activeLinkUsers
     FROM cashback_links WHERE created_at >= ${sinceExpr}`
  );
  const signupsRow = await one(
    `SELECT COUNT(*) as signups FROM users WHERE created_at >= ${sinceExpr}`
  );
  const ordersRow = await one(
    `SELECT COUNT(*) as totalOrders,
            COALESCE(SUM(order_amount), 0) as gmv,
            COALESCE(SUM(total_commission), 0) as totalCommission,
            COALESCE(SUM(cashback_amount), 0) as totalCashback
     FROM orders
     WHERE status IN ('pending', 'held', 'paid', 'completed')
       AND created_at >= ${sinceExpr}`
  );

  // 2. Bóc tách theo 6 kênh nguồn (Channel Breakdown)
  const channelLabels = {
    paid_ads: '🔵 Quảng Cáo Trả Phí (Paid Ads)',
    blog_seo: '🟡 Blog SEO Traffic',
    organic_search: '🟢 Google Search Tự Nhiên',
    referral: '🟠 KOC & Giới Thiệu Bạn Bè',
    social_community: '🟣 Cộng Đồng Zalo / Telegram / FB',
    direct: '⚪ Truy Cập Trực Tiếp & PWA',
  };

  const rawChannels = await many(
    `SELECT
       channel_group,
       COUNT(*) as clicks,
       COUNT(DISTINCT visitor_id) as unique_visitors
     FROM traffic_attribution_events
     WHERE created_at >= ${sinceExpr}
     GROUP BY channel_group`
  );

  const userSignupsByChannel = await many(
    `SELECT
       COALESCE(
         first_touch_channel,
         CASE
           WHEN referred_by IS NOT NULL THEN 'referral'
           WHEN campaign_code LIKE 'blog%' THEN 'blog_seo'
           WHEN campaign_code IS NOT NULL AND campaign_code != '' THEN 'paid_ads'
           ELSE 'direct'
         END
       ) as channel_group,
       COUNT(DISTINCT u.id) as signups,
       COUNT(DISTINCT o.id) as orders,
       COALESCE(SUM(CASE WHEN o.status IN ('pending','held','paid','completed') THEN o.cashback_amount ELSE 0 END), 0) as cashback,
       COALESCE(SUM(CASE WHEN o.status IN ('pending','held','paid','completed') THEN o.total_commission ELSE 0 END), 0) as commission
     FROM users u
     LEFT JOIN orders o ON o.user_id = u.id AND o.status != 'rejected'
     WHERE u.created_at >= ${sinceExpr}
     GROUP BY 1`
  );

  const channelMap = {};
  for (const key of Object.keys(channelLabels)) {
    channelMap[key] = {
      channel: key,
      label: channelLabels[key],
      clicks: 0,
      uniqueVisitors: 0,
      signups: 0,
      orders: 0,
      cashback: 0,
      commission: 0,
      conversionRate: 0,
    };
  }

  for (const rc of rawChannels) {
    const k = channelMap[rc.channel_group] ? rc.channel_group : 'direct';
    channelMap[k].clicks += Number(rc.clicks || 0);
    channelMap[k].uniqueVisitors += Number(rc.unique_visitors || 0);
  }

  for (const us of userSignupsByChannel) {
    const k = channelMap[us.channel_group] ? us.channel_group : 'direct';
    channelMap[k].signups += Number(us.signups || 0);
    channelMap[k].orders += Number(us.orders || 0);
    channelMap[k].cashback += Math.round(Number(us.cashback || 0));
    channelMap[k].commission += Math.round(Number(us.commission || 0));
  }

  for (const k of Object.keys(channelMap)) {
    const c = channelMap[k];
    const base = Math.max(c.uniqueVisitors, c.clicks, c.signups);
    c.conversionRate = base > 0 ? Number(((c.signups / base) * 100).toFixed(1)) : 0;
  }

  // 3. Top 15 Bài Viết Blog SEO "Hái Ra Tiền" (Views + Affiliate Clicks + Signups)
  const topBlogPosts = await many(
    `SELECT
       bp.id,
       bp.slug,
       bp.title,
       bp.category,
       bp.views,
       (SELECT COUNT(*) FROM blog_affiliate_clicks bac WHERE bac.post_id = bp.id OR bac.slug = bp.slug) as affClicks,
       (SELECT COUNT(*) FROM blog_comments bc WHERE bc.post_id = bp.id AND bc.status = 'approved') as commentsCount,
       (SELECT COUNT(DISTINCT tae.user_id) FROM traffic_attribution_events tae WHERE tae.post_id = bp.id AND tae.user_id IS NOT NULL) as attributedUsers
     FROM blog_posts bp
     WHERE bp.published = 1
     ORDER BY affClicks DESC, bp.views DESC
     LIMIT 15`
  );

  const totalVisits =
    Number(totalTrafficRow?.visits || 0) + Number(legacyClicksRow?.clicks || 0);

  return {
    periodDays: numDays,
    funnel: {
      totalVisits,
      blogViews: Number(blogViewsRow?.views || 0),
      linksCreated: Number(linksCreatedRow?.links || 0),
      signups: Number(signupsRow?.signups || 0),
      orders: Number(ordersRow?.totalOrders || 0),
      gmv: Math.round(Number(ordersRow?.gmv || 0)),
      commission: Math.round(Number(ordersRow?.totalCommission || 0)),
      cashback: Math.round(Number(ordersRow?.totalCashback || 0)),
    },
    channels: Object.values(channelMap),
    topBlogPosts,
  };
}
