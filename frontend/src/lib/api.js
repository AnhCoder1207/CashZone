import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

// Local dev: VITE_API_URL rỗng → /api (proxy Vite)
// Production: bắt buộc API Render (fallback nếu quên set env trên Vercel)
const envUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = (envUrl === '/' || envUrl === '/cashzone') ? '' : envUrl;
const API = `${API_BASE}/api`;

/** '/api/...' → URL đầy đủ tới backend (khi frontend và backend khác tên miền) */
export const apiUrl = (path) => `${API_BASE}${path}`;

const COOKIE_MAX_AGE_SEC = 365 * 24 * 60 * 60; // 365 days

function readCookieToken() {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const match =
    document.cookie.match(/(?:^|;\s*)token=([^;]+)/) ||
    document.cookie.match(/(?:^|;\s*)cz_token=([^;]+)/);
  if (!match || !match[1]) return null;
  const raw = match[1].trim();
  if (!raw || raw === 'null' || raw === 'undefined') return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function writeClientCookies(token) {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(token);
  const expires = new Date(Date.now() + COOKIE_MAX_AGE_SEC * 1000).toUTCString();
  const attrs = `path=/; max-age=${COOKIE_MAX_AGE_SEC}; expires=${expires}; SameSite=Lax`;
  document.cookie = `token=${encoded}; ${attrs}`;
  document.cookie = `cz_token=${encoded}; ${attrs}`;
}

export function getToken() {
  let resolved = null;
  let fromLocal = false;
  try {
    const t1 = localStorage.getItem('token');
    const t2 = localStorage.getItem('cz_token');
    const t3 = localStorage.getItem('cz_auth_token_backup');
    const candidate = t1 || t2 || t3;
    if (candidate && candidate !== 'null' && candidate !== 'undefined') {
      resolved = candidate;
      fromLocal = Boolean(t1 && t2 && t3);
    }
  } catch {}

  if (!resolved) {
    try {
      const s = sessionStorage.getItem('token');
      if (s && s !== 'null' && s !== 'undefined') {
        resolved = s;
      }
    } catch {}
  }

  const cookieTok = readCookieToken();
  if (!resolved && cookieTok) {
    resolved = cookieTok;
  }

  if (resolved) {
    if (!fromLocal) {
      try {
        localStorage.setItem('token', resolved);
        localStorage.setItem('cz_token', resolved);
        localStorage.setItem('cz_auth_token_backup', resolved);
      } catch {}
    }
    if (!cookieTok) {
      writeClientCookies(resolved);
    }
  }

  return resolved;
}

export function setToken(token) {
  if (!token || token === 'null' || token === 'undefined') {
    clearToken();
    return;
  }
  try {
    localStorage.setItem('token', token);
    localStorage.setItem('cz_token', token);
    localStorage.setItem('cz_auth_token_backup', token);
  } catch {}
  try {
    sessionStorage.setItem('token', token);
  } catch {}
  writeClientCookies(token);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cz-auth-token-changed', { detail: { token } }));
  }
}

export function clearToken() {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('cz_token');
    localStorage.removeItem('cz_auth_token_backup');
  } catch {}
  try {
    sessionStorage.removeItem('token');
  } catch {}
  if (typeof document !== 'undefined') {
    const expired = 'path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax';
    document.cookie = `token=; ${expired}`;
    document.cookie = `cz_token=; ${expired}`;
  }
}

export function getDeviceId() {
  try {
    const hwId =
      typeof window !== 'undefined' && typeof window.CashZoneNativeNotify?.getHardwareDeviceId === 'function'
        ? String(window.CashZoneNativeNotify.getHardwareDeviceId() || '').trim()
        : '';
    if (hwId && hwId.length >= 10) {
      localStorage.setItem('cz_device_id', hwId);
      return hwId;
    }
    let id = localStorage.getItem('cz_device_id');
    if (!id) {
      const screenInfo = `${window.screen?.width || 0}x${window.screen?.height || 0}x${window.screen?.colorDepth || 24}`;
      const navInfo = `${navigator.language || 'vi'}_${navigator.hardwareConcurrency || 2}`;
      const randomStr = Math.random().toString(36).substring(2, 10);
      const baseSeed = btoa(`${screenInfo}_${navInfo}`).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
      id = `cz_${baseSeed}_${randomStr}_${Date.now().toString(36)}`;
      localStorage.setItem('cz_device_id', id);
    }
    return id;
  } catch {
    return 'cz_dev_fallback';
  }
}

function isClientAppMode() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return true;
    const ua = navigator.userAgent || '';
    if (/CashZoneAndroid|CashZoneIOS/i.test(ua)) return true;
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (window.navigator?.standalone === true) return true;
    if (sessionStorage.getItem('cz_app_mode_active') === '1') return true;
  } catch {}
  return false;
}

export { api as apiFetch };
export async function api(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'x-device-id': getDeviceId(),
    'x-app-mode': isClientAppMode() ? '1' : '0',
    ...(options.headers || {}),
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const url = `${API}${path}`;
  let res;
  try {
    res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (e) {
    const hint =
      'Không kết nối được máy chủ. Thử: (1) F5 sau 30s nếu API Render đang sleep, (2) tắt chặn quảng cáo, (3) kiểm tra mạng. API: ' +
      (API_BASE || '(local /api)');
    const err = new Error(hint);
    err.isNetworkError = true;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Lỗi ${res.status}`);
    err.status = res.status;
    err.code = data.code || null;
    err.retryable = Boolean(data.retryable);
    if (res.status === 401) {
      err.isAuthError = true;
    } else if (res.status === 403) {
      err.isForbidden = true;
    } else if (res.status >= 500) {
      err.isServerError = true;
    }
    throw err;
  }
  const methodUpper = String(options.method || 'GET').toUpperCase();
  if (
    methodUpper === 'POST' &&
    typeof window !== 'undefined' &&
    (/\/(gamification|wallet|claims)\//.test(path) || path.includes('/test-phone-push'))
  ) {
    setTimeout(() => {
      try {
        window.dispatchEvent(new Event('notifications-sync'));
      } catch {}
    }, 80);
  }
  return data;
}

/** Debug — xem API base đang dùng */
export function getApiBase() {
  return API_BASE || '(relative /api)';
}

export const authApi = {
  login: (email, password) =>
    api('/auth/login', { method: 'POST', body: { email, password } }),
  captcha: () => api('/auth/captcha'),
  referrer: (q) => api('/auth/referrer?q=' + encodeURIComponent(q)),
  register: (payload) =>
    api('/auth/register', { method: 'POST', body: payload }),
  registerPhone: (payload) =>
    api('/auth/register-phone', { method: 'POST', body: payload }),
  emailVerificationStatus: (verificationToken) =>
    api('/auth/email-verification/status', {
      method: 'POST',
      body: { verificationToken },
    }),
  resendEmailVerification: (verificationToken) =>
    api('/auth/email-verification/resend', {
      method: 'POST',
      body: { verificationToken },
    }),
  verifyEmail: (verificationToken, code) =>
    api('/auth/email-verification/verify', {
      method: 'POST',
      body: { verificationToken, code },
    }),
  forgotPassword: (email) =>
    api('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (payload) =>
    api('/auth/reset-password', { method: 'POST', body: payload }),
  me: () => api('/auth/me'),
  onboarding: (payload) =>
    api('/auth/onboarding', { method: 'POST', body: payload }),
  setReferral: (referralCode) =>
    api('/auth/set-referral', { method: 'POST', body: { referralCode } }),
  updateProfile: (payload) =>
    api('/auth/profile', { method: 'PUT', body: payload }),
  uploadAvatar: async (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const token = getToken();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`${API}/auth/profile/avatar`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'x-device-id': getDeviceId(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      clearTimeout(timer);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Lỗi tải ảnh (${res.status})`);
      return data;
    } catch (err) {
      clearTimeout(timer);
      if (err.name === 'AbortError') {
        throw new Error('Quá thời gian tải ảnh lên (20s). Vui lòng thử lại hoặc chọn ảnh nhẹ hơn.');
      }
      throw err;
    }
  },
};

export const linksApi = {
  preview: (data) =>
    api('/links/preview', {
      method: 'POST',
      body: typeof data === 'string' ? { url: data } : { url: data?.url || data?.originalUrl, ...data },
    }),
  convert: (data) =>
    api('/links/convert', {
      method: 'POST',
      body: typeof data === 'string' ? { url: data } : { url: data?.url || data?.originalUrl, ...data },
    }),
  mine: () => api('/links/mine'),
};

export const walletApi = {
  summary: () => api('/wallet/summary'),
  transactions: () => api('/wallet/transactions'),
  orders: () => api('/wallet/orders'),
  sendWithdrawOtp: (payload) =>
    api('/wallet/withdraw/send-otp', { method: 'POST', body: payload }),
  withdraw: (payload) =>
    api('/wallet/withdraw', { method: 'POST', body: payload }),
  storeRedeem: (itemId) =>
    api('/wallet/store/redeem', { method: 'POST', body: { itemId } }),
  withdrawals: () => api('/wallet/withdrawals'),
  cancelWithdraw: (id) =>
    api(`/wallet/withdrawals/${id}/cancel`, { method: 'POST' }),
  referrals: () => api('/wallet/referrals'),
  demoOrder: (payload) =>
    api('/wallet/demo-order', { method: 'POST', body: payload || {} }),
  completeOrder: (id) =>
    api(`/wallet/orders/${id}/complete`, { method: 'POST' }),
};

export const claimsApi = {
  create: (payload) => api('/claims', { method: 'POST', body: payload }),
  mine: () => api('/claims/mine'),
};

export const adminApi = {
  stats: (range, chartRange, startDate, endDate) => {
    let q = [];
    if (range) q.push(`range=${encodeURIComponent(range)}`);
    if (chartRange) q.push(`chartRange=${encodeURIComponent(chartRange)}`);
    if (startDate) q.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) q.push(`endDate=${encodeURIComponent(endDate)}`);
    return api('/admin/stats' + (q.length ? '?' + q.join('&') : ''));
  },
  settings: () => api('/admin/settings'),
  updateSettings: (payload) =>
    api('/admin/settings', { method: 'PUT', body: payload }),
  orders: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    }
    return api('/admin/orders?' + qs.toString());
  },
  approveOrder: (id, note) =>
    api(`/admin/orders/${id}/approve`, { method: 'POST', body: { note } }),
  rejectOrder: (id, note) =>
    api(`/admin/orders/${id}/reject`, { method: 'POST', body: { note } }),
  clawbackOrder: (id, reason) =>
    api(`/admin/orders/${id}/clawback`, { method: 'POST', body: { reason } }),
  releaseOrder: (id) =>
    api(`/admin/orders/${id}/release`, { method: 'POST' }),
  setOrderHold: (id, payload) =>
    api(`/admin/orders/${id}/set-hold`, { method: 'POST', body: payload }),
  releaseDue: () => api('/admin/hold/release-due', { method: 'POST' }),
  withdrawals: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    }
    return api('/admin/withdrawals?' + qs.toString());
  },
  // Giữ lệnh trước khi chuyển tiền: từ đây khách không tự hủy được nữa
  lockWithdraw: (id) => api(`/admin/withdrawals/${id}/lock`, { method: 'POST' }),
  processWithdraw: (id, status, note, method) =>
    api(`/admin/withdrawals/${id}/process`, {
      method: 'POST',
      body: { status, note, method },
    }),
  importOrders: (payload) =>
    api('/admin/import-orders', { method: 'POST', body: payload }),
  importPreview: (csv, platform = 'shopee') =>
    api('/admin/import-preview', { method: 'POST', body: { csv, platform } }),
  shopeeSyncStatus: () => api('/admin/shopee-sync'),
  runShopeeSync: (payload = {}) =>
    api('/admin/shopee-sync/run', { method: 'POST', body: payload }),
  runRioHubSync: (payload = {}) =>
    api('/admin/reconcile/riohub-sync', { method: 'POST', body: payload }),
  aiCopilot: (message, history = []) =>
    api('/admin/ai-copilot', { method: 'POST', body: { message, history } }),
  shopeeDirectStatus: () => api('/admin/shopee-direct/status'),
  shopeeDirectSync: (payload = {}) =>
    api('/admin/reconcile/shopee-direct-sync', { method: 'POST', body: payload }),
  updateShopeeCookie: (cookie) =>
    api('/extension/shopee-cookie/sync', { method: 'POST', body: { cookie } }),
  clicks: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    }
    return api('/admin/clicks?' + qs.toString());
  },
  users: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    }
    return api('/admin/users?' + qs.toString());
  },
  userDetail: (id) => api(`/admin/users/${id}/detail`),
  updateUser: (id, payload) => api(`/admin/users/${id}`, { method: 'PUT', body: payload }),
  uploadUserAvatar: async (id, file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    const token = getToken();
    const res = await fetch(`${API}/admin/users/${id}/avatar`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload thất bại');
    return data;
  },
  adjustUserBalance: (id, payload) => api(`/admin/users/${id}/balance`, { method: 'POST', body: payload }),
  userTransactions: (id) => api(`/admin/users/${id}/transactions`),
  banUser: (id, status) =>
    api(`/admin/users/${id}/ban`, { method: 'POST', body: { status } }),
  anonymizeUser: (id) =>
    api(`/admin/users/${id}/anonymize`, { method: 'POST' }),
  setUserRole: (id, role) =>
    api(`/admin/users/${id}/role`, { method: 'POST', body: { role } }),
  testTelegram: () => api('/admin/telegram/test', { method: 'POST' }),
  commsStatus: () => api('/admin/comms/status'),
  testEmail: (to) =>
    api('/admin/email/test', { method: 'POST', body: { to } }),
  marketingCampaigns: () => api('/admin/marketing/campaigns'),
  createCampaign: (payload) =>
    api('/admin/marketing/campaigns', { method: 'POST', body: payload }),
  sendCampaign: (id, testEmail = null) =>
    api(`/admin/marketing/campaigns/${id}/send`, {
      method: 'POST',
      body: testEmail ? { testEmail } : {},
    }),
  shopeeVipBlast: (payload = {}) =>
    api('/admin/marketing/shopee-vip-blast', { method: 'POST', body: payload }),
  referrals: () => api('/admin/referrals'),
  referralTree: () => api('/admin/referrals/tree'),
  approveReferral: (id) => api(`/admin/referrals/${id}/approve`, { method: 'POST' }),
  rejectReferral: (id, note) => api(`/admin/referrals/${id}/reject`, { method: 'POST', body: { admin_note: note } }),
  staff: () => api('/admin/staff'),
  assignStaffRole: (identifier, role) =>
    api('/admin/staff/assign', { method: 'POST', body: { identifier, role } }),
  setUserRole: (id, role) =>
    api(`/admin/users/${id}/role`, { method: 'POST', body: { role } }),
  rbac: () => api('/admin/rbac'),
  opsChecklist: () => api('/admin/ops/checklist'),
  gamificationOverview: () => api('/admin/gamification/overview'),
  syncReferralCampaign: (payload) =>
    api('/admin/referral-campaign/sync', { method: 'POST', body: payload }),
  approveMission: (id) =>
    api('/admin/approve-mission', { method: 'POST', body: { id } }),
  rejectMission: (id, reason = '') =>
    api('/admin/reject-mission', { method: 'POST', body: { id, reason } }),
  updateGamificationRewards: (payload) =>
    api('/admin/gamification/rewards', { method: 'POST', body: payload }),
  saveMission: (payload) =>
    api('/admin/gamification/missions', { method: 'POST', body: payload }),
  getGiftcodes: () => api('/admin/gamification/giftcodes'),
  addGiftcode: (payload) => api('/admin/gamification/giftcodes', { method: 'POST', body: payload }),
  deleteGiftcode: (id) => api(`/admin/gamification/giftcodes/${id}`, { method: 'DELETE' }),
  getBanners: () => api('/admin/banners'),
  addBanner: (payload) => api('/admin/banners', { method: 'POST', body: payload }),
  deleteBanner: (id) => api(`/admin/banners/${id}`, { method: 'DELETE' }),
  getStoreItems: () => api('/admin/store-items'),
  addStoreItem: (payload) => api('/admin/store-items', { method: 'POST', body: payload }),
  deleteStoreItem: (id) => api(`/admin/store-items/${id}`, { method: 'DELETE' }),
  sendBroadcast: (payload) => api('/admin/broadcast', { method: 'POST', body: payload }),
  getAuditLogs: (page = 1) => api(`/admin/audit-logs?page=${page}`),
  reconcileCsv: (csvText) => api('/admin/reconcile/csv', { method: 'POST', body: { csvText } }),
  autoblogStatus: () => api('/admin/autoblog/status'),
  autoblogSync: (payload = {}) => api('/admin/autoblog/sync', { method: 'POST', body: payload }),
  autoblogEnqueue: (payload = {}) => api('/admin/autoblog/enqueue', { method: 'POST', body: payload }),
  autoblogAddKeys: (payload = {}) => api('/admin/autoblog/keys', { method: 'POST', body: payload }),
  autoblogQueue: (limit = 20) => api(`/admin/autoblog/queue?limit=${limit}`),
  autoblogRetryQueue: (id) => api(`/admin/autoblog/queue/${id}/retry`, { method: 'POST' }),
  autoblogDeleteQueue: (id) => api(`/admin/autoblog/queue/${id}`, { method: 'DELETE' }),
  autoblogGetSettings: () => api('/admin/autoblog/settings'),
  autoblogUpdateSettings: (payload) => api('/admin/autoblog/settings', { method: 'POST', body: payload }),
  autoblogGoogleTrends: () => api('/admin/autoblog/google-trends'),
  smartBlogGenerate: (payload) => api('/admin/blog/smart-generate', { method: 'POST', body: payload }),
  getBotMemory: () => api('/admin/ai/memory'),
  teachBotMemory: (payload) => api('/admin/ai/memory', { method: 'POST', body: payload }),
  deleteBotMemoryRule: (ruleId) => api(`/admin/ai/memory/${encodeURIComponent(ruleId)}`, { method: 'DELETE' }),
  githubBackupStatus: () => api('/admin/system/github-backup-status'),
  runGithubBackup: () => api('/admin/system/github-backup', { method: 'POST' }),
  trafficAttribution: (range = '30d') =>
    api(`/admin/analytics/traffic-attribution?range=${encodeURIComponent(range)}`),
  ledgerAudit: () => api('/admin/reconcile/ledger-audit'),
};

export const otpApi = {
  send: (phone, purpose = 'register') =>
    api('/auth/otp/send', { method: 'POST', body: { phone, purpose } }),
  verify: (phone, code, purpose = 'register') =>
    api('/auth/otp/verify', {
      method: 'POST',
      body: { phone, code, purpose },
    }),
};

export const blogApi = {
  list: (params) => {
    if (typeof params === 'string') {
      return api(`/blog?category=${encodeURIComponent(params)}`);
    }
    const qs = new URLSearchParams();
    if (params && typeof params === 'object') {
      if (params.category) qs.append('category', params.category);
      if (params.sort) qs.append('sort', params.sort);
      if (params.q) qs.append('q', params.q);
      if (params.page) qs.append('page', params.page);
      if (params.limit) qs.append('limit', params.limit);
    }
    const query = qs.toString();
    return api(query ? `/blog?${query}` : '/blog');
  },
  categories: () => api('/blog/categories'),
  get: (slug) => api(`/blog/${slug}`),
  comments: (slug) => api(`/blog/${encodeURIComponent(slug)}/comments`),
  postComment: (slug, payload) =>
    api(`/blog/${encodeURIComponent(slug)}/comments`, { method: 'POST', body: payload }),
  likeComment: (slug, commentId) =>
    api(`/blog/${encodeURIComponent(slug)}/comments/${commentId}/like`, { method: 'POST' }),
  adminAll: () => api('/blog/admin/all'),
  adminList: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.append('page', params.page);
    if (params.limit) qs.append('limit', params.limit);
    if (params.q) qs.append('q', params.q);
    if (params.category) qs.append('category', params.category);
    if (params.status) qs.append('status', params.status);
    if (params.sort) qs.append('sort', params.sort);
    const q = qs.toString();
    return api(q ? `/blog/admin/all?${q}` : '/blog/admin/all');
  },
  approve: (id) => api(`/blog/admin/${id}/approve`, { method: 'POST' }),
  bulkApprove: (ids) => api('/blog/admin/bulk-approve', { method: 'POST', body: { ids } }),
  bulkUnpublish: (ids) => api('/blog/admin/bulk-unpublish', { method: 'POST', body: { ids } }),
  bulkDelete: (ids) => api('/blog/admin/bulk-delete', { method: 'POST', body: { ids } }),
  refreshCover: (id, variantIndex = 1) =>
    api(`/blog/admin/${id}/refresh-cover`, { method: 'POST', body: { variantIndex } }),
  create: (payload) => api('/blog/admin', { method: 'POST', body: payload }),
  update: (id, payload) =>
    api(`/blog/admin/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => api(`/blog/admin/${id}`, { method: 'DELETE' }),
  trackClick: (payload) =>
    api('/blog/track-click', { method: 'POST', body: payload }),
  analytics: (params) => {
    const qs = new URLSearchParams();
    if (params && typeof params === 'object') {
      if (params.range) qs.append('range', params.range);
      if (params.startDate) qs.append('startDate', params.startDate);
      if (params.endDate) qs.append('endDate', params.endDate);
    }
    const q = qs.toString();
    return api(q ? `/blog/admin/analytics?${q}` : '/blog/admin/analytics');
  },
};

export const notifApi = {
  list: () => api('/notifications'),
  read: (id) => api(`/notifications/${id}/read`, { method: 'POST' }),
  readAll: () => api('/notifications/read-all', { method: 'POST' }),
  vapidPublicKey: () => api('/notifications/vapid-public-key'),
  subscribeWebPush: (subscription, sendTest = false) =>
    api('/notifications/web-push-subscribe', {
      method: 'POST',
      body: { subscription, sendTest },
    }),
  testPhonePush: (payload = {}) =>
    api('/notifications/test-phone-push', {
      method: 'POST',
      body: payload,
    }),
  appBackgrounded: (force = false) =>
    api('/notifications/app-backgrounded', {
      method: 'POST',
      body: { force },
      keepalive: true,
    }),
  registerPushToken: (token, platform = 'fcm', deviceName = '') =>
    api('/notifications/push-token', {
      method: 'POST',
      body: { token, platform, deviceName },
    }),
};

export const gamificationApi = {
  missions: () => api('/gamification/missions'),
  checkin: () => api('/gamification/checkin', { method: 'POST' }),
  claimMission: (id) => api(`/gamification/missions/${id}/claim`, { method: 'POST' }),
  redeemGiftcode: (code) => api('/gamification/giftcodes/redeem', { method: 'POST', body: { code } }),
  claimPwaInstall: () => api('/gamification/claim-pwa-install', { method: 'POST' }),
  betaTesterStatus: () => api('/gamification/beta-tester/status'),
  betaTesterRegister: (gmail) =>
    api('/gamification/beta-tester/register', {
      method: 'POST',
      body: { gmail, deviceId: getDeviceId() },
    }),
  betaTesterCheckin: () =>
    api('/gamification/beta-tester/checkin', {
      method: 'POST',
      body: { deviceId: getDeviceId() },
    }),
  adminBetaTesters: () => api('/gamification/admin/beta-testers'),
  adminApproveBetaEmail: (id) =>
    api(`/gamification/admin/beta-testers/${id}/approve-email`, { method: 'POST' }),
  adminBulkApproveBetaEmail: () =>
    api('/gamification/admin/beta-testers/bulk-approve-email', { method: 'POST' }),
  adminProcessBetaReward: (id, action, note = '') =>
    api(`/gamification/admin/beta-testers/${id}/process-reward`, {
      method: 'POST',
      body: { action, note },
    }),
  adminBetaCampaignOverview: () =>
    api('/gamification/admin/beta-testers/campaign-overview'),
  adminBetaCampaignSettings: (payload) =>
    api('/gamification/admin/beta-testers/campaign-settings', {
      method: 'POST',
      body: payload,
    }),
  adminBetaSendTestInvite: (gmail) =>
    api('/gamification/admin/beta-testers/send-test-invite', {
      method: 'POST',
      body: { gmail },
    }),
  adminBetaSendBatchInvites: (payload = {}) =>
    api('/gamification/admin/beta-testers/send-batch-invites', {
      method: 'POST',
      body: payload,
    }),
  adminBetaBatchStatus: () =>
    api('/gamification/admin/beta-testers/batch-status'),
};

export const publicApi = {
  config: () => api('/public/config'),
  stats: () => api('/public/stats'),
  banners: () => api('/public/banners'),
  storeItems: () => api('/public/store-items'),
  leaderboard: (limit = 10) =>
    api(`/public/leaderboard?limit=${encodeURIComponent(limit)}`),
  previewLink: (url) => api('/public/preview-link', { method: 'POST', body: { url } }),
};

export const vouchersApi = {
  list: () => api('/vouchers'),
  campaigns: () => api('/vouchers/campaigns'),
  adminAll: () => api('/vouchers/admin/all'),
  feedStatus: () => api('/vouchers/admin/feed-status'),
  syncFeed: () => api('/vouchers/admin/sync', { method: 'POST' }),
  create: (payload) =>
    api('/vouchers/admin', { method: 'POST', body: payload }),
  update: (id, payload) =>
    api(`/vouchers/admin/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => api(`/vouchers/admin/${id}`, { method: 'DELETE' }),
};

export const dealsApi = {
  list: (platform = 'shopee') => api(`/deals?platform=${platform}`),
};

export const aiAssistantApi = {
  chat: (message, history = []) =>
    api('/ai-assistant/chat', { method: 'POST', body: { message, history } }),
};

function resolveOAuthServerOrigin() {
  if (typeof window === 'undefined') return 'https://cashzone.vn';
  const envBase = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (envBase && envBase.startsWith('http')) return envBase;
  const host = window.location.hostname || '';
  if (Capacitor.isNativePlatform() && (host === 'localhost' || host === '127.0.0.1')) {
    return 'https://cashzone.vn';
  }
  return window.location.origin.startsWith('http')
    ? window.location.origin
    : 'https://cashzone.vn';
}

export function googleAuthStartUrl(ref) {
  const base = resolveOAuthServerOrigin();
  const q = ref ? `?ref=${encodeURIComponent(ref)}` : '';
  return `${base}/api/auth/google/start${q}`;
}

let inFlightOAuthCheck = null;

export async function checkPendingOAuthSession() {
  if (typeof window === 'undefined') return false;
  if (inFlightOAuthCheck) return inFlightOAuthCheck;

  inFlightOAuthCheck = (async () => {
    try {
      const sid = localStorage.getItem('cz_pending_oauth_sid');
      const ts = Number(localStorage.getItem('cz_pending_oauth_ts') || 0);
      if (!sid) return false;
      if (Date.now() - ts > 10 * 60 * 1000) {
        localStorage.removeItem('cz_pending_oauth_sid');
        localStorage.removeItem('cz_pending_oauth_ts');
        return false;
      }
      const apiOrigin = resolveOAuthServerOrigin();
      const res = await fetch(
        `${apiOrigin}/api/auth/google/check-session?session_id=${encodeURIComponent(sid)}&_t=${Date.now()}`,
        { cache: 'no-store', credentials: 'include' }
      );
      const d = await res.json().catch(() => null);
      if (d?.success && d?.token) {
        localStorage.removeItem('cz_pending_oauth_sid');
        localStorage.removeItem('cz_pending_oauth_ts');
        if (d.user && typeof d.user === 'object') {
          try {
            localStorage.setItem('cz_user_cache', JSON.stringify(d.user));
          } catch {}
        }
        setToken(d.token);
        try {
          if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('Browser')) {
            await Browser.close().catch(() => {});
          }
        } catch {}
        return true;
      }
    } catch {}
    return false;
  })();

  try {
    return await inFlightOAuthCheck;
  } finally {
    inFlightOAuthCheck = null;
  }
}

export async function startSmartGoogleAuth({ e, refCode = '', pollTimerRef, onError, onSuccess, onCancel }) {
  if (typeof window === 'undefined') return;
  const isNative = Capacitor.isNativePlatform();
  const ua = window.navigator?.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.navigator?.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.location.search.includes('utm_source=ios_app_profile') ||
    window.location.search.includes('utm_source=pwa');

  const hasIosNativeAuthBridge = Boolean(window.webkit?.messageHandlers?.cashzoneAuth);

  // Nếu đang ở trình duyệt web thông thường (Safari, Chrome, Cốc Cốc...) -> Chuyển hướng trực tiếp ngay trên tab hiện tại để dùng luôn tài khoản Google đang có sẵn
  if (!isNative && !isStandalone && !hasIosNativeAuthBridge) {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    window.location.href = googleAuthStartUrl(refCode);
    return;
  }

  if (e && typeof e.preventDefault === 'function') {
    e.preventDefault();
  }

  try {
    const prefix = hasIosNativeAuthBridge ? 'asweb_' : isNative ? 'app_' : 'clip_';
    const sessionId = prefix + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    localStorage.setItem('cz_pending_oauth_sid', sessionId);
    localStorage.setItem('cz_pending_oauth_ts', String(Date.now()));

    const apiOrigin = resolveOAuthServerOrigin();

    // Bắt đầu polling đồng bộ phiên đăng nhập tự động
    if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
    let pollCount = 0;
    const timer = setInterval(async () => {
      pollCount++;
      if (pollCount > 360) {
        clearInterval(timer);
        if (typeof onCancel === 'function') onCancel();
        return;
      }
      const ok = await checkPendingOAuthSession();
      if (ok) {
        clearInterval(timer);
        if (typeof onSuccess === 'function') onSuccess();
      }
    }, 600);
    if (pollTimerRef) pollTimerRef.current = timer;

    // TRƯỜNG HỢP 1: iOS Native App (.IPA) có ASWebAuthenticationSession Bridge
    if (hasIosNativeAuthBridge) {
      window.__onCashZoneNativeAuth = (callbackUrl) => {
        try {
          if (!callbackUrl) return;
          const normalized = String(callbackUrl).replace('cashzone://auth/callback', 'https://cashzone.vn/auth/callback');
          const urlObj = new URL(normalized);
          const fragment = new URLSearchParams(urlObj.hash.replace(/^#/, ''));
          const token = urlObj.searchParams.get('token') || fragment.get('token');
          if (token) {
            localStorage.removeItem('cz_pending_oauth_sid');
            localStorage.removeItem('cz_pending_oauth_ts');
            if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
            setToken(token);
            if (typeof onSuccess === 'function') onSuccess();
          }
        } catch {}
      };

      const qParams = new URLSearchParams({
        mode: 'asweb',
        platform: 'app',
        session_id: sessionId,
      });
      if (refCode) qParams.set('ref', refCode);

      const urlRes = await fetch(`${apiOrigin}/api/auth/google/url?${qParams.toString()}`);
      const urlData = await urlRes.json().catch(() => null);
      const targetGoogleUrl = urlData?.url || `${apiOrigin}/api/auth/google/start?${qParams.toString()}`;
      window.webkit.messageHandlers.cashzoneAuth.postMessage({ url: targetGoogleUrl });
      return;
    }

    // Tạo URL OAuth cho Android App hoặc iOS Web Clip (.mobileconfig)
    const qParams = new URLSearchParams({
      platform: 'app',
      session_id: sessionId,
    });
    if (refCode) qParams.set('ref', refCode);
    const fullAppUrl = `${apiOrigin}/api/auth/google/start?${qParams.toString()}`;

    // TRƯỜNG HỢP 2: iOS Web Clip (.mobileconfig / Thêm vào MH chính)
    // WebClip có kho cookie riêng -> không thấy tài khoản Google đã đăng nhập trên máy.
    // Mở thẳng Safari (x-safari-) để dùng danh sách tài khoản Google có sẵn, sau đó quay lại icon CashZone
    // -> WebClip tự đồng bộ phiên qua polling check-session (sessionId lưu trong localStorage của WebClip).
    if (isIos) {
      const urlRes = await fetch(`${apiOrigin}/api/auth/google/url?${qParams.toString()}`).catch(() => null);
      const urlData = urlRes ? await urlRes.json().catch(() => null) : null;
      const directUrl = urlData?.url || fullAppUrl;
      window.location.href = `x-safari-${directUrl}`;
      return;
    }

    // TRƯỜNG HỢP 3: Android Native App (.APK)
    if (isNative && Capacitor.isPluginAvailable('Browser')) {
      const urlRes = await fetch(`${apiOrigin}/api/auth/google/url?${qParams.toString()}`).catch(() => null);
      const urlData = urlRes ? await urlRes.json().catch(() => null) : null;
      const directUrl = urlData?.url || fullAppUrl;
      let finishHandle = null;
      try {
        finishHandle = await Browser.addListener('browserFinished', async () => {
          if (finishHandle) {
            try { await finishHandle.remove(); } catch {}
          }
          const isAlreadyLoggedIn = () =>
            !localStorage.getItem('cz_pending_oauth_sid') && Boolean(getToken());
          if (isAlreadyLoggedIn()) {
            if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
            if (typeof onSuccess === 'function') onSuccess();
            return;
          }
          const ok = await checkPendingOAuthSession();
          if (ok || isAlreadyLoggedIn()) {
            if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
            if (typeof onSuccess === 'function') onSuccess();
          } else {
            // Chờ thêm vài nhịp ngắn phòng trường hợp appUrlOpen / callback vừa kịp ghi DB
            let tries = 0;
            const retry = async () => {
              tries++;
              const okRetry = isAlreadyLoggedIn() || (await checkPendingOAuthSession());
              if (okRetry) {
                if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
                if (typeof onSuccess === 'function') onSuccess();
              } else if (tries < 5) {
                setTimeout(retry, 700);
              } else {
                if (pollTimerRef?.current) clearInterval(pollTimerRef.current);
                if (typeof onCancel === 'function') onCancel('closed');
              }
            };
            setTimeout(retry, 500);
          }
        });
      } catch {}
      await Browser.open({ url: directUrl, presentationStyle: 'fullscreen' });
      return;
    }

    window.open(fullAppUrl, '_blank') || (window.location.href = fullAppUrl);
  } catch (err) {
    console.error('Lỗi mở đăng nhập Google:', err);
    if (typeof onError === 'function') {
      onError('Không thể mở trình duyệt đăng nhập Google. Vui lòng thử lại!');
    }
  }
}

export const zaloApi = {
  bindCode: () => api('/zalo/bind-code', { method: 'POST' }),
  bindStatus: () => api('/zalo/bind-status'),
  test: (payload) => api('/zalo/test', { method: 'POST', body: payload }),
  linkedUsers: () => api('/zalo/linked-users'),
  personalStatus: () => api('/admin/zalo-personal/status'),
  personalToggle: (payload) =>
    api('/admin/zalo-personal/toggle', { method: 'POST', body: payload }),
  personalRestart: () =>
    api('/admin/zalo-personal/restart', { method: 'POST' }),
};

export const facebookApi = {
  status: () => api('/facebook/status'),
  bindCode: () => api('/facebook/bind-code', { method: 'POST' }),
  bindStatus: () => api('/facebook/bind-status'),
  test: (payload) => api('/facebook/test', { method: 'POST', body: payload }),
  linkedUsers: () => api('/facebook/linked-users'),
};

export const telegramApi = {
  status: () => api('/telegram/status'),
  bindCode: () => api('/telegram/bind-code', { method: 'POST' }),
  bindStatus: () => api('/telegram/bind-status'),
  test: (payload) => api('/telegram/test', { method: 'POST', body: payload }),
  linkedUsers: () => api('/telegram/linked-users'),
};

export function formatVnd(n) {
  return `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;
}

export function formatPct(rate) {
  return `${((rate || 0) * 100).toFixed(1)}%`;
}

export const ORDER_STATUS = {
  pending_review: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
  pending: { label: 'Tạm tính', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' },
  completed: { label: 'Đã giao', cls: 'bg-indigo-100 text-indigo-700' },
  held: { label: 'Đang hold', cls: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300' },
  paid: { label: 'Đã cộng tiền hoàn', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
  rejected: { label: 'Từ chối', cls: 'bg-red-100 text-red-600' },
  cancelled: { label: 'Hủy', cls: 'bg-slate-100 text-slate-500' },
};
