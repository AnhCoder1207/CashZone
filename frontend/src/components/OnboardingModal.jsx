import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../lib/api';
import Icon from './Icon';

export default function OnboardingModal() {
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [referrerName, setReferrerName] = useState(null);
  const [checkingRef, setCheckingRef] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Check if onboarding is needed: user exists, hasn't dismissed, and missing phone or referredBy
  useEffect(() => {
    if (!user) {
      setOpen(false);
      return;
    }
    const dismissed = localStorage.getItem(`onboarding_dismissed_${user.id}`);
    // If user lacks phone AND has no referredBy, or is newly registered
    if (!dismissed && (!user.phone || !user.referredBy)) {
      setPhone(user.phone || '');
      setOpen(true);
    } else {
      setOpen(false);
    }
  }, [user]);

  // Check referrer code on typing
  useEffect(() => {
    const q = referralCode.trim();
    if (!q || q.length < 3) {
      setReferrerName(null);
      return;
    }
    const timer = setTimeout(async () => {
      setCheckingRef(true);
      try {
        const res = await authApi.referrer(q);
        if (res.found) {
          setReferrerName(res.name);
        } else {
          setReferrerName(false);
        }
      } catch {
        setReferrerName(false);
      } finally {
        setCheckingRef(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [referralCode]);

  async function handleDismiss() {
    if (user?.id) {
      localStorage.setItem(`onboarding_dismissed_${user.id}`, 'true');
    }
    if (!user?.referredBy) {
      try {
        const res = await authApi.onboarding({ skipReferral: true });
        if (res.user) setUser(res.user);
      } catch (err) {}
    }
    setOpen(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authApi.onboarding({
        phone: phone.trim() || undefined,
        referralCode: referralCode.trim() || undefined,
      });
      if (res.user) {
        setUser(res.user);
      }
      handleDismiss();
    } catch (err) {
      setError(err.message || 'Cập nhật thông tin thất bại');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open || !user) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
              <Icon name="sparkles" size={20} />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Chào mừng bạn đến CashZone!
              </h3>
              <p className="text-xs text-slate-500">Hoàn thiện tài khoản để nhận ưu đãi</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            title="Đóng"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-3 space-y-4">
          {!user.phone && (
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Số điện thoại (Zalo / SMS)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ví dụ: 0912345678"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Dùng để nhận thông báo hoàn tiền & đối soát rút tiền nhanh chóng.
              </p>
            </div>
          )}

          {!user.referredBy && (
            <div>
              <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Mã giới thiệu (nếu có)
              </label>
              <div className="relative mt-1">
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="Nhập mã hoặc SĐT người mời"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium uppercase tracking-wider text-slate-900 outline-none transition focus:border-brand-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white"
                />
                {checkingRef && (
                  <span className="absolute right-3 top-3 text-[11px] text-slate-400">
                    Đang kiểm tra…
                  </span>
                )}
              </div>

              {referrerName && (
                <div className="mt-1.5 flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <Icon name="check" size={14} />
                  <span>Người giới thiệu: {referrerName}</span>
                </div>
              )}
              {referrerName === false && referralCode.length >= 3 && (
                <div className="mt-1.5 text-xs text-rose-500">
                  Không tìm thấy người giới thiệu phù hợp
                </div>
              )}

              <p className="mt-1 text-[11px] text-slate-400">
                * Mỗi tài khoản chỉ được nhập mã giới thiệu 1 lần duy nhất.
              </p>
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Bỏ qua
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary !px-5 !py-2.5 text-xs font-bold"
            >
              {submitting ? 'Đang lưu…' : 'Xác nhận & Hoàn tất'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
