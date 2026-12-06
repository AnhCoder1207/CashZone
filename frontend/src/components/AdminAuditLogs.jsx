import { useState, useEffect } from 'react';
import { adminApi, formatVnd } from '../lib/api';
import Icon from './Icon';
import Pagination from './Pagination';

export default function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await adminApi.getAuditLogs(page);
      setLogs(res.data || []);
      setTotal(res.total || 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page]);

  const filteredLogs = logs.filter((log) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (log.user_name || '').toLowerCase().includes(q) ||
      String(log.user_id || '').includes(q) ||
      (log.user_phone || '').includes(q) ||
      (log.description || '').toLowerCase().includes(q) ||
      (log.type || '').toLowerCase().includes(q)
    );
  });

  const getLogTypeBadge = (log) => {
    const type = (log.type || '').toLowerCase();
    const desc = (log.description || '').toLowerCase();
    if (type.includes('bonus') || desc.includes('điểm danh') || desc.includes('thưởng')) {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
    }
    if (type.includes('withdraw') || desc.includes('rút tiền')) {
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800';
    }
    if (type.includes('cashback') || desc.includes('hoàn tiền')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
    }
    if (desc.includes('mời') || desc.includes('giới thiệu') || desc.includes('f1') || desc.includes('f2')) {
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800';
    }
    return 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  };

  return (
    <div className="space-y-5">
      {/* Header & Metrics Card */}
      <div className="card border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
              <span className="p-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
                <Icon name="wallet" size={22} />
              </span>
              <span>Sổ Cái Dòng Tiền & Biến Động Số Dư (Audit Logs)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Theo dõi chi tiết nhật ký tăng giảm số dư của từng thành viên trong hệ thống CashZone.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchLogs}
            className="btn-secondary !py-2 !px-3.5 text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <span>↻</span> Tải lại dữ liệu
          </button>
        </div>

        {/* Thanh Tìm Kiếm */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[240px] relative">
            <input
              type="text"
              className="input w-full text-sm font-semibold pl-9"
              placeholder="Tìm theo Tên thành viên, User ID, SĐT, Ghi chú giao dịch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="absolute left-3 top-2.5 text-slate-400">
              <Icon name="search" size={16} />
            </span>
          </div>
          {search && (
            <button
              type="button"
              className="btn-secondary text-xs !py-2 !px-3"
              onClick={() => setSearch('')}
            >
              Xóa tìm kiếm
            </button>
          )}
        </div>
      </div>

      {/* Bảng Nhật Ký Audit Logs */}
      <div className="card !p-0 overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-[11px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4">Thời Gian</th>
                <th className="py-3 px-4">Thành Viên</th>
                <th className="py-3 px-4 text-right">Biến Động Số Dư</th>
                <th className="py-3 px-4 text-right">Số Dư Sau GD</th>
                <th className="py-3 px-4">Nội Dung & Ghi Chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400 font-semibold">
                    ⏳ Đang tải lịch sử dòng tiền...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400">
                    Chưa có nhật ký biến động số dư nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const initial = (log.user_name || 'U').charAt(0).toUpperCase();
                  const isPositive = Number(log.amount) > 0;
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      {/* Thời Gian */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                        {new Date(log.created_at).toLocaleString('vi-VN')}
                      </td>

                      {/* Thành Viên */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white font-black flex items-center justify-center text-xs shrink-0 shadow-sm">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 dark:text-white text-xs truncate">
                              {log.user_name || 'Thành viên chưa đặt tên'}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                              <span>ID: #{log.user_id}</span>
                              {log.user_phone && <span>· 📱 {log.user_phone}</span>}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Biến Động Số Dư */}
                      <td className={`py-3.5 px-4 text-right font-black text-sm ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isPositive ? '+' : ''}{formatVnd(log.amount)}
                      </td>

                      {/* Số Dư Sau GD */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700 dark:text-slate-300">
                        {formatVnd(log.balance_after)}
                      </td>

                      {/* Ghi Chú */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold border ${getLogTypeBadge(log)}`}>
                            {log.type || 'transaction'}
                          </span>
                          <div className="text-slate-700 dark:text-slate-300 font-medium text-xs line-clamp-1" title={log.description}>
                            {log.description || 'Không có mô tả'}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} total={total} limit={10} onPageChange={setPage} />
      </div>
    </div>
  );
}
