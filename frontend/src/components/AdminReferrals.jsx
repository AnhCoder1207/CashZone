import { useState, useEffect } from 'react';
import { adminApi, formatVnd } from '../lib/api';
import Icon from './Icon';

export default function AdminReferrals() {
  const [tab, setTab] = useState('pending'); // pending, history, tree, settings
  const [referrals, setReferrals] = useState([]);
  const [treeList, setTreeList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const fetchReferrals = async () => {
    setLoading(true);
    try {
      const res = await adminApi.referrals();
      setReferrals(res.data || []);
    } catch (e) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTree = async () => {
    setLoading(true);
    try {
      const res = await adminApi.referralTree();
      setTreeList(res.data || []);
    } catch (e) {
      alert(e.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await adminApi.settings();
      setSettings(res.settings);
    } catch (e) {}
  };

  useEffect(() => {
    if (tab === 'pending' || tab === 'history') {
      fetchReferrals();
    } else if (tab === 'tree') {
      fetchTree();
    } else if (tab === 'settings') {
      fetchSettings();
    }
  }, [tab]);

  const handleApprove = async (id) => {
    if (!confirm('Duyệt thưởng giới thiệu này?')) return;
    try {
      await adminApi.approveReferral(id);
      fetchReferrals();
    } catch (e) {
      alert(e.message);
    }
  };

  const handleReject = async (id) => {
    const note = prompt('Lý do từ chối (Vd: Gian lận tự giới thiệu):');
    if (note === null) return;
    try {
      await adminApi.rejectReferral(id, note);
      fetchReferrals();
    } catch (e) {
      alert(e.message);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminApi.updateSettings(settings);
      alert('Đã lưu cấu hình Referral!');
    } catch (e) {
      alert(e.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const pendingList = referrals.filter((r) => r.status === 'pending');
  const historyList = referrals.filter((r) => r.status !== 'pending');

  return (
    <div className="space-y-6">
      <div className="flex gap-4 border-b border-slate-200 pb-2 text-sm font-semibold dark:border-slate-800">
        <button
          onClick={() => setTab('pending')}
          className={`pb-2 ${tab === 'pending' ? 'border-b-2 border-shopee text-shopee' : 'text-slate-500 hover:text-slate-800'}`}
        >
          Yêu cầu chờ duyệt ({pendingList.length})
        </button>
        <button
          onClick={() => setTab('history')}
          className={`pb-2 ${tab === 'history' ? 'border-b-2 border-shopee text-shopee' : 'text-slate-500 hover:text-slate-800'}`}
        >
          Lịch sử duyệt
        </button>
        <button
          onClick={() => setTab('tree')}
          className={`pb-2 ${tab === 'tree' ? 'border-b-2 border-shopee text-shopee' : 'text-slate-500 hover:text-slate-800'}`}
        >
          Mạng lưới F1 đã đăng ký
        </button>
        <button
          onClick={() => setTab('settings')}
          className={`pb-2 ${tab === 'settings' ? 'border-b-2 border-shopee text-shopee' : 'text-slate-500 hover:text-slate-800'}`}
        >
          Cấu hình Khuyến mãi
        </button>
      </div>

      {(tab === 'pending' || tab === 'history') && (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3">Loại thưởng</th>
                <th className="px-4 py-3">Người nhận</th>
                <th className="px-4 py-3">Số tiền</th>
                <th className="px-4 py-3">Từ tài khoản (F1)</th>
                <th className="px-4 py-3">Đơn kích hoạt</th>
                <th className="px-4 py-3">Trạng thái</th>
                {tab === 'pending' && <th className="px-4 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(tab === 'pending' ? pendingList : historyList).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{r.kind === 'f1_referrer' ? 'Thưởng Người giới thiệu' : 'Thưởng Thành viên mới'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div>#{r.user_id} - <span className="font-semibold text-shopee">{r.user_name}</span></div>
                    <div className="text-xs text-slate-500">{r.user_email}</div>
                  </td>
                  <td className="px-4 py-3 font-bold text-emerald-600">
                    +{formatVnd(r.amount)}
                  </td>
                  <td className="px-4 py-3">
                    {r.reference_user_id ? (
                      <>
                        <div>#{r.reference_user_id} - <span className="font-medium">{r.ref_name}</span></div>
                        <div className="text-xs text-slate-500">{r.ref_email}</div>
                      </>
                    ) : '-'}
                  </td>
                  <td className="px-4 py-3">#{r.reference_order_id}</td>
                  <td className="px-4 py-3">
                    {r.status === 'pending' && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">Chờ duyệt</span>}
                    {r.status === 'approved' && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">Đã duyệt</span>}
                    {r.status === 'rejected' && (
                      <div>
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">Từ chối</span>
                        {r.admin_note && <div className="mt-1 text-xs text-red-500">Lý do: {r.admin_note}</div>}
                      </div>
                    )}
                  </td>
                  {tab === 'pending' && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleApprove(r.id)} className="rounded-lg bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-200">
                          Duyệt
                        </button>
                        <button onClick={() => handleReject(r.id)} className="rounded-lg bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-200">
                          Từ chối
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {(tab === 'pending' ? pendingList : historyList).length === 0 && (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
                    Không có dữ liệu
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tree' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Danh sách toàn bộ thành viên đã đăng ký tài khoản qua liên kết giới thiệu (F1).
            </p>
            <span className="rounded-full bg-shopee/10 px-3 py-1 text-xs font-bold text-shopee">
              Tổng cộng: {treeList.length} thành viên F1
            </span>
          </div>

          <div className="card overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3">Thành viên mới (F1)</th>
                  <th className="px-4 py-3">Người giới thiệu</th>
                  <th className="px-4 py-3">Ngày đăng ký</th>
                  <th className="px-4 py-3">Đơn hoàn tiền</th>
                  <th className="px-4 py-3">Trạng thái thưởng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {treeList.map((item) => (
                  <tr key={item.user_id}>
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-shopee">#{item.user_id}</span> - <span className="font-semibold">{item.user_name}</span>
                      </div>
                      <div className="text-xs text-slate-500">{item.user_email}</div>
                      {item.user_phone && <div className="text-xs text-slate-400">{item.user_phone}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-sky-600">#{item.referrer_id}</span> - <span className="font-semibold text-slate-800 dark:text-slate-200">{item.referrer_name}</span>
                      </div>
                      <div className="text-xs text-slate-500">{item.referrer_email}</div>
                      <div className="mt-0.5 text-xs text-slate-400">Mã ref: <b className="font-mono text-shopee">{item.ref_code}</b></div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {item.registered_at}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700 dark:text-slate-300">
                        {item.qualified_orders} đơn hợp lệ
                      </div>
                      <div className="text-xs text-slate-400">Tổng: {item.total_orders} đơn</div>
                    </td>
                    <td className="px-4 py-3">
                      {item.qualified_orders > 0 ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          Đã kích hoạt đơn đầu
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                          Chờ mua đơn đầu tiên
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {treeList.length === 0 && (
                  <tr>
                    <td colSpan="5" className="px-4 py-8 text-center text-slate-500">
                      Chưa có thành viên nào đăng ký qua mã giới thiệu
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'settings' && settings && (
        <form onSubmit={handleSaveSettings} className="card max-w-2xl space-y-6">
          <div>
            <h3 className="mb-4 font-semibold text-slate-800 dark:text-slate-200">Cấu hình Thưởng Chào Mừng (Welcome Bonus)</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">Trạng thái Chương trình</span>
                <select
                  value={settings.growth_f1_enabled || '1'}
                  onChange={(e) => setSettings({ ...settings, growth_f1_enabled: e.target.value })}
                  className="input w-full"
                >
                  <option value="1">Đang bật</option>
                  <option value="0">Tạm tắt</option>
                </select>
              </label>
              <div />
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">Thưởng Người giới thiệu (VNĐ)</span>
                <input
                  type="number"
                  value={settings.growth_f1_referrer_bonus || '15000'}
                  onChange={(e) => setSettings({ ...settings, growth_f1_referrer_bonus: e.target.value })}
                  className="input w-full"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">Thưởng Người mới (VNĐ)</span>
                <input
                  type="number"
                  value={settings.growth_f1_newuser_bonus || '10000'}
                  onChange={(e) => setSettings({ ...settings, growth_f1_newuser_bonus: e.target.value })}
                  className="input w-full"
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              * Hệ thống đã tự động thêm điều kiện chặn bảo vệ ngân sách: Chỉ các đơn hàng trị giá trên 50.000đ hoặc tiền hoàn trên 5.000đ mới đủ điều kiện kích hoạt phần thưởng này.
            </p>
          </div>

          <div className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <h3 className="mb-4 font-semibold text-slate-800 dark:text-slate-200">Hoa hồng vĩnh viễn (Phần trăm chia sẻ)</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">Hoa hồng F1 (vd: 0.20 = 20%)</span>
                <input
                  type="number"
                  step="0.01"
                  value={settings.f1_rate || '0.20'}
                  onChange={(e) => setSettings({ ...settings, f1_rate: e.target.value })}
                  className="input w-full"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-slate-600">Hoa hồng F2 (vd: 0.10 = 10%)</span>
                <input
                  type="number"
                  step="0.01"
                  value={settings.f2_rate || '0.10'}
                  onChange={(e) => setSettings({ ...settings, f2_rate: e.target.value })}
                  className="input w-full"
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              * Tính trên số tiền hoàn lại của user cấp dưới. Được thanh toán tự động khi đơn hàng hoàn tất.
            </p>
          </div>

          <button type="submit" disabled={savingSettings} className="btn-primary">
            {savingSettings ? 'Đang lưu...' : 'Lưu cấu hình'}
          </button>
        </form>
      )}
    </div>
  );
}
