import './lib/safeStorage';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { initSentry } from './sentry';
import App from './App';
import './kit/kit.css';
import './kit/kit.js';
import './kit/reactDates.js';
import './index.css';

initSentry();

// Đăng ký Service Worker chuyên nhận Push Notification lên thanh trạng thái điện thoại
// (Đã tắt hoàn toàn bộ nhớ đệm HTML/JS trong sw.js để không bao giờ gây màn trắng)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
    } catch {
      /* ignore */
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
