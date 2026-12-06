import React from 'react';
import { reportClientErrorToAI } from '../sentry';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorDetails: '', copied: false };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorDetails: error ? (error.stack || error.toString()) : 'Unknown error',
      copied: false,
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);

    const errMsgLower = String(error?.message || error || '').toLowerCase();
    // Nếu lỗi là do không tải được file JS cũ (ChunkLoadError trên Chrome/Safari/Firefox sau khi build mới) thì tự động reload lấy bundle mới và không báo động giả
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      errMsgLower.includes('chunk') ||
      errMsgLower.includes('fetch') ||
      errMsgLower.includes('dynamically imported module') ||
      errMsgLower.includes('importing a module script failed') ||
      errMsgLower.includes('unable to preload css');

    if (isChunkError) {
      const lastReload = Number(sessionStorage.getItem('last_chunk_reload_time') || 0);
      if (Date.now() - lastReload > 5000) {
        sessionStorage.setItem('last_chunk_reload_time', String(Date.now()));
        window.location.replace(window.location.pathname + window.location.search);
        return;
      }
    }

    // Tự động gửi báo cáo lỗi thực sự về Backend Watchdog + Telegram Admin kèm Prompt cho AI Fix
    reportClientErrorToAI({
      message: error?.message || String(error || 'React ErrorBoundary Crash'),
      stack: error?.stack || '',
      componentStack: errorInfo?.componentStack || '',
      url: window.location.href,
      type: 'ReactErrorBoundary',
    });
  }

  handleCopyAiPrompt = () => {
    const prompt =
      `[AI AUTO-FIX REQUEST - CashZone.vn]\n` +
      `URL: ${window.location.href}\n` +
      `Lỗi: ${this.state.errorDetails}\n` +
      `Hãy kiểm tra và sửa triệt để lỗi này rồi build lại frontend.`;
    navigator.clipboard?.writeText(prompt).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 3000);
    })?.catch?.(() => {});
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-brand-50 dark:bg-brand-950/40 text-brand-600 flex items-center justify-center mb-4 text-2xl font-bold">
            🔄
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white">
            Hệ Thống Đã Tự Động Ghi Nhận &amp; Báo Cáo Lỗi!
          </h2>
          <p className="mt-2 text-sm text-slate-500 max-w-md leading-relaxed">
            Chi tiết kỹ thuật đã được gửi tự động về Telegram Admin &amp; hàng đợi AI Fix. Vui lòng bấm nút bên dưới để tải lại phiên bản mới nhất.
          </p>

          {this.state.errorDetails && (
            <div className="mt-3 p-3 text-left font-mono text-[11px] bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-800 max-w-xl overflow-x-auto max-h-40">
              {this.state.errorDetails}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                sessionStorage.removeItem('last_chunk_reload_time');
                this.setState({ hasError: false, errorDetails: '' });
                window.location.href = window.location.pathname + '?v=' + Date.now();
              }}
              className="rounded-2xl bg-brand-600 hover:bg-brand-700 active:scale-95 px-6 py-3 text-sm font-black text-white shadow-lg transition-all cursor-pointer"
            >
              Tải lại trang ngay ⚡
            </button>

            <button
              onClick={this.handleCopyAiPrompt}
              className="rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-5 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 shadow-sm transition-all cursor-pointer"
            >
              {this.state.copied ? '✅ Đã Copy Prompt cho AI!' : '📋 Copy Lỗi Gửi AI Fix'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
