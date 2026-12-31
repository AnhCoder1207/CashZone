import { useEffect, useState } from 'react';
import { adminApi } from '../lib/api';
import Icon from './Icon';
import { ask, say } from './ui';

export default function AdminGiftcodes() {
  const [giftcodes, setGiftcodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    amount: '',
    quantity: '',
    exp_date: '',
    exp_time: '23:59'
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.getGiftcodes();
      setGiftcodes(data || []);
    } catch (e) {
      console.error(e);
      say(`Chưa tải được danh sách mã thưởng: ${e.message}`);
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
      return say('Điền mã, số tiền và số lượt trước khi lưu');
    }
    if (form.exp_date && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.exp_time)) return say('Giờ hết hạn viết như 23:59');
    setSaving(true);
    try {
      const { exp_time: time, exp_date: date, ...rest } = form;
      // Ghi rõ giờ Việt Nam: máy chủ có thể chạy ở múi giờ khác
      await adminApi.addGiftcode({ ...rest, exp_date: date ? `${date}T${time}:00+07:00` : '' });
      setForm({ code: '', amount: '', quantity: '', exp_date: '', exp_time: '23:59' });
      await loadData();
    } catch (e) {
      say(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!(await ask('Xóa mã thưởng này?', 'Xóa', 'Giữ lại'))) return;
    try {
      await adminApi.deleteGiftcode(id);
      await loadData();
    } catch (e) {
      say(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <form noValidate onSubmit={handleSubmit} className="card">
        <h3 className="font-bold text-lg mb-4">Tạo mã khuyến mãi mới (Giftcode)</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="field-label">Mã code (Ví dụ: TANTHU)</label>
            <input aria-label="Mã code (Ví dụ: TANTHU)"
              required
              className="input"
              placeholder="Nhập mã code"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Tiền thưởng (VNĐ)</label>
            <input aria-label="Tiền thưởng (VNĐ)"
              required
              type="number"
              className="input"
              placeholder="Ví dụ: 10000"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label">Số lượng giới hạn</label>
            <input aria-label="Số lượng giới hạn"
              required
              type="number"
              className="input"
              placeholder="Ví dụ: 100"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            />
          </div>
          <div>
            <label htmlFor="gift-exp" className="field-label">Hết hạn, nếu có</label>
            <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-2">
              <input id="gift-exp" type="date" className="input" value={form.exp_date} onChange={(e) => setForm({ ...form, exp_date: e.target.value })} />
              <input className="input" aria-label="Giờ hết hạn" inputMode="numeric" value={form.exp_time} onChange={(e) => setForm({ ...form, exp_time: e.target.value })} />
            </div>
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
            <thead className="bg-slate-50 dark:bg-slate-900 border-b hair">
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
                      <span className="tabular-nums font-bold bg-primary/10 text-primary px-2 py-1 rounded">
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
