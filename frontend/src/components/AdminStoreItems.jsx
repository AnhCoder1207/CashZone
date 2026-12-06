import { useState, useEffect } from 'react';
import { adminApi, formatVnd } from '../lib/api';
import Icon from './Icon';

export default function AdminStoreItems() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', type: 'card', price: '', image: '', active: 1 });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ msg: '', type: '' });

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getStoreItems();
      setItems(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminApi.addStoreItem(form);
      setFeedback({ msg: res.message || 'Đã thêm quà tặng mới thành công!', type: 'success' });
      setForm({ name: '', type: 'card', price: '', image: '', active: 1 });
      fetchItems();
    } catch (e) {
      setFeedback({ msg: e.message || 'Lỗi khi thêm quà tặng', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Bạn có chắc chắn muốn xoá món quà này khỏi cửa hàng đổi thưởng?')) return;
    try {
      await adminApi.deleteStoreItem(id);
      fetchItems();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Form Thêm Quà Tặng ProMax */}
      <div className="card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
              <span className="p-2 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400">
                <Icon name="gift" size={22} />
              </span>
              <span>Quản Lý Cửa Hàng Đổi Quà Tặng (Rewards Store)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Thêm các thẻ cào điện thoại, voucher mua sắm hoặc thẻ game để người dùng quy đổi điểm tích lũy.
            </p>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 font-extrabold text-xs shrink-0">
            🎁 {items.length} Quà tặng
          </span>
        </div>

        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
              Tên Quà Tặng *
            </label>
            <input
              required
              type="text"
              className="input text-sm font-medium"
              placeholder="VD: Thẻ cào Viettel 50.000đ, Voucher Got It 100K..."
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Loại Phần Thưởng
              </label>
              <select
                className="input text-sm font-semibold"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
              >
                <option value="card">📱 Thẻ Cào Điện Thoại</option>
                <option value="voucher">🏷️ Voucher Mua Sắm</option>
                <option value="game">🎮 Thẻ Game Online</option>
                <option value="cash">💸 Tiền Mặt Chuyển Khoản</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Giá Trị Quy Đổi (VNĐ) *
              </label>
              <input
                required
                type="number"
                min="1000"
                step="1000"
                className="input text-sm font-bold text-emerald-600 dark:text-emerald-400"
                placeholder="VD: 50000"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1.5">
                Đường Dẫn Ảnh Mô Tả (Image URL)
              </label>
              <input
                type="text"
                className="input text-sm font-medium"
                placeholder="https://..."
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2.5 cursor-pointer bg-slate-50 dark:bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 text-emerald-600 rounded"
                checked={form.active === 1}
                onChange={(e) => setForm({ ...form, active: e.target.checked ? 1 : 0 })}
              />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {form.active === 1 ? '🟢 Đang mở bán cho đổi thưởng' : '⚪ Tạm ngưng bán'}
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary !py-2.5 !px-6 text-sm font-bold shadow-md"
            >
              {submitting ? '⏳ Đang thêm...' : '➕ Thêm Quà Tặng Mới'}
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

      {/* Grid Danh Sách Quà Tặng ProMax */}
      <div className="card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
          <span>Danh Sách Quà Tặng Cửa Hàng</span>
        </h3>

        {loading ? (
          <div className="py-12 text-center text-slate-400 font-semibold">
            ⏳ Đang tải quà tặng...
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            Chưa có phần thưởng nào trong Cửa hàng Đổi Quà.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {items.map((b) => (
              <div
                key={b.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40 p-4 transition-all hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                        b.active
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {b.active ? '🟢 Mở bán' : '⚪ Ngừng bán'}
                    </span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {b.type}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {b.image ? (
                      <img
                        src={b.image}
                        alt={b.name}
                        className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 bg-white shadow-sm shrink-0"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://placehold.co/100?text=Gift';
                        }}
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center font-black text-xl shrink-0">
                        🎁
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 dark:text-white text-sm line-clamp-2">
                        {b.name}
                      </div>
                      <div className="text-emerald-600 dark:text-emerald-400 font-black text-base mt-0.5">
                        {formatVnd(b.price)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 dark:border-slate-700/60 pt-3">
                  <span className="text-[11px] font-mono text-slate-400">ID: #{b.id}</span>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-xs font-extrabold transition"
                  >
                    🗑️ Xóa Quà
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
