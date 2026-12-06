import { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';
import Icon from './Icon';

export default function AdminGiftcodes() {
  const [giftcodes, setGiftcodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    amount: '',
    quantity: '',
    exp_date: ''
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.getGiftcodes();
      setGiftcodes(data || []);
    } catch (e) {
      console.error(e);
      alert('Lỗi tải danh sách mã thưởng: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.code || !form.amount || !form.quantity) {
      return alert('Vui lòng điền đủ thông tin bắt buộc');
    }
    setSaving(true);
    try {
      await adminApi.addGiftcode(form);
      setForm({ code: '', amount: '', quantity: '', exp_date: '' });
      await loadData();
    } catch (e) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Bạn có chắc muốn xoá mã này?')) return;
    try {
      await adminApi.deleteGiftcode(id);
      await loadData();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="card">
        <h3 className="font-bold text-lg mb-4">Tạo mã khuyến mãi mới (Giftcode)</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Mã code (Ví dụ: TANTHU)</label>
            <input
              required
              className="input uppercase"
              placeholder="Nhập mã code"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Tiền thưởng (VNĐ)</label>
            <input
              required
              type="number"
              className="input"
              placeholder="Ví dụ: 10000"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Số lượng giới hạn</label>
            <input
              required
              type="number"
              className="input"
              placeholder="Ví dụ: 100"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Ngày hết hạn (Tuỳ chọn)</label>
            <input
              type="datetime-local"
              className="input"
              value={form.exp_date}
              onChange={(e) => setForm({ ...form, exp_date: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Đang tạo...' : 'Tạo mã mới'}
          </button>
        </div>
      </form>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="p-4 font-semibold">Mã Code</th>
                <th className="p-4 font-semibold text-right">Mệnh giá</th>
                <th className="p-4 font-semibold text-center">Đã dùng</th>
                <th className="p-4 font-semibold">Hạn dùng</th>
                <th className="p-4 font-semibold">Ngày tạo</th>
                <th className="p-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-slate-500">Đang tải...</td>
                </tr>
              ) : giftcodes.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-4 text-center text-slate-500">Chưa có mã khuyến mãi nào</td>
                </tr>
              ) : (
                giftcodes.map((gc) => (
                  <tr key={gc.id} className="border-b border-slate-100 dark:border-slate-800 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-4">
                      <span className="font-mono font-bold bg-primary/10 text-primary px-2 py-1 rounded">
                        {gc.code}
                      </span>
                    </td>
                    <td className="p-4 text-right font-semibold text-green-600 dark:text-green-400">
                      +{Number(gc.amount).toLocaleString('vi-VN')}đ
                    </td>
                    <td className="p-4 text-center">
                      <span className={gc.used >= gc.quantity ? 'text-red-500 font-bold' : ''}>
                        {gc.used} / {gc.quantity}
                      </span>
                    </td>
                    <td className="p-4 text-slate-500">
                      {gc.exp_date ? new Date(gc.exp_date).toLocaleString('vi-VN') : 'Không giới hạn'}
                    </td>
                    <td className="p-4 text-slate-500">
                      {new Date(gc.created_at).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="p-4 text-right">
                      <button 
                        onClick={() => handleDelete(gc.id)}
                        className="text-red-500 hover:text-red-600 p-2"
                        title="Xoá mã này"
                      >
                        <Icon name="trash" className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
