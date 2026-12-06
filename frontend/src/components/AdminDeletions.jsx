import { useEffect, useState } from 'react';
import Icon from './Icon';
import StatusPill from './StatusPill';
import { apiFetch } from '../lib/api';

export default function AdminDeletions() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [msg, setMsg] = useState('');

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiFetch('/admin/account-deletions');
      setItems(res.items || []);
    } catch (err) {
      setMsg(err.message || 'Lỗi tải danh sách yêu cầu xóa');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleApprove(id, identifier) {
    if (!window.confirm(`XÁC NHẬN PHÊ DUYỆT XÓA: Bạn có chắc chắn muốn duyệt xóa vĩnh viễn và ẩn danh dữ liệu của tài khoản "${identifier}"? Hành động này không thể hoàn tác.`)) {
      return;
    }
    setProcessingId(id);
    setMsg('');
    try {
      const res = await apiFetch(`/admin/account-deletions/${id}/approve`, { method: 'POST' });
      setMsg(res.message || 'Đã duyệt xóa tài khoản thành công!');
      loadData();
    } catch (err) {
      setMsg(err.message || 'Lỗi khi phê duyệt xóa');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleReject(id) {
    const reason = window.prompt('Nhập lý do từ chối yêu cầu xóa tài khoản:');
    if (reason === null) return;

    setProcessingId(id);
    setMsg('');
    try {
      const res = await apiFetch(`/admin/account-deletions/${id}/reject`, {
        method: 'POST',
        body: { admin_notes: reason || 'Không chấp nhận yêu cầu' },
      });
      setMsg(res.message || 'Đã từ chối yêu cầu xóa');
      loadData();
    } catch (err) {
      setMsg(err.message || 'Lỗi khi từ chối');
    } finally {
      setProcessingId(null);
    }
  }

  const pendingCount = items.filter((i) => i.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Icon name="shield" size={24} className="text-rose-500" />
            Quản Lý Yêu Cầu Xóa Tài Khoản (Store Compliance)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Quy trình phê duyệt xóa dữ liệu cá nhân theo tiêu chuẩn tuân thủ của Apple App Store & Google Play Store
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-black text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
            🔥 {pendingCount} yêu cầu chờ duyệt
          </span>
          <button
            type="button"
            onClick={loadData}
            className="btn-secondary py-2 px-3 text-xs font-bold flex items-center gap-1"
          >
            <Icon name="activity" size={14} /> Tải lại
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs font-bold text-brand-800 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
          {msg}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">Đang tải danh sách yêu cầu...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Chưa có yêu cầu xóa tài khoản nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Mã Đơn</th>
                  <th className="px-4 py-3">Email / SĐT Target</th>
                  <th className="px-4 py-3">Thành Viên Đối Ứng</th>
                  <th className="px-4 py-3">Lý Do Xóa</th>
                  <th className="px-4 py-3">Trạng Thái</th>
                  <th className="px-4 py-3">Thời Gian</th>
                  <th className="px-4 py-3 text-right">Thao Tác Duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono font-bold">#{item.id}</td>
                    <td className="px-4 py-3 font-mono font-bold text-rose-600 dark:text-rose-400">
                      {item.target_identifier}
                    </td>
                    <td className="px-4 py-3">
                      {item.user_name ? (
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{item.user_name}</div>
                          <div className="text-[10px] text-slate-400">ID: #{item.user_id}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Vô danh / Không khớp</span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-slate-600 dark:text-slate-300">
                      {item.reason || <span className="text-slate-400">Không có lý do</span>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(item.created_at).toLocaleString('vi-VN')}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {item.status === 'pending' ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleApprove(item.id, item.target_identifier)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white hover:bg-rose-700 disabled:opacity-50 transition"
                          >
                            {processingId === item.id ? 'Đang duyệt...' : '✓ Phê Duyệt Xóa'}
                          </button>
                          <button
                            type="button"
                            disabled={processingId === item.id}
                            onClick={() => handleReject(item.id)}
                            className="rounded-lg bg-slate-200 px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition"
                          >
                            ✕ Từ Chối
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 font-semibold">Đã xử lý</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
