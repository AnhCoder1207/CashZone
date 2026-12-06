import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, formatVnd } from '../lib/api';
import Icon from '../components/Icon';

export default function SavedProducts() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const fetchSaved = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/links/saved');
      setItems(res.items || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, []);

  const handleDelete = async (id) => {
    try {
      await apiFetch(`/links/saved/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      setToast('Đã xóa sản phẩm khỏi danh sách lưu');
      setTimeout(() => setToast(null), 2500);
    } catch (e) {
      alert('Không thể xóa sản phẩm');
    }
  };

  const handleCopy = async (url) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        throw new Error('Clipboard API unavailable');
      }
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = String(url || '');
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        /* ignore */
      }
    }
    setToast('Đã chép link hoàn tiền!');
    setTimeout(() => setToast(null), 2500);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6 pb-20">
      {toast && (
        <div className="fixed top-5 right-5 z-50 rounded-2xl bg-slate-900 text-white px-4 py-2.5 text-xs font-bold shadow-xl animate-fade-in flex items-center gap-2">
          <span>✅ {toast}</span>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <span>🔖 Sản Phẩm Đã Lưu</span>
            <span className="text-xs font-bold bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 px-2 py-0.5 rounded-full">
              {items.length} món
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">Danh sách món hàng bạn lưu lại để mua sau và nhận hoàn tiền</p>
        </div>
        <Link
          to="/links"
          className="rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white shadow hover:bg-brand-800 flex items-center gap-1.5"
        >
          <Icon name="link" size={15} />
          <span>Tạo link mới</span>
        </Link>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs font-bold text-slate-400 animate-pulse">
          Đang tải danh sách sản phẩm đã lưu...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-4 bg-white dark:bg-slate-900 shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 dark:bg-rose-950/40 text-rose-500">
            <Icon name="bookmark" size={32} />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-800 dark:text-slate-200">Chưa có sản phẩm nào được lưu</h2>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Khi tạo link hoàn tiền Sộp Pe / Tóp Tóp Sốp, bấm nút <strong>"❤️ Lưu để mua sau"</strong> để xem lại tại đây bất cứ lúc nào!
            </p>
          </div>
          <Link
            to="/links"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-tr from-brand-700 to-brand-500 px-5 py-2.5 text-xs font-black text-white shadow-lg hover:brightness-105"
          >
            <Icon name="link" size={16} />
            <span>Dán Link Mua Hàng Ngay</span>
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="relative flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm hover:shadow-md transition group"
            >
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                className="absolute top-3 right-3 text-slate-400 hover:text-rose-500 bg-slate-100 dark:bg-slate-800 rounded-full p-1.5"
                title="Xóa khỏi danh sách"
              >
                <Icon name="x" size={14} />
              </button>

              <div className="space-y-3">
                <div className="flex gap-3 items-start pr-8">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="h-14 w-14 rounded-xl object-cover border border-slate-100 dark:border-slate-800 shrink-0" />
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300 flex items-center justify-center shrink-0">
                      <Icon name="shopping-bag" size={24} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">{item.title}</h3>
                    {item.estimatedCashback > 0 && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                        <span>Hoàn ước tính:</span>
                        <span>+{formatVnd(item.estimatedCashback)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                <a
                  href={item.convertedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 rounded-xl bg-brand-700 px-3 py-2 text-center text-xs font-bold text-white shadow hover:bg-brand-800 flex items-center justify-center gap-1"
                >
                  <Icon name="external-link" size={14} />
                  <span>Mua Ngay</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(item.convertedUrl)}
                  className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
                >
                  Chép Link
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
