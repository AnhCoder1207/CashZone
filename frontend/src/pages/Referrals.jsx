import { useEffect, useState, useMemo } from 'react';
import Icon from '../components/Icon';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { useAuth } from '../context/AuthContext';
import { formatVnd, publicApi, walletApi } from '../lib/api';
import { safeCopyText } from '../lib/clipboard';

function buildViralTemplates(referralLink, referralCode, directRate = 20) {
  const link = referralLink || 'https://cashzone.vn/register';
  const code = referralCode || 'CASHZONE';
  return [
    {
      id: 'zalo_dm',
      badge: '💬 Nhắn bạn bè Zalo / Messenger',
      title: 'Tin nhắn rủ bạn thân săn hoàn tiền',
      desc: 'Tự nhiên, thân thiện, tỷ lệ bạn bè bấm đăng ký cao nhất (65%+)',
      content: `Ê hay mua đồ trên Sộp Pe với Tóp Tóp Sốp đúng không? Trước khi bấm thanh toán nhớ copy link sản phẩm dán qua web CashZone.vn này nhé, được hoàn lại tới 25.8% tiền mặt rút thẳng về tài khoản ngân hàng luôn á (vẫn áp được mã Freeship với Voucher sàn như bình thường).\n\nĐăng ký qua link mời của mình để nhận thưởng thành viên mới nhé:\n👉 ${link}\n(Mã giới thiệu: ${code})`,
    },
    {
      id: 'comment_seed',
      badge: '🔥 Comment dạo Group / Tóp Tóp',
      title: 'Bình luận dưới bài viết Săn Sale / Review',
      desc: 'Ngắn gọn, gây tò mò, cực hợp đi comment dưới các bài hỏi mua đồ Sộp Pe/TikTok',
      content: `Mẹo nhỏ cho ai hay chốt đơn Sộp Pe & Tóp Tóp Sốp: Trước khi mua mọi người dán link sản phẩm vào CashZone.vn để kiểm tra xem giá hiện tại có phải đáy lịch sử 90 ngày không, lại còn được hoàn lại tới 25% tiền mặt rút về ngân hàng thật 100%. Mình mới rút về MB Bank xong, link đăng ký nhận thưởng đơn đầu ở đây nhé: ${link}`,
    },
    {
      id: 'fb_post',
      badge: '📝 Bài đăng Facebook / Hội nhóm',
      title: 'Bài viết chia sẻ kinh nghiệm tiết kiệm tiền triệu',
      desc: 'Bài viết Storytelling hoàn chỉnh để đăng tường cá nhân hoặc Group Mua Sắm',
      content: `💸 BÍ KÍP LẤY LẠI TIỀN TRIỆU MỖI THÁNG KHI MUA SHOPEE & TÓP TÓP SỐP MÀ ÍT NGƯỜI ĐỂ Ý!\n\nTrước giờ mình cứ tưởng áp Voucher trên sàn là hết cỡ rồi, hóa ra các cao thủ săn sale đều dùng thêm bước Hoàn Tiền (Cashback) qua CashZone.vn.\n\n✅ Cách làm siêu dễ chỉ mất 5 giây:\n1️⃣ Copy link món đồ định mua trên Sộp Pe hoặc Tóp Tóp Sốp.\n2️⃣ Dán vào web CashZone để kích hoạt hoàn tiền (lên tới 25.8%) + kiểm tra luôn lịch sử giá 90 ngày tránh mua hớ.\n3️⃣ Hệ thống mở lại app Sộp Pe/TikTok, mình áp Voucher & đặt hàng như bình thường.\n4️⃣ Đơn giao thành công là tiền hoàn cộng vào ví, rút thẳng về Ngân hàng hoặc MoMo hoàn toàn miễn phí!\n\n🎁 Ai chưa có tài khoản thì đăng ký qua link ưu đãi này để nhận ngay thưởng đơn đầu tiên nhé:\n👉 ${link}\n🔑 Mã giới thiệu: ${code}`,
    },
    {
      id: 'koc_bio',
      badge: '🎵 Bio / Caption Tóp Tóp & Threads',
      title: 'Caption ngắn gọn cho KOC / Creator',
      desc: 'Dùng gắn bình luận ghim dưới video hoặc đăng bài ngắn trên Threads',
      content: `🛒 Đừng chốt đơn Sộp Pe / Tóp Tóp Sốp khi chưa dán link qua CashZone nhận lại tới 25.8% tiền mặt về ngân hàng!\n👉 Đăng ký miễn phí & nhận thưởng tại: ${link} (Mã mời: ${code})`,
    },
    {
      id: 'office_group',
      badge: '🏢 Nhóm Đồng Nghiệp / Mua Chung',
      title: 'Mời nhóm chat văn phòng / phòng trọ',
      desc: 'Tối ưu cho nhóm hay đặt đồ ăn, sữa, cà phê, đồ gia dụng chung',
      content: `Mọi người trong phòng mình hay đặt đồ Sộp Pe với Tóp Tóp Sốp thì dùng chung qua nền tảng hoàn tiền CashZone nhé! Mỗi đơn đều được hoàn lại tiền mặt từ vài chục đến vài trăm nghìn rút về ngân hàng, lại kiểm tra được mã giảm giá mới nhất nữa. Link tạo tài khoản: ${link} (Nhớ giữ mã mời ${code} để cả hai cùng được cộng thưởng +${directRate}% nha!)`,
    },
  ];
}

export default function Referrals() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [copiedTemplateId, setCopiedTemplateId] = useState('');
  const [rates, setRates] = useState({ direct: 0.2, extended: 0.1 });
  const [welcomeBonus, setWelcomeBonus] = useState(null);
  const [referralCampaign, setReferralCampaign] = useState({
    hookAmount: 50000,
    shortHookLabel: '50K',
    targetFriends: 5,
    perFriendEquivalent: 10000,
    title: 'Đại Sứ Lan Toả (Mời Bạn Bè Nhận 50K)',
    ruleText:
      'Giới thiệu thành công 5 người bạn đăng ký mới và có phát sinh đơn hàng hợp lệ qua link giới thiệu của bạn (Tương đương 10.000đ/người × 5 người = 50.000đ, cần Admin đối soát & duyệt tay).',
  });
  const [error, setError] = useState('');

  // Viral Kit state
  const [selectedTemplateId, setSelectedTemplateId] = useState('zalo_dm');
  const [customText, setCustomText] = useState('');

  // Passive Income Simulator state
  const [simFriends, setSimFriends] = useState(20);
  const [simAvgCashback, setSimAvgCashback] = useState(150000);

  useEffect(() => {
    walletApi.referrals().then(setData).catch((err) => setError(err.message));
    publicApi
      .config()
      .then((config) => {
        setRates({
          direct: config.f1Rate ?? 0.2,
          extended: config.f2Rate ?? 0.1,
        });
        if (config.growth?.f1?.enabled) setWelcomeBonus(config.growth.f1);
        if (config.growth?.referralCampaign) {
          setReferralCampaign((prev) => ({
            ...prev,
            ...config.growth.referralCampaign,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const directRate = Math.round(rates.direct * 100);
  const extendedRate = Math.round(rates.extended * 100);
  const referralCode = data?.referralCode || user?.referralCode || '';
  const referralLink = referralCode
    ? `${window.location.origin}/register?ref=${referralCode}`
    : `${window.location.origin}/register`;
  const directMembers = data?.f1 || [];
  const extendedCount = directMembers.reduce(
    (total, member) => total + Number(member.f2Count || 0),
    0
  );

  const templates = useMemo(
    () => buildViralTemplates(referralLink, referralCode, directRate),
    [referralLink, referralCode, directRate]
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0],
    [templates, selectedTemplateId]
  );

  useEffect(() => {
    if (activeTemplate) {
      setCustomText(activeTemplate.content);
    }
  }, [activeTemplate]);

  const qrImageUrl = referralCode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&color=0f172a&bgcolor=ffffff&data=${encodeURIComponent(referralLink)}`
    : '';

  // Simulator calculation
  const estF1Monthly = Math.round(simFriends * simAvgCashback * (directRate / 100));
  const estF2Friends = Math.round(simFriends * 1.5);
  const estF2Monthly = Math.round(estF2Friends * simAvgCashback * (extendedRate / 100));
  const estTotalMonthly = estF1Monthly + estF2Monthly;
  const estTotalYearly = estTotalMonthly * 12;

  function showToast(msg) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? '' : curr)), 2400);
  }

  async function copy() {
    await safeCopyText(referralLink);
    setCopied(true);
    showToast('Đã sao chép link mời! Dán gửi cho bạn bè ngay.');
    setTimeout(() => setCopied(false), 1800);
  }

  async function copyCode() {
    if (!referralCode) return;
    await safeCopyText(referralCode);
    setCopiedCode(true);
    showToast(`Đã sao chép mã giới thiệu: ${referralCode}`);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  async function copyViralText(textToCopy, tplId) {
    await safeCopyText(textToCopy);
    setCopiedTemplateId(tplId);
    showToast('Đã sao chép nội dung mẫu!');
    setTimeout(() => setCopiedTemplateId(''), 2200);
  }

  async function share() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Mời bạn dùng CashZone — Hoàn tiền Sộp Pe & Tóp Tóp Sốp',
          text: customText || 'Đăng ký tài khoản để tạo link hoàn tiền và nhận lại tiền khi mua sắm.',
          url: referralLink,
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    await copy();
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] rounded-2xl bg-slate-900 text-white px-4 py-2.5 text-xs font-extrabold shadow-xl border border-emerald-500/40 whitespace-nowrap">
          ✅ {toastMsg}
        </div>
      )}
      <WorkspacePageHeader
        icon="referrals"
        eyebrow={`Chương trình đối tác & giới thiệu (+${formatVnd(referralCampaign.hookAmount)})`}
        title={`Giới thiệu bạn bè dùng CashZone — Nhận ngay ${formatVnd(referralCampaign.hookAmount)} & thưởng ${directRate}% trọn đời`}
        description={
          referralCampaign.ruleText ||
          `Mời ${referralCampaign.targetFriends} bạn bè đăng ký và mua sắm qua CashZone để nhận thưởng mốc Đại Sứ +${formatVnd(referralCampaign.hookAmount)} (tương đương ${formatVnd(referralCampaign.perFriendEquivalent)}/người × ${referralCampaign.targetFriends} bạn, sau khi Admin đối soát đơn hợp lệ) cùng ${directRate}% hoa hồng hoàn tiền thụ động trọn đời.`
        }
      />

      {/* Thanh Tiến Độ Mốc Gói Thưởng (Mặc định: 5 Người = 50.000đ) */}
      <div className="rounded-2xl border-2 border-emerald-500/35 bg-gradient-to-r from-emerald-50 via-white to-amber-50/60 dark:from-emerald-950/30 dark:via-slate-900 dark:to-amber-950/20 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
              🎯 {referralCampaign.title || `Gói Thưởng Mốc ${referralCampaign.targetFriends} Bạn Bè`}
            </div>
            <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Mời đủ <span className="text-emerald-600 dark:text-emerald-400">{referralCampaign.targetFriends} người bạn hợp lệ</span> nhận ngay <span className="text-amber-600 dark:text-amber-400">+{formatVnd(referralCampaign.hookAmount)}</span>{' '}
              <span className="text-xs font-bold text-slate-500">
                (Quy đổi {formatVnd(referralCampaign.perFriendEquivalent || Math.round((referralCampaign.hookAmount || 50000) / Math.max(1, referralCampaign.targetFriends || 5)))}/1 người × {referralCampaign.targetFriends} người)
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {referralCampaign.ruleText}
            </p>
          </div>
          <div className="shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-center shadow-2xs">
            <div className="text-[10px] font-bold uppercase text-slate-400">Tiến độ F1 hiện tại</div>
            <div className="text-lg font-black text-emerald-600 dark:text-emerald-400">
              {directMembers.length} / {referralCampaign.targetFriends} người
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Khối 1: Link mời + Thẻ QR Cá Nhân Hóa + Thống kê */}
      <section className="grid min-w-0 gap-4 lg:grid-cols-[1.22fr_0.78fr]">
        <div className="brand-panel min-w-0 rounded-[26px] p-5 shadow-float sm:p-7">
          <div className="relative z-10 flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-brand-300">
                Link mời độc quyền của bạn
              </div>
              <h2 className="mt-2 max-w-xl text-2xl font-black tracking-[-0.04em] sm:text-3xl">
                Gửi link hoặc quét mã QR để kết nối bạn bè
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                Người được mời chỉ cần mở link và đăng ký. CashZone sẽ tự động gắn kết vĩnh viễn vào mạng lưới của bạn mà không cần nhập mã thủ công.
              </p>

              <div className="mt-5 min-w-0 rounded-2xl bg-white dark:bg-slate-900 dark:border dark:border-white/10 p-3 text-slate-900 dark:text-white sm:p-4 shadow-lg">
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                  <input
                    readOnly
                    className="input min-w-0 flex-1 font-mono text-xs font-bold"
                    value={referralCode ? referralLink : 'Đang tải link mời...'}
                    onFocus={(event) => event.target.select()}
                  />
                  <button
                    type="button"
                    className="btn-primary shrink-0 sm:min-w-[130px] cursor-pointer"
                    onClick={copy}
                    disabled={!referralCode}
                  >
                    {copied ? '✓ Đã copy link' : '📋 Copy link'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary shrink-0 !px-4 cursor-pointer"
                    onClick={share}
                    disabled={!referralCode}
                  >
                    Chia sẻ
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                  <span>Mã giới thiệu định danh:</span>
                  <button
                    type="button"
                    onClick={copyCode}
                    className="inline-flex items-center gap-1.5 font-mono text-base font-black tracking-wide text-brand-700 hover:underline cursor-pointer"
                    title="Bấm để copy mã mời"
                  >
                    <span>{referralCode || '—'}</span>
                    <span className="text-xs">{copiedCode ? '✓ Đã copy' : '📋'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Thẻ QR Mời Bạn Bè Cá Nhân Hóa */}
            {qrImageUrl && (
              <div
                style={{ colorScheme: 'light' }}
                className="shrink-0 mx-auto md:mx-0 flex flex-col items-center rounded-2xl bg-white p-3.5 text-center shadow-xl border-2 border-brand-300/60 w-[168px]"
              >
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 mb-1.5">
                  📱 Quét QR Nhận Thưởng
                </span>
                <img
                  src={qrImageUrl}
                  alt="Mã QR giới thiệu CashZone"
                  style={{ colorScheme: 'light', filter: 'none' }}
                  className="h-32 w-32 rounded-xl border border-slate-100 bg-white p-1 object-contain"
                />
                <span className="mt-1.5 font-mono text-[11px] font-black text-slate-900">
                  Mã: {referralCode}
                </span>
                <span className="text-[9px] text-slate-500">
                  Chụp màn hình đăng Story Zalo/FB
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-3">
          <ReferralMetric
            icon="users"
            label="Bạn đã mời (F1)"
            value={data ? directMembers.length : '—'}
            description="người đăng ký trực tiếp"
          />
          <ReferralMetric
            icon="referrals"
            label="Mạng lưới mở rộng (F2)"
            value={data ? extendedCount : '—'}
            description="người do bạn bè mời tiếp"
          />
          <div className="col-span-2 rounded-[20px] border border-brand-200 bg-brand-50 p-4 dark:border-brand-800 dark:bg-brand-900/20 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Icon name="gift" size={18} />
              </span>
              <div>
                <div className="text-sm font-black text-ink dark:text-white">
                  Thưởng hoa hồng giới thiệu 2 tầng trọn đời
                </div>
                <div className="mt-0.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  Nhận <b>+{directRate}%</b> từ mọi đơn của F1 · Nhận thêm <b>+{extendedRate}%</b> từ mọi đơn của F2 (CashZone trích thưởng riêng, bạn bè vẫn nhận đủ 100% tiền hoàn).
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Khối 2: BỘ MẪU BÀI VIẾT, TIN NHẮN & BÌNH LUẬN ĐI RẢI LINK 1-CLICK (VIRAL SEEDING KIT) */}
      <section className="rounded-[24px] border-2 border-emerald-500/30 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20 dark:border-emerald-500/30 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/60 dark:border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <span>🚀 Bộ Công Cụ Đi Rải Link &amp; Seeding Tự Động</span>
            </div>
            <h2 className="mt-1.5 text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Mẫu Tin Nhắn, Bình Luận (Comment) &amp; Bài Viết Gắn Sẵn Link Ref Của Bạn
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chọn kịch bản bên dưới — hệ thống đã tự động chèn sẵn Link giới thiệu &amp; Mã mời của riêng bạn. Chỉ cần bấm Copy và gửi cho bạn bè hoặc dán vào bình luận Facebook / Tóp Tóp / Zalo!
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyViralText(customText, activeTemplate.id)}
            className="shrink-0 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3 text-xs sm:text-sm font-black text-white shadow-md transition cursor-pointer"
          >
            <span>
              {copiedTemplateId === activeTemplate.id
                ? '✓ Đã Copy Toàn Bộ Nội Dung & Link Ref!'
                : '📋 Copy Mẫu Này Kèm Link Ref Ngay'}
            </span>
          </button>
        </div>

        {/* 5 Nút Chọn Kịch Bản */}
        <div className="flex flex-wrap gap-2">
          {templates.map((tpl) => {
            const isActive = tpl.id === selectedTemplateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTemplateId(tpl.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                  isActive
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {tpl.badge}
              </button>
            );
          })}
        </div>

        {/* Khung Xem Trước & Chỉnh Sửa Nội Dung Mẫu */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-slate-800 dark:text-white">
                {activeTemplate.title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                💡 {activeTemplate.desc}
              </p>
            </div>
            <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              ✓ Đã nhúng sẵn link: {referralCode || '...'}
            </span>
          </div>

          <textarea
            rows={5}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Bạn có thể sửa thêm lời nhắn tùy ý trước khi bấm Copy.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCustomText(activeTemplate.content)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                ↺ Khôi phục mẫu gốc
              </button>
              <button
                type="button"
                onClick={() => copyViralText(customText, activeTemplate.id)}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-black text-white shadow-xs transition cursor-pointer"
              >
                {copiedTemplateId === activeTemplate.id
                  ? '✓ Đã Copy Thành Công!'
                  : '📋 Copy Nội Dung Kèm Link'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Khối 3: MÁY TÍNH DỰ TOÁN THU NHẬP THỤ ĐỘNG F1 + F2 */}
      <section className="rounded-[24px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-center">
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                💰 Công cụ ước tính thu nhập thụ động
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                Bạn có thể kiếm được bao nhiêu mỗi tháng từ việc chia sẻ link?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Kéo thanh trượt để mô phỏng thu nhập thụ động khi bạn bè mua sắm Sộp Pe &amp; Tóp Tóp Sốp hàng tháng.
              </p>
            </div>

            <div className="space-y-4 pt-1">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Số người bạn mời trực tiếp (F1):</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-black text-sm">{simFriends} người bạn</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="200"
                  step="5"
                  value={simFriends}
                  onChange={(e) => setSimFriends(Number(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-600 dark:text-slate-300">Tiền hoàn trung bình mỗi bạn nhận/tháng:</span>
                  <span className="text-indigo-600 dark:text-indigo-400 font-black text-sm">{formatVnd(simAvgCashback)}/tháng</span>
                </div>
                <input
                  type="range"
                  min="50000"
                  max="500000"
                  step="25000"
                  value={simAvgCashback}
                  onChange={(e) => setSimAvgCashback(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 p-5 text-white shadow-xl space-y-3 border border-emerald-500/30">
            <div className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
              🎉 Thu nhập thụ động ước tính của bạn
            </div>
            <div className="text-2xl sm:text-3xl font-black text-amber-300 tabular-nums">
              +{formatVnd(estTotalMonthly)} <span className="text-xs font-semibold text-slate-300">/ tháng</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-xs">
              <div>
                <div className="text-slate-400 text-[11px]">Thưởng F1 ({directRate}%):</div>
                <div className="font-bold text-white mt-0.5">+{formatVnd(estF1Monthly)}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Thưởng F2 ({extendedRate}% ~ {estF2Friends} bạn):</div>
                <div className="font-bold text-emerald-300 mt-0.5">+{formatVnd(estF2Monthly)}</div>
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-xs text-slate-200 flex items-center justify-between">
              <span>Tổng tích lũy 1 năm:</span>
              <strong className="text-amber-300 font-black">+{formatVnd(estTotalYearly)}/năm</strong>
            </div>
          </div>
        </div>
      </section>

      {welcomeBonus && (
        <section className="flex flex-col gap-4 rounded-[22px] border border-amber-200 bg-amber-50 p-5 dark:border-amber-900/50 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950">
              <Icon name="gift" size={19} />
            </span>
            <div>
              <div className="text-sm font-black text-amber-950 dark:text-amber-100">
                Có thưởng nóng khi người bạn mời hoàn tất đơn đầu tiên
              </div>
              <p className="mt-1 text-xs leading-5 text-amber-900/75 dark:text-amber-200/75">
                Bạn nhận {formatVnd(welcomeBonus.referrerBonus || 0)} và người mới nhận{' '}
                {formatVnd(welcomeBonus.newuserBonus || 0)} ngay khi đơn đầu đủ điều kiện.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={share}
            className="shrink-0 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-amber-950 transition hover:bg-amber-300 cursor-pointer"
          >
            Mời bạn ngay
          </button>
        </section>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <HowRewardWorks
          number="01"
          title="Người bạn mời trực tiếp (F1)"
          description={`Khi họ nhận tiền hoàn từ một đơn Sộp Pe hoặc Tóp Tóp Sốp hợp lệ, bạn nhận thêm khoản thưởng bằng ${directRate}% tiền hoàn của đơn đó.`}
        />
        <HowRewardWorks
          number="02"
          title="Bạn của người được mời (F2)"
          description={`Nếu người bạn mời tiếp tục giới thiệu người khác, bạn nhận thêm ${extendedRate}% trên tiền hoàn đủ điều kiện của toàn mạng lưới F2.`}
        />
      </section>

      <section className="rounded-[22px] border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-black text-ink dark:text-white">
              Người đã tham gia từ link của bạn
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Danh sách thành viên đăng ký trực tiếp qua mã giới thiệu của bạn.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-500 dark:bg-slate-800">
            {data ? directMembers.length : '—'}
          </span>
        </div>

        {!data ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : directMembers.length === 0 ? (
          <div className="flex min-h-52 flex-col items-center justify-center p-6 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
              <Icon name="referrals" size={20} />
            </span>
            <div className="mt-3 text-sm font-black text-slate-700 dark:text-slate-200">
              Chưa có ai đăng ký từ link của bạn
            </div>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-400">
              Hãy dùng ngay Bộ Mẫu Tin Nhắn &amp; Bình Luận ở trên để gửi cho bạn bè hoặc chia sẻ vào nhóm săn sale nhé!
            </p>
          </div>
        ) : (
          <div className="grid gap-px bg-slate-100 dark:bg-slate-800 sm:grid-cols-2">
            {directMembers.map((member) => (
              <article
                key={member.id}
                className="flex min-w-0 items-center gap-3 bg-white p-4 dark:bg-slate-900"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-sm font-black text-brand-800 dark:bg-brand-900/35 dark:text-brand-200">
                  {(member.name || member.email || 'CZ').slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-black text-ink dark:text-white">
                    {member.name || 'Thành viên CashZone'}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-400">
                    Tham gia {new Date(member.joinedAt).toLocaleDateString('vi-VN')}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold text-slate-400">
                  +{member.f2Count || 0} kết nối
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ReferralMetric({ icon, label, value, description }) {
  return (
    <article className="rounded-[20px] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-900/25 dark:text-brand-300">
        <Icon name={icon} size={17} />
      </span>
      <div className="mt-3 text-2xl font-black tracking-[-0.04em] text-ink dark:text-white sm:text-3xl">
        {value}
      </div>
      <div className="mt-1 text-xs font-black text-slate-700 dark:text-slate-200">{label}</div>
      <div className="text-[11px] text-slate-400">{description}</div>
    </article>
  );
}

function HowRewardWorks({ number, title, description }) {
  return (
    <article className="rounded-[20px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="font-mono text-xs font-black text-brand-600 dark:text-brand-300">
        {number}
      </div>
      <h3 className="mt-2 text-base font-black text-ink dark:text-white">{title}</h3>
      <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{description}</p>
    </article>
  );
}
