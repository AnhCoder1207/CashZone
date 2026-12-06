import { useState } from 'react';
import { Link } from 'react-router-dom';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import Icon from '../components/Icon';
import { apiFetch } from '../lib/api';

export default function DeleteAccount() {
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!emailOrPhone.trim()) {
      return setError('Vui lòng nhập Email hoặc Số điện thoại đăng ký');
    }
    setError('');
    setLoading(true);

    try {
      await apiFetch('/public/request-account-deletion', {
        method: 'POST',
        body: { emailOrPhone, reason },
      });
      setSubmitted(true);
    } catch (err) {
      setError(err.message || 'Có lỗi xảy ra. Vui lòng thử lại sau.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <WorkspacePageHeader
        title="Yêu Cầu Xóa Tài Khoản"
        subtitle="Quy trình minh bạch tuân thủ chính sách Bảo mật Quyền riêng tư của Apple App Store & Google Play Store"
      />

      <div className="card space-y-6">
        <div className="space-y-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-600 dark:text-amber-400">
            <Icon name="shield" size={18} />
            <span>Chính Sách Bảo Vệ Dữ Liệu Cá Nhân (GDPR & Store Compliance)</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Theo quy định của Apple App Store và Google Play Store, người dùng CashZone có toàn quyền yêu cầu xóa hoàn toàn tài khoản và các dữ liệu định danh cá nhân liên quan.
          </p>
        </div>

        {submitted ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-900/40 dark:bg-emerald-950/30">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-300">
              ✅
            </div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Đã Gửi Yêu Cầu Xóa Tài Khoản Thành Công
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
              Hệ thống CashZone đã tiếp nhận yêu cầu xóa tài khoản dành cho <strong>{emailOrPhone}</strong>. Bộ phận hỗ trợ sẽ tiến hành xác minh và hủy dữ liệu trong vòng 24 - 48 giờ làm việc.
            </p>
            <div className="mt-6">
              <Link to="/" className="btn-primary py-2.5 px-6 text-xs font-bold">
                Trở về Trang Chủ
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                Email hoặc Số điện thoại tài khoản cần xóa <span className="text-rose-500">*</span>
              </label>
              <input
                className="input text-base"
                type="text"
                value={emailOrPhone}
                onChange={(e) => setEmailOrPhone(e.target.value)}
                placeholder="Nhập email hoặc SĐT đăng ký tại CashZone..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
                Lý do muốn xóa tài khoản (Tùy chọn)
              </label>
              <textarea
                className="input text-sm w-full"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Cho chúng mình biết lý do bạn muốn ngừng sử dụng dịch vụ..."
              />
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 space-y-2 dark:bg-slate-900 dark:border-slate-800">
              <div className="font-bold text-slate-800 dark:text-slate-200">⚠️ Lưu ý quan trọng khi xóa tài khoản:</div>
              <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed">
                <li>Toàn bộ số dư ví hoàn tiền chưa rút sẽ bị hủy vĩnh viễn và không thể khôi phục.</li>
                <li>Lịch sử đơn hàng hoàn tiền và đường dẫn mua sắm đã tạo sẽ dừng hoạt động.</li>
                <li>Dữ liệu cá nhân (Email, SĐT, STK Ngân hàng) sẽ được ẩn danh hoặc loại bỏ triệt để.</li>
              </ul>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Link to="/profile" className="text-xs font-bold text-slate-400 hover:text-slate-600">
                ← Quay lại Hồ sơ
              </Link>
              <button
                type="submit"
                disabled={loading}
                className="rounded-xl bg-rose-600 px-6 py-3 text-xs font-black text-white hover:bg-rose-700 disabled:opacity-50 shadow-md transition"
              >
                {loading ? 'Đang gửi...' : 'Xác Nhận Gửi Yêu Cầu Xóa'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
