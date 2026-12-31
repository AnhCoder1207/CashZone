import { apiUrl } from '../lib/api';
const VID_KEY = 'cz_vid';
const FIRST_TOUCH_KEY = 'cz_first_touch';
const LAST_TOUCH_KEY = 'cz_last_touch';
const SESSION_KEY = 'cz_attr_session_v2';

function generateVisitorId() {
  return 'cz_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

export function getOrCreateVisitorId() {
  try {
    let vid = localStorage.getItem(VID_KEY);
    if (!vid) {
      vid = generateVisitorId();
      localStorage.setItem(VID_KEY, vid);
    }
    return vid;
  } catch {
    return generateVisitorId();
  }
}

export function classifyClientTouchpoint() {
  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = (params.get('utm_source') || params.get('c') || '').trim().toLowerCase();
    const utmMedium = (params.get('utm_medium') || '').trim().toLowerCase();
    const utmCampaign = (params.get('utm_campaign') || params.get('c') || '').trim().toLowerCase();
    const refCode = (params.get('ref') || '').trim();
    const gclid = params.get('gclid') || '';
    const fbclid = params.get('fbclid') || '';
    const ttclid = params.get('ttclid') || '';
    const referrer = document.referrer || '';
    const refLower = referrer.toLowerCase();
    const currentPath = window.location.pathname || '/';
    const currentHost = window.location.hostname.toLowerCase();

    let channel = 'direct';
    let source = utmSource || 'direct';

    if (
      gclid ||
      fbclid ||
      ttclid ||
      ['cpc', 'ppc', 'paid', 'ads', 'cpm'].includes(utmMedium) ||
      utmSource.includes('ads')
    ) {
      channel = 'paid_ads';
      source = utmSource || (fbclid ? 'facebook_ads' : ttclid ? 'tiktok_ads' : 'google_ads');
    } else if (refCode || utmSource === 'referral' || utmMedium === 'referral') {
      channel = 'referral';
      source = refCode ? `ref_${refCode}` : 'referral_link';
    } else if (currentPath.startsWith('/blog')) {
      channel = 'blog_seo';
      if (refLower.includes('google.')) source = 'google_seo_blog';
      else if (refLower.includes('bing.')) source = 'bing_seo_blog';
      else if (refLower.includes('coccoc.')) source = 'coccoc_seo_blog';
      else source = utmSource || 'blog_organic';
    } else if (
      refLower.includes('google.') ||
      refLower.includes('bing.') ||
      refLower.includes('coccoc.') ||
      refLower.includes('yahoo.') ||
      refLower.includes('duckduckgo.')
    ) {
      channel = 'organic_search';
      if (refLower.includes('google.')) source = 'google_search';
      else if (refLower.includes('coccoc.')) source = 'coccoc_search';
      else if (refLower.includes('bing.')) source = 'bing_search';
      else source = 'search_engine';
    } else if (
      (referrer && !refLower.includes(currentHost)) &&
      (refLower.includes('facebook.') ||
        refLower.includes('fb.') ||
        refLower.includes('tiktok.') ||
        refLower.includes('zalo.') ||
        refLower.includes('t.me') ||
        refLower.includes('telegram') ||
        refLower.includes('youtube.') ||
        refLower.includes('youtu.be') ||
        refLower.includes('threads.net'))
    ) {
      channel = 'social_community';
      if (refLower.includes('facebook.') || refLower.includes('fb.')) source = 'facebook';
      else if (refLower.includes('tiktok.')) source = 'tiktok';
      else if (refLower.includes('zalo.')) source = 'zalo';
      else if (refLower.includes('t.me') || refLower.includes('telegram')) source = 'telegram';
      else if (refLower.includes('youtube.') || refLower.includes('youtu.be')) source = 'youtube';
      else source = 'social';
    } else if (utmSource) {
      source = utmSource;
      channel = utmSource.includes('blog') ? 'blog_seo' : 'social_community';
    }

    return {
      channel,
      source,
      medium: utmMedium || channel,
      campaign: utmCampaign || null,
      landingPath: currentPath,
      referrerUrl: referrer ? referrer.slice(0, 300) : null,
      timestamp: new Date().toISOString(),
    };
  } catch {
    return {
      channel: 'direct',
      source: 'direct',
      medium: 'direct',
      campaign: null,
      landingPath: '/',
      referrerUrl: null,
      timestamp: new Date().toISOString(),
    };
  }
}

export function initAttributionTracking() {
  try {
    const visitorId = getOrCreateVisitorId();
    const touch = classifyClientTouchpoint();

    // Save First-Touch once (immutable for 90 days)
    const rawFirst = localStorage.getItem(FIRST_TOUCH_KEY);
    if (!rawFirst) {
      localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(touch));
    }

    // Update Last-Touch whenever external/UTM/blog touch happens or none exists
    const rawLast = localStorage.getItem(LAST_TOUCH_KEY);
    if (!rawLast || touch.channel !== 'direct' || touch.landingPath.startsWith('/blog')) {
      localStorage.setItem(LAST_TOUCH_KEY, JSON.stringify(touch));
    }

    if (touch.campaign) {
      localStorage.setItem('campaignCode', touch.campaign);
    } else if (touch.source && touch.source !== 'direct') {
      localStorage.setItem('campaignCode', touch.source);
    }

    // Deduplicate per browser session + channel + landing section
    const sessionSig = `${touch.channel}:${touch.source}:${touch.landingPath.startsWith('/blog') ? 'blog' : 'main'}`;
    if (sessionStorage.getItem(SESSION_KEY) === sessionSig) {
      return;
    }
    sessionStorage.setItem(SESSION_KEY, sessionSig);

    fetch(apiUrl('/api/public/track-traffic'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId,
        eventType: 'pageview',
        channel: touch.channel,
        source: touch.source,
        medium: touch.medium,
        campaign: touch.campaign,
        landingPath: touch.landingPath,
        referrerUrl: touch.referrerUrl,
      }),
    }).catch(() => {});
  } catch (err) {
    console.error('[attribution]', err);
  }
}

export function getAttributionPayload() {
  try {
    const visitorId = getOrCreateVisitorId();
    const firstTouch = JSON.parse(localStorage.getItem(FIRST_TOUCH_KEY) || 'null');
    const lastTouch = JSON.parse(localStorage.getItem(LAST_TOUCH_KEY) || 'null');
    return {
      visitorId,
      firstTouch,
      lastTouch,
    };
  } catch {
    return { visitorId: null, firstTouch: null, lastTouch: null };
  }
}
