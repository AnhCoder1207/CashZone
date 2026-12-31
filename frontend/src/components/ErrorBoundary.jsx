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
        <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
          <h1 className="text-2xl font-bold">Trang này gặp lỗi</h1>
          <p className="mt-2 soft">Lỗi đã được báo cho người quản trị. Bạn tải lại trang để dùng tiếp, ví và đơn hàng không bị ảnh hưởng.</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                sessionStorage.removeItem('last_chunk_reload_time');
                window.location.href = `${window.location.pathname}?v=${Date.now()}`;
              }}
            >
              Tải lại trang
            </button>
            <button type="button" className="btn-secondary" onClick={this.handleCopyAiPrompt}>
              {this.state.copied ? 'Đã chép' : 'Chép chi tiết lỗi'}
            </button>
          </div>
          {this.state.errorDetails && (
            <details className="mt-6 w-full text-left">
              <summary className="cursor-pointer text-center text-sm">Xem chi tiết lỗi</summary>
              <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-100 p-4 text-sm dark:bg-slate-800">{this.state.errorDetails}</pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}
