// Đang mở từ màn hình chính (hoặc trong khung ứng dụng) hay trong trình duyệt thường.
const read = (store, key) => {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
};
const write = (store, key, value) => {
  try {
    store.setItem(key, value);
  } catch {
    /* trình duyệt chặn lưu trữ */
  }
};

export function isRunningInAppMode() {
  if (typeof window === 'undefined') return false;
  if (window.Capacitor?.isNativePlatform?.() || window.CashZoneNativeNotify) return true;
  if (/CashZoneAndroid|CashZoneIOS/i.test(navigator.userAgent || '')) return true;
  if (document.referrer?.startsWith('android-app://')) return true;
  if (window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches) return true;
  if (window.navigator.standalone === true) return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get('source') === 'pwa' || params.get('app') === '1' || ['ios_app_profile', 'pwa'].includes(params.get('utm_source'))) {
    write(sessionStorage, 'cz_app_mode_active', '1');
    return true;
  }
  return read(sessionStorage, 'cz_app_mode_active') === '1';
}

export function isAppInstalledSync() {
  if (typeof window === 'undefined') return false;
  if (isRunningInAppMode()) {
    write(localStorage, 'cz_app_installed', '1');
    return true;
  }
  return read(localStorage, 'cz_app_installed') === '1' || read(localStorage, 'pwa_bonus_claimed') === 'true';
}

export async function detectAppInstalled() {
  if (isAppInstalledSync()) return true;
  try {
    const related = await navigator.getInstalledRelatedApps?.();
    if (related?.length) {
      write(localStorage, 'cz_app_installed', '1');
      return true;
    }
  } catch {
    /* trình duyệt không hỗ trợ */
  }
  return false;
}
