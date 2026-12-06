import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LinkConverter from '../components/LinkConverter';
import CheckinWidget from '../components/CheckinWidget';
import WelcomeModal from '../components/WelcomeModal';
import StatusPill from '../components/StatusPill';
import Icon from '../components/Icon';
import {
  formatVnd,
  walletApi,
  linksApi,
  publicApi,
} from '../lib/api';

export default function Dashboard() {
  const { user, refresh } = useAuth();
  const [summary, setSummary] = useState(null);
  const [txs, setTxs] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [links, setLinks] = useState([]);
  const [activeTab, setActiveTab] = useState('transactions'); // 'transactions' | 'withdrawals' | 'links'
  const [banners, setBanners] = useState([]);
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [currentBanner, setCurrentBanner] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => setCurrentBanner((c) => (c + 1) % banners.length), 4000);
    return () => clearInterval(t);
  }, [banners.length]);

  async function load() {
    try {
      const [summaryRes, txsRes, withdrawalsRes, linksRes] = await Promise.all([
        walletApi.summary().catch(() => null),
        walletApi.transactions().catch(() => ({ transactions: [] })),
        walletApi.withdrawals().catch(() => ({ withdrawals: [] })),
        linksApi.mine().catch(() => ({ links: [] })),
      ]);

      setSummary(summaryRes || { balance: 0, pendingBalance: 0, heldBalance: 0, referralCode: '' });
      setTxs(txsRes?.transactions || []);
      setWithdrawals(withdrawalsRes?.withdrawals || []);
      setLinks(linksRes?.links || []);
    } catch (e) {
      console.error(e);
      setSummary({ balance: 0, pendingBalance: 0, heldBalance: 0, referralCode: '' });
      setTxs([]);
      setWithdrawals([]);
      setLinks([]);
    }

    try {
      const config = await publicApi.config();
      setBannerEnabled(Boolean(config.bannerEnabled));
      if (config.bannerEnabled) {
        const bannersData = await publicApi.banners().catch(() => ({ data: [] }));
        setBanners(bannersData.data || []);
      }
    } catch {}

    await refresh();
  }

  useEffect(() => {
    load().catch(console.error);
  }, []);

  if (!summary) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-7xl items-center justify-center px-4">
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          <p className="text-sm font-semibold text-slate-500">Đang đồng bộ ví & tài khoản của bạn…</p>
        </div>
      </div>
    );
  }

  const balance = Number(summary.balance) || 0;
  const waiting =
    Number(summary.heldBalance || summary.heldCashback || 0) +
    Number(summary.pendingBalance || 0);
  const totalReceived = txs
    .filter((item) => Number(item.amount) > 0)
    .reduce((total, item) => total + Number(item.amount), 0);
  const firstName =
    typeof user?.name === 'string' && user.name.trim()
      ? user.name.trim().split(' ').slice(-1)[0]
      : 'bạn';

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1380px] overflow-x-clip space-y-5 px-3.5 py-4 sm:px-6 lg:px-8 lg:py-6">
      <WelcomeModal />

      {/* 1. KHỐI ĐẦU TRANG: THẺ SỐ DƯ VÍ & TẠO LINK MUA SẮM */}
      <section className="grid gap-4 xl:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="brand-panel flex flex-col justify-between rounded-[24px] p-5 shadow-float sm:p-7">
          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-100">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-300 animate-pulse" />
                VÍ TÍCH LŨY CASHZONE
              </div>
              <h1 className="text-xl font-extrabold tracking-[-0.03em] sm:text-2xl lg:text-3xl">
                Chào {firstName}, tiền hoàn của bạn ở đây.
              </h1>
              <p className="mt-1 max-w-md text-xs sm:text-sm leading-relaxed text-slate-300">
                Quản lý số dư khả dụng, đơn đang đối soát và biến động số dư tập trung tại một nơi.
              </p>
            </div>
            <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-brand-200 sm:inline-flex">
              <Icon name="wallet" size={22} />
            </span>
          </div>

          <div className="relative z-10 mt-5 pt-4 border-t border-white/10">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-300">Số dư khả dụng (Có thể rút)</div>
                <div className="mt-0.5 text-3xl font-black tracking-[-0.04em] sm:text-4xl text-emerald-300 tabular-nums">
                  {formatVnd(balance)}
                </div>
              </div>
              {summary.referralCode && (
                <Link
                  to="/referrals"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 border border-amber-300/30 px-3 py-1.5 text-[11px] font-black text-amber-200 hover:bg-amber-400/30 transition"
                >
                  <span>🎁 Mời bạn +50K · Mã: {summary.referralCode}</span>
                </Link>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <Link
                to="/withdraw"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs sm:text-sm font-extrabold text-brand-800 transition hover:-translate-y-0.5 hover:shadow-lg active:scale-95"
              >
                <span>Rút tiền ngay</span>
                <Icon name="arrow" size={15} />
              </Link>
              <Link
                to="/orders"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-white/15"
              >
                <span>Xem đơn hàng ({summary.totalOrders || 0})</span>
              </Link>
              <Link
                to="/missions"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/30"
              >
                <span>🎯 Nhiệm vụ +50K</span>
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/15"
                title="Cài đặt đăng nhập nhanh FaceID / Vân tay"
              >
                <span>🔐 FaceID / Vân tay</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="rounded-[24px] border border-[#e9ded1] bg-white p-4 shadow-[0_18px_45px_-30px_rgba(65,43,22,0.35)] dark:border-slate-700 dark:bg-slate-900 sm:p-5 w-full min-w-0 overflow-hidden flex flex-col justify-between">
          <div>
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.14em] text-shopee">
                  ⚡️ TẠO LINK TRONG 3 GIÂY
                </div>
                <h2 className="mt-0.5 text-base font-black text-ink dark:text-white sm:text-lg">
                  Tạo link hoàn tiền cho món bạn muốn mua
                </h2>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200">
                <Icon name="link" size={17} />
              </span>
            </div>

            <LinkConverter compact />
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">Hỗ trợ: Sộp Pe, Tóp Tóp Sốp, Điện Máy Xanh, VeXeRe, Là Zá Đà, Tiki...</span>
            <Link to="/guide" className="shrink-0 font-bold text-brand-700 dark:text-brand-300 hover:underline">
              Cách mua →
            </Link>
          </div>
        </div>
      </section>

      {/* 2. 4 THẺ CHỈ SỐ VÍ & TÍCH LŨY */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Metric
          icon="clock"
          label="Đang chờ đối soát"
          value={formatVnd(waiting)}
          hint="Tạm tính & chờ duyệt"
          tone="amber"
        />
        <Metric
          icon="activity"
          label="Tổng đã cộng ví"
          value={formatVnd(totalReceived)}
          hint="Tiền hoàn & thưởng"
          tone="green"
        />
        <Metric
          icon="orders"
          label="Tổng đơn tích lũy"
          value={summary.totalOrders || 0}
          hint="Sộp Pe · Tóp Tóp · Đối tác"
          tone="blue"
        />
        <Metric
          icon="referrals"
          label="Thưởng giới thiệu"
          value={formatVnd(summary.referralEarn)}
          hint="Mời bạn bè nhận +50K"
          tone="violet"
        />
      </section>

      {/* 3. ĐIỂM DANH TÍCH CHUỖI 7 NGÀY (THU GỌN) */}
      <CheckinWidget />

      {bannerEnabled && banners?.length > 0 && (
        <div className="relative rounded-2xl overflow-hidden aspect-[21/9] md:aspect-[4/1] bg-slate-100 dark:bg-slate-800 shadow-xs">
          {(Array.isArray(banners) ? banners : []).map((b, idx) => (
            <a
              key={b.id || idx}
              href={b.target_url || '#'}
              target={b.target_url ? '_blank' : '_self'}
              rel="noreferrer"
              className={`absolute inset-0 transition-opacity duration-1000 ${
                idx === currentBanner ? 'opacity-100 z-10' : 'opacity-0 z-0'
              }`}
            >
              <img src={b.image_url} alt="banner" className="w-full h-full object-cover" />
            </a>
          ))}
        </div>
      )}

      {/* 4. VÍ & BIẾN ĐỘNG SỐ DƯ TÍCH HỢP TRỰC TIẾP TRONG DASHBOARD */}
      <section
        id="wallet-history"
        className="rounded-[24px] border border-slate-200/90 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base sm:text-lg font-black text-ink dark:text-white flex items-center gap-2">
              <Icon name="wallet" size={19} className="text-brand-600 dark:text-brand-400" />
              <span>Ví & Biến Động Số Dư</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Theo dõi toàn bộ lịch sử cộng tiền hoàn, thưởng nhiệm vụ, lịch sử rút tiền và link đã tạo.
            </p>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-[11px] sm:text-xs font-extrabold overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'transactions'
                  ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Biến động ({txs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('withdrawals')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'withdrawals'
                  ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Lịch sử rút ({withdrawals.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('links')}
              className={`px-2 sm:px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition cursor-pointer ${
                activeTab === 'links'
                  ? 'bg-white dark:bg-slate-700 text-brand-700 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Link gần đây ({links.length})
            </button>
          </div>
        </div>

        {/* TAB 1: BIẾN ĐỘNG SỐ DƯ */}
        {activeTab === 'transactions' && (
          <div className="mt-3">
            {txs.length === 0 ? (
              <EmptyState text="Chưa có biến động số dư nào. Khi đơn hàng được duyệt hoặc bạn điểm danh, lịch sử cộng tiền sẽ hiển thị tại đây." />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto pr-1">
                {txs.slice(0, 20).map((tx) => {
                  const isPositive = Number(tx.amount) >= 0;
                  let dateStr = '—';
                  try {
                    const d = new Date(tx.createdAt || tx.created_at);
                    if (!isNaN(d)) dateStr = d.toLocaleString('vi-VN');
                  } catch {}
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isPositive
                              ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <Icon name={isPositive ? 'wallet' : 'withdraw'} size={16} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                            {tx.description ||
                              (tx.type === 'cashback_approved'
                                ? 'Hoàn tiền đơn hàng'
                                : tx.type === 'withdraw'
                                ? 'Rút tiền về tài khoản'
                                : tx.type === 'bonus'
                                ? 'Thưởng tích lũy hệ thống'
                                : 'Giao dịch ví')}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{dateStr}</div>
                        </div>
                      </div>
                      <div
                        className={`shrink-0 text-xs sm:text-sm font-black tabular-nums ${
                          isPositive
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatVnd(tx.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LỊCH SỬ RÚT TIỀN */}
        {activeTab === 'withdrawals' && (
          <div className="mt-3 space-y-3">
            {withdrawals.length === 0 ? (
              <EmptyState text="Bạn chưa có yêu cầu rút tiền nào. Khi số dư khả dụng từ 20.000đ, bạn có thể rút ngay về Ngân hàng hoặc MoMo." />
            ) : (
              <div className="space-y-2">
                {withdrawals.slice(0, 10).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-black tabular-nums text-ink dark:text-white">
                        {formatVnd(item.amount)}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-400">
                        {item.method === 'momo' ? 'Ví MoMo' : 'Ngân hàng'} ·{' '}
                        {new Date(item.createdAt || item.created_at).toLocaleDateString('vi-VN')}
                      </div>
                    </div>
                    <StatusPill status={item.status} />
                  </div>
                ))}
              </div>
            )}
            <div className="pt-1 flex justify-end">
              <Link to="/withdraw" className="btn-primary !px-4 !py-2 text-xs font-extrabold">
                Tạo lệnh rút tiền mới →
              </Link>
            </div>
          </div>
        )}

        {/* TAB 3: LINK ĐÃ TẠO GẦN ĐÂY */}
        {activeTab === 'links' && (
          <div className="mt-3">
            {links.length === 0 ? (
              <EmptyState text="Chưa có link nào. Hãy dán link sản phẩm Sộp Pe / Tóp Tóp ở ô phía trên để tạo link tích lũy." />
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {links.slice(0, 8).map((savedLink) => {
                  let dateStr = '—';
                  try {
                    const d = new Date(savedLink.createdAt || savedLink.created_at);
                    if (!isNaN(d)) dateStr = d.toLocaleDateString('vi-VN');
                  } catch {}
                  return (
                    <div
                      key={savedLink.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs sm:text-sm font-bold text-ink dark:text-white">
                          {savedLink.productName || 'Sản phẩm đã tạo link'}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{dateStr}</div>
                      </div>
                      <a
                        href={savedLink.shortUrl || savedLink.short_url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary shrink-0 !rounded-xl !px-3 !py-1.5 text-xs font-bold"
                      >
                        Mở mua
                        <Icon name="arrow" size={13} />
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

const metricTones = {
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300',
  green: 'bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-300',
  blue: 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-300',
};

function Metric({ icon, label, value, hint, tone }) {
  return (
    <div className="metric-card !p-3.5 sm:!p-4">
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold text-slate-400 truncate">{label}</div>
          <div className="mt-1 break-words text-base font-black tracking-[-0.03em] text-ink dark:text-white sm:text-xl tabular-nums">
            {value}
          </div>
          <div className="mt-0.5 hidden text-[10px] text-slate-400 sm:block truncate">{hint}</div>
        </div>
        <span className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl ${metricTones[tone]}`}>
          <Icon name={icon} size={16} />
        </span>
      </div>
    </div>
  );
}

function EmptyState({ text }) {
  return (
    <div className="flex min-h-28 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-950/40">
      {text}
    </div>
  );
}
