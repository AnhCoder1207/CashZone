import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import { CashZoneAppIcon } from '../components/Logo';
import LinkConverter from '../components/LinkConverter';
import MerchantGrid from '../components/MerchantGrid';
import TipsModal, { openTipsAgain } from '../components/TipsModal';
import { formatVnd, publicApi } from '../lib/api';
import { setPageSeo } from '../utils/seo';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Dán link hoặc mở qua App',
    desc: 'Copy link sản phẩm từ sàn TMĐT dán vào CashZone (hoặc mở trực tiếp trên App) để kích hoạt hoàn tiền.',
    tag: 'Chỉ mất 3 giây',
    icon: 'link',
    tone: 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300',
  },
  {
    step: '02',
    title: 'Mua sắm như bình thường',
    desc: 'Giá sản phẩm, mã giảm giá và phí ship giữ nguyên 100% trên sàn. Đơn hàng được đồng bộ tự động vào ví.',
    tag: 'Không tăng giá',
    icon: 'activity',
    tone: 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300',
  },
  {
    step: '03',
    title: 'Nhận tiền & rút Bank/MoMo',
    desc: 'Sau khi đơn hoàn tất đối soát, tiền hoàn chuyển sang khả dụng để rút về Ngân hàng hoặc MoMo.',
    tag: 'Rút từ 20.000đ',
    icon: 'wallet',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
];

const FAQS = [
  {
    q: 'CashZone có yêu cầu đăng nhập tài khoản sàn TMĐT hay nạp tiền không?',
    a: 'Tuyệt đối KHÔNG. Bạn không bao giờ cần cung cấp mật khẩu tài khoản mua sắm hay nạp bất kỳ khoản tiền nào. Bạn chỉ cần dán đường dẫn sản phẩm vào CashZone để tạo link chuyển hướng hợp lệ rồi đặt mua ngay trên ứng dụng sàn chính chủ.',
  },
  {
    q: 'Mua qua CashZone có bị tăng giá hoặc mất mã giảm giá sàn không?',
    a: 'Không. Giá bán, voucher của shop/sàn và mã Freeship giữ nguyên 100%. CashZone nhận hoa hồng tiếp thị liên kết từ ngân sách quảng cáo của sàn rồi chia lại phần lớn vào ví của bạn — hoàn toàn miễn phí.',
  },
  {
    q: 'Dùng App CashZone hoặc Bot Telegram có lợi gì hơn trình duyệt?',
    a: 'App CashZone và Bot Telegram giúp mở thẳng ứng dụng sàn chỉ với 1 chạm, hạn chế tối đa lỗi rớt đơn do trình duyệt chặn cookie, nhận thông báo biến động ví & điểm danh mỗi ngày, đồng thời tặng +5.000đ chào mừng khi cài App.',
  },
  {
    q: 'Khi nào tôi có thể rút tiền về Ngân hàng hoặc MoMo? Có mất phí không?',
    a: 'Chỉ cần số dư khả dụng đạt từ 20.000đ (không phải chờ đủ 50.000đ như nhiều nền tảng khác), bạn có thể tạo lệnh rút về Ngân hàng (VietQR) hoặc Ví MoMo hoàn toàn miễn phí sau khi đơn hoàn tất đối soát (khoảng 7 ngày sau khi nhận hàng).',
  },
];

export default function Home() {
  const { user } = useAuth();
  const [cfg, setCfg] = useState(null);
  const [stats, setStats] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    setPageSeo({
      title: 'CashZone.vn | Nền Tảng Hoàn Tiền Mua Sắm Đa Sàn & Tiết Kiệm Thông Minh',
      description:
        'Dán link sản phẩm từ các sàn TMĐT hoặc dùng App CashZone để nhận hoàn tiền tự động vào ví. Nền tảng tiếp thị liên kết độc lập, rút về Ngân hàng hoặc MoMo từ 20.000đ.',
      canonicalUrl: 'https://cashzone.vn/',
    });
    publicApi.config().then(setCfg).catch(() => {});
    publicApi.stats().then(setStats).catch(() => {});
  }, []);

  const minWithdraw = Number(cfg?.minWithdraw ?? cfg?.growth?.minWithdraw ?? 20000);
  const holdDays = cfg?.holdDays ?? 7;

  return (
    <div className="home-index overflow-x-clip bg-[#fffdf9] dark:bg-slate-950">
      <TipsModal autoOpen={false} />

      {/* Top Conversion Strip */}
      <div className="bg-slate-950 px-4 py-2 text-center text-[11px] font-bold text-slate-200 sm:text-xs">
        <span>🎉 </span>
        <span className="text-emerald-400 font-extrabold">CashZone.vn</span> — Hoàn tiền mua sắm đa sàn tự động, rút về Bank/MoMo.{' '}
        <Link to="/app" className="ml-1 inline-flex items-center gap-0.5 text-amber-300 underline-offset-2 hover:underline">
          Tải App nhận +5.000đ →
        </Link>
      </div>

      {/* HERO SECTION: Google Ads Landing & Dual Conversion (Register + App) */}
      <section className="border-b border-[#eadfd0] bg-gradient-to-b from-[#fffaf2] to-[#fffdf9] dark:border-slate-800 dark:from-slate-950 dark:to-slate-950">
        <div className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:px-6 sm:pb-12 sm:pt-10">
          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            {/* Left: Value Prop + Primary CTAs */}
            <div className="min-w-0 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-extrabold text-emerald-700 shadow-2xs dark:border-emerald-800/60 dark:bg-slate-900 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Rút từ {formatVnd(minWithdraw)} · Không chờ đủ 50K hay đợi 60 ngày</span>
              </div>

              <h1 className="text-3xl font-black leading-[1.14] tracking-[-0.035em] text-slate-900 dark:text-white sm:text-[2.65rem]">
                Dán link là hoàn tiền,{' '}
                <span className="text-emerald-600 dark:text-emerald-400">
                  rút từ {formatVnd(minWithdraw)} miễn phí.
                </span>
              </h1>

              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Mua sắm trực tuyến đa sàn (Sộp Pe, Tóp Tóp Sốp, Lazada, Agoda, VeXeRe, CellphoneS...) như bình thường — giữ nguyên 100% mã giảm giá &amp; Freeship. <strong>Không đòi mật khẩu tài khoản sàn, không nạp tiền</strong>, rút thẳng về Ngân hàng hoặc MoMo.
              </p>

              {/* Trust Badges (Anti-Scam & Fast Withdrawal Proof) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <TrustItem text="Không đòi mật khẩu sàn" />
                <TrustItem text="Giữ nguyên 100% mã giảm giá" />
                <TrustItem text={`Rút Bank / MoMo từ ${formatVnd(minWithdraw)} (0đ phí)`} />
              </div>

              {/* Dual Conversion CTAs: Register + App */}
              {!user ? (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <Link
                      to="/register"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.99]"
                    >
                      <span>Đăng ký miễn phí ngay</span>
                      <Icon name="arrow" size={16} />
                    </Link>

                    <Link
                      to="/app"
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-900 px-5 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      <CashZoneAppIcon className="w-6 h-6 rounded-md" />
                      <span>Tải App CashZone (+5.000đ)</span>
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Đã có tài khoản?{' '}
                      <Link to="/login" className="font-bold text-emerald-700 hover:underline dark:text-emerald-400">
                        Đăng nhập ngay
                      </Link>
                    </span>
                    <span>·</span>
                    <a href="#tao-link" className="font-bold text-slate-700 hover:underline dark:text-slate-200">
                      Thử dán link không cần đăng nhập ↓
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500"
                  >
                    <span>Vào Ví của tôi</span>
                    <Icon name="arrow" size={16} />
                  </Link>
                  <Link
                    to="/app"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-extrabold text-slate-800 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <span>📲 Mở / Tải App</span>
                  </Link>
                </div>
              )}

              {/* Compact Stats Strip */}
              <div className="grid grid-cols-3 overflow-hidden rounded-2xl border border-[#e9ded1] bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <Stat
                  value={stats ? (stats.members || 0).toLocaleString('vi-VN') : '—'}
                  label="Thành viên"
                />
                <Stat
                  value={stats ? (stats.clicks || 0).toLocaleString('vi-VN') : '—'}
                  label="Lượt tạo link"
                />
                <Stat
                  value={stats ? compactMoney(stats.paidCashback) : '—'}
                  label="Đã hoàn tiền"
                />
              </div>
            </div>

            {/* Right: Instant LinkConverter + App Install Card */}
            <div className="min-w-0 space-y-3">
              <div
                id="tao-link"
                className="scroll-mt-24 rounded-3xl border border-[#e9ded1] bg-white p-4 sm:p-5 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.28)] dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.12em] text-orange-600 dark:text-orange-400">
                      ⚡ KIỂM TRA TIỀN HOÀN TRONG 3 GIÂY
                    </div>
                    <h2 className="mt-0.5 text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      Dán link sản phẩm muốn mua
                    </h2>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <Icon name="link" size={17} />
                  </span>
                </div>

                <LinkConverter compact />

                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                  <span>Hỗ trợ đa sàn TMĐT, Du lịch, Vé xe &amp; F&amp;B...</span>
                  <button
                    type="button"
                    onClick={openTipsAgain}
                    className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Mẹo tránh mất đơn →
                  </button>
                </div>
              </div>

              {/* Compact App Conversion Card */}
              <Link
                to="/app"
                className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950 p-3.5 text-white shadow-md transition hover:shadow-lg"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CashZoneAppIcon className="h-10 w-10 rounded-xl shadow-sm ring-1 ring-white/20" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300 border border-emerald-400/30">
                        App CashZone
                      </span>
                      <span className="text-[11px] text-slate-300 truncate">Android · iOS</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs sm:text-sm font-extrabold text-white">
                      Cài App nhận ngay +5.000đ &amp; mua 1 chạm
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-black text-slate-950">
                  Cài ngay
                </span>
              </Link>

              {/* Quick Lead Magnet Strip: Free Highlands QR + Deal 1K (Cho khách mới chưa có sẵn link) */}
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/highlands-vouchers"
                  className="group flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 transition hover:border-amber-300 hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-lg dark:bg-amber-900/50">
                    ☕
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-amber-950 dark:text-amber-200">
                      Mã QR Highlands
                    </div>
                    <div className="truncate text-[11px] font-semibold text-amber-800/80 dark:text-amber-300/80">
                      Mua 2 Tặng 1 miễn phí
                    </div>
                  </div>
                </Link>

                <Link
                  to="/deals"
                  className="group flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 p-3 transition hover:border-rose-300 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-rose-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-lg dark:bg-rose-900/50">
                    🔥
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-black text-rose-950 dark:text-rose-200">
                      Săn Deal 1K / 9K
                    </div>
                    <div className="truncate text-[11px] font-semibold text-rose-800/80 dark:text-rose-300/80">
                      Flash Sale kèm hoàn tiền
                    </div>
                  </div>
                </Link>
              </div>
            </div>
          </div>

          {/* Partner Merchants */}
          <div className="mt-8">
            <MerchantGrid />
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (3 Compact Steps) */}
      <section className="py-10 sm:py-14 bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <div className="text-[11px] font-black uppercase tracking-[0.14em] text-emerald-600 dark:text-emerald-400">
              Quy trình đơn giản
            </div>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              3 bước nhận hoàn tiền mỗi đơn hàng
            </h2>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="flex items-center justify-between">
                  <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${item.tone}`}>
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-600 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
                    {item.tag}
                  </span>
                </div>
                <h3 className="mt-3.5 text-base font-black text-slate-900 dark:text-white">
                  {item.step}. {item.title}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* APP ADVANTAGE + GOOGLE ADS TRANSPARENCY SECTION */}
      <section className="border-y border-[#eadfd0] bg-[#fff9f0] py-10 dark:border-slate-800 dark:bg-slate-900/40 sm:py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-5 md:grid-cols-2">
          {/* App Conversion Block */}
          <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-lg flex flex-col justify-between">
            <div>
              <span className="inline-block rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                Trải nghiệm tốt nhất trên di động
              </span>
              <h3 className="mt-3 text-xl sm:text-2xl font-black leading-snug">
                Chuyển qua App CashZone để giữ trọn tiền hoàn
              </h3>
              <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  Mở thẳng ứng dụng sàn TMĐT, hạn chế rớt cookie
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  Nhận thông báo ghi nhận đơn &amp; nhắc điểm danh mỗi ngày
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  Tặng ngay +5.000đ vào ví cho lần cài đặt đầu tiên
                </li>
              </ul>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                to="/app"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs sm:text-sm font-black text-slate-950 hover:bg-emerald-400 transition"
              >
                <span>Tải App miễn phí</span>
                <Icon name="arrow" size={14} />
              </Link>
              {!user && (
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-slate-700 transition"
                >
                  Đăng ký tài khoản
                </Link>
              )}
            </div>
          </div>

          {/* Transparency & Compliance Block */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
            <div>
              <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Cam kết minh bạch 3 KHÔNG
              </span>
              <h3 className="mt-3 text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
                An toàn, rõ ràng từ ngày đầu
              </h3>
              <ul className="mt-4 space-y-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                  <span><b>Không thu phí:</b> Đăng ký, đổi link và rút tiền về Bank/MoMo đều miễn phí.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                  <span><b>Không đội giá:</b> Tiền hoàn trích từ ngân sách tiếp thị của sàn TMĐT, giá sản phẩm giữ nguyên.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                  <span><b>Đối soát rõ ràng:</b> Theo dõi trạng thái từng đơn hàng, khả dụng sau ~{holdDays} ngày nhận hàng.</span>
                </li>
              </ul>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-bold text-slate-500 dark:text-slate-400">
              <Link to="/guide" className="hover:text-emerald-600 hover:underline">Hướng dẫn chi tiết</Link>
              <Link to="/terms" className="hover:text-emerald-600 hover:underline">Điều khoản sử dụng</Link>
              <Link to="/privacy" className="hover:text-emerald-600 hover:underline">Chính sách bảo mật</Link>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT FAQ ACCORDION */}
      <section className="py-10 sm:py-14 bg-white dark:bg-slate-950">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Câu hỏi thường gặp
          </h2>

          <div className="mt-6 space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white"
                  >
                    <span>{item.q}</span>
                    <span className="shrink-0 text-slate-400">{isOpen ? '▲' : '▼'}</span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-200/70 px-4 py-3 text-xs sm:text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CONVERSION CTA */}
      <section className="border-t border-[#eadfd0] bg-[#fff4e4] px-4 py-10 text-center dark:border-slate-800 dark:bg-slate-900 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-xl">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {user ? 'Sẵn sàng hoàn tiền đơn hàng tiếp theo?' : 'Tạo tài khoản & nhận hoàn tiền ngay'}
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Miễn phí 100%, không cần thẻ tín dụng. Hỗ trợ cả Web và App Android/iOS.
          </p>
          <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
            {!user ? (
              <>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-500 transition"
                >
                  <span>Đăng ký miễn phí</span>
                  <Icon name="arrow" size={15} />
                </Link>
                <Link
                  to="/app"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <span>📲 Tải App (+5.000đ)</span>
                </Link>
              </>
            ) : (
              <>
                <a
                  href="#tao-link"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white shadow-md hover:bg-emerald-500 transition"
                >
                  <span>Dán link mua ngay</span>
                  <Icon name="arrow" size={15} />
                </a>
                <Link
                  to="/app"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-6 py-3 text-sm font-extrabold text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <CashZoneAppIcon className="w-6 h-6 rounded-md" />
                  <span>Tải App CashZone</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function TrustItem({ text }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
        <Icon name="check" size={11} strokeWidth={2.8} />
      </span>
      {text}
    </span>
  );
}

function Stat({ value, label }) {
  return (
    <div className="min-w-0 border-r border-[#eee4d9] px-2 py-3 text-center last:border-r-0 dark:border-slate-800 sm:px-4 sm:py-3.5">
      <div className="break-words text-sm font-black tracking-tight text-slate-900 dark:text-white sm:text-lg">
        {value}
      </div>
      <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
    </div>
  );
}

function compactMoney(value) {
  const amount = Number(value || 0);
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} tỷ`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} triệu`;
  }
  return formatVnd(amount);
}
