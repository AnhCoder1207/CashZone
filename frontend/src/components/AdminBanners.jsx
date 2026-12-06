import { useState, useEffect } from 'react';
import { adminApi } from '../lib/api';
import Icon from './Icon';

export default function AdminBanners() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ image_url: '', target_url: '', active: 1 });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ msg: '', type: '' });

  const fetchBanners = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getBanners();
      setBanners(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminApi.addBanner(form);
      setFeedback({ msg: res.message || 'Đã thêm banner quảng cáo mới thành công!', type: 'success' });
      setForm({ image_url: '', target_url: '', active: 1 });
      fetchBanners();
    } catch (e) {
      setFeedback({ msg: e.message || 'Lỗi khi thêm banner', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Bạn có chắc chắn muốn xoá banner quảng cáo này?')) return;
    try {
      await adminApi.deleteBanner(id);
      fetchBanners();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Form Thêm Banner ProMax */}
      <div className="card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
              <span className="p-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                <Icon name="sparkles" size={22} />
              </span>
              <span>Quản Lý Banner Quảng Cáo Slider</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Đăng tải banner trình chiếu tại trang chủ để thông báo chương trình khuyến mãi hoặc đối tác tài trợ.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-extrabold text-xs shrink-0">
            🖼️ {banners.length} Banner
          </span>
        </div>

        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Đường Dẫn Ảnh Banner (Image URL) *
              </label>
              <input
                required
                type="text"
                className="input text-sm font-medium"
                placeholder="https://i.imgur.com/example.png..."
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Đích Đến Khi Người Dùng Bấm Vào (Target URL)
              </label>
              <input
                type="text"
                className="input text-sm font-medium"
                placeholder="https://cashzone.vn/vouchers (Không bắt buộc)"
                value={form.target_url}
                onChange={(e) => setForm({ ...form, target_url: e.target.value })}
              />
            </div>
          </div>

          {/* Live Preview Ảnh Banner */}
          {form.image_url && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                🔍 Xem trước ảnh Banner Live:
              </div>
              <img
                src={form.image_url}
                alt="Banner Live Preview"
                className="h-32 w-full rounded-xl object-cover border border-slate-200 dark:border-slate-800 shadow-sm"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'https://placehold.co/800x300?text=L%E1%BB%97i+Link+%E1%BA%A2nh';
                }}
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2.5 cursor-pointer bg-slate-50 dark:bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 text-emerald-600 rounded"
                checked={form.active === 1}
                onChange={(e) => setForm({ ...form, active: e.target.checked ? 1 : 0 })}
              />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {form.active === 1 ? '🟢 Hiển thị Banner này trên Trang chủ' : '⚪ Tạm ẩn Banner'}
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary !py-2.5 !px-6 text-sm font-bold shadow-md"
            >
              {submitting ? '⏳ Đang đăng tải...' : '➕ Đăng Banner Mới'}
            </button>
          </div>

          {feedback.msg && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              {feedback.msg}
            </div>
          )}
        </form>
      </div>

      {/* Grid Danh Sách Banner Showcase */}
      <div className="card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
          <span>Danh Sách Banner Đang Hoạt Động</span>
        </h3>

        {loading ? (
          <div className="py-12 text-center text-slate-400 font-semibold">
            ⏳ Đang tải danh sách banner...
          </div>
        ) : banners.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            Chưa có banner quảng cáo nào được tải lên.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {banners.map((b) => (
              <div
                key={b.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40 p-3 transition-all hover:shadow-md"
              >
                <div className="space-y-3">
                  {/* Container Ảnh Banner */}
                  <div className="relative overflow-hidden rounded-xl bg-slate-200 dark:bg-slate-900 aspect-[16/7]">
                    <img
                      src={b.image_url}
                      alt="Banner"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://placehold.co/800x350?text=Banner';
                      }}
                    />
                    <div className="absolute top-2 left-2">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          b.active
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'bg-slate-900/80 text-slate-300 backdrop-blur-sm'
                        }`}
                      >
                        {b.active ? '🟢 Đang chạy' : '⚪ Đã ẩn'}
                      </span>
                    </div>
                  </div>

                  {/* Thông tin Target URL */}
                  {b.target_url ? (
                    <a
                      href={b.target_url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline truncate"
                      title={b.target_url}
                    >
                      🔗 {b.target_url}
                    </a>
                  ) : (
                    <span className="block text-xs text-slate-400 italic">
                      Không gắn đường dẫn bấm
                    </span>
                  )}
                </div>

                {/* Thao Tác Xóa */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 dark:border-slate-700/60 pt-3">
                  <span className="text-[11px] font-mono text-slate-400">ID: #{b.id}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-xs font-extrabold transition"
                  >
                    🗑️ Xóa Banner
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
