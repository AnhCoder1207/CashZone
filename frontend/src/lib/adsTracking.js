export const GOOGLE_ADS_ID = '';
export const GOOGLE_ADS_SIGNUP_SEND_TO = '';
export const PLAY_STORE_PACKAGE_ID = 'com.yourdomain.cashback';
export const PLAY_STORE_BASE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE_ID}`;

const UTM_STORAGE_KEY = 'cz_ads_utm_params';

function getGtag() {
  if (typeof window === 'undefined') return () => {};
  window.dataLayer = window.dataLayer || [];
  return typeof window.gtag === 'function'
    ? window.gtag
    : function () {
        window.dataLayer.push(arguments);
      };
}

/**
 * Lưu lại UTM & gclid khi khách truy cập từ Google Ads / Social Ads vào web
 * để truyền sang Google Play Install Referrer khi bấm nút Cài trên CH Play.
 */
export function captureAdsAttributionParams() {
  try {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search || '');
    const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid'];
    const captured = {};
    let hasAny = false;
    for (const k of keys) {
      const val = sp.get(k);
      if (val) {
        captured[k] = val.slice(0, 120);
        hasAny = true;
      }
    }
    if (hasAny) {
      localStorage.setItem(UTM_STORAGE_KEY, JSON.stringify({ ...captured, ts: Date.now() }));
    }
  } catch {
    /* ignore */
  }
}

/**
 * Tạo link CH Play chính thức kèm Install Referrer để Google Play Console
 * thống kê chính xác nguồn chiến dịch đã mang khách về cài App.
 */
export function buildPlayStoreUrl(placement = 'web_cta') {
  try {
    if (typeof window === 'undefined') return PLAY_STORE_BASE_URL;
    const raw = localStorage.getItem(UTM_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : {};
    const refParams = new URLSearchParams();
    refParams.set('utm_source', saved.utm_source || 'cashzone_web');
    refParams.set('utm_medium', saved.utm_medium || 'cta');
    refParams.set('utm_campaign', saved.utm_campaign || placement);
    if (saved.utm_content) refParams.set('utm_content', saved.utm_content);
    if (saved.gclid) refParams.set('gclid', saved.gclid);
    return `${PLAY_STORE_BASE_URL}&referrer=${encodeURIComponent(refParams.toString())}`;
  } catch {
    return PLAY_STORE_BASE_URL;
  }
}

/**
 * Ghi nhận sự kiện bấm sang CH Play cho Google Ads & GTM (Micro-conversion cho Search/Demand Gen).
 */
export function trackPlayStoreClick(placement = 'unknown') {
  try {
    if (typeof window === 'undefined') return;
    const gtag = getGtag();
    gtag('event', 'play_store_click', {
      send_to: GOOGLE_ADS_ID,
      event_category: 'app_install',
      event_label: placement,
      placement,
    });
    window.dataLayer.push({
      event: 'play_store_click',
      placement,
    });
  } catch {
    /* ignore */
  }
}

/**
 * Ghi nhận lần đầu mở App Android Native (vn.cashzone.app) để đồng bộ phễu GTM / Google Ads.
 */
export function trackNativeAppFirstOpen() {
  try {
    if (typeof window === 'undefined') return;
    const ua = window.navigator?.userAgent || '';
    const isAndroidNative =
      /CashZoneAndroid/i.test(ua) ||
      Boolean(window.Capacitor?.isNativePlatform?.() && /Android/i.test(ua));
    if (!isAndroidNative) return;
    const key = 'cz_ads_app_first_open_fired';
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, String(Date.now()));

    const gtag = getGtag();
    gtag('event', 'app_first_open', {
      send_to: GOOGLE_ADS_ID,
      app_id: PLAY_STORE_PACKAGE_ID,
    });
    window.dataLayer.push({
      event: 'app_first_open',
      app_id: PLAY_STORE_PACKAGE_ID,
    });
  } catch {
    /* ignore */
  }
}

/**
 * Bắn sự kiện chuyển đổi Google Ads khi người dùng đăng ký tài khoản mới thành công.
 * Có chống trùng lặp theo userId/dedupKey để không bao giờ đếm 2 lần.
 */
export function trackGoogleAdsSignUp({ method = 'form', userId = null } = {}) {
  try {
    if (typeof window === 'undefined') return;

    const dedupKey = `cz_ads_signup_${userId || method}`;
    if (localStorage.getItem(dedupKey)) return;
    localStorage.setItem(dedupKey, String(Date.now()));

    const gtag = getGtag();

    gtag('event', 'conversion', {
      send_to: GOOGLE_ADS_SIGNUP_SEND_TO,
      value: 1.0,
      currency: 'VND',
      ...(userId ? { transaction_id: `signup_${userId}` } : {}),
    });

    window.dataLayer.push({
      event: 'sign_up_success',
      sign_up_method: method,
      ...(userId ? { user_id: userId } : {}),
    });
  } catch {
    /* ignore tracking error */
  }
}

/**
 * Kiểm tra xem user từ Google OAuth có phải vừa mới tạo tài khoản trong vòng 3 phút không.
 */
export function isRecentlyCreatedUser(user) {
  const raw = user?.createdAt || user?.created_at;
  if (!raw) return false;
  const iso = String(raw).includes('T') ? String(raw) : `${String(raw).replace(' ', 'T')}Z`;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 3 * 60 * 1000;
}
