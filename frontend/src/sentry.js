/**
 * Sentry browser + CashZone Self-Healing AI Error Telemetry
 */
import * as Sentry from '@sentry/react';
import { apiUrl } from './lib/api';

let enabled = false;
let listenersAttached = false;
const reportedCache = new Map();

const IGNORED_ERROR_RE =
  /ResizeObserver loop|Script error\.|Failed to fetch|NetworkError|Load failed|Importing a module script failed|dynamically imported module|Unable to preload CSS|ChunkLoadError|zaloJSV2|WeixinJSBridge|chrome-extension:\/\/|moz-extension:\/\/|safari-extension:\/\/|safari-web-extension:\/\/|reading 'M_ID'/i;

export function reportClientErrorToAI({
  message = '',
  stack = '',
  componentStack = '',
  url = typeof window !== 'undefined' ? window.location.href : '',
  type = 'runtime_error',
} = {}) {
  try {
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) return;
    const combined = `${cleanMsg}\n${stack || ''}\n${componentStack || ''}`;
    if (IGNORED_ERROR_RE.test(combined)) return;

    const key = `${type}:${cleanMsg.slice(0, 100)}`;
    const now = Date.now();
    if (now - (reportedCache.get(key) || 0) < 30000) return;
    reportedCache.set(key, now);

    fetch(apiUrl('/api/public/client-error'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: cleanMsg,
        stack: String(stack || '').slice(0, 2500),
        componentStack: String(componentStack || '').slice(0, 1500),
        url,
        type,
      }),
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

export function initSentry() {
  // Luôn bật bộ lắng nghe lỗi tự động gửi về Watchdog AI + Telegram Admin
  if (typeof window !== 'undefined' && !listenersAttached) {
    listenersAttached = true;
    window.addEventListener('error', (event) => {
      const err = event?.error;
      reportClientErrorToAI({
        message: err?.message || event?.message || 'Window Error',
        stack: err?.stack || `${event?.filename || ''}:${event?.lineno || 0}:${event?.colno || 0}`,
        url: window.location.href,
        type: 'window.onerror',
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event?.reason;
      const msg = reason?.message || (typeof reason === 'string' ? reason : '');
      const stk = reason?.stack || '';
      if (!msg) return;
      if (IGNORED_ERROR_RE.test(`${msg}\n${stk}`)) {
        event.preventDefault?.();
        return;
      }
      reportClientErrorToAI({
        message: msg,
        stack: stk,
        url: window.location.href,
        type: 'unhandledrejection',
      });
    });
  }

  const dsn = (import.meta.env.VITE_SENTRY_DSN || '').trim();
  if (!dsn) return false;

  Sentry.init({
    dsn,
    environment: import.meta.env.MODE || 'production',
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES || 0.1),
    sendDefaultPii: false,
  });
  enabled = true;
  return true;
}

export function captureException(err) {
  if (enabled) Sentry.captureException(err);
  reportClientErrorToAI({
    message: err?.message || String(err),
    stack: err?.stack || '',
    type: 'captureException',
  });
}

export { Sentry, enabled as sentryEnabled };
