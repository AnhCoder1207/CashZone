import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  adminApi,
  blogApi,
  formatVnd,
  telegramApi,
  vouchersApi,
  zaloApi,
} from '../lib/api';
import { useAuth } from '../context/AuthContext';
import AdminSettings from '../components/AdminSettings';
import Pagination from '../components/Pagination';

import { Navigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import StatusPill from '../components/StatusPill';
import AdminUserModal from '../components/AdminUserModal';
import AdminReferrals from '../components/AdminReferrals';
import WithdrawalQrModal from '../components/WithdrawalQrModal';
import AdminDashboard from '../components/AdminDashboard';
import AdminGiftcodes from '../components/AdminGiftcodes';
import AdminBanners from '../components/AdminBanners';
import AdminBroadcast from '../components/AdminBroadcast';
import AdminStoreItems from '../components/AdminStoreItems';
import AdminAuditLogs from '../components/AdminAuditLogs';
import AdminReconcile from '../components/AdminReconcile';
import AdminBlogHub from '../components/AdminBlogHub';
import AdminAiCopilot from '../components/AdminAiCopilot';
import UserAvatar from '../components/UserAvatar';
import DateRangePicker from '../components/DateRangePicker';

const TABS = [
  { id: 'dashboard', label: 'Tổng quan', icon: 'home', description: 'Thống kê tổng quan hệ thống' },
  
  { id: 'users', label: 'Quản lý thành viên', icon: 'users', description: 'Quản lý hồ sơ, số dư, cấp bậc và trạng thái thành viên.' },
  {
    id: 'logs_group',
    label: 'Nhật ký & Logs',
    icon: 'file',
    children: [
      { id: 'logs', label: 'Biến động số dư', icon: 'activity' },
      { id: 'clicks', label: 'Lịch sử click', icon: 'activity' }
    ]
  },
  {
    id: 'orders_group',
    label: 'Quản lý đơn hàng',
    icon: 'orders',
    children: [
      { id: 'orders', label: 'Đơn hàng hoàn tiền', icon: 'activity' },
      { id: 'reconcile', label: 'Đối soát tự động', icon: 'activity', description: 'Đối soát tự động hàng loạt đơn hàng Sộp Pe/AccessTrade qua CSV/TXT.' }
    ]
  },
  { id: 'withdraw', label: 'Quản lý rút tiền', icon: 'withdraw', description: 'Duyệt các yêu cầu rút tiền.' },
  {
    id: 'marketing',
    label: 'Email & Phễu Sộp Pe VIP',
    icon: 'send',
    description: 'Chiến dịch Email Win-back, tặng gói Sộp Pe VIP 3 tháng và thuật toán đo lường phễu chuyển đổi.'
  },
  { id: 'broadcast', label: 'Thông báo Chuông Web', icon: 'bell', description: 'Gửi thông báo hệ thống vào chuông trên Web cho toàn bộ thành viên.' },
  { id: 'store', label: 'Quản lý quà tặng', icon: 'store', description: 'Quản lý danh sách quà tặng, thẻ cào.' },
  { id: 'coupons', label: 'Quản lý Mã giảm giá', icon: 'gift', description: 'Thêm, sửa, xoá mã voucher.' },
  { id: 'giftcodes', label: 'Mã thưởng Giftcode', icon: 'gift', description: 'Tạo mã Giftcode cộng tiền mặt cho thành viên.' },
  { id: 'gamification', label: 'Quản lý Nhiệm vụ', icon: 'gift', description: 'Tạo nhiệm vụ kiếm tiền & chuỗi điểm danh 7 ngày.' },
  {
    id: 'blog_group',
    label: 'Quản lý Blog',
    icon: 'edit',
    children: [
      { id: 'blog', label: 'Bài viết & AutoBlog SEO', icon: 'activity' },
      { id: 'blog-categories', label: 'Chuyên mục', icon: 'activity' }
    ]
  },
  { id: 'banners', label: 'Banner quảng cáo', icon: 'image', description: 'Đăng tải Banner Slider trên trang chủ.' },
  {
    id: 'bot_group',
    label: 'Quản lý Bot',
    icon: 'bot',
    children: [
      { id: 'telegram', label: 'Bot Telegram (@YourCashback_bot)', icon: 'activity' },
      { id: 'zalo', label: 'Bot Zalo', icon: 'activity' }
    ]
  },
  { id: 'staff', label: 'Nhân sự & Phân quyền', icon: 'shield', description: 'Quản lý quyền hạn Admin, Finance, Support.' },
  { id: 'settings', label: 'Cài đặt hệ thống', icon: 'settings', description: 'Cấu hình hoàn tiền đa sàn, MLM và vận hành.' }
];

const STAFF_ROLES = ['super_admin', 'admin', 'finance', 'support'];

export default function Admin() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab = TABS.some((item) => item.id === requestedTab) || TABS.some((item) => item.children?.some((child) => child.id === requestedTab)) ? requestedTab : 'dashboard';
  const currentTabDef = TABS.find((item) => item.id === tab) || TABS.map(t => t.children || []).flat().find(c => c.id === tab);
  const [expandedMenu, setExpandedMenu] = useState({ orders_group: true, logs_group: true });
  const [stats, setStats] = useState(null);
  const [dateRange, setDateRange] = useState('today');
  const [chartRange, setChartRange] = useState('last7');
  const [orders, setOrders] = useState([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPlatform, setOrdersPlatform] = useState('');
  const [ordersPlatformCounts, setOrdersPlatformCounts] = useState({ all: 0, shopee: 0, tiktok: 0, partner: 0 });
  const [ordersSummary, setOrdersSummary] = useState(null);
  const [ordersSearch, setOrdersSearch] = useState('');
  const [ordersStartDate, setOrdersStartDate] = useState('');
  const [ordersEndDate, setOrdersEndDate] = useState('');

  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawalsPage, setWithdrawalsPage] = useState(1);
  const [withdrawalsTotal, setWithdrawalsTotal] = useState(0);
  const [withdrawSearch, setWithdrawSearch] = useState('');
  const [withdrawStatus, setWithdrawStatus] = useState('');
  const [withdrawStartDate, setWithdrawStartDate] = useState('');
  const [withdrawEndDate, setWithdrawEndDate] = useState('');

  const [settings, setSettings] = useState({});

  const [clicks, setClicks] = useState([]);
  const [clicksPage, setClicksPage] = useState(1);
  const [clicksTotal, setClicksTotal] = useState(0);
  const [clicksSearch, setClicksSearch] = useState('');
  const [clicksStartDate, setClicksStartDate] = useState('');
  const [clicksEndDate, setClicksEndDate] = useState('');

  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersSearch, setUsersSearch] = useState('');
  const [usersRole, setUsersRole] = useState('');
  const [usersStatus, setUsersStatus] = useState('');
  const [usersStartDate, setUsersStartDate] = useState('');
  const [usersEndDate, setUsersEndDate] = useState('');

  const [logsPage, setLogsPage] = useState(1);
  const [logsTotal, setLogsTotal] = useState(0);
  const [userDetail, setUserDetail] = useState(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [activeQrWithdrawal, setActiveQrWithdrawal] = useState(null);
  const [posts, setPosts] = useState([]);
  const [filter, setFilter] = useState('');
  const [csv, setCsv] = useState('');
  const [importPlatform, setImportPlatform] = useState('shopee');
  const [importPreview, setImportPreview] = useState(null);
  const [importFileName, setImportFileName] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shopeeSync, setShopeeSync] = useState(null);
  const [shopeeSyncBusy, setShopeeSyncBusy] = useState(false);
  const [blogForm, setBlogForm] = useState({
    title: '',
    excerpt: '',
    content: '',
  });
  const [msg, setMsg] = useState('');
  const [tgUsers, setTgUsers] = useState([]);
  const [tgStatus, setTgStatus] = useState(null);
  const [tgTestId, setTgTestId] = useState('');
  const [zaloStatus, setZaloStatus] = useState(null);
  const [zaloUsers, setZaloUsers] = useState([]);
  const [zaloWelcome, setZaloWelcome] = useState('');
  const [ops, setOps] = useState(null);
  const [comms, setComms] = useState(null);
  const [campaigns, setCampaigns] = useState([]);
  const [optedInCount, setOptedInCount] = useState(0);
  const [audienceStats, setAudienceStats] = useState({
    optedIn: 0,
    dormant: 0,
    activeOrders: 0,
    allReal: 0,
    tgLinked: 0,
  });
  const [marketingTemplates, setMarketingTemplates] = useState(null);
  const [campAttribution, setCampAttribution] = useState(null);
  const [campFilterStage, setCampFilterStage] = useState('all');
  const [campPreviewOpen, setCampPreviewOpen] = useState(true);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [campForm, setCampForm] = useState({
    subject: '',
    bodyHtml: '<p>Xin chào {{name}},</p><p>Nội dung…</p>',
    bodyText: '',
    audience: 'dormant',
  });
  const [staff, setStaff] = useState([]);
  const [rbac, setRbac] = useState(null);
  const [staffIdentifier, setStaffIdentifier] = useState('');
  const [staffNewRole, setStaffNewRole] = useState('support');
  const [showRefNotifPanel, setShowRefNotifPanel] = useState(false);
  const [vouchers, setVouchers] = useState([]);
  const [voucherFeedStatus, setVoucherFeedStatus] = useState(null);
  const [voucherForm, setVoucherForm] = useState({
    code: '',
    title: '',
    discountLabel: 'ƯU ĐÃI',
    minOrder: 0,
    maxDiscount: 0,
  });

  const [gamificationData, setGamificationData] = useState({
    checkinEnabled: true,
    streakRewards: [500, 1000, 1500, 2000, 2500, 3000, 10000],
    stats: { todayCheckins: 0, todayRewardAmount: 0, allTimeCheckins: 0, allTimeRewardAmount: 0, missionsClaimedCount: 0 },
    missions: []
  });
  const [streakRewardsForm, setStreakRewardsForm] = useState([500, 1000, 1500, 2000, 2500, 3000, 10000]);
  const [checkinEnabledForm, setCheckinEnabledForm] = useState(true);
  const [referralCampaignForm, setReferralCampaignForm] = useState({
    hookAmount: 50000,
    targetFriends: 5,
    title: 'Đại Sứ Lan Toả (Mời Bạn Bè Nhận 50K)',
    ruleText: 'Giới thiệu thành công 5 người bạn đăng ký mới và có phát sinh đơn hàng hợp lệ qua link giới thiệu của bạn (Tương đương 10.000đ/người × 5 người = 50.000đ, cần Admin đối soát & duyệt tay).',
    notifPendingTitle: '⏳ Đang đối soát thưởng Mời Bạn Bè (+{reward})',
    notifPendingBody: 'Bạn đã đạt mốc giới thiệu {target} người bạn! Hệ thống đã chuyển yêu cầu nhận thưởng +{reward} sang bộ phận Admin để kiểm tra đơn hàng hợp lệ của bạn bè.',
    notifApprovedTitle: '🎉 Đã duyệt thưởng Giới Thiệu Bạn Bè +{reward}!',
    notifApprovedBody: 'Chúc mừng! Admin đã đối soát thành công mốc giới thiệu {target} bạn bè hợp lệ và cộng +{reward} vào số dư Ví Khả Dụng của bạn.',
    notifRejectedTitle: '⚠️ Kết quả đối soát nhiệm vụ Giới Thiệu Bạn Bè',
    notifRejectedBody: 'Yêu cầu nhận thưởng mốc {target} bạn bè (+{reward}) chưa đủ điều kiện duyệt (Cần đủ {target} bạn bè đăng ký thật và có phát sinh đơn hàng hợp lệ). Tiến độ đã được mở lại để bạn tiếp tục mời thêm bạn bè!',
  });
  const [syncingRefCampaign, setSyncingRefCampaign] = useState(false);
  const [missionModal, setMissionModal] = useState(null);

  function selectTab(nextTab) {
    setSearchParams({ tab: nextTab });
  }

  if (!STAFF_ROLES.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  async function load() {
    const [s, o, w, st, c, u] = await Promise.all([
      adminApi.stats(dateRange, chartRange).catch((e) => {
        console.error('[admin stats]', e);
        return null;
      }),
      adminApi.orders({
        status: filter || undefined,
        platform: ordersPlatform || undefined,
        page: ordersPage,
        search: ordersSearch || undefined,
        startDate: ordersStartDate || undefined,
        endDate: ordersEndDate || undefined,
        limit: 10
      }).catch((e) => {
        console.error('[admin orders]', e);
        return { orders: [], total: 0 };
      }),
      adminApi.withdrawals({
        page: withdrawalsPage,
        search: withdrawSearch || undefined,
        status: withdrawStatus || undefined,
        startDate: withdrawStartDate || undefined,
        endDate: withdrawEndDate || undefined,
        limit: 10
      }).catch((e) => {
        console.error('[admin withdrawals]', e);
        return { withdrawals: [], total: 0 };
      }),
      adminApi.settings().catch((e) => {
        console.error('[admin settings]', e);
        return { settings: {} };
      }),
      adminApi.clicks({
        page: clicksPage,
        search: clicksSearch || undefined,
        startDate: clicksStartDate || undefined,
        endDate: clicksEndDate || undefined,
        limit: 10
      }).catch((e) => {
        console.error('[admin clicks]', e);
        return { clicks: [], total: 0 };
      }),
      adminApi.users({
        page: usersPage,
        search: usersSearch || undefined,
        role: usersRole || undefined,
        status: usersStatus || undefined,
        startDate: usersStartDate || undefined,
        endDate: usersEndDate || undefined,
        limit: 10
      }).catch((e) => {
        console.error('[admin users]', e);
        return { users: [], total: 0 };
      }),
    ]);
    if (s) setStats(s);
    setOrders(o?.orders || []); setOrdersTotal(o?.total || 0);
    if (o?.platformCounts) setOrdersPlatformCounts(o.platformCounts);
    if (o?.summary) setOrdersSummary(o.summary);
    setWithdrawals(w?.withdrawals || []); setWithdrawalsTotal(w?.total || 0);
    const mergedSettings = { ...(st?.settings || {}) };
    if (st?.configuredSecrets) {
      for (const [key, isConfigured] of Object.entries(st.configuredSecrets)) {
        if (isConfigured) {
          mergedSettings[key] = true;
        }
      }
    }
    setSettings(mergedSettings);
    setZaloWelcome(st?.settings?.zalo_welcome || '');
    setClicks(c?.clicks || []); setClicksTotal(c?.total || 0);
    setUsers(u?.users || []); setUsersTotal(u?.pagination?.total || u?.total || 0);
    try {
      const b = await blogApi.adminAll();
      setPosts(b.posts || []);
    } catch {
      /* ignore */
    }
    try {
      const [tu, ts] = await Promise.all([
        telegramApi.linkedUsers(),
        telegramApi.status(),
      ]);
      setTgUsers(tu.users || []);
      setTgStatus(ts);
    } catch {
      /* ignore */
    }
    try {
      const [zs, zu] = await Promise.all([
        zaloApi.personalStatus(),
        zaloApi.linkedUsers().catch(() => ({ users: [] })),
      ]);
      setZaloStatus(zs);
      setZaloUsers(zu.users || []);
    } catch {
      /* ignore */
    }
    try {
      const [op, cm, mk, stf, rb] = await Promise.all([
        adminApi.opsChecklist(),
        adminApi.commsStatus(),
        adminApi.marketingCampaigns().catch(() => ({ campaigns: [], optedInCount: 0 })),
        adminApi.staff().catch(() => ({ staff: [] })),
        adminApi.rbac().catch(() => null),
      ]);
      setOps(op);
      setComms(cm);
      setCampaigns(mk.campaigns || []);
      setOptedInCount(mk.optedInCount || 0);
      if (mk.audienceStats) setAudienceStats(mk.audienceStats);
      if (mk.attribution) setCampAttribution(mk.attribution);
      if (mk.templates) {
        setMarketingTemplates(mk.templates);
        if (!campForm.subject && mk.templates.shopeeVipWinback) {
          setCampForm({
            subject: mk.templates.shopeeVipWinback.subject,
            bodyHtml: mk.templates.shopeeVipWinback.bodyHtml,
            bodyText: mk.templates.shopeeVipWinback.bodyText || '',
            audience: 'dormant',
          });
        }
      }
      setStaff(stf.staff || []);
      setRbac(rb);
    } catch {
      /* ignore */
    }
    try {
      const vv = await vouchersApi.adminAll();
      setVouchers(vv.vouchers || []);
      setVoucherFeedStatus(vv.feedStatus || null);
    } catch {
      try {
        const vv = await vouchersApi.list();
        setVouchers((vv.vouchers || []).filter((voucher) => voucher.source === 'manual'));
      } catch {
        /* ignore */
      }
    }
    try {
      setShopeeSync(await adminApi.shopeeSyncStatus());
    } catch {
      /* role không có quyền import hoặc migration chưa sẵn sàng */
    }
    try {
      const g = await adminApi.gamificationOverview();
      if (g) {
        setGamificationData(g);
        if (Array.isArray(g.streakRewards) && g.streakRewards.length === 7) {
          setStreakRewardsForm(g.streakRewards);
        }
        setCheckinEnabledForm(g.checkinEnabled !== false);
        if (g.referralCampaign) {
          setReferralCampaignForm((prev) => ({
            ...prev,
            ...g.referralCampaign,
          }));
        }
      }
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    load().catch(console.error);
  }, [
    filter, ordersPlatform, dateRange, chartRange,
    ordersPage, ordersSearch, ordersStartDate, ordersEndDate,
    withdrawalsPage, withdrawSearch, withdrawStatus, withdrawStartDate, withdrawEndDate,
    clicksPage, clicksSearch, clicksStartDate, clicksEndDate,
    usersPage, usersSearch, usersRole, usersStatus, usersStartDate, usersEndDate,
    logsPage
  ]);

  async function act(fn, okMsg) {
    setMsg('');
    setBusy(true);
    try {
      const ret = await fn();
      // fn có thể trả string để giữ message chi tiết (không bị ghi đè)
      if (typeof ret === 'string' && ret.trim()) {
        setMsg(ret);
        toast.success(ret);
      } else if (okMsg) {
        setMsg(okMsg);
        toast.success(okMsg);
      }
      await load();
    } catch (e) {
      const errMsg = e.message || 'Lỗi thao tác';
      setMsg(errMsg);
      toast.error(errMsg);
    } finally {
      setBusy(false);
    }
  }

  async function runImport({ previewOnly = false } = {}) {
    if (!csv.trim()) {
      setImportResult({
        ok: false,
        title: 'Chưa có dữ liệu CSV',
        detail: 'Chọn file hoặc dán nội dung CSV trước.',
      });
      setMsg('Chưa có CSV — hãy chọn file.');
      return;
    }
    setImportBusy(true);
    setImportResult(null);
    setMsg(previewOnly ? 'Đang xem trước…' : 'Đang import…');
    try {
      if (previewOnly) {
        const p = await adminApi.importPreview(csv, importPlatform);
        setImportPreview(p);
        const title = `Preview: ${p.totalOrders || 0} đơn · map ${p.mapped ?? '—'} · unmapped ${p.unmapped ?? '—'}`;
        setImportResult({
          ok: true,
          kind: 'preview',
          title,
          detail: `Format: ${p.meta?.format || '—'} · Sample ${(p.sample || []).length} dòng`,
          preview: p,
        });
        setMsg(title);
      } else {
        const r = await adminApi.importOrders({
          csv,
          autoHold: true,
          platform: importPlatform,
        });
        const imported = Number(r.imported) || 0;
        const failed = Number(r.failed) || 0;
        const skipped = Number(r.skipped) || 0;
        const ok = imported > 0 || (failed === 0 && skipped >= 0);
        const title = `Import xong: ${imported} OK · ${failed} lỗi · skip ${skipped}`;
        const fails = (r.results || []).filter((x) => x && x.ok === false);
        setImportResult({
          ok: imported > 0,
          kind: 'import',
          title,
          detail:
            (importFileName ? `File: ${importFileName}. ` : '') +
            (imported > 0
              ? 'Vào tab Đơn (lọc held) hoặc đăng nhập thành viên để xem số dư.'
              : failed > 0
                ? 'Không có đơn nào import được — xem lỗi bên dưới.'
                : 'Không có đơn mới (có thể trùng order đã import).'),
          imported,
          failed,
          skipped,
          results: r.results || [],
          fails,
        });
        setImportPreview(null);
        setMsg(title);
        await load();
      }
    } catch (e) {
      const err = e.message || String(e);
      setImportResult({
        ok: false,
        kind: 'error',
        title: 'Import / Preview thất bại',
        detail: err,
      });
      setMsg(`Lỗi: ${err}`);
    } finally {
      setImportBusy(false);
    }
  }

  async function runShopeeSyncNow() {
    setShopeeSyncBusy(true);
    setMsg('Đang lấy và đối soát đơn Sộp Pe từ AddLiveTag…');
    try {
      const result = await adminApi.runShopeeSync();
      if (result.skipped) {
        setMsg(
          result.reason === 'already_running'
            ? 'Một lượt đồng bộ khác đang chạy.'
            : `Đồng bộ được bỏ qua: ${result.reason || 'không rõ lý do'}`
        );
      } else {
        setMsg(
          `Đồng bộ xong: ${result.fetchedOrders || 0} đơn · mới ${result.createdOrders || 0} · bắt đầu hold ${result.heldOrders || 0} · hủy ${result.cancelledOrders || 0} · chưa map ${result.unmatchedOrders || 0} · xung đột ${result.conflicts || 0}`
        );
      }
      setShopeeSync(await adminApi.shopeeSyncStatus());
      await load();
    } catch (error) {
      setMsg(error.message || 'Không đồng bộ được Sộp Pe');
      setShopeeSync(await adminApi.shopeeSyncStatus().catch(() => null));
    } finally {
      setShopeeSyncBusy(false);
    }
  }

  let activeTab = null;
  for (const item of TABS) {
    if (item.id === tab) {
      activeTab = item;
      break;
    }
    if (item.children) {
      const child = item.children.find((c) => c.id === tab);
      if (child) {
        activeTab = { ...child, group: item.label };
        break;
      }
    }
  }
  if (!activeTab) activeTab = TABS[0];

  return (
    <div className="admin-workspace mx-auto max-w-[1520px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <section className="brand-panel rounded-[22px] p-5 shadow-float sm:p-6">
        <div className="relative z-10 flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-100">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-300" />
                CashZone · Vận hành hoàn tiền
              </div>
              <button
                type="button"
                onClick={() =>
                  act(
                    () => adminApi.runGithubBackup(),
                    '☁️ Đã sao lưu toàn bộ Code + Database mới nhất lên GitHub (your-org/cashback-platform) thành công!'
                  )
                }
                disabled={busy}
                title="Sao lưu toàn bộ Code + Database (SQL Diff & Snapshot) lên GitHub ngay lập tức (Tự động chạy mỗi 6h)"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 hover:bg-emerald-500/35 px-3 py-1 text-[11px] font-bold text-emerald-100 transition cursor-pointer disabled:opacity-50"
              >
                <span>☁️ Sao lưu GitHub ngay</span>
                {settings?.github_backup_last_commit && (
                  <span className="font-mono text-[10px] opacity-80">
                    (#{settings.github_backup_last_commit})
                  </span>
                )}
              </button>
            </div>
            <h1 className="text-2xl font-black tracking-[-0.04em] sm:text-3xl">
              Việc cần xử lý hôm nay
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
              Theo dõi đơn chờ đối soát, lệnh rút và dữ liệu affiliate trong cùng một
              không gian làm việc.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:min-w-[440px]">
            <AdminPulse
              label="Chờ duyệt"
              value={stats?.pendingReview ?? '—'}
              tone="amber"
              onClick={() => {
                setFilter('pending');
                selectTab('orders');
              }}
            />
            <AdminPulse
              label="Đang đối soát"
              value={stats?.held ?? '—'}
              tone="purple"
              onClick={() => {
                setFilter('held');
                selectTab('orders');
              }}
            />
            <AdminPulse
              label="Rút chờ"
              value={stats?.pendingWithdraw ?? '—'}
              tone="green"
              onClick={() => {
                setWithdrawStatus('pending');
                selectTab('withdraw');
              }}
            />
          </div>
        </div>
      </section>

      {msg && (
        <div
          className={`flex items-start gap-3 rounded-[18px] border px-2 py-2 sm:px-4 sm:py-3 text-sm font-medium ${
            /^lỗi|error|thất bại|failed/i.test(msg)
              ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950 dark:text-red-200'
              : 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900/50 dark:bg-brand-900/20 dark:text-brand-200'
          }`}
        >
          <Icon name="activity" size={18} className="mt-0.5 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
        <details className="group sticky top-[72px] z-30 -mx-4 border-y border-slate-200/80 bg-cream/95 backdrop-blur dark:border-slate-800 dark:bg-[#07110d]/95 sm:-mx-6 xl:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 px-2 py-2 sm:px-4 sm:py-3 sm:px-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-brand-200 dark:bg-brand-700">
              <Icon name={activeTab.icon} size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">
                {activeTab.group}
              </span>
              <span className="block truncate text-sm font-black text-ink dark:text-white">
                {activeTab.label}
              </span>
            </span>
            <span className="text-xs font-bold text-brand-700 group-open:hidden dark:text-brand-300">
              Đổi mục
            </span>
            <Icon
              name="chevron"
              size={17}
              className="text-slate-400 transition group-open:rotate-90"
            />
          </summary>
          <div className="max-h-[min(64vh,560px)] overflow-y-auto border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              {TABS.map((item) => {
                if (item.children) {
                  const isExpanded = expandedMenu[item.id];
                  return (
                    <div key={item.id} className="mb-4 last:mb-0">
                      <button
                        type="button"
                        onClick={() => setExpandedMenu(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                        className="flex w-full items-center justify-between mb-1.5 px-2"
                      >
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-slate-400">{item.label}</span>
                        <Icon
                          name="chevron"
                          size={14}
                          className={`text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                        />
                      </button>
                      <div
                        className={`grid transition-all duration-300 ease-in-out ${
                          isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="overflow-hidden grid gap-1 sm:grid-cols-2">
                          {item.children.map((child) => (
                            <button
                              key={child.id}
                              type="button"
                              onClick={(event) => {
                                selectTab(child.id);
                                event.currentTarget.closest('details')?.removeAttribute('open');
                              }}
                              className={`admin-tab-button !w-full ${tab === child.id ? 'is-active' : ''}`}
                            >
                              <span className="admin-tab-icon">
                                <Icon name={child.icon} size={16} />
                              </span>
                              <span>{child.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                }

                // Normal tab
                return (
                  <div key={item.id} className="mb-2 last:mb-0">
                    <button
                      type="button"
                      onClick={(event) => {
                        selectTab(item.id);
                        event.currentTarget.closest('details')?.removeAttribute('open');
                      }}
                      className={`admin-tab-button !w-full ${tab === item.id ? 'is-active' : ''}`}
                    >
                      <span className="admin-tab-icon">
                        <Icon name={item.icon} size={16} />
                      </span>
                      <span>{item.label}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </details>

        <aside className="admin-sidebar sticky top-[84px] hidden max-h-[calc(100vh-100px)] overflow-y-auto rounded-[22px] border border-slate-200/80 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:block">
            {TABS.map((item) => {
              if (item.children) {
                const isExpanded = expandedMenu[item.id];
                return (
                  <div key={item.id} className="admin-sidebar-group xl:mb-2 xl:last:mb-0">
                    <button
                      type="button"
                      onClick={() => setExpandedMenu(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                      className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400 transition-colors hover:bg-slate-50 hover:text-slate-600 dark:hover:bg-slate-800/50 dark:hover:text-slate-300"
                    >
                      <span>{item.label}</span>
                      <Icon
                        name="chevron"
                        size={14}
                        className={`transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
                      />
                    </button>
                    <div
                      className={`grid transition-all duration-300 ease-in-out ${
                        isExpanded ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
                      }`}
                    >
                      <div className="overflow-hidden space-y-1">
                        {item.children.map((child) => (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => selectTab(child.id)}
                            className={`admin-tab-button ${tab === child.id ? 'is-active' : ''}`}
                          >
                            <span className="admin-tab-icon">
                              <Icon name={child.icon} size={16} />
                            </span>
                            <span className="whitespace-nowrap">{child.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }

              // Normal tab without children
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`admin-tab-button xl:mb-1 xl:last:mb-0 ${tab === item.id ? 'is-active' : ''}`}
                >
                  <span className="admin-tab-icon">
                    <Icon name={item.icon} size={16} />
                  </span>
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </aside>

        <main className="min-w-0 space-y-5">
          <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="eyebrow">{activeTab.group}</div>
              <h2 className="mt-1 text-xl font-black tracking-[-0.03em] text-ink dark:text-white sm:text-2xl">
                {activeTab.label}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{activeTab.description}</p>
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span className="h-2 w-2 rounded-full bg-brand-500" />
              Đối soát {stats?.holdDays || 7} ngày · Mã đối tác {stats?.setup?.affiliateId || '—'}
            </div>
          </div>

      {tab === 'dashboard' && (
        <AdminDashboard
          stats={stats}
          orders={orders}
          withdrawals={withdrawals}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          chartRange={chartRange}
          onChartRangeChange={setChartRange}
          onTabChange={selectTab}
          ops={ops}
          shopeeSyncBusy={shopeeSyncBusy}
          runShopeeSyncNow={runShopeeSyncNow}
        />
      )}

      {tab === 'orders' && (
        <div className="card !p-0 overflow-hidden">
          {/* Thanh phân loại Sàn (Sộp Pe / Tóp Tóp Sốp / Đối tác) + Nút kéo đơn nhanh */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 py-3 sm:px-4 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
            <div className="flex flex-wrap items-center gap-2">
              {[
                ['', 'Tất cả sàn', ordersPlatformCounts.all, null, '🌐'],
                ['shopee', 'Đơn Sộp Pe', ordersPlatformCounts.shopee, '/brands/soppe-logo.svg', null],
                ['tiktok', 'Đơn Tóp Tóp Sốp', ordersPlatformCounts.tiktok, '/brands/tiktok.png', null],
                ...(ordersPlatformCounts.partner > 0 ? [['partner', 'Sàn đối tác', ordersPlatformCounts.partner, null, '🏨']] : []),
              ].map(([pVal, pLabel, pCount, pLogo, pEmoji]) => {
                const active = ordersPlatform === pVal;
                return (
                  <button
                    key={pVal || 'all-platforms'}
                    type="button"
                    onClick={() => {
                      setOrdersPlatform(pVal);
                      setOrdersPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                      active
                        ? pVal === 'shopee'
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : pVal === 'tiktok'
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-cyan-500 dark:bg-cyan-600'
                          : 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {pLogo ? (
                      <img src={pLogo} alt={pLabel} className="h-4 w-4 rounded-xs object-contain" />
                    ) : (
                      <span>{pEmoji}</span>
                    )}
                    <span>{pLabel}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {pCount ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const r = await adminApi.runShopeeSync();
                    return r.message || `Đã đồng bộ đơn Sộp Pe Cookie!`;
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 hover:bg-orange-100 px-3 py-1.5 text-xs font-extrabold text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200 transition cursor-pointer disabled:opacity-50"
              >
                <img src="/brands/soppe-logo.svg" alt="Sộp Pe" className="h-4 w-4 rounded-xs object-contain" />
                <span>Kéo đơn Sộp Pe (Cookie)</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const r = await adminApi.runRioHubSync({ sinceDays: 30 });
                    return r.message || `Đã đồng bộ đơn Tóp Tóp Sốp RioHub!`;
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-extrabold text-cyan-200 dark:bg-cyan-950 transition cursor-pointer disabled:opacity-50"
              >
                <img src="/brands/tiktok.png" alt="Tóp Tóp Sốp" className="h-4 w-4 rounded-xs object-contain" />
                <span>Kéo đơn Tóp Tóp (RioHub)</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-100 px-2 py-2 sm:px-4 sm:py-3 dark:border-slate-800">
            {[
              ['', 'Tất cả trạng thái', ordersSummary?.totalOrders],
              ['pending', 'Tạm tính (Pending)', ordersSummary?.pendingCount],
              ['pending_review', 'Chờ duyệt (Claim)', null],
              ['held', 'Đang đối soát (Hold)', ordersSummary?.heldCount],
              ['paid', 'Đã trả (Paid)', ordersSummary?.paidCount],
              ['rejected', 'Từ chối / Hủy', ordersSummary?.rejectedCount]
            ].map(([v, t, c]) => (
              <button
                key={v || 'all'}
                type="button"
                onClick={() => {
                  setFilter(v);
                  setOrdersPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer transition ${
                  filter === v ? 'bg-orange-100 text-shopee font-bold dark:bg-orange-950/60 dark:text-orange-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span>{t}</span>
                {typeof c === 'number' && filter === '' && (
                  <span className="rounded-full bg-white/80 dark:bg-slate-900 px-1.5 py-0.2 text-[10px] font-black">
                    {c}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Thanh Tìm kiếm + Bộ lọc ngày thông minh (Hôm nay / 7 ngày gần đây / Lịch đôi kiểu AccessTrade) */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-3 py-3 sm:px-4 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[220px] max-w-md">
                <input
                  type="text"
                  className="input w-full text-xs sm:text-sm"
                  placeholder="🔍 Tìm mã đơn, tên, email user, tên sản phẩm..."
                  value={ordersSearch}
                  onChange={(e) => {
                    setOrdersSearch(e.target.value);
                    setOrdersPage(1);
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <DateRangePicker
                  startDate={ordersStartDate}
                  endDate={ordersEndDate}
                  onChange={({ startDate, endDate }) => {
                    setOrdersStartDate(startDate);
                    setOrdersEndDate(endDate);
                    setOrdersPage(1);
                  }}
                />
                <button
                  type="button"
                  className="btn-secondary !py-1.5 !px-3 text-xs cursor-pointer"
                  onClick={() => {
                    setOrdersPlatform('');
                    setFilter('');
                    setOrdersSearch('');
                    setOrdersStartDate('');
                    setOrdersEndDate('');
                    setOrdersPage(1);
                  }}
                >
                  Reset
                </button>
              </div>
            </div>

            {/* 3 Thẻ Tóm tắt Hiệu suất theo Bộ lọc Ngày (Phong cách AccessTrade Report) */}
            {ordersSummary && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 pt-1">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>💲 Doanh thu &amp; Hoa hồng phát sinh</span>
                    <span className="rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                      Lãi ròng +{formatVnd(ordersSummary.platformProfit || 0)}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
                    {formatVnd(ordersSummary.totalCommission || 0)}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Hoàn trả thành viên:</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {formatVnd(ordersSummary.totalCashback || 0)}
                    </strong>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>📈 Giá trị chuyển đổi phát sinh (GMV)</span>
                    <span className="text-[10px] font-extrabold text-slate-400">
                      {ordersStartDate && ordersEndDate
                        ? `${ordersStartDate === ordersEndDate ? ordersStartDate : `${ordersStartDate} → ${ordersEndDate}`}`
                        : 'Toàn thời gian'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
                    {formatVnd(ordersSummary.totalGmv || 0)}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Tỷ lệ hoa hồng TB:</span>
                    <strong className="text-slate-700 dark:text-slate-200">
                      {ordersSummary.totalGmv > 0
                        ? `${((ordersSummary.totalCommission / ordersSummary.totalGmv) * 100).toFixed(2)}%`
                        : '0%'}
                    </strong>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>📦 Tổng đơn hàng khớp bộ lọc</span>
                    <span className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-black text-blue-600 dark:text-blue-400">
                      Đã trả: {ordersSummary.paidCount || 0} đơn
                    </span>
                  </div>
                  <div className="mt-1.5 text-xl font-black text-slate-900 dark:text-white tabular-nums">
                    {ordersSummary.totalOrders || 0} <span className="text-xs font-bold text-slate-400">đơn</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Đang đối soát / Chờ duyệt:</span>
                    <strong className="text-amber-600 dark:text-amber-400">
                      {(ordersSummary.heldCount || 0) + (ordersSummary.pendingCount || 0)} đơn
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">User</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Sàn &amp; Sản phẩm đơn hàng</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Hoa hồng &amp; Hoàn</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Fraud</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Click</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2">Trạng thái / đến hạn</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {orders.map((o) => {
                  const isTikTok =
                    o.platformGroup === 'tiktok' ||
                    o.platform === 'tiktok' ||
                    o.provider === 'riohub';
                  return (
                  <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{o.userName}</div>
                      <div className="text-xs text-slate-400">{o.userEmail}</div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 text-xs">
                      <div className="flex items-start gap-2.5 min-w-[250px] max-w-[380px]">
                        {o.productImage && (
                          <a
                            href={o.productUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 mt-0.5 block overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white shadow-2xs"
                            title="Bấm mở xem sản phẩm khách mua trên sàn"
                          >
                            <img
                              src={o.productImage}
                              alt={o.productName || o.orderId}
                              className="h-11 w-11 object-cover transition-transform duration-200 hover:scale-110"
                              loading="lazy"
                            />
                          </a>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-black uppercase ${
                                isTikTok
                                  ? 'bg-slate-900 text-cyan-300 dark:bg-cyan-950 dark:text-cyan-200 border border-cyan-500/30'
                                  : 'bg-orange-500/15 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-500/30'
                              }`}
                            >
                              <img
                                src={isTikTok ? '/brands/tiktok.png' : '/brands/soppe-logo.svg'}
                                alt={isTikTok ? 'Tóp Tóp Sốp' : 'Sộp Pe'}
                                className="h-3.5 w-3.5 rounded-xs object-contain"
                              />
                              <span>{isTikTok ? 'Tóp Tóp Sốp' : (o.platformLabel || 'Sộp Pe')}</span>
                            </span>
                            {o.providerLabel && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300 whitespace-nowrap">
                                {o.providerLabel}
                              </span>
                            )}
                          </div>
                          <a
                            href={o.productUrl || '#'}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-slate-800 dark:text-slate-100 hover:text-emerald-600 dark:hover:text-emerald-400 line-clamp-1 block transition-colors"
                            title={o.productName}
                          >
                            {o.productName || `Đơn ${isTikTok ? 'Tóp Tóp Sốp' : 'Sộp Pe'}`}
                          </a>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-500">
                            <span>#{o.orderId}</span>
                            <span>·</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {formatVnd(o.orderAmount)}
                            </span>
                            {o.createdAt && (
                              <>
                                <span>·</span>
                                <span className="font-sans text-[10.5px] font-medium text-slate-400">
                                  🕒 Lên đơn:{' '}
                                  {new Date(o.createdAt).toLocaleString('vi-VN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                  })}
                                </span>
                              </>
                            )}
                            {o.productUrl && (
                              <a
                                href={o.productUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.2 font-sans text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                              >
                                🔗 Xem SP ↗
                              </a>
                            )}
                          </div>
                          {o.purchaseTime && (
                            <div className="mt-0.5 font-sans text-[10.5px] font-medium text-amber-600 dark:text-amber-400">
                              📅 Ngày đặt hàng:{' '}
                              {new Date(o.purchaseTime).toLocaleString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 whitespace-nowrap">
                      <div className="text-emerald-600 dark:text-emerald-400 font-black text-sm">
                        {formatVnd(o.cashbackAmount)}
                      </div>
                      {Number(o.totalCommission || 0) > 0 && (
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          HH Sàn: <b className="text-slate-700 dark:text-slate-200">{formatVnd(o.totalCommission)}</b>
                          {Number(o.platformProfit || 0) > 0 && (
                            <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                              {' '}· Lãi +{formatVnd(o.platformProfit)}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 text-xs">
                      <span className={o.fraudScore >= 40 ? 'text-red-500 font-bold' : ''}>
                        {o.fraudScore}
                      </span>
                      <div className="text-slate-400 max-w-[100px] truncate">
                        {(o.fraudFlags || []).join(',')}
                      </div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 text-xs">{o.recentClicks}</td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 text-xs">
                      <StatusPill status={o.status} />
                      {o.providerStatus && (
                        <div className="mt-0.5 text-[10px] font-bold uppercase text-sky-600 dark:text-sky-300">
                          API: {o.providerStatus}
                        </div>
                      )}
                      {o.holdUntil && (
                        <div className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                          → {new Date(o.holdUntil).toLocaleString('vi-VN')}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {['pending_review', 'pending', 'completed'].includes(o.status) && (
                          <>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 transition-all shadow-xs cursor-pointer"
                              onClick={() =>
                                act(() => adminApi.approveOrder(o.id), `Đã duyệt #${o.id}`)
                              }
                            >
                              ✓ Duyệt đơn
                            </button>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-700 transition-all shadow-xs cursor-pointer"
                              onClick={() => {
                                const note = window.prompt(
                                  'Lý do từ chối đơn hàng?',
                                  'Không khớp đối soát Sộp Pe / Đơn bị huỷ'
                                );
                                if (note == null) return;
                                act(() => adminApi.rejectOrder(o.id, note), `Từ chối #${o.id}`);
                              }}
                            >
                              ✕ Từ chối
                            </button>
                          </>
                        )}
                        {o.status === 'held' && (
                          <>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 transition-all shadow-xs cursor-pointer"
                              title="Cộng tiền hoàn vào số dư khả dụng ngay"
                              onClick={() =>
                                act(() => adminApi.releaseOrder(o.id), `Đã nhả chờ #${o.id}`)
                              }
                            >
                              ⚡ Cộng vào số dư
                            </button>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950/40 dark:text-purple-300 dark:hover:bg-purple-900/60 border border-purple-300 dark:border-purple-700 transition-all shadow-xs cursor-pointer"
                              title="Gia hạn thời gian đối soát"
                              onClick={() => {
                                const d = window.prompt(
                                  'Gia hạn đối soát thêm bao nhiêu ngày?',
                                  '7'
                                );
                                if (d == null) return;
                                const holdDays = parseInt(d, 10);
                                if (!holdDays || holdDays < 1) {
                                  setMsg('Số ngày không hợp lệ');
                                  return;
                                }
                                act(
                                  () =>
                                    adminApi.setOrderHold(o.id, {
                                      holdDays,
                                      note: `Gia hạn đối soát ${holdDays} ngày`,
                                    }),
                                  `Đã gia hạn đơn #${o.id} thêm ${holdDays} ngày`
                                );
                              }}
                            >
                              ⏱ Gia hạn
                            </button>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-700 transition-all shadow-xs cursor-pointer"
                              title="Từ chối đơn hàng và trừ số dư đang giữ"
                              onClick={() => {
                                const note = window.prompt(
                                  'Lý do từ chối đơn hàng?',
                                  'Không khớp đối soát Sộp Pe / Đơn bị huỷ'
                                );
                                if (note == null) return;
                                act(
                                  () => adminApi.rejectOrder(o.id, note),
                                  `Đã từ chối đơn #${o.id}`
                                );
                              }}
                            >
                              ✕ Từ chối
                            </button>
                          </>
                        )}
                        {o.status === 'paid' && (
                          <>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-700 transition-all shadow-xs cursor-pointer"
                              title="Đưa đơn trở lại đối soát và điều chỉnh số dư"
                              onClick={() => {
                                const d = window.prompt(
                                  `Đưa đơn #${o.orderId} trở lại đối soát?\nNhập số ngày cần chờ.\nSố dư thành viên sẽ được điều chỉnh ${formatVnd(o.cashbackAmount)}.`,
                                  '7'
                                );
                                if (d == null) return;
                                const holdDays = parseInt(d, 10);
                                if (!holdDays || holdDays < 1) {
                                  setMsg('Số ngày không hợp lệ');
                                  return;
                                }
                                if (
                                  !window.confirm(
                                    `Xác nhận điều chỉnh ${formatVnd(o.cashbackAmount)} và đối soát lại trong ${holdDays} ngày?`
                                  )
                                ) {
                                  return;
                                }
                                act(
                                  () =>
                                    adminApi.setOrderHold(o.id, {
                                      holdDays,
                                      note: `Đưa lại đối soát ${holdDays} ngày`,
                                    }),
                                  `Đơn #${o.id} đã trở lại đối soát`
                                );
                              }}
                            >
                              ↺ Đối soát lại
                            </button>
                            <button
                              type="button"
                              className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-700 transition-all shadow-xs cursor-pointer"
                              title="Thu hồi hoàn tiền nếu đơn bị trả hàng/huỷ sau khi đã duyệt"
                              onClick={() => {
                                const note = window.prompt(
                                  `Thu hồi hoàn tiền đơn #${o.orderId} (${formatVnd(o.cashbackAmount)})?\nNhập lý do thu hồi:`,
                                  'Đơn hàng bị Sộp Pe huỷ hoặc hoàn trả sau khi đã duyệt'
                                );
                                if (note == null) return;
                                act(
                                  () => adminApi.clawbackOrder(o.id, note),
                                  `Đã thu hồi đơn #${o.id}`
                                );
                              }}
                            >
                              ✕ Thu hồi
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
                {orders.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-400">
                      Không tìm thấy đơn hàng nào trong khoảng thời gian / bộ lọc đã chọn.
                      {(ordersStartDate || ordersEndDate || filter || ordersPlatform || ordersSearch) && (
                        <button
                          type="button"
                          onClick={() => {
                            setOrdersPlatform('');
                            setFilter('');
                            setOrdersSearch('');
                            setOrdersStartDate('');
                            setOrdersEndDate('');
                            setOrdersPage(1);
                          }}
                          className="ml-2 font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Xem tất cả đơn hàng
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={ordersPage}
            total={ordersTotal}
            limit={10}
            onPageChange={setOrdersPage}
          />
        </div>
      )}

      {tab === 'withdraw' && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                className="input w-full text-sm"
                placeholder="Tìm tên, email user, số tài khoản, tên chủ thẻ, momo..."
                value={withdrawSearch}
                onChange={(e) => {
                  setWithdrawSearch(e.target.value);
                  setWithdrawalsPage(1);
                }}
              />
            </div>
            <div className="w-[150px]">
              <select
                className="input w-full text-sm"
                value={withdrawStatus}
                onChange={(e) => {
                  setWithdrawStatus(e.target.value);
                  setWithdrawalsPage(1);
                }}
              >
                <option value="">Tất cả Trạng thái</option>
                <option value="pending">Chờ duyệt (pending)</option>
                <option value="paid">Đã chuyển (paid)</option>
                <option value="rejected">Từ chối (rejected)</option>
              </select>
            </div>
            <DateRangePicker
              startDate={withdrawStartDate}
              endDate={withdrawEndDate}
              onChange={({ startDate, endDate }) => {
                setWithdrawStartDate(startDate);
                setWithdrawEndDate(endDate);
                setWithdrawalsPage(1);
              }}
            />
            <button
              type="button"
              className="btn-secondary !py-2 !px-3 text-xs"
              onClick={() => {
                setWithdrawSearch('');
                setWithdrawStatus('');
                setWithdrawStartDate('');
                setWithdrawEndDate('');
                setWithdrawalsPage(1);
              }}
            >
              Reset
            </button>
          </div>
          {withdrawals.map((w) => (
            <div key={w.id} className="card flex flex-wrap gap-4 items-start">
              <div className="flex-1 min-w-[200px]">
                <div className="font-bold flex flex-wrap items-center gap-2">
                  <span className="text-slate-500 font-mono">#{w.id}</span>
                  <span>{w.userName}</span>
                  <span>—</span>
                  <span className="text-slate-900 dark:text-white">{formatVnd(w.amount)}</span>
                  {w.payoutMode === 'auto' ? (
                    <span className="text-xs bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200 px-2 py-0.5 rounded-full font-semibold flex items-center gap-0.5">
                      ⚡ Rút nhanh (Phí {formatVnd(w.fee)})
                    </span>
                  ) : (
                    <span className="text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold">
                      ⏳ Rút thường (Miễn phí)
                    </span>
                  )}
                </div>
                {w.fee > 0 && (
                  <p className="text-[11px] text-rose-500 font-bold mt-1">
                    Thực chuyển (đã trừ phí): {formatVnd(w.amount - w.fee)}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                  {w.method === 'bank'
                    ? `${w.bankName} · ${w.bankAccount} · ${w.bankHolder}`
                    : w.method === 'store'
                      ? w.bankName
                      : `MoMo ${w.momoPhone}`}
                  <StatusPill
                    status={w.status}
                    label={
                      w.status === 'pending'
                        ? 'Chờ chuyển'
                        : w.status === 'paid'
                          ? 'Đã chuyển'
                          : undefined
                    }
                  />
                </div>
                {w.method === 'bank' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      className="btn-secondary !py-1.5 !px-2.5 text-xs flex items-center gap-1"
                      onClick={() => {
                        navigator.clipboard.writeText(w.bankAccount);
                        toast.success('Đã copy STK');
                      }}
                    >
                      <Icon name="copy" size={14} /> Copy STK
                    </button>
                    <button
                      className="btn-secondary !py-1.5 !px-2.5 text-xs flex items-center gap-1"
                      onClick={() => {
                        navigator.clipboard.writeText(String(w.amount));
                        toast.success('Đã copy Số tiền');
                      }}
                    >
                      <Icon name="copy" size={14} /> Copy Tiền
                    </button>
                    <button
                      className="btn-secondary !py-1.5 !px-2.5 text-xs flex items-center gap-1"
                      onClick={() => {
                        navigator.clipboard.writeText(w.memo || `CashZone CT ${w.id}`);
                        toast.success('Đã copy Nội dung CK');
                      }}
                    >
                      <Icon name="copy" size={14} /> Copy ND CK
                    </button>
                    <button
                      className="btn-secondary !py-1.5 !px-2.5 text-xs flex items-center gap-1 !bg-emerald-50 !text-emerald-700 !border-emerald-200 dark:!bg-emerald-950/40 dark:!text-emerald-300 dark:!border-emerald-800 font-bold"
                      onClick={() => {
                        const cleanBank = String(w.bankName || 'BANK').split('-')[0].trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                        const memoStr = w.memo || `RUT ${w.id} CASHZONE`;
                        const aiCopyText = `${cleanBank} ${w.bankAccount} ${w.amount} ${memoStr}`;
                        navigator.clipboard.writeText(aiCopyText);
                        toast.success('Đã copy Chuỗi Dán AI App Bank! Mở app ngân hàng dán tự điền.');
                      }}
                    >
                      <Icon name="zap" size={14} /> ⚡️ Copy Dán AI App Bank
                    </button>
                  </div>
                )}
                {w.status === 'pending' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      className="btn-primary !py-2 !px-3 text-xs !bg-emerald-600 hover:!bg-emerald-700"
                      onClick={() =>
                        act(() => adminApi.processWithdraw(w.id, 'paid', '', 'payos'), 'Auto PayOS')
                      }
                    >
                      ⚡ Auto PayOS
                    </button>
                    <button
                      className="btn-primary !py-2 !px-3 text-xs"
                      onClick={() => setActiveQrWithdrawal(w)}
                    >
                      Duyệt thủ công
                    </button>
                    <button
                      className="btn-secondary !py-2 !px-3 text-xs"
                      onClick={() =>
                        act(
                          () => adminApi.processWithdraw(w.id, 'rejected'),
                          'Từ chối rút'
                        )
                      }
                    >
                      Từ chối
                    </button>
                  </div>
                )}
              </div>
              {w.vietqrUrl && w.method === 'bank' && (
                <img
                  src={w.vietqrUrl}
                  alt="VietQR"
                  className="h-36 w-36 rounded-xl border border-slate-100 dark:border-slate-700"
                />
              )}
            </div>
          ))}
          {!withdrawals.length && (
            <div className="text-slate-400 text-sm">Chưa có yêu cầu rút</div>
          )}
          <Pagination
            page={withdrawalsPage}
            total={withdrawalsTotal}
            limit={10}
            onPageChange={setWithdrawalsPage}
          />
        </div>
      )}

      {tab === 'logs' && (
        <AdminAuditLogs />
      )}

      {tab === 'import' && (
        <div className="card space-y-4">
          <h2 className="font-bold">Đối soát đơn affiliate</h2>
          <p className="text-sm text-slate-500">
            Sộp Pe map <b>Sub_id1</b>; Tóp Tóp AccessTrade map <b>utm_source</b> (email)
            hoặc <b>utm_content</b> (mã user). Đơn hợp lệ được đưa vào thời gian chờ
            đối soát như cùng một luồng.
          </p>

          <section className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900 dark:bg-sky-950/25">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">
                    Sộp Pe tự động qua AddLiveTag
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-black ${
                      shopeeSync?.running
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                        : shopeeSync?.enabled
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {shopeeSync?.running
                      ? 'ĐANG CHẠY'
                      : shopeeSync?.enabled
                        ? 'MỖI 10 PHÚT'
                        : shopeeSync?.configured
                          ? 'ĐANG TẮT'
                          : 'CHƯA CẤU HÌNH'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  UNPAID là số dư tạm tính; PENDING bắt đầu hold. Tiền chỉ được nhả
                  sau COMPLETED và CANCELLED sẽ được thu hồi tự động.
                </p>
              </div>
              <button
                type="button"
                className="btn-primary !px-3 !py-2 text-xs"
                disabled={
                  shopeeSyncBusy ||
                  shopeeSync?.running ||
                  !shopeeSync?.configured
                }
                onClick={runShopeeSyncNow}
              >
                {shopeeSyncBusy || shopeeSync?.running
                  ? 'Đang đồng bộ…'
                  : 'Đồng bộ ngay'}
              </button>
            </div>

            {!shopeeSync?.configured && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-2 py-1.5 sm:px-3 sm:py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                Thêm <code>ADDLIVETAG_API_KEY</code> vào biến môi trường backend rồi
                restart dịch vụ.
              </div>
            )}

            {shopeeSync?.lastRun && (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Lấy từ API', shopeeSync.lastRun.fetchedOrders],
                    ['Đơn mới', shopeeSync.lastRun.createdOrders],
                    ['Cập nhật', shopeeSync.lastRun.updatedOrders],
                    ['Bắt đầu hold', shopeeSync.lastRun.heldOrders],
                    ['Chưa map', shopeeSync.lastRun.unmatchedOrders],
                    ['Cancelled', shopeeSync.lastRun.cancelledOrders],
                    ['Xung đột', shopeeSync.lastRun.conflicts],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl border border-white/80 bg-white px-2 py-1.5 sm:px-3 sm:py-2 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="text-slate-400">{label}</div>
                      <div className="mt-0.5 text-lg font-black text-slate-800 dark:text-white">
                        {value ?? 0}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  Lần cuối:{' '}
                  {shopeeSync.lastRun.finishedAt
                    ? new Date(shopeeSync.lastRun.finishedAt).toLocaleString('vi-VN')
                    : 'chưa hoàn tất'}
                  {' · '}
                  khoảng {shopeeSync.lastRun.from || '—'} →{' '}
                  {shopeeSync.lastRun.to || '—'}
                </div>
                {shopeeSync.lastRun.error && (
                  <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-2 py-1.5 sm:px-3 sm:py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200">
                    {shopeeSync.lastRun.error}
                  </div>
                )}
              </>
            )}

            {shopeeSync?.recentIssues?.length > 0 && (
              <details className="mt-3 text-xs">
                <summary className="cursor-pointer font-bold text-amber-800 dark:text-amber-200">
                  Xem đơn chưa map/xung đột gần đây ({shopeeSync.recentIssues.length})
                </summary>
                <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl bg-white p-2 font-mono dark:bg-slate-900">
                  {shopeeSync.recentIssues.slice(0, 10).map((issue) => (
                    <li key={`${issue.orderId}-${issue.lastSeenAt}`}>
                      #{issue.orderId} · sub={issue.subId || '—'} · {issue.error}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="font-bold">CSV thủ công / dự phòng</h3>
            <p className="mt-1 text-xs text-slate-500">
              Vẫn có thể import file Sộp Pe hoặc AccessTrade khi API gián đoạn hay
              cần đối soát lịch sử.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-bold">Nguồn báo cáo</label>
            <select
              className="input max-w-sm"
              value={importPlatform}
              onChange={(e) => {
                setImportPlatform(e.target.value);
                setImportPreview(null);
                setImportResult(null);
              }}
            >
              <option value="shopee">Sộp Pe Affiliate</option>
              <option value="tiktok">Tóp Tóp Sốp qua AccessTrade</option>
            </select>
          </div>

          {/* Chọn file từ máy — mở hộp thoại folder/file của trình duyệt */}
          <div className="rounded-xl border-2 border-dashed border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900 dark:bg-orange-950/20">
            <label className="mb-2 block text-sm font-bold text-slate-800 dark:text-slate-100">
              1. Chọn file CSV trên máy
            </label>
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-xl file:border-0 file:bg-shopee file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:brightness-110 dark:text-slate-300"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setImportFileName(file.name);
                setMsg(`Đang đọc ${file.name}…`);
                const reader = new FileReader();
                reader.onload = () => {
                  const text = String(reader.result || '');
                  setCsv(text);
                  setMsg(
                    `Đã chọn: ${file.name} (${Math.round(text.length / 1024)} KB). Bạn có thể xem trước hoặc nhập để đối soát.`
                  );
                };
                reader.onerror = () => {
                  setMsg('Không đọc được file. Thử dán CSV hoặc chọn file khác.');
                };
                // UTF-8 / UTF-8 BOM
                reader.readAsText(file, 'UTF-8');
                // cho phép chọn lại cùng file
                e.target.value = '';
              }}
            />
            {importFileName && (
              <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                ✓ File: {importFileName}
                {csv ? ` · ${csv.split('\n').length} dòng` : ''}
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Nút « Chọn tệp » / « Browse » mở thư mục máy bạn (Downloads, Desktop…).
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
            <label className="mb-1 block text-sm font-medium">
              2. Nội dung CSV (tự điền sau khi chọn file — hoặc dán tay)
            </label>
            <textarea
              className="input font-mono text-xs min-h-[140px]"
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                if (!e.target.value) setImportFileName('');
              }}
              placeholder={
                importPlatform === 'tiktok'
                  ? 'Dán CSV AccessTrade có transaction/order, commission, utm_source hoặc utm_content...'
                  : 'Chọn file ở trên, hoặc dán full CSV AffiliateCommissionReport...'
              }
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary"
                disabled={!csv.trim() || importBusy}
                onClick={() => runImport({ previewOnly: true })}
              >
                {importBusy ? 'Đang xử lý…' : 'Xem trước'}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!csv.trim() || importBusy}
                onClick={() => runImport({ previewOnly: false })}
              >
                {importBusy ? 'Đang nhập…' : 'Nhập & đối soát'}
              </button>
            </div>
          </div>

          {/* Kết quả import — luôn hiện rõ OK / lỗi */}
          {importResult && (
            <div
              className={`rounded-2xl border-2 px-4 py-4 ${
                importResult.ok
                  ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40'
                  : 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/40'
              }`}
            >
              <div
                className={`text-lg font-extrabold ${
                  importResult.ok
                    ? 'text-emerald-800 dark:text-emerald-200'
                    : 'text-red-800 dark:text-red-200'
                }`}
              >
                {importResult.ok ? '✅ ' : '❌ '}
                {importResult.title}
              </div>
              {importResult.detail && (
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                  {importResult.detail}
                </p>
              )}
              {importResult.kind === 'import' && (
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-full bg-emerald-600 px-3 py-1 font-bold text-white">
                    OK: {importResult.imported ?? 0}
                  </span>
                  <span className="rounded-full bg-red-600 px-3 py-1 font-bold text-white">
                    Lỗi: {importResult.failed ?? 0}
                  </span>
                  <span className="rounded-full bg-slate-600 px-3 py-1 font-bold text-white">
                    Skip: {importResult.skipped ?? 0}
                  </span>
                </div>
              )}
              {importResult.fails?.length > 0 && (
                <div className="mt-3 max-h-40 overflow-y-auto rounded-xl bg-white/80 p-2 text-xs dark:bg-slate-900/60">
                  <div className="mb-1 font-semibold text-red-700">Chi tiết lỗi:</div>
                  <ul className="space-y-1">
                    {importResult.fails.slice(0, 20).map((f, i) => (
                      <li key={i} className="font-mono text-red-800 dark:text-red-300">
                        {f.orderId || '—'} · {f.subId || ''} · {f.error || 'fail'}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {importResult.ok && importResult.kind === 'import' && (
                <button
                  type="button"
                  className="btn-secondary mt-3 !py-2 text-sm"
                  onClick={() => selectTab('orders')}
                >
                  Mở tab Đơn để kiểm tra →
                </button>
              )}
            </div>
          )}

          {importPreview && (
            <div className="rounded-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
              <div className="px-2 py-1.5 sm:px-3 sm:py-2 text-xs bg-slate-50 dark:bg-slate-800">
                Format: {importPreview.meta?.format} · Tổng đơn:{' '}
                {importPreview.totalOrders} · Sample 20 dòng
              </div>
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-xs">
                  <thead className="text-left text-slate-400">
                    <tr>
                        <th className="px-2 py-1">Order</th>
                        <th className="px-2 py-1">Sàn</th>
                        <th className="px-2 py-1">Sub</th>
                      <th className="px-2 py-1">Value</th>
                      <th className="px-2 py-1">HH</th>
                      <th className="px-2 py-1">User</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(importPreview.sample || []).map((s) => (
                      <tr key={s.orderId} className="border-t border-slate-50 dark:border-slate-800">
                        <td className="px-2 py-1 font-mono">{s.orderId}</td>
                        <td className="px-2 py-1">
                          {s.platform === 'tiktok' ? 'Tóp Tóp' : 'Sộp Pe'}
                        </td>
                        <td className="px-2 py-1">{s.subId || '—'}</td>
                        <td className="px-2 py-1">{formatVnd(s.amount)}</td>
                        <td className="px-2 py-1">{formatVnd(s.commission)}</td>
                        <td className="px-2 py-1">
                          {s.mappedUser ? (
                            <span className="text-emerald-600">
                              {s.mappedUser.name}
                            </span>
                          ) : (
                            <span className="text-red-500">chưa map</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <p className="text-xs text-slate-400">
            Sộp Pe: Sub_id1 phải trùng mã lúc tạo link (vd{' '}
            <code>U2_DEMO2026</code>). Tóp Tóp: ưu tiên email ở{' '}
            <code>utm_source</code>, fallback mã user ở <code>utm_content</code>.
          </p>
        </div>
      )}

      {tab === 'reconcile' && (
        <div className="space-y-6">
          <AdminReconcile />
        </div>
      )}

      {tab === 'clicks' && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                className="input w-full text-sm"
                placeholder="Tìm tên user, tên sản phẩm, mã short code, sub_id..."
                value={clicksSearch}
                onChange={(e) => {
                  setClicksSearch(e.target.value);
                  setClicksPage(1);
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap">Từ:</span>
              <input
                type="date"
                className="input text-sm"
                value={clicksStartDate}
                onChange={(e) => {
                  setClicksStartDate(e.target.value);
                  setClicksPage(1);
                }}
              />
              <span className="text-xs text-slate-500 whitespace-nowrap">Đến:</span>
              <input
                type="date"
                className="input text-sm"
                value={clicksEndDate}
                onChange={(e) => {
                  setClicksEndDate(e.target.value);
                  setClicksPage(1);
                }}
              />
            </div>
            <button
              type="button"
              className="btn-secondary !py-2 !px-3 text-xs"
              onClick={() => {
                setClicksSearch('');
                setClicksStartDate('');
                setClicksEndDate('');
                setClicksPage(1);
              }}
            >
              Reset
            </button>
          </div>

          <div className="card !p-0 overflow-hidden">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {clicks.map((c) => (
              <li key={c.id} className="px-2 py-2 sm:px-4 sm:py-3 text-sm flex justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {c.userName} · {c.shortCode}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {c.productName} · sub {c.subId}
                  </div>
                </div>
                <div className="text-xs text-slate-400 whitespace-nowrap">
                  {c.createdAt}
                </div>
              </li>
            ))}
            {!clicks.length && (
              <li className="px-4 py-3 text-slate-400 text-sm text-center">Không tìm thấy lịch sử click</li>
            )}
          </ul>
        </div>
        <Pagination
          page={clicksPage}
          total={clicksTotal}
          limit={10}
          onPageChange={setClicksPage}
        />
      </div>
    )}

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                className="input w-full text-sm"
                placeholder="Tìm tên, email, sđt, ID, mã giới thiệu..."
                value={usersSearch}
                onChange={(e) => {
                  setUsersSearch(e.target.value);
                  setUsersPage(1);
                }}
              />
            </div>
            <div className="min-w-[155px]">
              <select
                className="input w-full text-sm"
                value={usersRole}
                onChange={(e) => {
                  setUsersRole(e.target.value);
                  setUsersPage(1);
                }}
              >
                <option value="">Tất cả Role</option>
                <option value="user">User</option>
                <option value="support">Support</option>
                <option value="finance">Finance</option>
                <option value="admin">Admin</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
            <div className="min-w-[175px]">
              <select
                className="input w-full text-sm"
                value={usersStatus}
                onChange={(e) => {
                  setUsersStatus(e.target.value);
                  setUsersPage(1);
                }}
              >
                <option value="">Tất cả Trạng thái</option>
                <option value="active">Hoạt động (active)</option>
                <option value="suspended">Bị khóa (suspended)</option>
                <option value="banned">Ban (banned)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 whitespace-nowrap">Từ:</span>
              <input
                type="date"
                className="input text-sm"
                value={usersStartDate}
                onChange={(e) => {
                  setUsersStartDate(e.target.value);
                  setUsersPage(1);
                }}
              />
              <span className="text-xs text-slate-500 whitespace-nowrap">Đến:</span>
              <input
                type="date"
                className="input text-sm"
                value={usersEndDate}
                onChange={(e) => {
                  setUsersEndDate(e.target.value);
                  setUsersPage(1);
                }}
              />
            </div>
            <button
              type="button"
              className="btn-secondary !py-2 !px-3 text-xs"
              onClick={() => {
                setUsersSearch('');
                setUsersRole('');
                setUsersStatus('');
                setUsersStartDate('');
                setUsersEndDate('');
                setUsersPage(1);
              }}
            >
              Reset
            </button>
          </div>

          <div className="card !p-0 overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">ID / Mã</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">User</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">Số dư</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">Đang đối soát</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">Role</th>
                  <th className="px-2 py-1.5 sm:px-3 sm:py-2 text-left">Đối soát</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className={
                      userDetail?.user?.id === u.id
                        ? 'bg-orange-50/60 dark:bg-orange-950/20'
                        : ''
                    }
                  >
                    <td className="px-2 py-1.5 sm:px-3 sm:py-2 align-top">
                      <div className="font-mono text-xs font-bold text-shopee">
                        #{u.id}
                      </div>
                      <div
                        className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300"
                        title="Mã giới thiệu (ref)"
                      >
                        ref: <b>{u.referralCode || '—'}</b>
                      </div>
                      <div
                        className="mt-0.5 break-all font-mono text-[11px] text-sky-700 dark:text-sky-300"
                        title="sub_id trên short link / CSV Sộp Pe"
                      >
                        sub: <b>{u.affSubId || `U${u.id}`}</b>
                      </div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          name={u.name}
                          avatarUrl={u.avatarUrl}
                          size="sm"
                          className="h-9 w-9 shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                            {u.name}
                          </div>
                          <div className="text-xs text-slate-400 truncate">{u.email}</div>
                          {u.phone && (
                            <div className="text-xs text-slate-400 font-mono">{u.phone}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 font-extrabold text-emerald-600 dark:text-emerald-400">
                      {formatVnd(u.balance)}
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 font-semibold text-indigo-600 dark:text-indigo-400">
                      {formatVnd(u.heldBalance)}
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 text-xs">
                      <select
                        className="input !py-1 !text-xs max-w-[140px]"
                        value={u.role || 'user'}
                        onChange={(e) =>
                          act(
                            () => adminApi.setUserRole(u.id, e.target.value),
                            `Role → ${e.target.value}`
                          )
                        }
                      >
                        {[
                          'user',
                          'support',
                          'finance',
                          'admin',
                          'super_admin',
                        ].map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <div className="mt-1">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            u.status === 'banned'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          }`}
                        >
                          {u.status || 'active'}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-2 sm:px-3 sm:py-2.5 whitespace-nowrap">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          className="rounded-lg bg-brand-50 hover:bg-brand-100 border border-brand-200 dark:bg-brand-950/40 dark:border-brand-800 px-2.5 py-1 text-xs font-extrabold text-brand-700 dark:text-brand-300 transition cursor-pointer"
                          onClick={async () => {
                            setUserDetailLoading(true);
                            try {
                              const d = await adminApi.userDetail(u.id);
                              setUserDetail(d);
                              setMsg(
                                `Thành viên #${u.id}: ${d.stats?.ordersTotal || 0} đơn · đang đối soát ${d.stats?.ordersHeld || 0}`
                              );
                            } catch (e) {
                              setMsg(e.message || 'Lỗi tải đơn user');
                              setUserDetail(null);
                            } finally {
                              setUserDetailLoading(false);
                            }
                          }}
                        >
                          {userDetailLoading && userDetail?.user?.id === u.id
                            ? '⏳ Đang tải…'
                            : '👁️ Hồ sơ & Đơn'}
                        </button>
                        {u.role !== 'super_admin' && (
                          <button
                            type="button"
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                              u.status === 'banned'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                            }`}
                            onClick={() =>
                              act(
                                () =>
                                  adminApi.banUser(
                                    u.id,
                                    u.status === 'banned' ? 'active' : 'banned'
                                  ),
                                u.status === 'banned' ? `Đã mở khóa #${u.id}` : `Đã khóa #${u.id}`
                              )
                            }
                          >
                            {u.status === 'banned' ? '🔓 Mở khóa' : '🔒 Khóa'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={usersPage}
            total={usersTotal}
            limit={10}
            onPageChange={setUsersPage}
          />

          {/* Panel chi tiết đơn / link của user */}
          {userDetail?.user && (
            <div className="card space-y-4 border-2 border-shopee/30">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold">
                    Đối soát · #{userDetail.user.id} {userDetail.user.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {userDetail.user.email}
                    {userDetail.user.phone ? ` · ${userDetail.user.phone}` : ''}
                  </p>
                  <p className="mt-1 font-mono text-xs text-sky-700 dark:text-sky-300">
                    sub: <b>{userDetail.user.affSubId}</b>
                    {' · '}ref: <b>{userDetail.user.referralCode || '—'}</b>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-secondary !py-1.5 !px-3 text-xs"
                  onClick={() => setUserDetail(null)}
                >
                  Đóng
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6 text-center text-xs">
                <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800">
                  <div className="font-bold text-lg">
                    {userDetail.stats?.ordersTotal ?? 0}
                  </div>
                  <div className="text-slate-400">Tổng đơn</div>
                </div>
                <div className="rounded-xl bg-purple-50 p-2 dark:bg-purple-950/30">
                  <div className="font-bold text-lg text-purple-700">
                    {userDetail.stats?.ordersHeld ?? 0}
                  </div>
                  <div className="text-slate-400">Đang đối soát</div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2 dark:bg-emerald-950/30">
                  <div className="font-bold text-lg text-emerald-700">
                    {userDetail.stats?.ordersPaid ?? 0}
                  </div>
                  <div className="text-slate-400">Paid</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-2 dark:bg-amber-950/30">
                  <div className="font-bold text-lg text-amber-700">
                    {userDetail.stats?.ordersPending ?? 0}
                  </div>
                  <div className="text-slate-400">Pending</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800">
                  <div className="font-bold text-sm">
                    {formatVnd(userDetail.stats?.cashbackSum)}
                  </div>
                  <div className="text-slate-400">Σ hoàn</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800">
                  <div className="font-bold text-lg">
                    {userDetail.stats?.clicksTotal ?? 0}
                  </div>
                  <div className="text-slate-400">Clicks</div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 font-bold">
                  Đơn hàng ({userDetail.orders?.length || 0})
                </h3>
                {!userDetail.orders?.length ? (
                  <p className="text-sm text-slate-400">Chưa có đơn</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
                    <table className="w-full min-w-[640px] text-xs">
                      <thead className="bg-slate-50 text-slate-400 dark:bg-slate-800">
                        <tr>
                          <th className="px-2 py-2 text-left">Mã đơn</th>
                          <th className="px-2 py-2 text-left">SP</th>
                          <th className="px-2 py-2 text-right">GT</th>
                          <th className="px-2 py-2 text-right">HH</th>
                          <th className="px-2 py-2 text-right">Hoàn</th>
                          <th className="px-2 py-2 text-left">Status</th>
                          <th className="px-2 py-2 text-left">Nguồn</th>
                          <th className="px-2 py-2 text-left">Đối soát đến</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {userDetail.orders.map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-2 py-1.5 font-mono font-semibold whitespace-nowrap">
                              <div>#{o.orderId || o.id}</div>
                              {o.productUrl && (
                                <a
                                  href={o.productUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-0.5 inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                                >
                                  🔗 Xem SP ↗
                                </a>
                              )}
                            </td>
                            <td className="max-w-[240px] px-2 py-1.5">
                              <div className="flex items-center gap-2">
                                {o.productImage && (
                                  <a
                                    href={o.productUrl || '#'}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                                  >
                                    <img
                                      src={o.productImage}
                                      alt={o.productName || o.orderId}
                                      className="h-8 w-8 object-cover"
                                      loading="lazy"
                                    />
                                  </a>
                                )}
                                <a
                                  href={o.productUrl || '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="truncate font-semibold text-slate-800 dark:text-slate-100 hover:text-emerald-600"
                                  title={o.productName}
                                >
                                  {o.productName || '—'}
                                </a>
                              </div>
                            </td>
                            <td className="px-2 py-1.5 text-right whitespace-nowrap">
                              {formatVnd(o.orderAmount)}
                            </td>
                            <td className="px-2 py-1.5 text-right whitespace-nowrap">
                              {formatVnd(o.totalCommission)}
                            </td>
                            <td className="px-2 py-1.5 text-right font-semibold text-emerald-600 whitespace-nowrap">
                              {formatVnd(o.cashbackAmount)}
                            </td>
                            <td className="px-2 py-1.5 whitespace-nowrap">
                              <StatusPill status={o.status} />
                            </td>
                            <td className="px-2 py-1.5 whitespace-nowrap">{o.providerLabel || o.source || '—'}</td>
                            <td className="px-2 py-1.5 whitespace-nowrap">
                              {o.holdUntil
                                ? new Date(o.holdUntil).toLocaleString('vi-VN')
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 font-bold">
                  Short link đã tạo ({userDetail.links?.length || 0})
                </h3>
                {!userDetail.links?.length ? (
                  <p className="text-sm text-slate-400">Chưa tạo link</p>
                ) : (
                  <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
                    {userDetail.links.map((l) => (
                      <li
                        key={l.id}
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-800"
                      >
                        <span className="font-mono text-sky-700 dark:text-sky-300">
                          {l.shortCode}
                        </span>
                        <span className="truncate text-slate-500">
                          {l.productName || '—'}
                        </span>
                        <span className="text-slate-400">
                          {l.clicks || 0} click
                        </span>
                        {l.shortUrl && (
                          <a
                            href={l.shortUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-shopee hover:underline"
                          >
                            Mở
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-6">
          {/* Card 1: Bổ nhiệm / Cấp quyền Nhân sự mới */}
          <div className="card space-y-4 border border-emerald-200/80 dark:border-emerald-900/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  🛡️ Quản Lý Nhân Sự &amp; Phân Quyền Vận Hành (RBAC)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nhập Email, Số điện thoại hoặc ID thành viên để cấp quyền quản trị viên, kế toán đối soát hoặc CSKH.
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200 shrink-0">
                Quyền của bạn: <span className="font-mono uppercase font-black">{user.role}</span>
              </div>
            </div>

            <form
              className="grid grid-cols-1 sm:grid-cols-[1fr_220px_auto] gap-3 items-end"
              onSubmit={(e) => {
                e.preventDefault();
                if (!staffIdentifier.trim()) return;
                act(
                  async () => {
                    const res = await adminApi.assignStaffRole(staffIdentifier.trim(), staffNewRole);
                    setStaffIdentifier('');
                    const sData = await adminApi.staff();
                    setStaff(sData.staff || []);
                    return res.message || 'Đã cập nhật phân quyền nhân sự!';
                  },
                  'Đã cập nhật phân quyền nhân sự!'
                );
              }}
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Email / Số điện thoại / ID tài khoản
                </label>
                <input
                  type="text"
                  required
                  value={staffIdentifier}
                  onChange={(e) => setStaffIdentifier(e.target.value)}
                  placeholder="VD: nhanvien@gmail.com, 0987654321 hoặc ID #12"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Vai trò (Role) cần cấp
                </label>
                <select
                  value={staffNewRole}
                  onChange={(e) => setStaffNewRole(e.target.value)}
                  className="input text-sm font-bold"
                >
                  <option value="support">🎧 Support (CSKH &amp; Đơn hàng)</option>
                  <option value="finance">💳 Finance (Kế toán &amp; Rút tiền)</option>
                  <option value="admin">⚙️ Admin (Quản trị vận hành)</option>
                  {user?.role === 'super_admin' && (
                    <option value="super_admin">👑 Super Admin (Toàn quyền)</option>
                  )}
                </select>
              </div>

              <button
                type="submit"
                disabled={busy || !staffIdentifier.trim()}
                className="btn-primary !py-2.5 !px-5 text-sm font-black cursor-pointer disabled:opacity-50"
              >
                + Bổ Nhiệm Nhân Sự
              </button>
            </form>
          </div>

          {/* Card 2: Danh sách Nhân sự hiện tại */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Danh Sách Nhân Sự Hiện Tại ({staff.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Có thể đổi vai trò trực tiếp hoặc thu hồi quyền nhân sự về tài khoản thành viên thường (user).
                </p>
              </div>
              <button
                type="button"
                onClick={() => adminApi.staff().then((d) => setStaff(d.staff || []))}
                className="btn-secondary !py-1.5 !px-3 text-xs font-bold cursor-pointer"
              >
                🔄 Làm mới
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 font-bold uppercase">
                    <th className="pb-2.5">ID / Nhân sự</th>
                    <th className="pb-2.5">Liên hệ</th>
                    <th className="pb-2.5">Vai trò hiện tại</th>
                    <th className="pb-2.5">Đổi vai trò nhanh</th>
                    <th className="pb-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {staff.map((s) => {
                    const isSelf = Number(s.id) === Number(user?.id);
                    const isTargetSuper = s.role === 'super_admin' && user?.role !== 'super_admin';
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-3 pr-3">
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span className="font-mono text-xs text-slate-400">#{s.id}</span>
                            <span>{s.name || 'Nhân sự'}</span>
                            {isSelf && (
                              <span className="rounded bg-emerald-100 dark:bg-emerald-950 px-1.5 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                                Bạn
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="text-xs font-medium text-slate-700 dark:text-slate-300">{s.email}</div>
                          {s.phone && <div className="text-[11px] font-mono text-slate-400">{s.phone}</div>}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-black uppercase ${
                              s.role === 'super_admin'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : s.role === 'admin'
                                ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                                : s.role === 'finance'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            }`}
                          >
                            {s.role === 'super_admin'
                              ? '👑 super_admin'
                              : s.role === 'admin'
                              ? '⚙️ admin'
                              : s.role === 'finance'
                              ? '💳 finance'
                              : '🎧 support'}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <select
                            disabled={isSelf || isTargetSuper || busy}
                            value={s.role}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              act(
                                async () => {
                                  await adminApi.setUserRole(s.id, nextRole);
                                  const sData = await adminApi.staff();
                                  setStaff(sData.staff || []);
                                },
                                `Đã đổi quyền của ${s.name || s.email} thành ${nextRole}`
                              );
                            }}
                            className="input !py-1.5 !px-2.5 text-xs font-bold max-w-[180px] disabled:opacity-50"
                          >
                            {user?.role === 'super_admin' && <option value="super_admin">👑 super_admin</option>}
                            <option value="admin">⚙️ admin</option>
                            <option value="finance">💳 finance</option>
                            <option value="support">🎧 support</option>
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          {!isSelf && !isTargetSuper ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Thu hồi quyền nhân sự của "${s.name || s.email}" và chuyển về tài khoản thành viên thường (user)?`)) return;
                                act(
                                  async () => {
                                    await adminApi.setUserRole(s.id, 'user');
                                    const sData = await adminApi.staff();
                                    setStaff(sData.staff || []);
                                  },
                                  `Đã thu hồi quyền nhân sự của ${s.name || s.email}`
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-bold cursor-pointer"
                            >
                              Gỡ quyền Staff
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Mặc định</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!staff.length && (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-slate-400 text-sm">
                        Chưa có nhân sự nào trong danh sách.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 3: Ma trận quyền hạn chi tiết */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card !p-4 border-t-4 border-t-amber-500 space-y-1.5">
              <div className="font-black text-sm text-slate-900 dark:text-white">👑 super_admin</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Toàn quyền hệ thống (<code>*</code>): Quản lý mọi cấu hình, duyệt rút tiền, phân quyền Admin và sao lưu dữ liệu.
              </p>
            </div>
            <div className="card !p-4 border-t-4 border-t-purple-500 space-y-1.5">
              <div className="font-black text-sm text-slate-900 dark:text-white">⚙️ admin</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Quản lý đơn hàng, duyệt rút tiền, import đối soát, quản lý thành viên, cài đặt nhiệm vụ, marketing &amp; blog.
              </p>
            </div>
            <div className="card !p-4 border-t-4 border-t-emerald-500 space-y-1.5">
              <div className="font-black text-sm text-slate-900 dark:text-white">💳 finance</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Chuyên trách tài chính: Duyệt đơn hoàn tiền, giải phóng tiền chờ, xử lý lệnh rút tiền &amp; nhập file đối soát CSV.
              </p>
            </div>
            <div className="card !p-4 border-t-4 border-t-sky-500 space-y-1.5">
              <div className="font-black text-sm text-slate-900 dark:text-white">🎧 support</div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Chăm sóc khách hàng: Tra cứu đơn hàng, kiểm tra khiếu nại, khóa tài khoản gian lận &amp; hỗ trợ qua Telegram/Zalo.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'marketing' && (
        <div className="space-y-5">
          {/* Chiến dịch Win-back Tặng Gói Sộp Pe VIP 3 Tháng Miễn Phí */}
          <div className="rounded-2xl border-2 border-orange-200 bg-gradient-to-br from-orange-50 via-amber-50 to-emerald-50 p-5 shadow-sm dark:border-orange-900/50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-orange-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                  🎁 Chiến Dịch Win-Back &amp; SEO Thu Hút User Ngủ Quên
                </div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Tặng Gói Sộp Pe VIP 3 Tháng Miễn Phí (0Đ) + Kéo Thành Viên Quay Lại Dán Link CashZone
                </h2>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Link quà tặng mục tiêu:{' '}
                  <a
                    href="https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-orange-600 underline"
                  >
                    https://u.shopee.vn/shopeevip?code=YOUR_VIP_CODE
                  </a>{' '}
                  · Bài SEO hướng dẫn:{' '}
                  <a
                    href="/blog/nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-emerald-700 underline"
                  >
                    /blog/nhan-shopee-vip-3-thang-mien-phi-ket-hop-hoan-tien-cashzone ↗
                  </a>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-orange-700 shadow-sm ring-1 ring-orange-300 hover:bg-orange-50 cursor-pointer"
                  onClick={() => {
                    if (marketingTemplates?.shopeeVipWinback) {
                      setCampForm({
                        subject: marketingTemplates.shopeeVipWinback.subject,
                        bodyHtml: marketingTemplates.shopeeVipWinback.bodyHtml,
                        bodyText: marketingTemplates.shopeeVipWinback.bodyText || '',
                        audience: 'dormant',
                      });
                      toast.success('Đã nạp mẫu Email Sộp Pe VIP 3 Tháng + Win-back CashZone!');
                    }
                  }}
                >
                  📋 Nạp Mẫu Email Sộp Pe VIP 3 Tháng
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-orange-600 to-red-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
                  onClick={() =>
                    act(async () => {
                      const r = await adminApi.shopeeVipBlast({
                        sendWebNotification: true,
                        sendTelegramBroadcast: true,
                        sendEmailSegment: '',
                      });
                      return `🔔 Đã bắn Chuông thông báo Web (${r.webNotifiedCount} user) & Telegram Bot (${r.telegramSentCount} user)!`;
                    })
                  }
                >
                  🔔 Bắn Chuông Web + Telegram Bot Ngay
                </button>
              </div>
            </div>

            {/* Thống kê phân khúc Email thật (Đã lọc sạch email ảo phone_@cashzone.vn & tg_@telegram) */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-orange-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-800/80">
                <div className="text-[11px] font-bold uppercase text-orange-600">
                  😴 Tệp Ngủ Quên (0 Đơn)
                </div>
                <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                  {audienceStats.dormant || 0}{' '}
                  <span className="text-xs font-semibold text-slate-500">email thật</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Đã đăng ký nhưng quên dán link mua hàng
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-800/80">
                <div className="text-[11px] font-bold uppercase text-emerald-600">
                  📬 Tất Cả Email Thật Opt-in
                </div>
                <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                  {audienceStats.optedIn || optedInCount}{' '}
                  <span className="text-xs font-semibold text-slate-500">user</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Đã tự động lọc bỏ email SĐT/Telegram ảo
                </div>
              </div>
              <div className="rounded-xl border border-blue-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-800/80">
                <div className="text-[11px] font-bold uppercase text-blue-600">
                  🛍️ Tệp Đã Có Đơn Hàng
                </div>
                <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                  {audienceStats.activeOrders || 0}{' '}
                  <span className="text-xs font-semibold text-slate-500">email thật</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Khách trung thành săn thêm Sộp Pe VIP
                </div>
              </div>
              <div className="rounded-xl border border-purple-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-800/80">
                <div className="text-[11px] font-bold uppercase text-purple-600">
                  ✈️ Đã Liên Kết Telegram Bot
                </div>
                <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                  {audienceStats.tgLinked || 0}{' '}
                  <span className="text-xs font-semibold text-slate-500">user</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Nhận tin nhắn trực tiếp qua @YourCashback_bot
                </div>
              </div>
            </div>
          </div>

          {/* BÁO CÁO THUẬT TOÁN ĐO LƯỜNG HIỆU QUẢ CHIẾN DỊCH & PHỄU KÍCH HOẠT SHOPEE VIP */}
          {campAttribution && (
            <div className="card space-y-4 border-2 border-emerald-200/80 dark:border-emerald-900/40">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                    📈 Multi-Signal Attribution Engine (Pixel + Redirect + IP/Session Match)
                  </div>
                  <h3 className="mt-1 text-base font-black text-slate-900 dark:text-white">
                    Đo Lường Hiệu Quả Chiến Dịch Email &amp; Kích Hoạt Gói Sộp Pe VIP 3 Tháng
                  </h3>
                  <p className="text-xs text-slate-500">
                    Chiến dịch đang theo dõi: <b>#{campAttribution.campaign?.id || 1}</b> —{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {campAttribution.campaign?.subject}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => load()}
                  className="btn-secondary !py-1.5 !px-3 text-xs font-bold cursor-pointer"
                >
                  🔄 Làm mới dữ liệu Real-time
                </button>
              </div>

              {/* 5-Stage Conversion Funnel */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    1. Đã Gửi Email
                  </div>
                  <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                    {campAttribution.funnel?.sentCount || 0}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-emerald-600">
                    100% Delivery (0 lỗi)
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900/40 dark:bg-blue-950/30">
                  <div className="text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
                    2. Đã Mở / Đọc Tin
                  </div>
                  <div className="mt-1 text-2xl font-black text-blue-900 dark:text-white">
                    {campAttribution.funnel?.openedOrReadCount || 0}{' '}
                    <span className="text-xs font-bold text-blue-600">
                      ({campAttribution.funnel?.openRatePct || 0}%)
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Mở Email hoặc đọc Chuông báo
                  </div>
                </div>

                <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3 dark:border-orange-900/40 dark:bg-orange-950/30">
                  <div className="text-[11px] font-bold uppercase text-orange-700 dark:text-orange-300">
                    3. Kích Hoạt Sộp Pe VIP
                  </div>
                  <div className="mt-1 text-2xl font-black text-orange-900 dark:text-white">
                    {campAttribution.funnel?.totalVipClicksAll || 0}{' '}
                    <span className="text-xs font-bold text-orange-600">lượt bấm</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <b>{campAttribution.funnel?.activatedVipUsersCount || 0}</b> thành viên định danh ({campAttribution.funnel?.vipActivationRatePct || 0}%)
                  </div>
                </div>

                <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-3 dark:border-purple-900/40 dark:bg-purple-950/30">
                  <div className="text-[11px] font-bold uppercase text-purple-700 dark:text-purple-300">
                    4. Quay Lại Hoạt Động
                  </div>
                  <div className="mt-1 text-2xl font-black text-purple-900 dark:text-white">
                    {campAttribution.funnel?.returnedActiveUsersCount || 0}{' '}
                    <span className="text-xs font-bold text-purple-600">
                      ({campAttribution.funnel?.returnRatePct || 0}%)
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Vào Web / Điểm danh / Mở App
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/40 dark:bg-emerald-950/30">
                  <div className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                    5. Tạo Link &amp; Đơn Mới
                  </div>
                  <div className="mt-1 text-2xl font-black text-emerald-900 dark:text-white">
                    {campAttribution.funnel?.convertedLinkOrOrderUsersCount || 0}{' '}
                    <span className="text-xs font-bold text-emerald-600">user</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <b>{campAttribution.funnel?.postSendLinksTotal || 0}</b> link ·{' '}
                    <b>{campAttribution.funnel?.postSendOrdersTotal || 0}</b> đơn mới
                  </div>
                </div>
              </div>

              {/* Bộ lọc trạng thái tương tác của thành viên */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: `Tất cả người nhận (${(campAttribution.users || []).length})` },
                    {
                      id: 'vip',
                      label: `🎁 Đã kích hoạt Sộp Pe VIP (${(campAttribution.users || []).filter((u) => u.hasVipClick).length})`,
                    },
                    {
                      id: 'active',
                      label: `👋 Đã mở mail / Quay lại Web (${(campAttribution.users || []).filter((u) => u.hasOpened || u.hasReturnedWeb).length})`,
                    },
                    {
                      id: 'converted',
                      label: `⚡ Đã dán link / Có đơn mới (${(campAttribution.users || []).filter((u) => u.hasLinkOrOrder).length})`,
                    },
                  ].map((tabItem) => (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setCampFilterStage(tabItem.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        campFilterStage === tabItem.id
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {tabItem.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400">
                  Tự động nhận diện qua Token Email + Khớp địa chỉ IP phiên đăng nhập
                </span>
              </div>

              {/* Bảng chi tiết từng User trong chiến dịch */}
              <div className="max-h-[340px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-extrabold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2.5">Thành viên</th>
                      <th className="px-3 py-2.5">Số dư / Đang giữ</th>
                      <th className="px-3 py-2.5">Trạng thái Phễu</th>
                      <th className="px-3 py-2.5">Hành vi ghi nhận sau khi gửi mail</th>
                      <th className="px-3 py-2.5 text-right">Điểm tương tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(campAttribution.users || [])
                      .filter((u) => {
                        if (campFilterStage === 'vip') return u.hasVipClick;
                        if (campFilterStage === 'active') return u.hasOpened || u.hasReturnedWeb;
                        if (campFilterStage === 'converted') return u.hasLinkOrOrder;
                        return true;
                      })
                      .map((u) => (
                        <tr key={u.userId} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-slate-900 dark:text-white">
                              #{u.userId} · {u.name}
                            </div>
                            <div className="text-[11px] text-slate-500">{u.email}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-bold text-emerald-600">
                              {Number(u.balance || 0).toLocaleString('vi-VN')}đ
                            </div>
                            {u.heldBalance > 0 && (
                              <div className="text-[11px] text-amber-600">
                                Giữ: {Number(u.heldBalance).toLocaleString('vi-VN')}đ
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block rounded-lg px-2 py-1 text-[11px] font-bold ${
                                u.stageTone === 'emerald'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : u.stageTone === 'orange'
                                    ? 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300'
                                    : u.stageTone === 'blue'
                                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {u.stageLabel}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                            <div>{u.actionsSummary}</div>
                            {u.lastActivityAt && (
                              <div className="text-[10px] text-slate-400">
                                Tương tác gần nhất: {u.lastActivityAt}
                                {u.matchedBy ? ` (${u.matchedBy})` : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-black">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs ${
                                u.score >= 60
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : u.score >= 30
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {u.score}/100
                            </span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            {/* Cột trái: Trình soạn thảo Campaign */}
            <div className="card space-y-3 xl:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">Soạn Chiến Dịch Email Marketing (Resend)</h2>
                <button
                  type="button"
                  onClick={() => setCampPreviewOpen(!campPreviewOpen)}
                  className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                >
                  {campPreviewOpen ? 'Ẩn khung xem trước' : 'Hiện khung xem trước HTML'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Tệp người nhận (Audience Segment)
                  </label>
                  <select
                    className="input text-xs font-semibold"
                    value={campForm.audience}
                    onChange={(e) =>
                      setCampForm({ ...campForm, audience: e.target.value })
                    }
                  >
                    <option value="dormant">
                      😴 Tệp Ngủ Quên Chưa Có Đơn ({audienceStats.dormant || 0} email thật) — Khuyên dùng
                    </option>
                    <option value="opted_in">
                      📬 Tất Cả Email Thật Opt-in ({audienceStats.optedIn || optedInCount} user)
                    </option>
                    <option value="active_orders">
                      🛍️ Tệp Đã Có Đơn Hàng ({audienceStats.activeOrders || 0} user)
                    </option>
                    <option value="all">
                      🌐 Toàn Bộ Email Thật ({audienceStats.allReal || optedInCount} user)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Biến cá nhân hóa tự động
                  </label>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-mono text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {'{{name}}'} · {'{{balance}}'} · {'{{held_balance}}'} · {'{{referral_code}}'}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Tiêu đề Email (Subject)
                </label>
                <input
                  className="input font-semibold"
                  placeholder="Tiêu đề email thu hút mở thư..."
                  value={campForm.subject}
                  onChange={(e) =>
                    setCampForm({ ...campForm, subject: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
                  Nội dung HTML
                </label>
                <textarea
                  className="input min-h-[210px] font-mono text-xs"
                  value={campForm.bodyHtml}
                  onChange={(e) =>
                    setCampForm({ ...campForm, bodyHtml: e.target.value })
                  }
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  className="btn-primary cursor-pointer"
                  onClick={() =>
                    act(async () => {
                      await adminApi.createCampaign(campForm);
                      await load();
                    }, 'Đã lưu bản nháp chiến dịch (Draft Campaign) thành công!')
                  }
                >
                  💾 Lưu Bản Nháp (Draft)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                  onClick={() =>
                    act(async () => {
                      const created = await adminApi.createCampaign(campForm);
                      const res = await adminApi.sendCampaign(created.campaign.id);
                      await load();
                      return `🚀 Đã tạo & gửi chiến dịch thành công: ${res.sent} gửi OK / ${res.fail} lỗi!`;
                    })
                  }
                >
                  🚀 Tạo &amp; Gửi Chiến Dịch Ngay
                </button>
              </div>
            </div>

            {/* Cột phải: Live HTML Preview */}
            {campPreviewOpen && (
              <div className="card space-y-2 xl:col-span-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                    👁️ Xem Trước Giao Diện Email Thực Tế (Cá nhân hóa mẫu)
                  </h3>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Responsive HTML
                  </span>
                </div>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700">
                  <iframe
                    title="Email Campaign Preview"
                    className="h-[430px] w-full bg-white"
                    srcDoc={String(campForm.bodyHtml || '')
                      .replace(/\{\{name\}\}/g, 'Nguyễn Minh Anh')
                      .replace(/\{\{balance\}\}/g, '45.000đ')
                      .replace(/\{\{held_balance\}\}/g, '18.500đ')
                      .replace(/\{\{referral_code\}\}/g, 'CZ8899')}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Danh sách Campaigns + Gửi Test & Gửi Thật */}
          <div className="card !p-0 overflow-hidden">
            <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <div>
                <h3 className="font-bold text-sm">Danh Sách Chiến Dịch Đã Tạo ({campaigns.length})</h3>
                <p className="text-xs text-slate-500">
                  Bạn có thể nhập email cá nhân để bấm <b>Gửi Test</b> kiểm tra hiển thị hộp thư trước khi bấm <b>Gửi Ngay</b> cho toàn tệp.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  className="input !py-1.5 text-xs sm:w-64"
                  placeholder="Nhập email nhận bản Test (VD: bạn@gmail.com)"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                />
              </div>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {campaigns.map((c) => (
                <li
                  key={c.id}
                  className="px-3 py-3 sm:px-4 flex flex-wrap gap-3 justify-between items-center text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-800 dark:text-slate-100">
                      {c.subject}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                        #{c.id}
                      </span>
                      <span>·</span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Tệp: {c.audience || 'opted_in'}
                      </span>
                      <span>·</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-bold ${
                          c.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {c.status === 'sent' ? 'ĐÃ GỬI' : c.status.toUpperCase()}
                      </span>
                      <span>·</span>
                      <span>
                        Đã gửi: <b className="text-emerald-600">{c.sent_count || 0}</b> · Lỗi:{' '}
                        <b className="text-rose-600">{c.fail_count || 0}</b>
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="btn-secondary !py-1.5 !px-3 text-xs cursor-pointer"
                      onClick={() => {
                        setCampForm({
                          subject: c.subject,
                          bodyHtml: c.body_html || '',
                          bodyText: c.body_text || '',
                          audience: c.audience || 'dormant',
                        });
                        toast.success(`Đã nạp nội dung chiến dịch #${c.id} lên khung soạn thảo`);
                      }}
                    >
                      ✏️ Xem / Sửa
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer disabled:opacity-50"
                      onClick={() => {
                        const target = (testEmailTo || user?.email || '').trim();
                        if (!target || !target.includes('@')) {
                          toast.error('Vui lòng nhập địa chỉ email nhận bản Test ở ô phía trên!');
                          return;
                        }
                        act(async () => {
                          const r = await adminApi.sendCampaign(c.id, target);
                          return `✉️ Đã gửi email TEST của chiến dịch #${c.id} tới ${r.to} (${r.provider})!`;
                        });
                      }}
                    >
                      ✉️ Gửi Test
                    </button>
                    {c.status !== 'sent' && (
                      <button
                        type="button"
                        disabled={busy}
                        className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                        onClick={() =>
                          act(async () => {
                            const r = await adminApi.sendCampaign(c.id);
                            return `🚀 Đã gửi chiến dịch #${c.id} hoàn tất: ${r.sent}/${r.total} email thành công (${r.fail} lỗi)!`;
                          })
                        }
                      >
                        🚀 Gửi Chiến Dịch Ngay
                      </button>
                    )}
                  </div>
                </li>
              ))}
              {!campaigns.length && (
                <li className="p-6 text-center text-slate-400 text-sm">
                  Chưa có campaign
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="space-y-4">
          <div className="card flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold">Nguồn voucher Sộp Pe tự động</h2>
                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${voucherFeedStatus?.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {voucherFeedStatus?.enabled ? 'Đang bật' : 'Đang tắt'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {voucherFeedStatus?.voucherCount || 0} mã trong snapshot
                {voucherFeedStatus?.fetchedAt
                  ? ` · cập nhật ${new Date(voucherFeedStatus.fetchedAt).toLocaleString('vi-VN')}`
                  : ' · chưa đồng bộ'}
              </p>
              {voucherFeedStatus?.lastError && (
                <p className="mt-1 text-xs text-amber-700">Lần gần nhất: {voucherFeedStatus.lastError}</p>
              )}
            </div>
            <button
              type="button"
              className="btn-secondary shrink-0"
              onClick={() =>
                act(async () => {
                  const result = await vouchersApi.syncFeed();
                  setVoucherFeedStatus(result.status || null);
                  return `Đã đồng bộ ${result.feed?.vouchers?.length || 0} voucher Sộp Pe`;
                })
              }
            >
              Đồng bộ ngay
            </button>
          </div>
          <form
            className="card space-y-3 max-w-xl"
            onSubmit={(e) => {
              e.preventDefault();
              act(async () => {
                await vouchersApi.create(voucherForm);
                setVoucherForm({
                  code: '',
                  title: '',
                  discountLabel: 'ƯU ĐÃI',
                  minOrder: 0,
                  maxDiscount: 0,
                });
                await load();
              }, 'Đã thêm voucher');
            }}
          >
            <h2 className="font-bold">Thêm mã Sộp Pe</h2>
            <input
              className="input font-mono"
              placeholder="MÃ CODE"
              value={voucherForm.code}
              onChange={(e) =>
                setVoucherForm({ ...voucherForm, code: e.target.value })
              }
              required
            />
            <input
              className="input"
              placeholder="Tiêu đề hiển thị"
              value={voucherForm.title}
              onChange={(e) =>
                setVoucherForm({ ...voucherForm, title: e.target.value })
              }
              required
            />
            <input
              className="input"
              placeholder="Nhãn (ƯU ĐÃI 20%)"
              value={voucherForm.discountLabel}
              onChange={(e) =>
                setVoucherForm({ ...voucherForm, discountLabel: e.target.value })
              }
            />
            <button className="btn-primary">Thêm</button>
          </form>
          <div className="card !p-0 overflow-hidden">
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {vouchers.map((v) => (
                <li
                  key={v.id}
                  className="flex items-center justify-between px-2 py-2 sm:px-4 sm:py-3 text-sm"
                >
                  <div>
                    <code className="font-bold text-shopee">{v.code}</code>
                    <div className="text-xs text-slate-500">{v.title}</div>
                  </div>
                  <button
                    type="button"
                    className="text-xs text-red-500"
                    onClick={() =>
                      act(() => vouchersApi.remove(v.id), 'Đã xóa voucher')
                    }
                  >
                    Xóa
                  </button>
                </li>
              ))}
              {!vouchers.length && (
                <li className="p-6 text-center text-slate-400 text-sm">
                  Chưa có voucher — seed mẫu hoặc thêm tay
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {tab === 'blog' && (
        <AdminBlogHub
          onNotification={({ message, type }) => {
            if (message) setMsg(message);
            if (type === 'error') toast.error(message);
            else if (message) toast.success(message);
          }}
        />
      )}

      {tab === 'blog-categories' && (
        <div className="space-y-4">
          <div className="card rounded-2xl border border-slate-200 dark:border-slate-800 p-5 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  Danh Mục Chuyên Đề SEO &amp; Cẩm Nang Săn Sale
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Cấu trúc chuyên mục chuẩn Topical Authority giúp bài viết dễ lên Top Google và được AI Search trích dẫn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectTab('blog')}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition cursor-pointer"
              >
                Mở Quản lý Bài viết &amp; AutoBlog →
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { name: 'Cẩm Nang Tiết Kiệm', desc: 'Hướng dẫn hoàn tiền đa sàn, cách tránh mất đơn & mẹo chi tiêu.' },
                { name: 'Mẹo Săn Sale & Voucher', desc: 'Khung giờ săn mã giảm giá, Freeship, bảng tỷ lệ hoàn tiền.' },
                { name: 'Review & So Sánh Sản Phẩm', desc: 'Đánh giá điện thoại, gia dụng, công nghệ kèm link hoàn tiền.' },
                { name: 'Du Lịch & Đặt Vé', desc: 'Kinh nghiệm đặt vé xe VeXeRe, phòng Agoda, Traveloka, vé Klook.' },
                { name: 'Voucher & Ưu Đãi', desc: 'Kho mã QR Highlands Coffee, The Coffee House và deal ăn uống.' },
                { name: 'Kiếm Tiền & Affiliate', desc: 'Hướng dẫn giới thiệu bạn bè F1 và tối ưu thu nhập hoàn tiền.' },
              ].map((cat) => (
                <div
                  key={cat.name}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4"
                >
                  <div>
                    <div className="text-sm font-black text-slate-900 dark:text-white">{cat.name}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{cat.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab('blog')}
                    className="mt-3 self-start text-xs font-extrabold text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
                  >
                    Xem bài viết trong mục này →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'telegram' && (
        <div className="space-y-4">
          <div className="card space-y-2">
            <h2 className="font-bold text-lg">✈️ Telegram Bot (không cần Zalo OA)</h2>
            {tgStatus?.bot && (
              <p className="text-sm">
                Bot:{' '}
                <a
                  className="font-semibold text-sky-600 underline"
                  href={tgStatus.deepLink}
                  target="_blank"
                  rel="noreferrer"
                >
                  @{tgStatus.bot.username}
                </a>{' '}
                · mode: {tgStatus.mode}
              </p>
            )}
            <ol className="text-sm text-slate-600 dark:text-slate-300 list-decimal pl-5 space-y-1">
              <li>
                Mở{' '}
                <a
                  href="https://t.me/BotFather"
                  className="text-sky-600 underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  @BotFather
                </a>{' '}
                → <code>/newbot</code> → đặt tên
              </li>
              <li>Copy token dạng <code>123456:ABC-DEF...</code></li>
              <li>
                Dán vào Cấu hình → <b>telegram_bot_token</b> (hoặc file .env) → restart API
              </li>
              <li>
                Local: <code>TELEGRAM_MODE=polling</code> (mặc định, không cần HTTPS)
              </li>
              <li>
                Production webhook (tuỳ chọn):{' '}
                <code className="text-xs">https://DOMAIN/api/telegram/webhook</code>
              </li>
              <li>Chat bot → dán link Sộp Pe / gõ /menu</li>
            </ol>
            <div className="flex flex-wrap gap-2 pt-2">
              <input
                className="input max-w-xs font-mono text-sm"
                placeholder="chat_id test (admin)"
                value={tgTestId}
                onChange={(e) => setTgTestId(e.target.value)}
              />
              <button
                type="button"
                className="btn-primary !py-2 text-sm"
                onClick={() =>
                  act(
                    () => telegramApi.test({ chatId: tgTestId || undefined }),
                    'Đã gửi test Telegram'
                  )
                }
              >
                Test gửi tin
              </button>
            </div>
          </div>
          <div className="card !p-0 overflow-hidden">
            <div className="px-2 py-2 sm:px-4 sm:py-3 font-bold border-b border-slate-100 dark:border-slate-800">
              User đã gắn Telegram ({tgUsers.length})
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {tgUsers.map((u) => (
                <li key={u.id} className="px-4 py-2 text-sm flex justify-between gap-2">
                  <div>
                    <div className="font-medium">{u.name}</div>
                    <div className="text-xs text-slate-400">
                      {u.email} · sub {u.affSubId}
                    </div>
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    {u.telegramId}
                  </div>
                </li>
              ))}
              {!tgUsers.length && (
                <li className="p-6 text-center text-slate-400 text-sm">
                  Chưa có user liên kết
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {tab === 'zalo' && (
        <div className="space-y-4 max-w-2xl">
          <div className="card space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold">Zalo Bot (personal)</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Acc cá nhân qua zca-js · unofficial · nên dùng acc phụ
                </p>
              </div>
              <div
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  zaloStatus?.online
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800'
                }`}
              >
                {zaloStatus?.online ? '● ONLINE' : '○ OFFLINE'}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <dt className="text-xs text-slate-500">Bật (setting)</dt>
                <dd className="font-semibold">
                  {zaloStatus?.enabled ? 'BẬT' : 'TẮT'}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <dt className="text-xs text-slate-500">Group listen</dt>
                <dd className="font-semibold">
                  {zaloStatus?.allowGroup ? 'BẬT' : 'TẮT'}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <dt className="text-xs text-slate-500">UID bot</dt>
                <dd className="font-mono text-xs break-all">
                  {zaloStatus?.ownUid || '—'}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
                <dt className="text-xs text-slate-500">Session</dt>
                <dd className="font-semibold">
                  {zaloStatus?.hasCredentials ? 'Có credentials' : 'Thiếu session'}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 col-span-2">
                <dt className="text-xs text-slate-500">Thống kê</dt>
                <dd className="text-xs font-mono mt-1">
                  msg={zaloStatus?.stats?.msgCount ?? 0} · sendOk=
                  {zaloStatus?.stats?.sendOk ?? 0} · fail=
                  {zaloStatus?.stats?.sendFail ?? 0}
                  {zaloStatus?.stats?.lastError
                    ? ` · err=${zaloStatus.stats.lastError}`
                    : ''}
                </dd>
              </div>
            </dl>

            {zaloStatus?.killSwitch && (
              <div className="rounded-xl bg-amber-50 text-amber-900 text-sm px-2 py-1.5 sm:px-3 sm:py-2 dark:bg-amber-950 dark:text-amber-100">
                Kill switch env <code>ZCA_ENABLED=0</code> đang bật — Admin
                không thể start bot. Sửa trên Render trước.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-primary !py-2 text-sm"
                onClick={() =>
                  act(
                    () =>
                      zaloApi.personalToggle({
                        enabled: true,
                        allowGroup:
                          settings.zalo_personal_allow_group === '1' ||
                          zaloStatus?.allowGroup,
                        welcome: zaloWelcome,
                      }),
                    'Đã BẬT Zalo bot'
                  )
                }
              >
                Bật bot
              </button>
              <button
                type="button"
                className="btn-secondary !py-2 text-sm !border-rose-300 !text-rose-700"
                onClick={() =>
                  act(
                    () =>
                      zaloApi.personalToggle({
                        enabled: false,
                        allowGroup: zaloStatus?.allowGroup,
                      }),
                    'Đã TẮT Zalo bot'
                  )
                }
              >
                Tắt bot
              </button>
              <button
                type="button"
                className="btn-secondary !py-2 text-sm"
                onClick={() =>
                  act(() => zaloApi.personalRestart(), 'Đã restart listener')
                }
              >
                Restart listener
              </button>
            </div>

            <label className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3 cursor-pointer">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={
                  settings.zalo_personal_allow_group === '1' ||
                  Boolean(zaloStatus?.allowGroup)
                }
                onChange={(e) => {
                  const on = e.target.checked;
                  setSettings({
                    ...settings,
                    zalo_personal_allow_group: on ? '1' : '0',
                  });
                  act(
                    () =>
                      zaloApi.personalToggle({
                        enabled:
                          settings.zalo_personal_enabled === '1' ||
                          zaloStatus?.enabled,
                        allowGroup: on,
                        welcome: zaloWelcome,
                      }),
                    on ? 'Bật lắng nghe group' : 'Tắt lắng nghe group'
                  );
                }}
              />
              <span className="text-sm">
                <b>Lắng nghe group</b>
                <span className="block text-xs text-slate-500">
                  Chỉ reply khi có lệnh (menu, sodu…) hoặc link Sộp Pe
                </span>
              </span>
            </label>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Tin chào (menu / start)
              </label>
              <textarea
                className="input min-h-[80px] text-sm"
                value={zaloWelcome}
                onChange={(e) => setZaloWelcome(e.target.value)}
                placeholder="Chào bạn! CashZone đây — gửi link Sộp Pe để tạo link hoàn tiền…"
              />
              <button
                type="button"
                className="btn-secondary !py-2 text-sm mt-2"
                onClick={() =>
                  act(
                    () =>
                      adminApi.updateSettings({
                        ...settings,
                        zalo_welcome: zaloWelcome,
                        zalo_personal_enabled:
                          settings.zalo_personal_enabled ||
                          (zaloStatus?.enabled ? '1' : '0'),
                        zalo_personal_allow_group:
                          settings.zalo_personal_allow_group ||
                          (zaloStatus?.allowGroup ? '1' : '0'),
                      }),
                    'Đã lưu tin chào'
                  )
                }
              >
                Lưu tin chào
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Session đăng nhập (cookie) cấu hình bằng env Render{' '}
              <code>ZCA_SESSION_B64</code> — không lưu trên web. Local:{' '}
              <code>npm run zca:login</code>
            </p>
          </div>

          <div className="card !p-0 overflow-hidden">
            <div className="px-2 py-2 sm:px-4 sm:py-3 font-bold border-b border-slate-100 dark:border-slate-800">
              User đã gắn Zalo ({zaloUsers.length})
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
              {zaloUsers.map((u) => (
                <li
                  key={u.id}
                  className="px-4 py-2 text-sm flex justify-between gap-2"
                >
                  <div>
                    <div className="font-medium">{u.name}</div>
                    <div className="text-xs text-slate-400">
                      {u.email} · sub {u.affSubId}
                    </div>
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    {u.zaloId}
                  </div>
                </li>
              ))}
              {!zaloUsers.length && (
                <li className="p-6 text-center text-slate-400 text-sm">
                  Chưa có user liên kết Zalo
                </li>
              )}
            </ul>
          </div>
        </div>
      )}

      {tab === 'gamification' && (
        <div className="space-y-6">
          {/* Thống kê nhanh */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Mini label="Điểm danh hôm nay" v={`${gamificationData.stats?.todayCheckins || 0} lượt`} accent="text-brand-600 dark:text-brand-400" />
            <Mini label="Thưởng phát hôm nay" v={formatVnd(gamificationData.stats?.todayRewardAmount || 0)} accent="text-amber-600 dark:text-amber-400" />
            <Mini label="Tổng lượt điểm danh" v={`${gamificationData.stats?.allTimeCheckins || 0} lượt`} />
            <Mini label="Tổng tiền thưởng đã phát" v={formatVnd(gamificationData.stats?.allTimeRewardAmount || 0)} accent="text-emerald-600 dark:text-emerald-400" />
          </div>

          {/* Form Cấu hình tiền thưởng 7 ngày */}
          <form
            className="card space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              act(
                () =>
                  adminApi.updateGamificationRewards({
                    rewards: streakRewardsForm,
                    enabled: checkinEnabledForm,
                  }),
                'Đã cập nhật cấu hình thưởng điểm danh thành công!'
              );
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Cấu Hình Tiền Thưởng Chuỗi 7 Ngày
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Thiết lập số tiền thưởng (VNĐ) cộng trực tiếp vào ví khi thành viên điểm danh liên tục từ Ngày 1 đến Ngày 7.
                </p>
              </div>

              <label className="flex items-center gap-2 cursor-pointer bg-slate-50 dark:bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 text-brand-600 rounded"
                  checked={checkinEnabledForm}
                  onChange={(e) => setCheckinEnabledForm(e.target.checked)}
                />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {checkinEnabledForm ? 'Tính năng Đang Bật' : 'Tạm Tắt Điểm Danh'}
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {streakRewardsForm.map((amt, idx) => (
                <div key={idx} className="bg-slate-50/80 dark:bg-slate-800/40 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Ngày {idx + 1}
                    </span>
                    {idx === 6 && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        ĐẠI THƯỞNG
                      </span>
                    )}
                  </div>
                  <div>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      className="input !py-1.5 !px-2.5 text-sm font-bold text-slate-900 dark:text-white"
                      value={amt}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                        const next = [...streakRewardsForm];
                        next[idx] = val;
                        setStreakRewardsForm(next);
                      }}
                    />
                    <div className="text-[11px] text-slate-400 font-mono mt-1 text-right">
                      {formatVnd(amt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                Tổng thưởng chuỗi 7 ngày: <strong className="text-slate-900 dark:text-white">{formatVnd(streakRewardsForm.reduce((a, b) => a + b, 0))}</strong>
              </span>
              <button type="submit" className="btn-primary !py-2.5 !px-6 text-sm font-bold">
                Lưu Cấu Hình Thưởng Chuỗi
              </button>
            </div>
          </form>

          {/* Quản lý Nhiệm Vụ Hệ Thống (Missions) — Đồng bộ trực tiếp với trang Nhiệm Vụ & Giới Thiệu */}
          <div className="card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-base">
                  Quản Lý Nhiệm Vụ Hệ Thống ({(gamificationData.missions || []).length} nhiệm vụ)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Danh sách các nhiệm vụ đang chạy trên hệ thống. Bấm <b>Sửa</b> tại từng nhiệm vụ để chỉnh mức thưởng, số lượng mục tiêu (VD: 5 bạn bè = 50.000đ) và thể lệ mà không bị chồng chéo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRefNotifPanel((v) => !v)}
                  className="btn-secondary !py-2 !px-3.5 text-xs font-bold cursor-pointer"
                >
                  🔔 {showRefNotifPanel ? 'Ẩn Mẫu Thông Báo Chuông' : 'Mẫu Thông Báo Mời Bạn Bè'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMissionModal({
                      id: null,
                      title: '',
                      description: '',
                      reward_amount: 5000,
                      target_type: 'order_count',
                      target_count: 1,
                      icon: 'shopping-bag',
                      status: 'active',
                    })
                  }
                  className="btn-primary !py-2 !px-4 text-xs font-bold cursor-pointer"
                >
                  + Thêm Nhiệm Vụ Mới
                </button>
              </div>
            </div>

            {showRefNotifPanel && (
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black text-slate-900 dark:text-white">
                      🔔 Cấu Hình Mẫu Thông Báo Chuông Tự Động Cho Nhiệm Vụ Giới Thiệu Bạn Bè
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Biến tự động: <code className="text-emerald-600">{'{target}'}</code> (số bạn cần mời), <code className="text-emerald-600">{'{reward}'}</code> (mức thưởng), <code className="text-emerald-600">{'{per_friend}'}</code> (mức/1 người)
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={syncingRefCampaign}
                      onClick={async () => {
                        try {
                          setSyncingRefCampaign(true);
                          const res = await adminApi.syncReferralCampaign({
                            ...referralCampaignForm,
                            broadcastNotify: false,
                          });
                          setMsg(res.message || 'Đã lưu mẫu thông báo!');
                          const g = await adminApi.gamificationOverview();
                          if (g) setGamificationData(g);
                        } catch (err) {
                          setMsg(err.message || 'Lỗi lưu cấu hình');
                        } finally {
                          setSyncingRefCampaign(false);
                        }
                      }}
                      className="btn-primary !py-1.5 !px-3.5 text-xs font-bold cursor-pointer"
                    >
                      {syncingRefCampaign ? 'Đang lưu...' : '💾 Lưu Mẫu Thông Báo'}
                    </button>
                    <button
                      type="button"
                      disabled={syncingRefCampaign}
                      onClick={async () => {
                        if (!window.confirm('Lưu và phát thông báo chuông cập nhật thể lệ giới thiệu bạn bè tới toàn bộ thành viên?')) return;
                        try {
                          setSyncingRefCampaign(true);
                          const res = await adminApi.syncReferralCampaign({
                            ...referralCampaignForm,
                            broadcastNotify: true,
                          });
                          setMsg(res.message || 'Đã phát thông báo chuông tới toàn bộ thành viên!');
                          const g = await adminApi.gamificationOverview();
                          if (g) setGamificationData(g);
                        } catch (err) {
                          setMsg(err.message || 'Lỗi phát thông báo');
                        } finally {
                          setSyncingRefCampaign(false);
                        }
                      }}
                      className="rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs py-1.5 px-3.5 shadow-2xs transition cursor-pointer"
                    >
                      📢 Phát Chuông Tới Toàn Bộ User
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-amber-800/50 space-y-2">
                    <div className="text-[11px] font-black text-amber-800 dark:text-amber-300 uppercase">1. Khi đủ mốc &amp; Chờ duyệt</div>
                    <input
                      type="text"
                      className="input !py-1.5 text-xs font-bold"
                      value={referralCampaignForm.notifPendingTitle}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifPendingTitle: e.target.value })}
                    />
                    <textarea
                      rows={2}
                      className="input !py-1.5 text-xs"
                      value={referralCampaignForm.notifPendingBody}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifPendingBody: e.target.value })}
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200/70 dark:border-emerald-800/50 space-y-2">
                    <div className="text-[11px] font-black text-emerald-800 dark:text-emerald-300 uppercase">2. Khi Admin Duyệt (+Tiền)</div>
                    <input
                      type="text"
                      className="input !py-1.5 text-xs font-bold"
                      value={referralCampaignForm.notifApprovedTitle}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifApprovedTitle: e.target.value })}
                    />
                    <textarea
                      rows={2}
                      className="input !py-1.5 text-xs"
                      value={referralCampaignForm.notifApprovedBody}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifApprovedBody: e.target.value })}
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/70 dark:border-rose-800/50 space-y-2">
                    <div className="text-[11px] font-black text-rose-800 dark:text-rose-300 uppercase">3. Khi Admin Từ Chối</div>
                    <input
                      type="text"
                      className="input !py-1.5 text-xs font-bold"
                      value={referralCampaignForm.notifRejectedTitle}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifRejectedTitle: e.target.value })}
                    />
                    <textarea
                      rows={2}
                      className="input !py-1.5 text-xs"
                      value={referralCampaignForm.notifRejectedBody}
                      onChange={(e) => setReferralCampaignForm({ ...referralCampaignForm, notifRejectedBody: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-400 font-semibold">
                    <th className="pb-3">ID</th>
                    <th className="pb-3">Nhiệm Vụ</th>
                    <th className="pb-3">Loại &amp; Mục Tiêu</th>
                    <th className="pb-3">Thưởng (VNĐ)</th>
                    <th className="pb-3">Trạng Thái</th>
                    <th className="pb-3 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(gamificationData.missions || []).map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-3 pr-3 font-mono text-xs text-slate-400">#{m.id}</td>
                      <td className="py-3 pr-4">
                        <div className="font-bold text-slate-900 dark:text-white">{m.title}</div>
                        <div className="text-xs text-slate-500 max-w-xl leading-relaxed">{m.description}</div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap">
                        {m.target_type === 'order_count' && `🛍️ ${m.target_count} đơn hàng`}
                        {m.target_type === 'referral_count' && `👥 ${m.target_count} bạn bè (Duyệt tay)`}
                        {m.target_type === 'withdraw_count' && `💳 ${m.target_count} lệnh rút`}
                        {m.target_type === 'bind_telegram' && `✈️ Liên kết Bot Telegram`}
                        {m.target_type === 'pwa_install' && `📲 Cài đặt App CashZone`}
                        {m.target_type === 'save_product' && `🔖 Lưu ${m.target_count} sản phẩm`}
                        {!['order_count', 'referral_count', 'withdraw_count', 'bind_telegram', 'pwa_install', 'save_product'].includes(m.target_type) &&
                          `${m.target_type} (${m.target_count})`}
                      </td>
                      <td className="py-3 pr-4 font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        +{formatVnd(m.reward_amount)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          m.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}>
                          {m.status === 'active' ? 'Hoạt động' : 'Tạm dừng'}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setMissionModal(m)}
                          className="px-2.5 py-1 rounded-lg bg-brand-50 dark:bg-brand-950/50 text-xs text-brand-700 dark:text-brand-300 font-bold hover:bg-brand-100 cursor-pointer"
                        >
                          ✏️ Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const newStatus = m.status === 'active' ? 'inactive' : 'active';
                            act(
                              () =>
                                adminApi.saveMission({
                                  ...m,
                                  status: newStatus,
                                }),
                              `Đã ${newStatus === 'active' ? 'kích hoạt' : 'tạm dừng'} nhiệm vụ!`
                            ).then(() => {
                              adminApi.gamificationOverview().then(setGamificationData);
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-200 cursor-pointer"
                        >
                          {m.status === 'active' ? 'Tạm dừng' : 'Bật lại'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(!gamificationData.missions || gamificationData.missions.length === 0) && (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 text-sm">
                        Chưa có nhiệm vụ nào được cấu hình.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Đối Soát Tay & Duyệt Thưởng Giới Thiệu Bạn Bè */}
          <div className="card space-y-4 border border-amber-300/70 dark:border-amber-700/60">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider mb-1">
                  🛡️ Đối soát thủ công chống gian lận
                </div>
                <h3 className="font-black text-slate-900 dark:text-white text-base">
                  Danh Sách Chờ Duyệt Thưởng Giới Thiệu Bạn Bè ({referralCampaignForm.targetFriends} người = +{formatVnd(referralCampaignForm.hookAmount)})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Kiểm tra số F1 đăng ký và số F1 đã phát sinh đơn hàng hợp lệ trước khi bấm Duyệt cộng thưởng.
                </p>
              </div>
              <button
                type="button"
                onClick={() => adminApi.gamificationOverview().then(setGamificationData)}
                className="btn-secondary !py-1.5 !px-3 text-xs font-bold shrink-0 cursor-pointer"
              >
                🔄 Làm mới
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 font-bold uppercase">
                    <th className="pb-2.5">Thành Viên</th>
                    <th className="pb-2.5">Nhiệm Vụ</th>
                    <th className="pb-2.5">Đối Soát F1 Thực Tế</th>
                    <th className="pb-2.5">Mức Thưởng</th>
                    <th className="pb-2.5">Trạng Thái</th>
                    <th className="pb-2.5 text-right">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(gamificationData.pendingMissions || []).map((pm) => (
                    <tr key={pm.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3">
                        <div className="font-bold text-slate-900 dark:text-white">{pm.user_name || 'Thành viên'}</div>
                        <div className="text-[11px] text-slate-500">{pm.user_email || pm.user_phone}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{pm.mission_title}</div>
                        <div className="text-[11px] text-slate-400">Tiến độ: {pm.current_progress}/{pm.target_count}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          Tổng F1 đăng ký: <span className="text-brand-600 font-black">{pm.total_f1 || 0}</span>
                        </div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                          F1 có đơn hợp lệ: {pm.qualified_f1_with_orders || 0} người
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-black text-emerald-600 dark:text-emerald-400">
                        +{formatVnd(pm.reward_amount)}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                            pm.is_claimed
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : pm.approval_status === 'rejected'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {pm.is_claimed
                            ? '✓ Đã duyệt & cộng ví'
                            : pm.approval_status === 'rejected'
                            ? '✕ Đã từ chối'
                            : '⏳ Chờ Admin đối soát'}
                        </span>
                      </td>
                      <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                        {!pm.is_claimed && pm.approval_status !== 'rejected' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                act(
                                  () => adminApi.approveMission(pm.id),
                                  `Đã duyệt và cộng +${formatVnd(pm.reward_amount)} cho ${pm.user_name || pm.user_email}!`
                                ).then(() => adminApi.gamificationOverview().then(setGamificationData))
                              }
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-2xs cursor-pointer"
                            >
                              ✓ Duyệt &amp; Cộng Ví
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                act(
                                  () => adminApi.rejectMission(pm.id, 'Chưa đủ điều kiện đơn hàng F1'),
                                  'Đã từ chối yêu cầu thưởng giới thiệu'
                                ).then(() => adminApi.gamificationOverview().then(setGamificationData))
                              }
                              className="px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 dark:bg-rose-950 dark:text-rose-300 text-xs font-bold cursor-pointer"
                            >
                              Từ chối
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {(!gamificationData.pendingMissions || gamificationData.pendingMissions.length === 0) && (
                    <tr>
                      <td colSpan="6" className="py-6 text-center text-slate-400 text-xs">
                        Hiện chưa có yêu cầu nhận thưởng giới thiệu bạn bè nào đang chờ đối soát.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Modal Thêm / Sửa Nhiệm Vụ */}
          {missionModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
              <div className="card w-full max-w-lg space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">
                    {missionModal.id ? `Chỉnh Sửa Nhiệm Vụ #${missionModal.id}` : 'Thêm Nhiệm Vụ Mới'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMissionModal(null)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act(
                      () => adminApi.saveMission(missionModal),
                      'Đã lưu thông tin nhiệm vụ & đồng bộ hệ thống thành công!'
                    ).then(() => {
                      setMissionModal(null);
                      adminApi.gamificationOverview().then(setGamificationData);
                    });
                  }}
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Tên Nhiệm Vụ
                    </label>
                    <input
                      type="text"
                      required
                      className="input text-sm font-medium"
                      placeholder="Vd: Đơn hàng đầu tiên"
                      value={missionModal.title}
                      onChange={(e) => setMissionModal({ ...missionModal, title: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Mô Tả Thể Lệ Chi Tiết
                    </label>
                    <textarea
                      rows={2}
                      required
                      className="input text-sm font-medium"
                      placeholder="Vd: Hoàn tất 1 đơn hàng qua CashZone"
                      value={missionModal.description}
                      onChange={(e) => setMissionModal({ ...missionModal, description: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Loại Mục Tiêu
                      </label>
                      <select
                        className="input text-sm font-semibold"
                        value={missionModal.target_type}
                        onChange={(e) => setMissionModal({ ...missionModal, target_type: e.target.value })}
                      >
                        <option value="order_count">🛍️ Số đơn hàng hoàn tất</option>
                        <option value="referral_count">👥 Số bạn bè giới thiệu (Duyệt tay)</option>
                        <option value="withdraw_count">💳 Số lần rút tiền thành công</option>
                        <option value="bind_telegram">✈️ Liên kết Bot Telegram</option>
                        <option value="pwa_install">📲 Cài đặt App CashZone</option>
                        <option value="save_product">🔖 Lưu sản phẩm yêu thích</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Số Lượng Đạt Cột Mốc
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        className="input text-sm font-bold"
                        value={missionModal.target_count}
                        onChange={(e) => setMissionModal({ ...missionModal, target_count: parseInt(e.target.value, 10) || 1 })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tiền Thưởng (VNĐ)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        required
                        className="input text-sm font-bold text-emerald-600 dark:text-emerald-400"
                        value={missionModal.reward_amount}
                        onChange={(e) => setMissionModal({ ...missionModal, reward_amount: parseInt(e.target.value, 10) || 0 })}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Trạng Thái
                      </label>
                      <select
                        className="input text-sm"
                        value={missionModal.status}
                        onChange={(e) => setMissionModal({ ...missionModal, status: e.target.value })}
                      >
                        <option value="active">Hoạt động</option>
                        <option value="inactive">Tạm dừng</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setMissionModal(null)}
                      className="btn-secondary !py-2 !px-4 text-xs font-semibold"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="btn-primary !py-2 !px-5 text-xs font-bold"
                    >
                      Lưu Nhiệm Vụ
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'giftcodes' && (
        <AdminGiftcodes />
      )}

      {tab === 'banners' && (
        <AdminBanners />
      )}

      {tab === 'store' && (
        <AdminStoreItems />
      )}

      {tab === 'broadcast' && (
        <AdminBroadcast />
      )}

      {tab === 'settings' && (
        <AdminSettings
          settings={settings}
          setSettings={setSettings}
          onSave={(updatedSettings) => {
            act(() => adminApi.updateSettings(updatedSettings), 'Đã lưu cài đặt');
          }}
          onTestTelegram={() => {
            act(() => adminApi.testTelegram(), 'Đã gửi test Telegram');
          }}
        />
      )}
      <AdminUserModal userDetail={userDetail} onClose={() => setUserDetail(null)} onRefresh={() => {
        setUserDetailLoading(true);
        adminApi.userDetail(userDetail.user.id).then(setUserDetail).finally(() => setUserDetailLoading(false));
      }} />

      <WithdrawalQrModal 
        withdrawal={activeQrWithdrawal}
        onClose={() => setActiveQrWithdrawal(null)}
        onConfirm={(w) => {
          act(() => adminApi.processWithdraw(w.id, 'paid', w.note), 'Đã chuyển');
          setActiveQrWithdrawal(null);
        }}
      />

      <AdminAiCopilot
        onSelectTab={selectTab}
        onSyncShopee={() =>
          act(async () => {
            const r = await adminApi.runShopeeSync();
            return r.message || 'Đã đồng bộ đơn Sộp Pe Cookie!';
          })
        }
        onSyncTikTok={() =>
          act(async () => {
            const r = await adminApi.runRioHubSync({ sinceDays: 30 });
            return r.message || 'Đã đồng bộ đơn Tóp Tóp Sốp RioHub!';
          })
        }
      />
        </main>
      </div>
    </div>
  );
}

function Mini({ label, v, accent }) {
  return (
    <div className="metric-card !py-4">
      <div className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-slate-400">{label}</div>
      <div className={`mt-1 text-xl font-black tracking-[-0.03em] ${accent || ''}`}>{v}</div>
    </div>
  );
}

const pulseTones = {
  amber: 'bg-amber-400',
  purple: 'bg-violet-400',
  green: 'bg-brand-400',
};

function AdminPulse({ label, value, tone, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-white/10 bg-white/[0.07] hover:bg-white/[0.14] p-3 text-left transition cursor-pointer"
    >
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-300">
        <span className={`h-2 w-2 rounded-full ${pulseTones[tone]}`} />
        {label}
      </div>
      <div className="mt-1 text-xl font-black text-white sm:text-2xl">{value}</div>
    </button>
  );
}



