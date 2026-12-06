import { useState, useEffect } from 'react';
import { adminApi, formatVnd } from '../lib/api';
import Icon from './Icon';
import StatusPill from './StatusPill';
import UserAvatar from './UserAvatar';

export default function AdminUserModal({ userDetail, onClose, onRefresh }) {
  const [tab, setTab] = useState('info'); // info, wallet, history
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [msg, setMsg] = useState('');

  // Info Tab Form
  const [form, setForm] = useState({
    name: '', phone: '', email: '', dateOfBirth: '', avatarUrl: '',
    bankName: '', bankAccount: '', bankHolder: '', momoPhone: '',
    adminNotes: ''
  });

  // Wallet Tab Form
  const [walletForm, setWalletForm] = useState({
    amount: '', note: '', type: 'balance'
  });

  // Transactions Tab
  const [txs, setTxs] = useState([]);
  const [txsLoading, setTxsLoading] = useState(false);

  useEffect(() => {
    if (userDetail?.user) {
      const u = userDetail.user;
      setForm({
        name: u.name || '', phone: u.phone || '', email: u.email || '',
        dateOfBirth: u.dateOfBirth || '', avatarUrl: u.avatarUrl || '',
        bankName: u.bankName || '', bankAccount: u.bankAccount || '', bankHolder: u.bankHolder || '',
        momoPhone: u.momoPhone || '',
        adminNotes: u.adminNotes || ''
      });
    }
  }, [userDetail]);

  useEffect(() => {
    if (tab === 'history' && userDetail?.user) {
      setTxsLoading(true);
      adminApi.userTransactions(userDetail.user.id).then(res => {
        setTxs(res.data || []);
      }).catch(err => setMsg(err.message))
      .finally(() => setTxsLoading(false));
    }
  }, [tab, userDetail]);

  if (!userDetail?.user) return null;
  const u = userDetail.user;
  const stats = userDetail.stats || {};
  const orders = userDetail.orders || [];

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setMsg('');
    try {
      const res = await adminApi.uploadUserAvatar(u.id, file);
      setForm((prev) => ({ ...prev, avatarUrl: res.avatarUrl }));
      setMsg('Đã tải lên ảnh đại diện mới cho thành viên thành công!');
      if (onRefresh) onRefresh();
    } catch (err) {
      setMsg(err.message || 'Lỗi tải ảnh đại diện');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      await adminApi.updateUser(u.id, form);
      setMsg('Đã cập nhật thông tin thành viên thành công!');
      if (onRefresh) onRefresh();
    } catch (e) {
      setMsg(e.message || 'Lỗi cập nhật');
    } finally {
      setLoading(false);
    }
  };

  const handleAdjustBalance = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      await adminApi.adjustUserBalance(u.id, {
        amount: Number(walletForm.amount),
        note: walletForm.note,
        type: walletForm.type
      });
      setMsg('Đã điều chỉnh số dư thành công!');
      setWalletForm({ amount: '', note: '', type: walletForm.type });
      if (onRefresh) onRefresh();
    } catch (e) {
      setMsg(e.message || 'Lỗi điều chỉnh số dư');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto font-sans">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900 min-w-0 border border-slate-200 dark:border-slate-800">
        
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-4 sm:p-5 dark:border-slate-800">
          <div className="min-w-0 flex-1 flex items-center gap-3 sm:gap-4">
            <UserAvatar name={u.name} avatarUrl={form.avatarUrl || u.avatarUrl} size="md" className="w-12 h-12 shadow-sm border border-slate-200 dark:border-slate-700 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-800 dark:text-white truncate">
                Thành viên #{u.id} - {u.name}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 sm:gap-3 text-xs text-slate-500 flex-wrap font-medium">
                <span>Sub: <b className="text-sky-600 font-mono">{u.affSubId}</b></span>
                <span>Ref: <b className="font-mono">{u.referralCode}</b></span>
                <span>Role: <b className="text-brand-600 dark:text-brand-400">{u.role}</b></span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 shrink-0 cursor-pointer">
            <Icon name="x" size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 border-b border-slate-100 bg-slate-50 px-2 sm:px-4 pt-2 text-xs sm:text-sm font-semibold dark:border-slate-800 dark:bg-slate-900/50 overflow-x-auto overflow-y-hidden">
          <button onClick={() => setTab('info')} className={`shrink-0 border-b-2 px-3 sm:px-4 py-2.5 whitespace-nowrap font-bold transition-all cursor-pointer ${tab === 'info' ? 'border-brand-600 text-brand-600 dark:text-brand-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            👤 Hồ Sơ &amp; Thông Tin
          </button>
          <button onClick={() => setTab('wallet')} className={`shrink-0 border-b-2 px-3 sm:px-4 py-2.5 whitespace-nowrap font-bold transition-all cursor-pointer ${tab === 'wallet' ? 'border-brand-600 text-brand-600 dark:text-brand-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            💳 Quản Lý Số Dư
          </button>
          <button onClick={() => setTab('history')} className={`shrink-0 border-b-2 px-3 sm:px-4 py-2.5 whitespace-nowrap font-bold transition-all cursor-pointer ${tab === 'history' ? 'border-brand-600 text-brand-600 dark:text-brand-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            📜 Lịch Sử Đơn Hàng ({orders.length})
          </button>
          <button onClick={() => setTab('sessions')} className={`shrink-0 border-b-2 px-3 sm:px-4 py-2.5 whitespace-nowrap font-bold transition-all cursor-pointer ${tab === 'sessions' ? 'border-brand-600 text-brand-600 dark:text-brand-400' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
            🌐 Analytics IP &amp; Thiết bị ({(userDetail.sessions || []).length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-w-0 max-w-full space-y-4">
          {msg && (
            <div className="rounded-2xl bg-brand-50 border border-brand-200 px-4 py-3 text-xs sm:text-sm font-bold text-brand-900 dark:bg-brand-950/40 dark:border-brand-800 dark:text-brand-200 animate-fadeIn">
              {msg}
            </div>
          )}

          {tab === 'info' && (
            <form onSubmit={handleSaveInfo} className="space-y-5 min-w-0 max-w-full">
              {/* KHU VỰC CẬP NHẬT ẢNH ĐẠI DIỆN (AVATAR) */}
              <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-slate-50 p-4 border border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-700/80">
                <div className="relative group shrink-0">
                  <UserAvatar name={form.name} avatarUrl={form.avatarUrl} size="lg" className="w-20 h-20 text-2xl shadow-md border-2 border-white dark:border-slate-800" />
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-slate-900/60 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      Đang tải...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5 text-center sm:text-left min-w-0">
                  <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                    Ảnh Đại Diện (Avatar) của Thành Viên
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ảnh đại diện sẽ hiển thị chuẩn xác trên Bảng xếp hạng hoàn tiền, Bình luận và Hồ sơ cá nhân.
                  </p>
                  
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs transition active:scale-95 shadow-sm">
                      <span>🖼️ Tải ảnh đại diện lên</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarFileChange}
                        disabled={uploadingAvatar}
                        className="hidden"
                      />
                    </label>

                    {form.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, avatarUrl: '' }))}
                        className="px-3 py-2 rounded-xl bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-950/60 dark:text-red-300 text-xs font-bold transition"
                      >
                        Gỡ ảnh
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* THÔNG TIN THÀNH VIÊN */}
              <div className="grid gap-3.5 sm:grid-cols-2 min-w-0">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Họ và tên</span>
                  <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} className="input text-sm font-bold" required />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Số điện thoại</span>
                  <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="Ví dụ: 0912345678" className="input text-sm font-bold" />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Email</span>
                  <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} className="input text-sm" required />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">🎂 Ngày sinh (Date of birth)</span>
                  <input type="date" value={form.dateOfBirth} onChange={e => setForm({...form, dateOfBirth: e.target.value})} className="input text-sm" />
                </label>

                <div className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-500">Người giới thiệu</span>
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50">
                    {u.referredBy ? (
                      <span>
                        #{u.referredBy} - <b>{u.referrerName || 'N/A'}</b> ({u.referrerEmail || 'N/A'})
                      </span>
                    ) : (
                      <span className="text-slate-400">Không có (Đăng ký trực tiếp)</span>
                    )}
                  </div>
                </div>

                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">Link Avatar (URL trực tiếp)</span>
                  <input value={form.avatarUrl} onChange={e => setForm({...form, avatarUrl: e.target.value})} placeholder="https://..." className="input text-xs font-mono" />
                </label>
              </div>

              {/* NGÂN HÀNG & RÚT TIỀN */}
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <h3 className="mb-3 font-extrabold text-sm text-slate-800 dark:text-slate-200">Thông tin Ngân hàng & Ví Momo</h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-slate-500">Tên ngân hàng</span>
                    <input value={form.bankName} onChange={e => setForm({...form, bankName: e.target.value})} className="input text-xs" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-slate-500">Số tài khoản</span>
                    <input value={form.bankAccount} onChange={e => setForm({...form, bankAccount: e.target.value})} className="input text-xs font-mono" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-slate-500">Chủ tài khoản</span>
                    <input value={form.bankHolder} onChange={e => setForm({...form, bankHolder: e.target.value})} className="input text-xs font-bold" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-slate-500">Số điện thoại MoMo</span>
                    <input value={form.momoPhone} onChange={e => setForm({...form, momoPhone: e.target.value})} className="input text-xs font-mono" />
                  </label>
                </div>
              </div>

              {/* GHI CHÚ NỘI BỘ */}
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="block">
                  <span className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    <Icon name="edit" size={16} /> Ghi chú nội bộ Admin
                  </span>
                  <textarea rows="3" value={form.adminNotes} onChange={e => setForm({...form, adminNotes: e.target.value})} placeholder="User cheat, cần chú ý..." className="w-full rounded-2xl border-slate-200 bg-amber-50/70 p-3 text-xs dark:border-slate-700 dark:bg-amber-950/20 font-medium" />
                </label>
              </div>

              <div className="flex justify-end mt-4">
                <button type="submit" disabled={loading} className="btn-primary !px-6 !py-3 font-extrabold text-sm">
                  {loading ? 'Đang lưu...' : 'Lưu Thay Đổi Hồ Sơ'}
                </button>
              </div>
            </form>
          )}

          {tab === 'wallet' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900">
                  <div className="text-xs text-emerald-700 dark:text-emerald-300 font-bold">Số dư có thể rút</div>
                  <div className="text-lg font-black text-emerald-800 dark:text-emerald-200 mt-1">{formatVnd(u.balance || 0)}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-900">
                  <div className="text-xs text-amber-700 dark:text-amber-300 font-bold">Số dư chờ duyệt</div>
                  <div className="text-lg font-black text-amber-800 dark:text-amber-200 mt-1">{formatVnd(u.pendingBalance || 0)}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/30 dark:border-indigo-900">
                  <div className="text-xs text-indigo-700 dark:text-indigo-300 font-bold">Số dư tạm giữ (Hold)</div>
                  <div className="text-lg font-black text-indigo-800 dark:text-indigo-200 mt-1">{formatVnd(u.heldBalance || 0)}</div>
                </div>
              </div>

              <form onSubmit={handleAdjustBalance} className="space-y-3 p-4 rounded-2xl border border-slate-200 bg-slate-50 dark:bg-slate-800/40 dark:border-slate-700">
                <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Điều chỉnh số dư Admin</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Loại ví</label>
                    <select value={walletForm.type} onChange={e => setWalletForm({...walletForm, type: e.target.value})} className="input text-xs">
                      <option value="balance">Ví khả dụng (Có thể rút)</option>
                      <option value="pending">Ví chờ duyệt</option>
                      <option value="held">Ví tạm giữ (Hold)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Số tiền (Dương để cộng, Âm để trừ)</label>
                    <input type="number" value={walletForm.amount} onChange={e => setWalletForm({...walletForm, amount: e.target.value})} placeholder="Ví dụ: 50000 hoặc -20000" className="input text-xs font-mono font-bold" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">Lý do điều chỉnh</label>
                    <input value={walletForm.note} onChange={e => setWalletForm({...walletForm, note: e.target.value})} placeholder="Cộng thưởng sự kiện..." className="input text-xs" required />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={loading} className="btn-primary !px-5 !py-2.5 text-xs font-extrabold">
                    {loading ? 'Đang xử lý...' : 'Xác Nhận Điều Chỉnh'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === 'history' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                  Lịch sử Đơn hàng của thành viên ({orders.length} đơn)
                </h3>
                <span className="text-xs text-slate-500">
                  Tổng hoàn tiền: <b className="text-emerald-600 dark:text-emerald-400">{formatVnd(stats.cashbackSum || 0)}</b>
                </span>
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">Chưa có đơn hàng nào.</p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold uppercase">
                      <tr>
                        <th className="p-3">Sản phẩm &amp; Mã đơn</th>
                        <th className="p-3">Sàn</th>
                        <th className="p-3">Giá trị đơn</th>
                        <th className="p-3">Hoàn tiền / HH Sàn</th>
                        <th className="p-3">Trạng thái</th>
                        <th className="p-3">Ngày mua</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {orders.map(o => {
                        const isTk = o.platform === 'tiktok' || o.provider === 'riohub';
                        return (
                          <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="p-3">
                              <div className="flex items-center gap-2.5 min-w-[230px] max-w-[320px]">
                                {o.productImage && (
                                  <a
                                    href={o.productUrl || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="shrink-0 block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                                    title="Bấm để xem sản phẩm trên sàn"
                                  >
                                    <img
                                      src={o.productImage}
                                      alt={o.productName || o.orderId}
                                      className="h-10 w-10 object-cover transition-transform duration-200 hover:scale-110"
                                      loading="lazy"
                                    />
                                  </a>
                                )}
                                <div className="min-w-0 flex-1">
                                  <a
                                    href={o.productUrl || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-bold text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 line-clamp-1 block"
                                    title={o.productName || `Đơn #${o.orderId}`}
                                  >
                                    {o.productName || `Đơn hàng #${o.orderId}`}
                                  </a>
                                  <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                                    <span>#{o.orderId}</span>
                                    {o.productUrl && (
                                      <a
                                        href={o.productUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="rounded bg-emerald-500/10 px-1.5 py-0.2 font-sans text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                                      >
                                        🔗 Xem SP ↗
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${
                                  isTk
                                    ? 'bg-slate-900 text-cyan-300 dark:bg-cyan-950 dark:text-cyan-200'
                                    : 'bg-orange-500/15 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                                }`}
                              >
                                {isTk ? '🎵 Tóp Tóp' : '🛍️ Sộp Pe'}
                              </span>
                            </td>
                            <td className="p-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {formatVnd(o.orderAmount || 0)}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <div className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                +{formatVnd(o.cashbackAmount || 0)}
                              </div>
                              {Number(o.totalCommission || 0) > 0 && (
                                <div className="text-[10px] text-slate-400">
                                  HH sàn: {formatVnd(o.totalCommission)}
                                </div>
                              )}
                            </td>
                            <td className="p-3 whitespace-nowrap"><StatusPill status={o.status} /></td>
                            <td className="p-3 text-slate-400 whitespace-nowrap">
                              {new Date(o.purchaseTime || o.createdAt).toLocaleDateString('vi-VN')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'sessions' && (
            <div className="space-y-3">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">Analytics IP & Thiết bị Đăng nhập</h3>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold uppercase">
                    <tr>
                      <th className="p-3">Địa chỉ IP</th>
                      <th className="p-3">Thiết bị / Trình duyệt</th>
                      <th className="p-3">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(userDetail.sessions || []).map(s => (
                      <tr key={s.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="p-3 font-mono font-bold text-sky-600">{s.ipAddress}</td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{s.deviceInfo || s.userAgent}</td>
                        <td className="p-3 text-slate-400">{new Date(s.createdAt).toLocaleString('vi-VN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
