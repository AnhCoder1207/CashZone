import React, { useState, useEffect } from 'react';
import Icon from './Icon';
import { useTheme, THEMES } from '../context/ThemeContext';
import { getToken, apiUrl } from '../lib/api';

export default function AdminSettings({ settings: rawSettings, setSettings, onSave, onTestTelegram }) {
  const settings = rawSettings || {};
  const { themeMode, changeTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('general');
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const handleTestEmail = async (provider = null) => {
    setTestingEmail(true);
    setTestResult(null);
    try {
      const token = getToken();
      const endpoint = provider ? '/api/admin/email/test-provider' : '/api/admin/email/test';
      const body = provider ? JSON.stringify({ provider }) : JSON.stringify({});
      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi gửi email test');
      setTestResult({ success: true, message: data.message || 'Đã gửi email test thành công!' });
    } catch (err) {
      setTestResult({ success: false, message: err.message });
    } finally {
      setTestingEmail(false);
    }
  };

  const [syncingHighlands, setSyncingHighlands] = useState(false);
  const [highlandsSyncMsg, setHighlandsSyncMsg] = useState(null);

  // State cho Native Sộp Pe Direct Cookie (Ported từ AnhCoder1207/APISHOPEE)
  const [shopeeCookieInput, setShopeeCookieInput] = useState('');
  const [savingShopeeCookie, setSavingShopeeCookie] = useState(false);
  const [checkingShopeeCookie, setCheckingShopeeCookie] = useState(false);
  const [syncingShopeeDirect, setSyncingShopeeDirect] = useState(false);
  const [shopeeCookieHealth, setShopeeCookieHealth] = useState(null);
  const [shopeeCookieFeedback, setShopeeCookieFeedback] = useState(null);

  const handleCheckShopeeCookieHealth = async () => {
    setCheckingShopeeCookie(true);
    setShopeeCookieFeedback(null);
    try {
      const token = getToken();
      const res = await fetch(apiUrl('/api/admin/shopee-direct/status'), {
        headers: { Authorization: token ? `Bearer ${token}` : '' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi kiểm tra Cookie Sộp Pe');
      setShopeeCookieHealth(data.health || null);
      setShopeeCookieFeedback({
        success: Boolean(data.health?.ok),
        message: data.health?.message || 'Đã kiểm tra trạng thái Cookie Sộp Pe',
      });
    } catch (e) {
      setShopeeCookieFeedback({ success: false, message: e.message });
    } finally {
      setCheckingShopeeCookie(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'shopee' && shopeeCookieHealth === null && !checkingShopeeCookie) {
      handleCheckShopeeCookieHealth();
    }
  }, [activeTab]);

  const handleSaveShopeeCookie = async (forceSave = false) => {
    if (!shopeeCookieInput.trim()) {
      setShopeeCookieFeedback({
        success: false,
        message: 'Vui lòng dán nội dung JSON Cookie hoặc chuỗi Cookie Header (SPC_ST=...; SPC_U=...) trước khi lưu.',
      });
      return;
    }
    setSavingShopeeCookie(true);
    setShopeeCookieFeedback(null);
    try {
      const token = getToken();
      const res = await fetch(apiUrl('/api/admin/shopee-direct/save-cookie'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({ cookie: shopeeCookieInput, forceSave }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể xác thực Cookie Sộp Pe');
      }
      setShopeeCookieHealth(data.info || null);
      setShopeeCookieFeedback({
        success: true,
        message: data.message || 'Đã lưu và xác thực Cookie Sộp Pe thành công!',
      });
      setShopeeCookieInput('');
      setSettings((prev) => ({
        ...prev,
        shopee_direct_cookie_enabled: '1',
        ...(data.info?.affiliateId ? { shopee_affiliate_id: data.info.affiliateId } : {}),
      }));
    } catch (e) {
      setShopeeCookieFeedback({
        success: false,
        message: e.message,
        canForceSave: !forceSave,
      });
    } finally {
      setSavingShopeeCookie(false);
    }
  };

  const handleSyncShopeeDirectOrders = async () => {
    setSyncingShopeeDirect(true);
    setShopeeCookieFeedback(null);
    try {
      const token = getToken();
      const res = await fetch(apiUrl('/api/admin/reconcile/shopee-direct-sync'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi kéo đơn trực tiếp từ Sộp Pe');
      setShopeeCookieFeedback({
        success: true,
        message: data.message || 'Đã đồng bộ đơn hàng trực tiếp từ Sộp Pe!',
      });
    } catch (e) {
      setShopeeCookieFeedback({ success: false, message: e.message });
    } finally {
      setSyncingShopeeDirect(false);
    }
  };

  const handleShopeeCookieFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      setShopeeCookieInput(content);
      setShopeeCookieFeedback({
        success: true,
        message: `Đã nạp file "${file.name}" (${(content.length / 1024).toFixed(1)} KB). Bấm "Lưu & Xác Thực Cookie Sộp Pe" để kích hoạt!`,
      });
    };
    reader.readAsText(file);
  };

  const [sendingPrEmail, setSendingPrEmail] = useState(false);
  const [prEmailMsg, setPrEmailMsg] = useState(null);

  const handleSendPrUpgradeEmail = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn phát Email PR Nâng Cấp Hệ Thống & Voucher Highlands cho TOÀN BỘ THÀNH VIÊN?')) return;
    setSendingPrEmail(true);
    setPrEmailMsg(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(apiUrl('/api/admin/email/send-pr-upgrade'), {
        method: 'POST',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi gửi email PR');
      setPrEmailMsg({ success: true, message: data.message || 'Đã gửi thành công!' });
    } catch (e) {
      setPrEmailMsg({ success: false, message: e.message });
    } finally {
      setSendingPrEmail(false);
    }
  };

  const handleSyncHighlands = async () => {
    setSyncingHighlands(true);
    setHighlandsSyncMsg(null);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(apiUrl('/api/admin/highlands/sync'), {
        method: 'POST',
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi đồng bộ Google Sheet');
      setHighlandsSyncMsg({ success: true, message: data.message || 'Đã đồng bộ thành công!' });
    } catch (e) {
      setHighlandsSyncMsg({ success: false, message: e.message });
    } finally {
      setSyncingHighlands(false);
    }
  };

  const tabs = [
    { id: 'general', label: 'Cấu hình Chung', icon: 'settings' },
    { id: 'app_download', label: '📱 App Android & iOS (Tải APK/IPA)', icon: 'smartphone' },
    { id: 'accesstrade', label: '🔌 Chiến dịch AccessTrade (10+ Sàn)', icon: 'link' },
    { id: 'highlands', label: '☕ Voucher Highlands & Sheet', icon: 'gift' },
    { id: 'gamification', label: '🏆 Đua Top & Nhiệm Vụ (Leaderboard)', icon: 'award' },
    { id: 'lucky_wheel', label: '🎰 Vòng Quay May Mắn (Tỷ Lệ %)', icon: 'gift' },
    { id: 'vips', label: '👑 Cấp Bậc VIP & Thưởng Rank', icon: 'award' },
    { id: 'email', label: 'Cấu hình Email (Dual Failover)', icon: 'mail' },
    { id: 'shopee', label: 'Hoàn tiền Sộp Pe', icon: 'shopping-bag' },
    { id: 'tiktok', label: 'Hoàn tiền Tóp Tóp', icon: 'shopping-cart' },
    { id: 'mlm', label: 'Hoa hồng & MLM', icon: 'users' },
    { id: 'telegram', label: 'Bot Telegram', icon: 'send' },
    { id: 'support', label: 'Hỗ trợ & Liên hệ', icon: 'phone' },
    { id: 'bank', label: 'Cấu hình Rút tiền (Auto Pay)', icon: 'wallet' },
  ];

  const handleInputChange = (e) => {
    const { name, type, checked, value } = e.target;
    setSettings((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (checked ? '1' : '0') : value,
    }));
  };

  const isToggleChecked = (key, defaultState = '1') => {
    const val = settings[key];
    if (val === undefined || val === null || val === '') {
      return defaultState === '1';
    }
    return String(val) === '1' || val === true || String(val) === 'true';
  };

  const renderInput = (key, label, placeholder, type = 'text', helper = '') => {
    const isSecretKey = key.includes('token') || key.includes('secret') || key.includes('key') || key.includes('pass') || key.includes('client_id');
    const isConfigured = settings[key] === true || (typeof settings[key] === 'string' && settings[key].length > 0 && settings[key] !== '0');

    return (
      <div className="flex flex-col gap-1.5 w-full min-w-0 max-w-full overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate">{label}</label>
          {isSecretKey && isConfigured && (
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 shrink-0 border border-emerald-300/60">
              ✓ Đã bảo mật (***)
            </span>
          )}
        </div>
        <input
          className="input font-mono text-sm w-full min-w-0 max-w-full truncate"
          type={type}
          name={key}
          value={settings[key] === true ? '' : (settings[key] ?? '')}
          onChange={handleInputChange}
          placeholder={settings[key] === true ? '•••••••••••••••• (Đã bảo mật khóa — Nhập để thay đổi)' : placeholder}
        />
        {helper && <p className="text-[11px] text-slate-400 mt-1 break-words">{helper}</p>}
      </div>
    );
  };

  const renderToggle = (key, label, helper = '', defaultState = '1') => (
    <div className="flex flex-col gap-1.5 col-span-1 md:col-span-2 w-full min-w-0 max-w-full overflow-hidden">
      <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl border border-slate-200 dark:border-slate-700/50 bg-slate-50/50 dark:bg-slate-800/30 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 w-full min-w-0">
        <div className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            name={key}
            className="sr-only peer"
            checked={isToggleChecked(key, defaultState)}
            onChange={handleInputChange}
          />
          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-500"></div>
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 block truncate">{label}</span>
          {helper && <p className="text-[11px] font-normal text-slate-400 mt-0.5 break-words">{helper}</p>}
        </div>
      </label>
    </div>
  );

  const renderSelect = (key, label, options = [], helper = '') => (
    <div className="flex flex-col gap-1.5 w-full min-w-0 max-w-full overflow-hidden">
      <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate">{label}</label>
      <select
        className="input font-mono text-sm w-full min-w-0 max-w-full truncate"
        name={key}
        value={settings[key] ?? options[0]?.value ?? ''}
        onChange={handleInputChange}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {helper && <p className="text-[11px] text-slate-400 mt-0.5 break-words">{helper}</p>}
    </div>
  );

  return (
    <div className="flex flex-col md:flex-row gap-6 max-w-7xl w-full min-w-0 max-w-full overflow-hidden">
      <div className="w-full md:w-64 shrink-0 space-y-1 min-w-0 max-w-full overflow-hidden">
        <div className="mb-4 px-3">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">Cài đặt</h2>
          <p className="text-xs font-medium text-slate-500 mt-1">Cấu hình toàn bộ hệ thống</p>
        </div>
        <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0 scrollbar-none w-full min-w-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white dark:bg-emerald-500/10 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon name={t.icon} size={18} />
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      <form
        className="flex-1 space-y-6 w-full min-w-0 max-w-full overflow-hidden"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(settings);
        }}
      >
        <div className="card space-y-6 w-full min-w-0 max-w-full overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 w-full min-w-0">
            <h3 className="text-base font-bold flex items-center gap-2 text-slate-900 dark:text-white truncate">
              <Icon name={tabs.find(t => t.id === activeTab)?.icon} size={20} className="text-emerald-500 shrink-0" />
              {tabs.find(t => t.id === activeTab)?.label}
            </h3>
            <button type="submit" className="btn-primary py-2.5 px-6 text-xs font-black shadow-md flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0">
              <Icon name="check" size={15} />
              Lưu cài đặt hệ thống
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 w-full min-w-0 max-w-full overflow-hidden">
            {activeTab === 'general' && (
              <>
                {renderInput('site_name', 'Tên Website (Brand)', 'VD: CashZone')}
                {renderInput('site_url', 'Website frontend URL', 'https://cashzone.vn')}
                {renderInput('public_url', 'API public URL', 'https://api.cashzone.vn')}
                {renderInput('site_description', 'Mô tả Website (SEO Meta)', 'Website hoàn tiền...')}
                {renderInput('guide_video_url', 'Video Hướng dẫn (YouTube/MP4)', 'https://youtube.com/...')}
                {renderInput('google_client_id', 'Google Client ID (Đăng nhập)', '')}
                
                <div className="col-span-1 md:col-span-2 flex flex-col gap-3 p-4 rounded-2xl border border-emerald-200/80 dark:border-slate-700 bg-gradient-to-br from-emerald-50/50 via-white to-red-50/30 dark:from-slate-800/80 dark:to-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="text-sm font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        🎨 Chủ đề Giao diện Mặc định Toàn Hệ Thống (Global Website Theme)
                      </label>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Chọn giao diện mặc định cho toàn bộ người dùng khi truy cập. Bấm chọn để xem thử ngay lập tức và nhấn <strong>Lưu Cấu Hình</strong> để áp dụng toàn trang.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300">
                      Đang kích hoạt: {THEMES.find((t) => t.id === (['noel', 'emerald', 'sapphire', 'sunset'].includes(settings.theme_color) ? settings.theme_color : themeMode))?.name || '🎄 Giáng Sinh Mùa Đông'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-1">
                    {[
                      {
                        id: 'emerald',
                        title: '🌿 Mặc Định Như Cũ (Xanh Lục)',
                        badge: 'Giao diện Gốc',
                        color: '#10B981',
                        desc: 'Giao diện CashZone Xanh Lục truyền thống, thanh lịch & tắt hiệu ứng Noel',
                      },
                      {
                        id: 'noel',
                        title: '🎄 Giáng Sinh Mùa Đông',
                        badge: 'Noel 2026',
                        color: '#DC2626',
                        desc: 'Đỏ Crimson & Xanh Thông, đèn LED Giáng Sinh, tuyết rơi & mũ Noel',
                      },
                      {
                        id: 'sapphire',
                        title: '💎 Xanh Lam Công Nghệ',
                        badge: 'Sapphire',
                        color: '#2563EB',
                        desc: 'Tông Xanh Lam hiện đại, sắc nét & chuẩn Fintech',
                      },
                      {
                        id: 'sunset',
                        title: '🔥 Cam Săn Deal Rực Rỡ',
                        badge: 'Sunset',
                        color: '#EA580C',
                        desc: 'Tông Cam năng động, nổi bật đậm chất sàn TMĐT',
                      },
                    ].map((item) => {
                      const currentSelected = ['noel', 'emerald', 'sapphire', 'sunset'].includes(settings.theme_color)
                        ? settings.theme_color
                        : themeMode;
                      const isSelected = currentSelected === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSettings((prev) => ({ ...prev, theme_color: item.id }));
                            changeTheme(item.id, true);
                          }}
                          className={`text-left p-3.5 rounded-xl border-2 transition-all flex flex-col justify-between gap-2 ${
                            isSelected
                              ? 'border-primary-600 bg-white dark:bg-slate-800 shadow-md ring-2 ring-primary-500/20'
                              : 'border-slate-200/80 dark:border-slate-700/80 bg-white/70 dark:bg-slate-800/40 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className="w-4 h-4 rounded-full shrink-0 shadow-inner border border-black/10"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                {item.badge}
                              </span>
                            </div>
                            <div className="font-bold text-xs text-slate-900 dark:text-white leading-snug">
                              {item.title}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                              {item.desc}
                            </p>
                          </div>
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                            <span className={`text-[11px] font-bold ${isSelected ? 'text-primary-600 dark:text-primary-400' : 'text-slate-400'}`}>
                              {isSelected ? '✓ Đang chọn làm mặc định' : 'Bấm để chọn'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Chế độ Sáng / Tối mặc định (Light / Dark Mode)</label>
                  <select
                    name="default_theme"
                    value={settings.default_theme || 'light'}
                    onChange={handleInputChange}
                    className="input font-mono text-sm"
                  >
                    <option value="light">Chế độ sáng (Light Mode)</option>
                    <option value="dark">Chế độ tối (Dark Mode)</option>
                    <option value="system">Theo thiết bị người dùng (System)</option>
                  </select>
                </div>

                <div className="col-span-1 md:col-span-2 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 w-full min-w-0">
                  <h4 className="text-sm font-bold mb-3">Tuỳ chọn hiển thị & Popup</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full min-w-0">
                    {renderToggle('banner_enabled', 'Bật Banner trang chủ', '', '0')}
                    {renderToggle('broadcast_enabled', 'Bật thông báo nổi (Broadcast)', '', '0')}
                    {renderToggle('home_popup_status', 'Bật Popup khi vào trang chủ', '', '0')}
                    {renderToggle(
                      'interstitial_page_enabled',
                      'Bật Trang Trung Gian Chuyển Tiếp (Đếm ngược 2.5s)',
                      'Khi BẬT: Link tạo ra sẽ dùng Short Link dẫn qua trang đếm ngược 2.5s trước khi tới ứng dụng sàn. Khi TẮT: Link tạo ra sẽ mở thẳng link đối tác (an_redir / AccessTrade).',
                      '1'
                    )}
                  </div>
                </div>
                
                <div className="col-span-1 md:col-span-2 w-full min-w-0">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-1">Nội dung thông báo (HTML)</label>
                  <textarea
                    name="home_popup_content"
                    rows="4"
                    value={settings.home_popup_content || ''}
                    onChange={handleInputChange}
                    className="input font-mono text-sm w-full min-w-0"
                  ></textarea>
                </div>

                <div className="col-span-1 md:col-span-2 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 w-full min-w-0">
                  <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 mb-3">
                    <div className="flex items-center gap-2 font-bold text-indigo-700 dark:text-indigo-300 text-sm mb-1">
                      <Icon name="award" size={18} />
                      🎯 Cấu Hình Marketing & Chương Trình Thưởng Tân Thủ (New User Boost)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Cấu hình hiển thị % Marketing hấp dẫn cho khách hàng mới và kiểm soát tỷ lệ hoàn tiền thực tế cho từng ngành hàng.
                    </p>
                  </div>
                </div>

                {renderInput('affiliate_tax_rate', 'Tỷ Lệ Thuế TNCN Sàn Khấu Trừ Tại Nguồn', '0.10', 'text', 'Tỷ lệ thuế TNCN sàn trừ tại nguồn (mặc định 0.10 = 10%). Tiền hoàn thành viên sẽ tính trên Doanh thu thực nhận sau thuế.')}
                {renderInput('cashback_share_ratio', 'Tỷ Lệ Chia Hoa Hồng Chung (Sộp Pe/Tổng)', '0.60', 'text', 'Nhập tỷ lệ từ 0.1 đến 1.0 (ví dụ: 0.60 = hoàn 60% cho thành viên)')}
                {renderInput('tiktok_cashback_share_ratio', 'Tỷ Lệ Chia Hoa Hồng Tóp Tóp Sốp (Ưu Tiên)', '0.60', 'text', 'Nhập tỷ lệ từ 0.1 đến 1.0 (ví dụ: 0.60 = hoàn 60% cho thành viên đối với đơn Tóp Tóp)')}
                
                <div className="col-span-1 md:col-span-2 w-full min-w-0">
                  {renderToggle('growth_new_user_enabled', 'Bật Chương Trình Thưởng Tân Thủ (Tăng % Hoàn Tiền N Mẫu Đơn Đầu)')}
                </div>

                {renderInput('growth_new_user_orders', 'Số Đơn Đầu Được Thưởng Tân Thủ', '3', 'text', 'Số lượng đơn hàng đầu tiên áp dụng tỷ lệ thưởng')}
                {renderInput('growth_new_user_share', 'Tỷ Lệ Thưởng Tân Thủ (% Thực Tính)', '0.85', 'text', 'Tỷ lệ thực tính khi bật Thưởng Tân Thủ (ví dụ: 0.85 = 85%)')}
                <div className="col-span-1 md:col-span-2 w-full min-w-0">
                  {renderInput('growth_marketing_banner_text', 'Văn Bản Marketing Banner (Quảng Bá)', 'Hoàn đến 85% hoa hồng cho 3 đơn đầu tiên!', 'text', 'Hiển thị trên Banner trang chủ và khung dán link để thu hút thành viên mới')}
                </div>
              </>
            )}

            {activeTab === 'gamification' && (
              <div className="col-span-1 md:col-span-2 space-y-6 w-full min-w-0">
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50">
                  <h4 className="font-extrabold text-base text-amber-900 dark:text-amber-300 flex items-center gap-2 mb-1">
                    <span>🏆 Trung Tâm Quản Lý Đua Top Tháng & Thưởng Nhiệm Vụ (/missions)</span>
                  </h4>
                  <p className="text-xs text-amber-800 dark:text-amber-400">
                    Bảng xếp hạng Đua Top tự động tính toán dựa trên Tổng số tiền hoàn (Top Cashback) và Lượt mời bạn bè thành công (Top Đại sứ) trong tháng.
                  </p>
                </div>

                <div className="space-y-4">
                  {renderToggle(
                    'growth_leaderboard_enabled',
                    'Kích hoạt Bảng Xếp Hạng Đua Top Theo Tháng (/missions)',
                    'Hiển thị Bảng Xếp Hạng Top 10 Mua Sắm & Top 10 Mời Bạn Bè cho toàn bộ thành viên',
                    '1'
                  )}
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-4">
                  <h5 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                    <span>🎁 Mức Tiền Thưởng Trao Trực Tiếp Cho Top 3 Hàng Tháng</span>
                  </h5>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {renderInput('leaderboard_top1_reward', 'Mức Thưởng 🥇 TOP 1 (VNĐ)', '100000', 'number', 'Tiền trao trực tiếp vào Ví CashZone cho Quán Quân')}
                    {renderInput('leaderboard_top2_reward', 'Mức Thưởng 🥈 TOP 2 (VNĐ)', '50000', 'number', 'Tiền trao trực tiếp vào Ví CashZone cho Á Quân')}
                    {renderInput('leaderboard_top3_reward', 'Mức Thưởng 🥉 TOP 3 (VNĐ)', '30000', 'number', 'Tiền trao trực tiếp vào Ví CashZone cho Quý Quân')}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">💡 Cơ Chế Trao Thưởng Tự Động:</div>
                  <p>
                    Vào 00:00 ngày 1 hàng tháng, hệ thống tự động chốt kết quả và chuyển khoản tiền thưởng trực tiếp vào số dư ví của 3 thành viên đứng đầu.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'lucky_wheel' && (
              <div className="col-span-1 md:col-span-2 space-y-6 w-full min-w-0">
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50">
                  <h4 className="font-extrabold text-base text-amber-900 dark:text-amber-300 flex items-center gap-2 mb-1">
                    <span>🎰 Quản Lý Vòng Quay May Mắn & Tỷ Lệ Trúng Thưởng (%)</span>
                  </h4>
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Cấu hình danh sách phần thưởng, số tiền thưởng và tỷ lệ trúng thưởng (%) cho từng ô của Vòng Quay May Mắn.
                  </p>
                </div>

                <div className="space-y-4">
                  {renderToggle(
                    'lucky_wheel_enabled',
                    'Kích hoạt Vòng Quay May Mắn Hoàng Gia',
                    'Cho phép người dùng tham gia quay Vòng quay may mắn nhận thưởng tiền mặt',
                    '1'
                  )}
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
                  <h5 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center justify-between">
                    <span>🎲 Danh Sách 6 Ô Phần Thưởng & Tỷ Lệ Trúng (%)</span>
                    <span className="text-xs text-amber-600 font-mono font-bold">Tổng Tỷ Lệ = 100%</span>
                  </h5>

                  {(() => {
                    let luckyConfig = { enabled: true, prizes: [] };
                    try {
                      if (settings.lucky_wheel_config_json) {
                        luckyConfig = JSON.parse(settings.lucky_wheel_config_json);
                      }
                    } catch (e) {}

                    const prizes = luckyConfig.prizes && luckyConfig.prizes.length === 6 ? luckyConfig.prizes : [
                      { id: 1, name: '1.000đ Tiền Mặt', rewardAmount: 1000, weight: 35, color: '#10B981', bg: 'bg-emerald-500' },
                      { id: 2, name: '2.000đ Tiền Mặt', rewardAmount: 2000, weight: 25, color: '#F59E0B', bg: 'bg-amber-500' },
                      { id: 3, name: 'Voucher Highlands Mua 1 TẶNG 1', rewardAmount: 0, weight: 15, color: '#EF4444', bg: 'bg-rose-500' },
                      { id: 4, name: '5.000đ Tiền Mặt', rewardAmount: 5000, weight: 10, color: '#8B5CF6', bg: 'bg-purple-500' },
                      { id: 5, name: '10.000đ ĐẠI THƯỞNG 🎉', rewardAmount: 10000, weight: 5, color: '#EC4899', bg: 'bg-pink-500' },
                      { id: 6, name: 'Chúc Bạn May Mắn Lần Sau', rewardAmount: 0, weight: 10, color: '#3B82F6', bg: 'bg-blue-500' },
                    ];

                    const updatePrize = (idx, field, val) => {
                      const updated = [...prizes];
                      updated[idx] = { ...updated[idx], [field]: val };
                      const newConfig = {
                        enabled: isToggleChecked('lucky_wheel_enabled', '1'),
                        prizes: updated,
                      };
                      setSettings((prev) => ({
                        ...prev,
                        lucky_wheel_config_json: JSON.stringify(newConfig),
                      }));
                    };

                    return (
                      <div className="space-y-3">
                        {prizes.map((p, idx) => (
                          <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                            <div className="sm:col-span-1 flex items-center justify-center">
                              <span className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs text-white shadow-xs" style={{ backgroundColor: p.color || '#F59E0B' }}>
                                #{idx + 1}
                              </span>
                            </div>
                            <div className="sm:col-span-4">
                              <label className="text-[11px] font-bold text-slate-500">Tên Ô Phần Thưởng</label>
                              <input
                                type="text"
                                className="input text-xs font-bold w-full"
                                value={p.name}
                                onChange={(e) => updatePrize(idx, 'name', e.target.value)}
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="text-[11px] font-bold text-slate-500">Số Tiền Thưởng (VNĐ)</label>
                              <input
                                type="number"
                                className="input text-xs font-bold w-full font-mono"
                                value={p.rewardAmount}
                                onChange={(e) => updatePrize(idx, 'rewardAmount', Number(e.target.value) || 0)}
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Tỷ Lệ Trúng (% Weight)</label>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  className="input text-xs font-black w-full font-mono text-amber-600 border-amber-300"
                                  value={p.weight}
                                  onChange={(e) => updatePrize(idx, 'weight', Number(e.target.value) || 0)}
                                />
                                <span className="text-xs font-extrabold text-slate-500">%</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {activeTab === 'vips' && (
              <>
                <div className="col-span-1 md:col-span-2 w-full min-w-0">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-2 border-b border-slate-200 dark:border-slate-700 pb-2 flex items-center gap-2">
                    <Icon name="award" size={18} className="text-amber-500" /> Cấu hình Mốc Thu Nhập & % Thưởng Cấp Bậc VIP
                  </h4>
                </div>

                <div className="col-span-1 md:col-span-2 space-y-2 w-full min-w-0">
                  {renderToggle('rank_system_enabled', 'Kích hoạt Hệ thống Cấp Bậc VIP & Thăng Hạng', 'Cho phép tính Rank, hiển thị viền Avatar và cộng thưởng hoàn tiền')}
                  {renderToggle('leaderboard_enabled', 'Hiển thị Bảng Xếp Hạng Top Hunter Thăng Hạng', 'Hiển thị Bục vinh danh Top 10 Thượng thủ săn sale ở trang VIP & Thưởng')}
                </div>

                <div className="col-span-1 md:col-span-2 mt-3 p-4 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 w-full min-w-0">
                  <div className="flex items-center gap-2 font-bold text-purple-700 dark:text-purple-300 text-sm mb-2">
                    <Icon name="palette" size={18} />
                    🎨 Cấu Hình Giao Diện Khung Nền Hero VIP (4 Themes Độc Quyền)
                  </div>
                  {renderSelect(
                    'membership_vip_theme',
                    'Chọn Phong Cách Giao Diện VIP Hero Card',
                    [
                      { value: 'theme1_galaxy', label: '🌌 Theme 1: Galaxy Dark Royalty (Vũ Trụ Hoàng Gia - Mặc định)' },
                      { value: 'theme2_cyberpunk', label: '⚡ Theme 2: Cyberpunk Neon Gold (Tương Lai Neon Kim Cương)' },
                      { value: 'theme3_glass_light', label: '✨ Theme 3: Modern Glassmorphism Light (Kính Mờ Bạch Kim)' },
                      { value: 'theme4_emerald', label: '🐉 Theme 4: Emerald Imperial Dragon (Rồng Xanh Hoàng Gia)' },
                    ],
                    'Thay đổi phong cách giao diện và hiệu ứng khung nền Hero trang Đặc Quyền VIP (/membership)'
                  )}
                </div>

                <div className="col-span-1 md:col-span-2 mt-2">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Hạng 🥈 Cao Thủ (Silver)</p>
                </div>
                {renderInput('rank_threshold_silver', 'Mốc Tích Lũy Cao Thủ (VNĐ)', '100000', 'number')}
                {renderInput('rank_bonus_silver', '% Thưởng Hoàn Tiền Cao Thủ (%)', '2', 'number')}
                {renderInput('rank_reward_silver', 'Tiền Thưởng Nóng Lên Hạng (VNĐ)', '10000', 'number')}

                <div className="col-span-1 md:col-span-2 mt-4">
                  <p className="text-xs font-bold text-amber-500 uppercase tracking-wider">Hạng 🥇 Chuyên Gia (Gold)</p>
                </div>
                {renderInput('rank_threshold_gold', 'Mốc Tích Lũy Chuyên Gia (VNĐ)', '500000', 'number')}
                {renderInput('rank_bonus_gold', '% Thưởng Hoàn Tiền Chuyên Gia (%)', '5', 'number')}
                {renderInput('rank_reward_gold', 'Tiền Thưởng Nóng Lên Hạng (VNĐ)', '50000', 'number')}

                <div className="col-span-1 md:col-span-2 mt-4">
                  <p className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Hạng 💎 Siêu Phẩm (Diamond)</p>
                </div>
                {renderInput('rank_threshold_diamond', 'Mốc Tích Lũy Siêu Phẩm (VNĐ)', '2000000', 'number')}
                {renderInput('rank_bonus_diamond', '% Thưởng Hoàn Tiền Siêu Phẩm (%)', '8', 'number')}
                {renderInput('rank_reward_diamond', 'Tiền Thưởng Nóng Lên Hạng (VNĐ)', '200000', 'number')}

                <div className="col-span-1 md:col-span-2 mt-4">
                  <p className="text-xs font-bold text-fuchsia-400 uppercase tracking-wider">Hạng 👑 Huyền Thoại (Legendary)</p>
                </div>
                {renderInput('rank_threshold_legend', 'Mốc Tích Lũy Huyền Thoại (VNĐ)', '5000000', 'number')}
                {renderInput('rank_bonus_legend', '% Thưởng Hoàn Tiền Huyền Thoại (%)', '10', 'number')}
                {renderInput('rank_reward_legend', 'Tiền Thưởng Nóng Lên Hạng (VNĐ)', '500000', 'number')}
              </>
            )}

            {activeTab === 'app_download' && (
              <div className="col-span-1 md:col-span-2 space-y-6 w-full min-w-0">
                <div className="p-4 rounded-2xl bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900/50">
                  <h4 className="font-extrabold text-base text-brand-900 dark:text-brand-300 flex items-center gap-2 mb-1">
                    <span>📱 Trung Tâm Quản Lý & Tải App Di Động CashZone</span>
                  </h4>
                  <p className="text-xs text-brand-700 dark:text-brand-400">
                    Toàn bộ file cài đặt ứng dụng Android (.APK) và bộ mã nguồn iOS (.IPA Xcode Project) được biên dịch chính thức từ server CashZone.
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-5">
                  {/* Android Card */}
                  <div className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-800/50 space-y-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-extrabold text-xs tracking-wider">
                          ANDROID APP (.APK v2.5.4 SIGNED RELEASE)
                        </span>
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/40 px-2.5 py-0.5 rounded-md">
                          Chuẩn V2+V3 Release · ~30.9 MB
                        </span>
                      </div>
                      <h4 className="text-lg font-black text-slate-900 dark:text-white pt-1">
                        Ứng Dụng CashZone Android (.APK v2.5.4)
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Bản Release chính thức đã ký chứng chỉ bảo mật (.JKS), loại bỏ hoàn toàn cảnh báo Debug Play Protect và tối ưu cho Samsung, Xiaomi, OPPO, Realme, Vivo, Pixel.
                      </p>
                    </div>

                    <div className="pt-3 border-t border-emerald-200/60 dark:border-emerald-800/40 space-y-2">
                      <a
                        href="/app-releases/CashZone-v2.5.4.apk"
                        download="CashZone-v2.5.4.apk"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Icon name="download" size={16} />
                        📥 Tải File App Android (.APK v2.5.4 Release)
                      </a>
                      <div className="text-[11px] font-mono text-slate-500 break-all text-center">
                        https://cashzone.vn/app-releases/CashZone-v2.5.4.apk
                      </div>
                    </div>
                  </div>

                  {/* iOS Card */}
                  <div className="p-5 rounded-2xl border border-sky-200 bg-sky-50/50 dark:bg-sky-950/20 dark:border-sky-800/50 space-y-4 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="px-3 py-1 rounded-full bg-sky-600 text-white font-extrabold text-xs tracking-wider">
                          IOS APP (1-CLICK PROFILE &amp; .IPA v2.5.4)
                        </span>
                        <span className="text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-900/40 px-2.5 py-0.5 rounded-md">
                          Chuẩn POSIX · ~7.65 MB
                        </span>
                      </div>
                      <h4 className="text-lg font-black text-slate-900 dark:text-white pt-1">
                        Bộ Cài Đặt iOS 1-Click (.mobileconfig) &amp; File .IPA
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        Hỗ trợ cả 2 chế độ: <b>Hồ sơ cấu hình iOS 1-Click (.mobileconfig)</b> cài trực tiếp trên mọi iPhone không cần Jailbreak/ESign, và gói <b>.IPA chuẩn POSIX v2.5.4</b> cho ESign, Scarlet, TrollStore, AltStore.
                      </p>
                    </div>

                    <div className="pt-3 border-t border-sky-200/60 dark:border-sky-800/40 space-y-2">
                      <a
                        href="/app-releases/CashZone-iOS.mobileconfig"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Icon name="download" size={16} />
                        🍎 Tải Cấu Hình iOS 1-Click (.mobileconfig - Mọi iPhone)
                      </a>
                      <a
                        href="/app-releases/CashZone-iOS-v1.0.ipa"
                        download="CashZone-iOS-v2.5.4.ipa"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Icon name="download" size={16} />
                        📥 Tải File App iOS (.IPA v2.5.4 Cho ESign / Scarlet)
                      </a>
                      <div className="text-[11px] font-mono text-slate-500 break-all text-center">
                        https://cashzone.vn/app-releases/CashZone-iOS-v1.0.ipa
                      </div>
                      
                      <div className="pt-2">
                        <a
                          href="/app-releases/CashZone-iOS-Project.zip"
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-2 px-3 rounded-lg border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-bold text-[11px] hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Icon name="folder" size={14} />
                          📦 Tải Bộ Mã Nguồn Xcode Project (.ZIP)
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'email' && (
              <>
                <div className="col-span-2">
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 mb-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400 text-sm mb-1">
                      <Icon name="shield-check" size={18} />
                      Cơ Chế Chuyển Mạch Dự Phòng Tự Động (Dual Provider Failover)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Hệ thống tự động sử dụng nhà cung cấp chính. Nếu kênh chính bị giới hạn hạn mức (Rate Limit) hoặc sự cố, hệ thống sẽ <b>tự động chuyển mạch tức thì sang kênh phụ (Failover)</b> để đảm bảo OTP và thông báo gửi 100% thông suốt!
                    </p>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-2">
                    Nhà cung cấp Email Ưu Tiên Hàng Đầu (Primary Provider)
                  </label>
                  <select
                    name="email_primary_provider"
                    value={settings.email_primary_provider || 'resend'}
                    onChange={handleInputChange}
                    className="input font-mono text-sm"
                  >
                    <option value="resend">Resend (Gửi với tên miền cashzone.vn)</option>
                    <option value="brevo">Brevo / Sendinblue (Gửi với tên miền recashvn.com)</option>
                    <option value="smtp">SMTP (Tự định nghĩa)</option>
                  </select>
                </div>

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-3 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  1. Cấu hình Resend (Chính - Domain: cashzone.vn)
                </div>
                {renderInput('resend_api_key', 'Resend API Key', 're_xxxxxxxxxxxx', 'password')}
                {renderInput('resend_from', 'Email Người gửi (From)', 'CashZone.Vn <no-reply@cashzone.vn>')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                  2. Cấu hình Brevo / Sendinblue (Dự phòng - Domain: recashvn.com)
                </div>
                {renderInput('brevo_api_key', 'Brevo API Key', 'xkeysib-xxxxxxxxxxxx', 'password')}
                {renderInput('brevo_from', 'Email Người gửi (From)', 'CashZone.Vn <no-reply@recashvn.com>')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                  3. Cấu hình SMTP (Dự phòng khẩn cấp)
                </div>
                {renderInput('smtp_host', 'SMTP Host', 'smtp.gmail.com')}
                {renderInput('smtp_port', 'SMTP Port', '587')}
                {renderInput('smtp_user', 'SMTP User', 'user@domain.com')}
                {renderInput('smtp_pass', 'SMTP Password', '••••••••', 'password')}

                <div className="col-span-2 mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-3">
                    🧪 Kiểm Tra & Test Gửi Email Trực Tiếp
                  </h4>

                  {testResult && (
                    <div className={`p-3 rounded-xl mb-4 text-xs font-semibold ${
                      testResult.success 
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 border border-emerald-200'
                        : 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200 border border-rose-200'
                    }`}>
                      {testResult.message}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={testingEmail}
                      onClick={() => handleTestEmail()}
                      className="btn-primary py-2 px-4 text-xs font-bold flex items-center gap-1.5"
                    >
                      <Icon name="send" size={14} />
                      {testingEmail ? 'Đang gửi...' : 'Test Tự Động Failover (Dual)'}
                    </button>

                    <button
                      type="button"
                      disabled={testingEmail}
                      onClick={() => handleTestEmail('resend')}
                      className="btn-secondary py-2 px-4 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      Test Kênh Resend (cashzone.vn)
                    </button>

                    <button
                      type="button"
                      disabled={testingEmail}
                      onClick={() => handleTestEmail('brevo')}
                      className="btn-secondary py-2 px-4 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      Test Kênh Brevo (recashvn.com)
                    </button>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-1.5">
                      🚀 Chiến Dịch Email PR Nâng Cấp Hệ Thống & Voucher Đồ Uống
                    </h4>
                    <p className="text-xs text-slate-500 mb-3">
                      Gửi email thông báo tính năng Dán link 2s, hoàn tiền 10+ sàn và mã QR voucher Highlands / The Coffee House cho toàn bộ thành viên trong cơ sở dữ liệu.
                    </p>

                    {prEmailMsg && (
                      <div className={`p-3 rounded-xl mb-3 text-xs font-bold ${
                        prEmailMsg.success
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-red-100 text-red-800 border border-red-300'
                      }`}>
                        {prEmailMsg.message}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={sendingPrEmail}
                      onClick={handleSendPrUpgradeEmail}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold text-xs shadow-md hover:brightness-110 disabled:opacity-50 shrink-0 cursor-pointer flex items-center gap-1.5"
                    >
                      {sendingPrEmail ? 'Đang phát broadcast email...' : '🚀 Gửi Email PR Nâng Cấp System Cho Tất Cả Thành Viên'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'accesstrade' && (
              <>
                <div className="col-span-2 p-4 rounded-2xl bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-900/50 space-y-3">
                  <h4 className="font-extrabold text-sm text-brand-900 dark:text-brand-300 flex items-center gap-2">
                    <span>🔌 Trung Tâm Quản Lý Chiến Dịch AccessTrade Tập Trung</span>
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Cấu hình Publisher ID, API Key và quản lý trực tiếp ID các chiến dịch đối tác (Agoda, VeXeRe, Traveloka, Klook, CellphoneS, Là Zá Đà, Tiki, Highlands, The Coffee House, KOKOMI).
                  </p>
                </div>

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-2 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  🔑 Mã Định Danh & API Key AccessTrade
                </div>
                {renderInput('accesstrade_publisher_id', 'AccessTrade Publisher DeepLink ID', '5873068354112377014')}
                {renderInput('accesstrade_access_key', 'AccessTrade API Access Key Token', 'ahlrTehSVFhwTjqHpbYt86UngarVTDFk', 'password')}
                {renderInput('default_accesstrade_user_commission_rate', 'Tỷ lệ chia sẻ hoa hồng % mặc định cho User', '0.70')}
                {renderInput('accesstrade_default_campaign_id', 'Campaign ID Mặc Định Fallback', '6817930100651517825')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  📊 Bảng Cấu Hình ID 10+ Chiến Dịch AccessTrade Đối Tác
                </div>

                {renderInput('at_cid_agoda', 'Agoda APAC Campaign ID', '6817930100651517825')}
                {renderInput('at_cid_vexere', 'VeXeRe Web Campaign ID', '5222734619328835827')}
                {renderInput('at_cid_traveloka', 'Traveloka Campaign ID', '6654251588167732819')}
                {renderInput('at_cid_klook', 'Klook Campaign ID', '4704521809526929067')}
                {renderInput('at_cid_highlands', 'Highlands Zalo Campaign ID', '6709203674879803188')}
                {renderInput('at_cid_cellphones', 'CellphoneS Campaign ID', '6259155740535091857')}
                {renderInput('at_cid_lazada', 'Là Zá Đà Vietnam Campaign ID', '5087153089503673507')}
                {renderInput('at_cid_tiki', 'Tiki CPS Campaign ID', '4348614231480407268')}
                {renderInput('at_cid_thecoffeehouse', 'The Coffee House Campaign ID', '6699917486599106569')}
                {renderInput('at_cid_kokomi', 'KOKOMI Masan Campaign ID', '7013785652904745954')}
              </>
            )}

            {activeTab === 'highlands' && (
              <>
                <div className="col-span-2 p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-extrabold text-sm text-amber-900 dark:text-amber-300">
                        ☕ Quản Lý Kho Voucher Highlands Coffee & Google Sheet Engine
                      </h4>
                      <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                        Tự động nạp mã từ Google Sheet CSV mỗi 6 giờ và tạo link Zalo Mini App đối soát hoa hồng 100% cho Admin AccessTrade.
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={syncingHighlands}
                      onClick={handleSyncHighlands}
                      className="px-4 py-2 rounded-xl bg-[#8b0000] text-white font-extrabold text-xs shadow-md hover:bg-[#a00000] disabled:opacity-50 shrink-0 cursor-pointer flex items-center gap-1.5"
                    >
                      {syncingHighlands ? (
                        <span>Đang đồng bộ...</span>
                      ) : (
                        <>
                          <span>🔄 Đồng bộ Google Sheet Ngay</span>
                        </>
                      )}
                    </button>
                  </div>

                  {highlandsSyncMsg && (
                    <div
                      className={`p-3 rounded-xl text-xs font-bold ${
                        highlandsSyncMsg.success
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-red-100 text-red-800 border border-red-300'
                      }`}
                    >
                      {highlandsSyncMsg.message}
                    </div>
                  )}
                </div>

                {renderInput('accesstrade_publisher_id', 'AccessTrade Publisher ID', '5873068354112377014')}
                {renderInput('accesstrade_highlands_campaign_id', 'Highlands Campaign ID (AccessTrade)', '6709203674879803188')}
                <div className="col-span-2">
                  {renderInput('highlands_sheet_url', 'Google Sheet URL Nguồn Voucher Highlands', 'https://docs.google.com/spreadsheets/d/1BFXXXWTTcB2MXpwzdhh5oQAAnRqPQArCoAlbNd7klOk/edit?gid=211276479')}
                </div>
              </>
            )}

            {activeTab === 'shopee' && (
              <>
                {/* KHỐI 1: NATIVE SHOPEE DIRECT COOKIE ENGINE (APISHOPEE) */}
                <div className="col-span-2 p-5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/30 border-2 border-emerald-400/70 dark:border-emerald-700/60 space-y-4 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-black text-sm sm:text-base text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
                        <span>🍪 Kết Nối Trực Tiếp Cookie Sộp Pe Affiliate (Native APISHOPEE Engine)</span>
                      </h4>
                      <p className="text-xs text-emerald-800/90 dark:text-emerald-300/80 mt-1 leading-relaxed">
                        Chỉ cần điền <b>Cookie Sộp Pe Affiliate</b> (dạng file JSON xuất từ Cookie-Editor / J2Team hoặc chuỗi <code className="font-mono bg-emerald-100 dark:bg-emerald-900/60 px-1 py-0.5 rounded">SPC_ST=...; SPC_U=...</code>). Hệ thống tự động tạo link rút gọn <code className="font-mono bg-emerald-100 dark:bg-emerald-900/60 px-1 py-0.5 rounded">s.shopee.vn</code> và kéo báo cáo đơn hàng trực tiếp từ <code className="font-mono bg-emerald-100 dark:bg-emerald-900/60 px-1 py-0.5 rounded">affiliate.shopee.vn/api/v3</code> mà <b>KHÔNG cần gọi qua API Camlink trung gian</b>!
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-extrabold text-[11px] shrink-0">
                      ⚡ TRỰC TIẾP 100% · KHÔNG QUA TRUNG GIAN
                    </span>
                  </div>

                  <div>
                    {renderToggle('shopee_direct_cookie_enabled', 'Ưu tiên dùng Cookie Sộp Pe trực tiếp cho Tạo Link & Đối Soát Đơn Hàng')}
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                        📥 Dán Cookie Sộp Pe Affiliate (Hỗ trợ cả JSON Cookie-Editor hoặc chuỗi Header phẳng):
                      </label>
                      <label className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer hover:bg-emerald-100/60 transition">
                        📂 Chọn File Cookie (.json / .txt)
                        <input
                          type="file"
                          accept=".json,.txt,application/json,text/plain"
                          onChange={handleShopeeCookieFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <textarea
                      rows={4}
                      value={shopeeCookieInput}
                      onChange={(e) => setShopeeCookieInput(e.target.value)}
                      placeholder='Dán mảng JSON [{"domain":".shopee.vn","name":"SPC_ST","value":"..."}] xuất từ Cookie-Editor HOẶC chuỗi SPC_ST=...; SPC_U=...; vào đây...'
                      className="input font-mono text-xs w-full"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={savingShopeeCookie}
                      onClick={() => handleSaveShopeeCookie(false)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                    >
                      <span>{savingShopeeCookie ? 'Đang xác thực với Shopee...' : '💾 Lưu & Xác Thực Cookie Sộp Pe'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={checkingShopeeCookie}
                      onClick={handleCheckShopeeCookieHealth}
                      className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs disabled:opacity-50 cursor-pointer"
                    >
                      {checkingShopeeCookie ? 'Đang kiểm tra...' : '🩺 Kiểm Tra Sức Khỏe Cookie'}
                    </button>

                    <button
                      type="button"
                      disabled={syncingShopeeDirect}
                      onClick={handleSyncShopeeDirectOrders}
                      className="px-3.5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-xs shadow-sm disabled:opacity-50 cursor-pointer"
                    >
                      {syncingShopeeDirect ? 'Đang kéo đơn...' : '⚡ Kéo Đơn Sộp Pe Trực Tiếp Ngay'}
                    </button>
                  </div>

                  {shopeeCookieFeedback && (
                    <div
                      className={`p-3 rounded-xl text-xs font-bold space-y-2 ${
                        shopeeCookieFeedback.success
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-200'
                          : 'bg-rose-100 text-rose-900 border border-rose-300 dark:bg-rose-900/40 dark:text-rose-200'
                      }`}
                    >
                      <div>{shopeeCookieFeedback.message}</div>
                      {shopeeCookieFeedback.canForceSave && (
                        <button
                          type="button"
                          onClick={() => handleSaveShopeeCookie(true)}
                          className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-[11px] font-extrabold hover:bg-rose-800 cursor-pointer"
                        >
                          ⚠️ Vẫn bắt buộc lưu Cookie này (Bỏ qua bước kiểm tra mạng)
                        </button>
                      )}
                    </div>
                  )}

                  {shopeeCookieHealth && (
                    <div className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800/60 text-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-500">Trạng thái phiên:</span>{' '}
                        <strong className={shopeeCookieHealth.ok ? 'text-emerald-600' : 'text-rose-600'}>
                          {shopeeCookieHealth.status || (shopeeCookieHealth.ok ? 'ACTIVE' : 'ERROR')}
                        </strong>
                      </div>
                      {shopeeCookieHealth.affiliateId && (
                        <div>
                          <span className="text-slate-500">Affiliate ID:</span>{' '}
                          <strong className="font-mono text-slate-900 dark:text-white">{shopeeCookieHealth.affiliateId}</strong>
                          {shopeeCookieHealth.affiliateName ? ` (${shopeeCookieHealth.affiliateName})` : ''}
                        </div>
                      )}
                      <div>
                        <span className="text-slate-500">Tự động kéo đơn gần nhất:</span>{' '}
                        <strong className="text-emerald-700 dark:text-emerald-300">
                          {shopeeCookieHealth.lastSuccessAt
                            ? new Date(shopeeCookieHealth.lastSuccessAt).toLocaleString('vi-VN')
                            : 'Đang chờ cron (10 phút/lần)'}
                        </strong>
                      </div>
                      {typeof shopeeCookieHealth.recentOrdersCount === 'number' && (
                        <div>
                          <span className="text-slate-500">Đơn trên sàn (7 ngày):</span>{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {shopeeCookieHealth.recentOrdersCount} đơn
                          </strong>
                        </div>
                      )}
                      {shopeeCookieHealth.testShortLink && (
                        <div className="sm:col-span-2">
                          <span className="text-slate-500">Link rút gọn test:</span>{' '}
                          <a
                            href={shopeeCookieHealth.testShortLink}
                            target="_blank"
                            rel="noreferrer"
                            className="font-mono text-emerald-600 underline"
                          >
                            {shopeeCookieHealth.testShortLink}
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* KHỐI 2: CƠ CHẾ DỰ PHÒNG TỰ ĐỘNG KHI COOKIE DIE */}
                <div className="col-span-2 p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-1.5">
                  <h4 className="font-bold text-xs text-amber-900 dark:text-amber-300">
                    🛡️ Phương Pháp Dự Phòng Tự Động & Cảnh Báo Telegram Bot
                  </h4>
                  <p className="text-xs text-amber-800/90 dark:text-amber-300/80 leading-relaxed">
                    Hệ thống đã loại bỏ hoàn toàn API trung gian bên ngoài. Nếu Cookie Sộp Pe bị hết hạn (die), CashZone tự động: (1) Gửi thông báo khẩn về <b>Telegram Bot Admin</b>, và (2) Chuyển tức thì sang <b>Link dự phòng an_redir + Đồng bộ đơn AddLiveTag</b> để khách mua hàng không bị gián đoạn.
                  </p>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {renderToggle('enable_shopee', 'Kích hoạt Hoàn tiền Sộp Pe')}
                </div>
                {renderInput('shopee_app_id', 'Sộp Pe App ID', 'VD: 12345')}
                {renderInput('shopee_affiliate_id', 'Sộp Pe Affiliate ID', 'VD: 17300000000')}
                {renderInput('default_commission_rate', 'Tỷ lệ chia sẻ HH mặc định', '0.7')}
                <div className="col-span-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-2">Redirect Mode</label>
                  <select
                    className="input font-mono text-sm"
                    name="redirect_mode"
                    value={settings.redirect_mode || 'shopee_an_redir'}
                    onChange={handleInputChange}
                  >
                    <option value="shopee_an_redir">shopee_an_redir</option>
                    <option value="wrapper">wrapper</option>
                    <option value="direct">direct</option>
                  </select>
                </div>
                {renderInput('sub_id_format', 'Cấu trúc SubID', 'user_{id}')}
                {renderToggle('auto_approve_claims', 'Tự động duyệt Đơn')}
              </>
            )}

            {activeTab === 'tiktok' && (
              <>
                <div className="col-span-2">
                  {renderToggle('enable_tiktok', 'Kích hoạt Hoàn tiền Tóp Tóp Sốp')}
                  {renderToggle('riohub_enabled', 'Ưu tiên kết nối Tóp Tóp Affiliate qua RioHub Developer API (Khuyên dùng)')}
                  {renderToggle('accesstrade_auto_sync_enabled', 'Tự động đồng bộ đơn hàng AccessTrade (Cron 15 phút)')}
                </div>

                <div className="col-span-2">
                  <div className="p-4 rounded-xl bg-pink-50 dark:bg-pink-950/40 border border-pink-200 dark:border-pink-900/60 mb-3">
                    <div className="flex items-center gap-2 font-bold text-pink-700 dark:text-pink-300 text-sm mb-1">
                      <Icon name="zap" size={18} />
                      Cấu Hình RioHub Developer API (Tóp Tóp Sốp Official API)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
                      Dán link Webhook Postback này vào trang <b>RioHub ➔ Tóp Tóp Sốp ➔ Developer API ➔ Postback URL</b> để nhận đơn hoàn tiền tức thì sau 3s:
                    </p>
                    <code className="block p-2.5 rounded-lg bg-white dark:bg-slate-900 font-mono text-xs text-pink-600 dark:text-pink-400 border border-pink-200 dark:border-pink-800/60 select-all mb-2">
                      https://cashzone.vn/api/public/riohub-postback
                    </code>
                  </div>
                </div>

                {renderSelect(
                  'tiktok_provider_primary',
                  'Kênh Ưu Tiên Tạo Link Tóp Tóp Sốp',
                  [
                    { value: 'auto', label: '⚡ Tự động (Ưu tiên RioHub API -> Fallback sang AccessTrade)' },
                    { value: 'riohub', label: '🔥 RioHub Developer API (Bắt buộc dùng RioHub)' },
                    { value: 'accesstrade', label: '🛡️ AccessTrade DeepLink (Bắt buộc dùng AccessTrade)' },
                  ],
                  'Chọn đối tác chịu trách nhiệm tạo link và đối soát đơn Tóp Tóp Sốp'
                )}

                {renderInput('tiktok_cashback_share_ratio', 'Tỷ Lệ Chia Hoa Hồng Tóp Tóp Sốp Cho Thành Viên', '0.70', 'text', 'Nhập tỷ lệ từ 0.1 đến 1.0 (ví dụ: 0.70 = hoàn lại 70% hoa hồng cho thành viên, 30% giữ lại hệ thống)')}
                {renderInput('riohub_api_key', 'RioHub API Key (Token)', 'rhk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'password', 'Lấy tại trang riohub.vn/tiktok-shop-developer')}
                {renderInput('riohub_signing_secret', 'RioHub Webhook Signing Secret', 'whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'password', 'Secret dùng để xác minh chữ ký HMAC Webhook Postback từ RioHub (bắt buộc)')}
                {renderInput('riohub_creator_username', 'Tóp Tóp Creator Username (RioHub)', 'Nhập Username Tóp Tóp Creator đã kết nối trên RioHub (ví dụ: baongoc.embe)...', 'text', 'Nhập đúng username Creator Tóp Tóp đã liên kết trên tài khoản RioHub của bạn')}

                <div className="col-span-2 mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="p-4 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 mb-2">
                    <div className="flex items-center gap-2 font-bold text-orange-700 dark:text-orange-300 text-sm mb-1">
                      <Icon name="zap" size={18} />
                      Cấu Hình AccessTrade Tóp Tóp Partner Backup
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-2">
                      Copy link bên dưới và dán vào mục <b>Webhook / Postback URL</b> trên trang Publisher AccessTrade:
                    </p>
                    <code className="block p-2.5 rounded-lg bg-white dark:bg-slate-900 font-mono text-xs text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60 select-all">
                      https://cashzone.vn/api/public/accesstrade-postback?order_id=&#123;order_id&#125;&sub_id=&#123;utm_source&#125;&status=&#123;order_status&#125;&commission=&#123;pub_commission&#125;
                    </code>
                  </div>
                </div>

                {renderInput('accesstrade_access_key', 'AccessTrade AccessKey (Token API)', 'Nhập AccessKey từ Publisher AccessTrade...', 'password', 'Lấy tại mục API Key trong Dashboard AccessTrade')}
                {renderInput('accesstrade_secret_key', 'AccessTrade SecretKey (Bảo mật Postback)', 'Nhập SecretKey nếu có...', 'password')}
              </>
            )}

            {activeTab === 'mlm' && (
              <>
                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-2 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  🎁 Thưởng Chương Trình Mời Bạn Kiếm Tiền (Referral)
                </div>
                {renderInput('growth_f1_referrer_bonus', 'Thưởng Người Mời khi Bạn Mới có Đơn đầu (VNĐ)', '5000')}
                {renderInput('growth_f1_newuser_bonus', 'Thưởng Bạn Mới khi mua Đơn đầu tiên (VNĐ)', '5000')}
                {renderInput('growth_reg_referrer_bonus', 'Thưởng Người Mời ngay khi Đăng ký (VNĐ)', '1000')}
                {renderInput('growth_reg_newuser_bonus', 'Thưởng Bạn Mới ngay khi Đăng ký (VNĐ)', '1000')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  🌟 Gói Thưởng Mốc Giới Thiệu Bạn Bè (Mặc định: 5 Người = 50.000đ) &amp; Đồng Bộ Thông Báo
                </div>
                {renderInput('referral_campaign_hook_amount', 'Tổng gói thưởng mốc giới thiệu (VNĐ - SEO hiển thị ngoài web)', '50000', 'number', 'Mặc định 50000 (Hiển thị +50K để thu hút người dùng)')}
                {renderInput('referral_campaign_target_friends', 'Số bạn bè hợp lệ cần đạt (Người)', '5', 'number', 'Mặc định 5 người (tương đương 10.000đ/người × 5 bạn = 50.000đ)')}
                {renderInput('referral_campaign_title', 'Tiêu đề nhiệm vụ giới thiệu bạn bè', 'Đại Sứ Lan Toả (Mời Bạn Bè Nhận 50K)')}
                {renderInput('referral_campaign_rule_text', 'Mô tả thể lệ chi tiết (Hiển thị ở Nhiệm vụ & Giới thiệu)', 'Giới thiệu thành công 5 người bạn đăng ký mới và có phát sinh đơn hàng hợp lệ qua link giới thiệu của bạn (Tương đương 10.000đ/người × 5 người = 50.000đ, cần Admin đối soát & duyệt tay).')}
                {renderInput('referral_notif_pending_title', 'Tiêu đề Thông báo Chuông khi chờ Admin duyệt', '⏳ Đang đối soát thưởng Mời Bạn Bè (+{reward})')}
                {renderInput('referral_notif_pending_body', 'Nội dung Thông báo Chuông khi chờ Admin duyệt', 'Bạn đã đạt mốc giới thiệu {target} người bạn! Hệ thống đã chuyển yêu cầu nhận thưởng +{reward} sang bộ phận Admin để kiểm tra đơn hàng hợp lệ của bạn bè.')}
                {renderInput('referral_notif_approved_title', 'Tiêu đề Thông báo Chuông khi Admin Duyệt', '🎉 Đã duyệt thưởng Giới Thiệu Bạn Bè +{reward}!')}
                {renderInput('referral_notif_approved_body', 'Nội dung Thông báo Chuông khi Admin Duyệt', 'Chúc mừng! Admin đã đối soát thành công mốc giới thiệu {target} bạn bè hợp lệ và cộng +{reward} vào số dư Ví Khả Dụng của bạn.')}
                {renderInput('referral_notif_rejected_title', 'Tiêu đề Thông báo Chuông khi Từ chối/Chưa đủ ĐK', '⚠️ Kết quả đối soát nhiệm vụ Giới Thiệu Bạn Bè')}
                {renderInput('referral_notif_rejected_body', 'Nội dung Thông báo Chuông khi Từ chối/Chưa đủ ĐK', 'Yêu cầu nhận thưởng mốc {target} bạn bè (+{reward}) chưa đủ điều kiện duyệt. Tiến độ đã được mở lại để bạn tiếp tục mời thêm bạn bè!')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  📈 Chia sẻ Hoa Hồng Giới Thiệu (MLM)
                </div>
                {renderInput('f1_rate', 'Hoa hồng F1 (%)', '0.1 (Tương đương 10%)')}
                {renderInput('f2_rate', 'Hoa hồng F2 (%)', '0.05 (Tương đương 5%)')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  🎯 Thưởng Nhiệm Vụ & Điểm Danh (Check-in)
                </div>
                {renderInput('checkin_reward_normal', 'Thưởng Check-in Hằng ngày (VNĐ)', '50')}
                {renderInput('checkin_reward_day7', 'Thưởng Check-in Ngày 7 (VNĐ)', '1000')}
                {renderInput('mission_reward_telegram', 'Thưởng kết nối Telegram (VNĐ)', '1500')}
                {renderInput('mission_reward_first_order', 'Thưởng đơn đầu tiên (VNĐ)', '10000')}

                <div className="col-span-2 font-bold text-slate-800 dark:text-white pt-4 pb-1 border-b border-slate-200 dark:border-slate-700 text-sm">
                  💸 Hạn Mức Rút Tiền & Thời Gian Hold
                </div>
                {renderInput('min_withdraw', 'Min rút Chuyển thông thường (VNĐ)', '20000')}
                {renderInput('auto_payout_min', 'Min rút Chuyển nhanh 24/7 tự động (VNĐ)', '50000')}
                {renderInput('auto_payout_fee', 'Phí rút Chuyển nhanh 24/7 tự động (VNĐ)', '4200')}
                {renderInput('max_withdraw_per_day', 'Hạn mức rút tối đa / ngày (VNĐ)', '50000000')}
                {renderInput('hold_days', 'Số ngày tạm giữ tiền hoàn (Hold days)', '7')}
              </>
            )}

            {activeTab === 'telegram' && (
              <>
                <div className="col-span-2 space-y-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="font-bold text-slate-800 dark:text-white text-sm">
                    🤖 Công Tắc Bật / Tắt Bảo Trì 3 Bot Chatbot (Telegram, Zalo, Messenger)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {renderToggle('telegram_bot_enabled', 'Bot Telegram (Mặc định ON)')}
                    {renderToggle('zalo_bot_enabled', 'Bot Zalo (Bảo trì / OFF)')}
                    {renderToggle('facebook_bot_enabled', 'Bot Messenger (Bảo trì / OFF)')}
                  </div>
                </div>

                <div className="col-span-2 space-y-3 pt-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="font-bold text-slate-800 dark:text-white text-sm">
                    🔒 Bộ 4 Công Tắc Bật / Tắt Bảo Mật OTP (Email & SMS Số Điện Thoại)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {renderToggle('email_verify_register_enabled', 'Xác minh Email khi Đăng Ký (Mặc định OFF - Đăng ký 5s)')}
                    {renderToggle('sms_verify_register_enabled', 'Xác minh SMS OTP SĐT khi Đăng Ký (Mặc định OFF - Phí 0đ)')}
                    {renderToggle('email_verify_withdraw_enabled', 'Xác minh OTP Email khi Rút Tiền (Mặc định ON - Bảo vệ ví)')}
                    {renderToggle('sms_verify_withdraw_enabled', 'Xác minh SMS OTP SĐT khi Rút Tiền (Mặc định OFF)')}
                  </div>
                </div>

                {renderInput('telegram_bot_token', 'Telegram Bot Token (BotFather)', '123456:ABC-DEF...', 'password')}
                {renderInput('telegram_chat_id', 'Chat ID Admin (Nhận thông báo)', '')}
                {renderInput('telegram_webhook_secret', 'Webhook Secret', 'Tối thiểu 16 kí tự', 'password')}
                <div className="col-span-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 block mb-2">Chế độ Bot</label>
                  <select
                    className="input font-mono text-sm"
                    name="telegram_mode"
                    value={settings.telegram_mode || 'webhook'}
                    onChange={handleInputChange}
                  >
                    <option value="webhook">Webhook (Recommended)</option>
                    <option value="polling">Polling</option>
                  </select>
                </div>
                <div className="col-span-2 mt-2 flex gap-2">
                  <button type="button" className="btn-secondary text-xs" onClick={onTestTelegram}>
                    Gửi Test Message
                  </button>
                </div>
              </>
            )}

            {activeTab === 'support' && (
              <>
                {renderInput('support_telegram', 'Link Telegram Hỗ trợ', 'https://t.me/...')}
                {renderInput('support_telegram_bot', 'Username Telegram Bot', 'vd: cashzone_bot')}
                {renderInput('support_zalo', 'Zalo / SĐT Hỗ trợ', '0987654321')}
                {renderInput('support_zalo_group', 'Nhóm Zalo', 'https://zalo.me/g/...')}
                {renderInput('support_facebook', 'Link Facebook Fanpage', 'https://facebook.com/...')}
                {renderInput('support_messenger', 'Link Messenger (m.me)', 'https://m.me/...')}
                {renderInput('support_phone', 'Hotline', '1900 xxxx')}
                {renderInput('support_email', 'Email Hỗ trợ', 'support@cashzone.vn')}
              </>
            )}

            {activeTab === 'bank' && (
              <>
                <div className="col-span-2">
                  <p className="text-sm text-slate-500 mb-4">Thông tin ngân hàng để nhận tiền chuyển khoản (nếu có)</p>
                </div>
                {renderInput('admin_bank_bin', 'Mã BIN Ngân hàng', 'vd: 970436 (Vietcombank)')}
                {renderInput('admin_bank_account', 'Số tài khoản', '123456789')}
                {renderInput('admin_bank_name', 'Tên Ngân hàng', 'Vietcombank')}
                {renderInput('admin_bank_holder', 'Chủ tài khoản', 'NGUYEN VAN A')}
                
                <div className="col-span-2 mt-6">
                  <h4 className="text-sm font-bold text-slate-800 dark:text-white mb-2 border-b border-slate-200 dark:border-slate-700 pb-2 flex items-center gap-2">
                    <Icon name="zap" size={16} className="text-emerald-500" /> Hạn mức Rút tiền & Cấu hình PayOS (Chi hộ tự động 24/7)
                  </h4>
                </div>
                <div className="col-span-2">
                  {renderToggle('auto_payout_enabled', 'Bật Tự động chi hộ (Auto Pay 100%)', 'Tự động duyệt và chuyển tiền qua PayOS ngay khi user tạo lệnh')}
                </div>
                {renderInput('min_withdraw', 'Min rút Chuyển thông thường (VNĐ)', '20000', 'number', 'Mức tối thiểu khi rút duyệt thường 24h (Miễn phí)')}
                {renderInput('auto_payout_min', 'Min rút Chuyển nhanh 24/7 tự động (VNĐ)', '50000', 'number', 'Mức tối thiểu khi chọn Chuyển nhanh 24/7 tự động về ví ngay')}
                {renderInput('auto_payout_fee', 'Phí dịch vụ Chuyển nhanh 24/7 (VNĐ)', '4200', 'number', 'Phí trừ trực tiếp khi rút tự động 24/7 qua PayOS (VD: 4200)')}
                {renderInput('auto_payout_limit', 'Hạn mức tối đa Auto Pay / lệnh (VNĐ)', 'vd: 500000', 'number', 'Các lệnh lớn hơn mức này sẽ vào danh sách chờ duyệt tay')}
                {renderInput('payout_memo_template', 'Nội dung CK mẫu', 'vd: CashZone CT {id}', 'text', 'Cú pháp nội dung CK. Sử dụng {id} để chèn mã rút tiền')}
                
                {renderInput('payos_client_id', 'PayOS Client ID', 'Client ID', 'password')}
                {renderInput('payos_api_key', 'PayOS API Key', 'API Key', 'password')}
                <div className="col-span-2">
                  {renderInput('payos_checksum_key', 'PayOS Checksum Key', 'Checksum Key', 'password')}
                </div>
              </>
            )}
          </div>
          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex justify-end">
            <button type="submit" className="btn-primary py-2.5 px-6 text-sm font-black shadow-md flex items-center gap-2">
              <Icon name="check" size={16} />
              Lưu cài đặt hệ thống
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
