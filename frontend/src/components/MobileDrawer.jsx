import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatVnd } from '../lib/api';
import Icon from './Icon';
import { CashZoneAppIcon } from './Logo';
import UserAvatar from './UserAvatar';
import { isRunningInAppMode } from './AppWelcomeGate';

function isStaff(user) {
  return ['admin', 'super_admin', 'finance', 'support'].includes(user?.role);
}

export default function MobileDrawer({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const [copied, setCopied] = useState(false);
  const inAppMode = isRunningInAppMode();

  if (!isOpen) return null;

  const handleCopyRef = () => {
    if (user?.referralCode) {
      navigator.clipboard?.writeText(user.referralCode)?.catch?.(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm lg:hidden animate-fade-in" onClick={onClose}>
      <div
        className="relative flex h-full w-[85%] max-w-[340px] flex-col bg-white dark:bg-slate-950 shadow-2xl overflow-y-auto no-scrollbar border-l border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="relative bg-gradient-to-br from-brand-700 via-brand-800 to-slate-900 p-5 text-white shadow-md">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 rounded-full bg-white/10 p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
          >
            <Icon name="x" size={18} />
          </button>

          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <UserAvatar user={user} size="lg" className="shrink-0 ring-2 ring-white/30 shadow-md" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-black leading-tight text-white">{user.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-white/80">
                    <span>Mã GT: <strong className="font-mono text-emerald-300">{user.referralCode || '—'}</strong></span>
                    {user.referralCode && (
                      <button
                        type="button"
                        onClick={handleCopyRef}
                        className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-white/30"
                      >
                        {copied ? '✓ Đã chép' : 'Chép'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-white/10 px-3.5 py-2 backdrop-blur-md">
                <span className="text-xs text-white/80">Số dư khả dụng</span>
                <span className="text-sm font-black text-emerald-300">{formatVnd(user.balance || 0)}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-3 py-2">
              <div className="text-base font-black text-white">Chào mừng tới CashZone.Vn</div>
              <p className="text-xs text-white/80">Đăng nhập để xem tiền hoàn và lấy link mua sắm</p>
              <div className="flex gap-2 pt-1">
                <Link to="/login" onClick={onClose} className="flex-1 rounded-xl bg-white px-3 py-2 text-center text-xs font-black text-brand-800 shadow">
                  Đăng nhập
                </Link>
                <Link to="/register" onClick={onClose} className="flex-1 rounded-xl bg-emerald-500 px-3 py-2 text-center text-xs font-black text-white shadow">
                  Đăng ký
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Menu Body — 4 Compact Visual Categories */}
        <div className="flex-1 space-y-5 p-4 text-xs font-bold">
          
          {/* Nhóm 1: TÀI KHOẢN & VÍ */}
          {user && (
            <div className="space-y-1">
              <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Tài khoản & Ví</div>
              <Link to="/wallet" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Icon name="wallet" size={17} />
                </span>
                <span>Ví của tôi & Biến động số dư</span>
              </Link>
              <Link to="/withdraw" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Icon name="withdraw" size={17} />
                </span>
                <span>Yêu cầu rút tiền VietQR / MoMo</span>
              </Link>
              <Link to="/orders" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                  <Icon name="orders" size={17} />
                </span>
                <span>Quản lý đơn hàng & Khai báo</span>
              </Link>
              <Link to="/saved" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  <Icon name="bookmark" size={17} />
                </span>
                <span>Sản phẩm đã lưu (Wishlist)</span>
              </Link>
            </div>
          )}

          {/* Nhóm 2: SĂN THƯỞNG & ĐỒNG BỘ */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Săn thưởng & Đồng bộ</div>
            <Link to="/links" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300">
                <Icon name="link" size={17} />
              </span>
              <span>Tạo link hoàn tiền siêu tốc</span>
            </Link>
            {!inAppMode && (
              <Link to="/app" onClick={onClose} className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-emerald-50/90 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/80 dark:border-emerald-800/70 px-3 py-2.5 text-slate-800 hover:bg-emerald-100 dark:text-slate-100 transition-all shadow-xs group">
                <CashZoneAppIcon className="h-8 w-8 rounded-xl shadow-sm ring-1 ring-emerald-500/40 group-hover:scale-105 transition-transform" />
                <div className="flex flex-1 items-center justify-between">
                  <span className="font-black text-emerald-950 dark:text-emerald-100">Cài App CashZone (+5K)</span>
                  <span className="rounded-md bg-gradient-to-r from-emerald-600 to-teal-600 px-1.5 py-0.5 text-[9px] font-black text-white shadow-xs">MỚI</span>
                </div>
              </Link>
            )}
            <Link to="/missions" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                <Icon name="gift" size={17} />
              </span>
              <div className="flex flex-1 items-center justify-between">
                <span>Nhiệm Vụ Săn Thưởng</span>
                <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950 animate-pulse">HOT +50K</span>
              </div>
            </Link>
            <Link to="/rewards" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Icon name="calendar" size={17} />
              </span>
              <div className="flex flex-1 items-center justify-between">
                <span>🔥 Điểm Danh Nhận Tiền & Quà</span>
                <span className="rounded-md bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-white animate-pulse">FREE</span>
              </div>
            </Link>
            <Link to="/vouchers" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
                <Icon name="tag" size={17} />
              </span>
              <span>Mã giảm giá & Săn Voucher</span>
            </Link>
            <Link to="/deals" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                <Icon name="flame" size={17} />
              </span>
              <span>Săn Deal hot mỗi ngày</span>
            </Link>
          </div>

          {/* Nhóm 3: CỘNG ĐỒNG & BỎ TÚI */}
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Cộng đồng & Hợp tác</div>
            <Link to="/referrals" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Icon name="users" size={17} />
              </span>
              <span>Giới thiệu bạn bè (Hoa hồng MLM 5%)</span>
            </Link>
            <Link to="/guide?tab=telegram" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300">
                <Icon name="bot" size={17} />
              </span>
              <span>Hướng dẫn Bot Telegram</span>
            </Link>
            <Link to="/blog" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Icon name="file" size={17} />
              </span>
              <span>Tin tức & Mẹo mua sắm</span>
            </Link>
          </div>

          {/* Nhóm 4: HỒ SƠ & BẢO MẬT */}
          {user && (
            <div className="space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Tài khoản & Bảo mật</div>
              <Link to="/profile" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Icon name="settings" size={17} />
                </span>
                <span>Cấu hình hồ sơ & Bảo mật phiên</span>
              </Link>

              {isStaff(user) && (
                <Link to="/admin" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-shopee font-black bg-shopee/10 dark:bg-shopee/20">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-shopee text-white">
                    <Icon name="admin" size={17} />
                  </span>
                  <span>👑 Trang Quản Trị Admin</span>
                </Link>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  logout();
                }}
                className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                  <Icon name="logout" size={17} />
                </span>
                <span>Đăng xuất khỏi ví CashZone</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
