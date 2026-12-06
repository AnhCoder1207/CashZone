import { useState, useEffect } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { useAuth } from '../context/AuthContext';
import { api, gamificationApi, formatVnd } from '../lib/api';
import { buildPlayStoreUrl, trackPlayStoreClick } from '../lib/adsTracking';
import Icon from '../components/Icon';
import { CashZoneAppIcon, GooglePlayIcon, AppleLogoIcon } from '../components/Logo';

/**
 * CẤU HÌNH VIDEO HƯỚNG DẪN NHÚNG TRỰC TIẾP TRÊN WEB
 * Hỗ trợ link YouTube, YouTube Shorts, hoặc file .mp4 (/videos/...)
 */
const INSTALL_VIDEOS = {
  ios: {
    title: 'Video hướng dẫn cài đặt CashZone cho iPhone / iPad',
    desc: 'Xem trực tiếp thao tác tải hồ sơ trên Safari, xác nhận Cài đặt iPhone và mở App.',
    url: 'https://www.youtube.com/shorts/N7Dx5Bn4sQM?si=Thi-Ul2k5gAKy5u7',
  },
  android: {
    title: 'Video hướng dẫn cài đặt CashZone trên Android',
    desc: 'Xem trực tiếp cách cài đặt ứng dụng từ Google Play (CH Play) và nhận +5.000đ thưởng.',
    url: '',
  },
};

function parseTutorialVideo(url) {
  const raw = String(url || '').trim();
  if (!raw) return null;
  const shortsMatch = raw.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{6,})/);
  if (shortsMatch) {
    return { type: 'youtube', embedUrl: `https://www.youtube.com/embed/${shortsMatch[1]}?rel=0`, isVertical: true };
  }
  const ytMatch = raw.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return { type: 'youtube', embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`, isVertical: false };
  }
  return { type: 'mp4', src: raw, isVertical: false };
}

function InlineTutorialVideo({ title, desc, url }) {
  const parsed = parseTutorialVideo(url);

  return (
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px]">
          ▶
        </span>
        <span className="text-xs font-bold text-slate-900 dark:text-white">{title}</span>
      </div>

      {parsed?.type === 'youtube' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden shadow-xs">
          <div className={parsed.isVertical ? 'mx-auto max-w-[340px] aspect-[9/16]' : 'aspect-video w-full'}>
            <iframe
              src={parsed.embedUrl}
              title={title}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      ) : parsed?.type === 'mp4' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-black overflow-hidden shadow-xs">
          <video
            src={parsed.src}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[460px] mx-auto"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/30 px-4 py-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs">
            <span className="text-sm ml-0.5">▶</span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Video hướng dẫn trực quan sắp phát trực tiếp tại đây
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * GIAI ĐOẠN 1: CHỈ HIỂN THỊ 2 CHIẾN DỊCH ĐÃ CHUẨN HÓA MÃ GIỚI THIỆU (VPBANK NEO - AT5 & MBBANK 2026 - MBAT33)
 * Các chiến dịch khác (MAX by VIB, ShopeePay, VIB Siêu Lợi Suất) tạm ẩn chờ cấp mã giới thiệu từ AM.
 */
const BANK_CAMPAIGNS = [
  {
    key: 'vpbank',
    name: 'VPBank NEO — Mở Tài Khoản Số & Nhận Thưởng CPA',
    badge: '🔥 Chiến dịch chuẩn hóa · Mã GT: AT5',
    referralCode: 'AT5',
    cashzoneBonus: 70000,
    bankPerks: 'Mở tài khoản eKYC 100% online + Cộng thêm hoa hồng khi mở Super Sinh Lời',
    condition:
      'Khách hàng mới mở tài khoản qua link Accesstrade, nhập mã giới thiệu AT5, phát sinh 2 giao dịch tối thiểu 10.000đ trong 2 ngày khác nhau cùng tháng mở TK và giữ CASA tối thiểu 5.000đ trong 30 ngày.',
    fee: 'Miễn phí mở tài khoản & chuyển khoản online',
    gradient: 'from-emerald-600 to-teal-700',
    url: 'https://shorten.asia/gJMyvk3w',
    highlights: [
      'Bắt buộc nhấn qua link chiến dịch & nhập đúng mã giới thiệu: AT5 khi đăng ký',
      'Phát sinh giao dịch thanh toán tối thiểu 10.000đ trong 2 ngày khác nhau trong tháng mở TK',
      'Giữ lại số dư CASA tối thiểu 5.000đ trong tài khoản trong vòng 30 ngày kể từ ngày mở',
      'Cộng thêm thưởng (Soft KPI): Duy trì số dư bình quân từ 500.000đ/tháng & mở Super Sinh Lời từ 500.000đ',
    ],
    steps: [
      {
        title: 'Bước 1: Nhấn vào link chiến dịch chính thức',
        desc: 'Bấm nút "Mở Tài Khoản VPBank" bên dưới (https://shorten.asia/gJMyvk3w) để hệ thống ghi nhận lượt chuyển đổi.',
      },
      {
        title: 'Bước 2: Tải ứng dụng VPBank NEO',
        desc: 'Từ trang đăng ký của VPBank, tải ứng dụng VPBank NEO trên CH Play hoặc App Store về điện thoại.',
      },
      {
        title: 'Bước 3: Điền thông tin + Nhập mã giới thiệu AT5 & eKYC',
        desc: 'Điền đầy đủ thông tin cá nhân, bắt buộc nhập mã giới thiệu AT5 và hoàn tất định danh eKYC (chụp CCCD + khuôn mặt).',
      },
      {
        title: 'Bước 4: Đăng nhập & Phát sinh 2 giao dịch trong 2 ngày khác nhau (CPA)',
        desc: 'Truy cập app VPBank NEO, thực hiện giao dịch thanh toán tối thiểu 10.000đ trong 2 ngày khác nhau ngay trong tháng mở tài khoản (chuyển khoản khác CIF, nạp tiền điện thoại, mua thẻ cào, thanh toán điện/nước/internet...) VÀ giữ số dư CASA tối thiểu 5.000đ trong vòng 30 ngày.',
      },
      {
        title: 'Bước 5: Gửi thông tin Báo nhận thưởng trên CashZone',
        desc: 'Sau khi hoàn thành, bấm nút "Đã mở xong? Báo nhận thưởng" bên dưới và đính kèm ảnh chụp màn hình để Admin đối soát cộng ví.',
      },
    ],
    warnings: [
      'Bắt buộc nhập mã giới thiệu AT5 tại bước đăng ký.',
      'Phải có đủ 2 giao dịch (tối thiểu 10.000đ/giao dịch) vào 2 ngày khác nhau trong cùng tháng mở tài khoản.',
      'Duy trì tối thiểu 5.000đ trong tài khoản suốt 30 ngày kể từ ngày mở.',
      'Mẹo nhận thêm Soft KPI: Duy trì số dư bình quân 500.000đ/tháng (VD: để 500.000đ trong 30 ngày hoặc 15.000.000đ trong 1 ngày) + mở Super Sinh Lời từ 500.000đ.',
    ],
  },
  {
    key: 'mbbank',
    name: 'MBBank 2026 — Mở Tài Khoản Số Đẹp Miễn Phí',
    badge: '⭐ Chọn STK Tứ Quý · Mã GT: MBAT33',
    referralCode: 'MBAT33',
    cashzoneBonus: 60000,
    bankPerks: 'Miễn phí chọn số tài khoản trùng SĐT / Tứ quý (7777, 8888) + Ưu đãi khách hàng mới 2026',
    condition:
      'Công dân Việt Nam từ 15 đến 65 tuổi, có CCCD gắn chip còn hiệu lực, điện thoại hỗ trợ NFC, nhập mã người giới thiệu MBAT33.',
    fee: 'Miễn phí chọn số tài khoản đẹp & chuyển tiền trọn đời',
    gradient: 'from-blue-600 to-indigo-700',
    url: 'https://play.google.com/store/apps/details?id=com.mbmobile',
    highlights: [
      'Bắt buộc nhập Mã Người Giới Thiệu: MBAT33 tại bước đăng ký tài khoản',
      'Miễn phí 100% chọn số tài khoản theo sở thích: trùng SĐT, năm sinh, tứ quý...',
      'Xác thực CCCD gắn chip qua NFC và hoàn tất trực tuyến chỉ trong 5 - 10 phút',
      'Lưu ý quan trọng: Giữ nguyên ảnh đại diện mặc định (Không đổi Avatar)',
    ],
    steps: [
      {
        title: 'Bước 1: Tải ứng dụng MBBank',
        desc: 'Vào CH Play (Android) hoặc App Store (iOS), tìm kiếm "MBBank" và tải ứng dụng về thiết bị. Mở app và chọn "Tạo Tài Khoản".',
      },
      {
        title: 'Bước 2: Nhập thông tin & Mã giới thiệu MBAT33',
        desc: 'Điền số CCCD gắn chip và số điện thoại của bạn. Tại mục "Mã Người Giới Thiệu", bắt buộc nhập chính xác mã MBAT33.',
      },
      {
        title: 'Bước 3: Chọn Số Tài Khoản Đẹp Miễn Phí',
        desc: 'Chọn số tài khoản theo sở thích: số điện thoại, tứ quý (7777, 8888), năm sinh... hoàn toàn miễn phí.',
      },
      {
        title: 'Bước 4: Quét NFC & Hoàn tất eKYC',
        desc: 'Quét chip NFC trên CCCD, quay video khuôn mặt và xác nhận OTP (mất khoảng 5 - 10 phút). Lưu ý: Không đổi ảnh đại diện (Avatar).',
      },
      {
        title: 'Bước 5: Gửi thông tin Báo nhận thưởng trên CashZone',
        desc: 'Sau khi mở tài khoản thành công, bấm nút "Đã mở xong? Báo nhận thưởng" và gửi SĐT + ảnh màn hình hoàn tất để Admin đối soát.',
      },
    ],
    warnings: [
      'Bắt buộc nhập mã người giới thiệu: MBAT33.',
      'TUYỆT ĐỐI KHÔNG đổi ảnh đại diện (Avatar) trong/sau khi đăng ký để tránh lỗi ghi nhận đối soát.',
      'Điện thoại cần hỗ trợ quét NFC cho CCCD gắn chip (iPhone XS trở lên hoặc Android có NFC).',
    ],
  },
];

export default function EarnCampaigns() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedPartner = (searchParams.get('partner') || '').toLowerCase().trim();

  const [claimingApp, setClaimingApp] = useState(false);
  const [appClaimMsg, setAppClaimMsg] = useState('');
  const [platformTab, setPlatformTab] = useState(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    return /iPhone|iPad|iPod/i.test(ua) ? 'ios' : 'android';
  });
  const [showChangelog, setShowChangelog] = useState(false);
  const [showIpaOption, setShowIpaOption] = useState(false);

  // Bank Campaigns Modals
  const [guideCard, setGuideCard] = useState(null);
  const [claimCard, setClaimCard] = useState(null);
  const [bankRef, setBankRef] = useState('');
  const [bankNote, setBankNote] = useState('');
  const [proofImage, setProofImage] = useState('');
  const [submittingBank, setSubmittingBank] = useState(false);
  const [bankMsg, setBankMsg] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    if (selectedPartner) {
      const el = document.getElementById(`partner-${selectedPartner}`);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 250);
      }
    }
  }, [selectedPartner]);

  function copyReferralCode(code) {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2200);
  }

  function handleProofFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setBankMsg({ type: 'error', text: 'Ảnh quá lớn (tối đa 5MB). Vui lòng chọn ảnh chụp màn hình nhẹ hơn.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1100;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.8);
        setProofImage(compressed);
      };
      img.src = ev.target?.result;
    };
    reader.readAsDataURL(file);
  }

  async function handleBankClaimSubmit(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login?redirect=/earn');
      return;
    }
    const cleanRef = bankRef.trim();
    if (cleanRef.length < 4) {
      setBankMsg({ type: 'error', text: 'Vui lòng nhập SĐT đăng ký mở tài khoản hoặc số tài khoản vừa mở.' });
      return;
    }
    setSubmittingBank(true);
    setBankMsg(null);
    try {
      const orderId = `BANK_${claimCard.key.toUpperCase()}_${cleanRef.replace(/[^a-zA-Z0-9]/g, '').slice(-12)}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
      await api('/claims', {
        method: 'POST',
        body: {
          orderId,
          orderAmount: claimCard.cashzoneBonus,
          productName: `[Chiến Dịch Ngân Hàng] ${claimCard.name}`,
          claimNote: `Mã GT: ${claimCard.referralCode} | SĐT/STK: ${cleanRef} | ${bankNote.trim()}`,
          platform: 'bank',
          campaignKey: claimCard.key,
          proofImage: proofImage || null,
        },
      });
      setBankMsg({
        type: 'success',
        text: `🎉 Đã gửi báo cáo đối soát +${formatVnd(claimCard.cashzoneBonus)} cho ${claimCard.name}! Thông báo xác nhận đã được gửi về Email và Thiết bị của bạn.`,
      });
      setBankRef('');
      setBankNote('');
      setProofImage('');
      if (refresh) refresh();
      confetti({ particleCount: 90, spread: 65, origin: { y: 0.6 } });
    } catch (err) {
      setBankMsg({
        type: 'error',
        text: err.message || 'Không thể gửi khai báo lúc này, vui lòng thử lại.',
      });
    } finally {
      setSubmittingBank(false);
    }
  }

  async function handleClaimAppBonus() {
    if (!user) {
      navigate('/login?redirect=/earn');
      return;
    }
    setClaimingApp(true);
    setAppClaimMsg('');
    try {
      const res = await gamificationApi.claimPwaInstall();
      setAppClaimMsg(res.message || 'Đã cộng +5.000đ thưởng cài đặt ứng dụng vào ví.');
      if (refresh) refresh();
      window.dispatchEvent(new Event('missions-updated'));
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch (err) {
      setAppClaimMsg(err.message || 'Tài khoản này đã nhận thưởng cài đặt ứng dụng trước đó.');
    } finally {
      setClaimingApp(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-5 sm:px-6 pb-20">
      {/* STORE PRODUCT LISTING HEADER (GOOGLE PLAY / APP STORE STYLE) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <CashZoneAppIcon className="h-16 w-16 sm:h-20 sm:w-20 rounded-[18px] shadow-sm ring-1 ring-slate-200 dark:ring-slate-700" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  CashZone: Mua Sắm Hoàn Tiền
                </h1>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  v2.5.4 Chính thức
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <span>CashZone.vn</span>
                <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="text-slate-400">·</span>
                <span className="text-slate-500 dark:text-slate-400">Mua sắm &amp; Tích lũy hoàn tiền</span>
              </div>

              {/* Store Metrics Row */}
              <div className="pt-2 flex flex-wrap items-center gap-4 sm:gap-6 text-xs">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                    <span>4.9</span>
                    <svg viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-amber-400">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Đánh giá</div>
                </div>

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

                <div>
                  <div className="font-bold text-slate-900 dark:text-white">17.8 MB</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Dung lượng</div>
                </div>

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

                <div>
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">+5.000đ</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Thưởng cài mới</div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClaimAppBonus}
              disabled={claimingApp}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm transition cursor-pointer active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{claimingApp ? 'Đang kiểm tra...' : 'Xác nhận đã cài App (+5.000đ)'}</span>
            </button>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center sm:text-right">
              Hỗ trợ tự động mở Sộp Pe &amp; Tóp Tóp Sốp
            </span>
          </div>
        </div>

        {appClaimMsg && (
          <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
            <span>{appClaimMsg}</span>
            <button
              type="button"
              onClick={() => setAppClaimMsg('')}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}
      </div>

      {/* PLATFORM SWITCHER + CLEAN STORE DOWNLOAD PANEL */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 shadow-sm space-y-5">
        {/* Platform Tabs with Official Google Play & Apple Logos */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
          <button
            type="button"
            onClick={() => setPlatformTab('android')}
            className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center justify-center gap-2 ${
              platformTab === 'android'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GooglePlayIcon className="w-4 h-4" />
            <span>Android (.APK)</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatformTab('ios')}
            className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center justify-center gap-2 ${
              platformTab === 'ios'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <AppleLogoIcon className="w-4 h-4" />
            <span>iPhone / iPad (iOS)</span>
          </button>
        </div>

        {platformTab === 'android' ? (
          <div className="space-y-4">
            {/* KHỐI 1: TẢI CHÍNH THỨC TRÊN GOOGLE PLAY (CH PLAY) — HIỂN THỊ CHO MỌI NGƯỜI DÙNG */}
            <div className="rounded-2xl border-2 border-emerald-500/40 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 dark:from-emerald-950/30 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 shadow-xs">
                    <GooglePlayIcon className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                        Tải trên Google Play (CH Play)
                      </h2>
                      <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                        Chính thức · Khuyên dùng
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      Cài đặt 1 chạm an toàn từ cửa hàng Google Play · Tự động cập nhật phiên bản mới &amp; nhận ngay +5.000đ chào mừng
                    </p>
                  </div>
                </div>

                <a
                  href={buildPlayStoreUrl('tai_app_page')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackPlayStoreClick('tai_app_page')}
                  className="py-3 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 shrink-0"
                >
                  <GooglePlayIcon className="w-4 h-4" />
                  <span>Cài đặt trên Google Play</span>
                </a>
              </div>
            </div>

            {/* KHỐI 2: TẢI FILE .APK DỰ PHÒNG */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Dự phòng: Tải file .APK trực tiếp
                  </h3>
                  <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Dành cho máy không có CH Play
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  CashZone-v2.5.4.apk · Tương thích Android 8.0 trở lên (Samsung, Xiaomi, OPPO, Vivo...)
                </p>
              </div>

              <a
                href="/app-releases/CashZone-v2.5.4.apk"
                download="CashZone-v2.5.4.apk"
                className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition flex items-center justify-center gap-2 shrink-0"
              >
                <Icon name="download" size={16} />
                <span>Tải file .APK dự phòng</span>
              </a>
            </div>

            <InlineTutorialVideo {...INSTALL_VIDEOS.android} />
          </div>
        ) : (
          <div className="space-y-4">
            {/* iOS CONFIGURATION PROFILE INSTALL */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900">
                  <AppleLogoIcon className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Cài đặt CashZone cho iPhone / iPad
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sử dụng trình duyệt <b>Safari</b> · Cài đặt qua Hồ sơ cấu hình iOS chính thức
                  </p>
                </div>
              </div>
              <span className="self-start sm:self-center rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                iOS / iPadOS 14.0+
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-white mb-0.5">Bước 1 · Tải hồ sơ</div>
                <div className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Nhấn nút <b>Cài đặt cho iPhone</b> bên dưới và chọn <b>Cho phép</b> khi Safari hỏi.
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-white mb-0.5">Bước 2 · Xác nhận Cài đặt</div>
                <div className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Mở <b>Cài đặt iPhone &rarr; Đã tải về hồ sơ</b> và nhấn <b>Cài đặt</b> ở góc trên bên phải.
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-white mb-0.5">Bước 3 · Mở ứng dụng</div>
                <div className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Biểu tượng <b>CashZone</b> xuất hiện ngoài màn hình chính, mở ứng dụng để nhận +5.000đ.
                </div>
              </div>
            </div>

            <a
              href="/app-releases/CashZone-iOS.mobileconfig"
              className="w-full py-3 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs sm:text-sm shadow-xs transition flex items-center justify-center gap-2"
            >
              <AppleLogoIcon className="w-4 h-4" />
              <span>Cài đặt cho iPhone / iPad (v2.5.4)</span>
            </a>

            {/* Advanced .IPA Toggle */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowIpaOption((v) => !v)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <span>Tùy chọn nâng cao: Tải file .IPA cho ESign / TrollStore / Sideloadly</span>
                <span className="text-[10px]">{showIpaOption ? '▲' : '▼'}</span>
              </button>
              {showIpaOption && (
                <div className="mt-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <strong className="font-semibold text-slate-900 dark:text-white">CashZone-iOS-v2.5.4.ipa</strong> (7.65 MB) — Dành cho thiết bị có chứng chỉ ký ngoài.
                  </div>
                  <a
                    href="/app-releases/CashZone-iOS-v1.0.ipa"
                    download="CashZone-iOS-v2.5.4.ipa"
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white font-semibold text-xs shrink-0 text-center"
                  >
                    Tải file .IPA
                  </a>
                </div>
              )}
            </div>

            <InlineTutorialVideo {...INSTALL_VIDEOS.ios} />
          </div>
        )}

        {/* Footer Helpers: Blog Guide + Collapsible Changelog */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <Link
            to="/blog/huong-dan-tai-cai-dat-app-cashzone-v250-cho-android-apk-iphone-ios-nhan-ngay-5000d-bat-link-hoan-tien-tu-dong"
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1.5"
          >
            <span>Hướng dẫn cài đặt chi tiết bằng hình ảnh &amp; video</span>
            <span>&rarr;</span>
          </Link>

          <button
            type="button"
            onClick={() => setShowChangelog((v) => !v)}
            className="font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            Nhật ký phiên bản v2.5.4 {showChangelog ? '▲' : '▼'}
          </button>
        </div>

        {showChangelog && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px] pt-1">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">v2.5.4 · Chính thức CH Play</div>
              <p className="text-slate-500 dark:text-slate-400">Phát hành chính thức trên Google Play (CH Play), hỗ trợ liên kết sâu &amp; đăng nhập Google tự động.</p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">v2.5.3 · 13/11/2026</div>
              <p className="text-slate-500 dark:text-slate-400">Nâng cấp thông báo đẩy màn hình khóa kèm âm thanh/rung và tự động nhắc cập nhật trong App.</p>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">v2.5.2 · 12/11/2026</div>
              <p className="text-slate-500 dark:text-slate-400">Hỗ trợ mở trực tiếp ứng dụng Sộp Pe &amp; Tóp Tóp Sốp khi tạo link mua hàng.</p>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: CHIẾN DỊCH NGÂN HÀNG SỐ (TẠM ẨN THEO YÊU CẦU ĐỂ CHUẨN HÓA LẠI CÁC CAMP CHẠY ĐƯỢC) */}
      {false && (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              💰 Chiến Dịch Ngân Hàng Số Đã Chuẩn Hóa (Giai Đoạn 1)
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              Mở Tài Khoản Ngân Hàng Số — Nhập Mã Giới Thiệu Nhận Thưởng Tiền Mặt
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Thực hiện đúng hướng dẫn từng bước và nhập chính xác <b>Mã giới thiệu</b> để được hệ thống đối soát cộng thưởng vào ví CashZone!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {BANK_CAMPAIGNS.map((card) => {
            const isSelected = selectedPartner && card.key.includes(selectedPartner);
            return (
              <div
                key={card.key}
                id={`partner-${card.key}`}
                className={`rounded-3xl bg-white dark:bg-slate-900 border transition-all flex flex-col justify-between overflow-hidden shadow-md hover:shadow-xl ${
                  isSelected
                    ? 'border-2 border-emerald-500 ring-4 ring-emerald-500/20 scale-[1.01]'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div>
                  {/* Top Gradient Header */}
                  <div className={`bg-gradient-to-r ${card.gradient} p-5 text-white`}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/25 text-[10px] font-black uppercase tracking-wide">
                        {card.badge}
                      </span>
                      {isSelected && (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black uppercase animate-pulse">
                          ✨ Đang chọn
                        </span>
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-black leading-snug">{card.name}</h3>
                    <div className="mt-3 flex items-baseline justify-between gap-2 flex-wrap">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-amber-300">
                          +{formatVnd(card.cashzoneBonus)}
                        </span>
                        <span className="text-[11px] text-white/85 font-semibold">
                          thưởng đối soát CPA
                        </span>
                      </div>

                      {/* Hộp Copy Mã Giới Thiệu 1-Chạm */}
                      <button
                        type="button"
                        onClick={() => copyReferralCode(card.referralCode)}
                        className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition active:scale-95"
                      >
                        <span>Mã GT: <u className="text-amber-200">{card.referralCode}</u></span>
                        <span className="text-[10px] bg-black/30 px-1.5 py-0.5 rounded-md">
                          {copiedCode === card.referralCode ? '✓ Đã chép' : 'Copy'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Body */}
                  <div className="p-5 space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200 font-bold">
                      🎁 {card.bankPerks}
                    </div>

                    <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
                      {card.highlights.map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="text-emerald-500 font-black mt-0.5">✓</span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
                      <div>
                        <strong>Điều kiện ghi nhận:</strong> {card.condition}
                      </div>
                      <div>
                        <strong>Biểu phí:</strong> {card.fee}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer CTA */}
                <div className="p-5 pt-0 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGuideCard(card)}
                      className="py-2.5 px-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <span>📖 Hướng Dẫn Chi Tiết</span>
                    </button>
                    <a
                      href={card.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 rounded-2xl bg-slate-900 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-black text-xs shadow-md transition flex items-center justify-center gap-1"
                    >
                      <span>🚀 Mở Tài Khoản</span>
                      <span>↗</span>
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setClaimCard(card);
                      setBankMsg(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-extrabold text-[11px] transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>🎁 Đã hoàn tất các bước? Báo nhận +{formatVnd(card.cashzoneBonus)}</span>
                    <span>&rarr;</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* MODAL HƯỚNG DẪN TỪNG BƯỚC CHUẨN HÓA */}
      {guideCard && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setGuideCard(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`bg-gradient-to-r ${guideCard.gradient} p-5 text-white flex items-center justify-between`}>
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-white/80">
                  Quy trình chuẩn hóa tránh mất đơn
                </div>
                <h3 className="text-base sm:text-lg font-black mt-0.5">{guideCard.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setGuideCard(null)}
                className="w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              {/* Mã giới thiệu bắt buộc */}
              <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">
                    Mã giới thiệu bắt buộc khi đăng ký
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white tracking-wider mt-0.5">
                    {guideCard.referralCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyReferralCode(guideCard.referralCode)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer"
                >
                  {copiedCode === guideCard.referralCode ? '✓ Đã sao chép' : '📋 Sao chép mã'}
                </button>
              </div>

              {/* Các bước thực hiện */}
              <div className="space-y-2.5">
                <div className="font-black text-slate-900 dark:text-white text-sm">
                  📌 Các bước thực hiện chuẩn:
                </div>
                {guideCard.steps.map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1"
                  >
                    <div className="font-black text-slate-900 dark:text-white">{s.title}</div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed">{s.desc}</div>
                  </div>
                ))}
              </div>

              {/* Lưu ý tránh mất đơn */}
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 p-3.5 space-y-1.5">
                <div className="font-black text-rose-800 dark:text-rose-300">
                  ⚠️ Lưu ý bắt buộc để đơn được duyệt đối soát:
                </div>
                <ul className="list-disc pl-4 space-y-1 text-rose-700 dark:text-rose-200">
                  {guideCard.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <a
                  href={guideCard.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-center shadow-md"
                >
                  🚀 Bấm Link Đăng Ký Ngay ↗
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const card = guideCard;
                    setGuideCard(null);
                    setClaimCard(card);
                    setBankMsg(null);
                  }}
                  className="flex-1 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
                >
                  🎁 Báo Đã Mở Xong
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KHAI BÁO MỞ TÀI KHOẢN NHẬN THƯỞNG (KÈM ẢNH CHỤP MÀN HÌNH ĐỐI SOÁT) */}
      {claimCard && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setClaimCard(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`bg-gradient-to-r ${claimCard.gradient} p-5 text-white flex items-center justify-between`}>
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-white/80">
                  Gửi thông tin đối soát nhận thưởng (Mã GT: {claimCard.referralCode})
                </div>
                <h3 className="text-base font-black mt-0.5">{claimCard.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setClaimCard(null)}
                className="w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center text-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleBankClaimSubmit} className="p-5 space-y-4 text-xs">
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3.5 text-amber-900 dark:text-amber-200">
                Mức thưởng cộng ví CashZone: <strong className="text-sm text-emerald-600 dark:text-emerald-400">+{formatVnd(claimCard.cashzoneBonus)}</strong> (Khi đơn đang đối soát và khi đối soát thành công sẽ có thông báo về <b>Email</b> và <b>Thiết bị</b> của bạn).
              </div>

              {bankMsg && (
                <div
                  className={`rounded-2xl p-3.5 font-bold ${
                    bankMsg.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
                      : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800'
                  }`}
                >
                  {bankMsg.text}
                </div>
              )}

              <div>
                <label className="block font-black text-slate-700 dark:text-slate-200 mb-1.5">
                  Số điện thoại đăng ký &amp; Số tài khoản vừa mở *
                </label>
                <input
                  type="text"
                  required
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                  placeholder="VD: SĐT 0987654321 - STK 88889999"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-black text-slate-700 dark:text-slate-200 mb-1.5">
                  Ảnh chụp màn hình hoàn tất nhập mã {claimCard.referralCode} / eKYC / Giao dịch
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProofFileChange}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                />
                {proofImage && (
                  <div className="mt-2 relative inline-block">
                    <img
                      src={proofImage}
                      alt="Ảnh bằng chứng"
                      className="h-24 rounded-xl border border-emerald-400 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setProofImage('')}
                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-black text-slate-700 dark:text-slate-200 mb-1.5">
                  Ghi chú thêm (Họ tên mở TK / Thời gian thực hiện)
                </label>
                <input
                  type="text"
                  value={bankNote}
                  onChange={(e) => setBankNote(e.target.value)}
                  placeholder={`VD: NGUYEN VAN A - Đã nhập mã ${claimCard.referralCode} lúc 14h30`}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClaimCard(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submittingBank}
                  className="flex-[2] py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {submittingBank ? 'Đang gửi...' : `🎁 Gửi Đối Soát +${formatVnd(claimCard.cashzoneBonus)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK PERKS ROW (CLEAN STORE CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link
          to="/rewards"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/60">
              <Icon name="calendar" size={18} />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Điểm danh 7 ngày</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">Nhận đến 5.000đ</div>
            </div>
          </div>
          <span className="text-slate-400 text-sm">&rarr;</span>
        </Link>

        <Link
          to="/referrals"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-slate-300 dark:hover:border-slate-700 transition flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/60">
              <Icon name="users" size={18} />
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Mời 5 bạn bè</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">Thưởng +50.000đ</div>
            </div>
          </div>
          <span className="text-slate-400 text-sm">&rarr;</span>
        </Link>
      </div>
    </div>
  );
}
