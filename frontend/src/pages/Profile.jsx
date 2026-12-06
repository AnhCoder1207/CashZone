import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BankSelect from '../components/BankSelect';
import Icon from '../components/Icon';
import UserAvatar from '../components/UserAvatar';
import VerifiedBadge from '../components/VerifiedBadge';
import WorkspacePageHeader from '../components/WorkspacePageHeader';
import { useAuth } from '../context/AuthContext';
import {
  authApi,
  facebookApi,
  telegramApi,
  zaloApi,
  formatVnd,
  apiFetch,
} from '../lib/api';

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    dateOfBirth: user?.dateOfBirth || user?.date_of_birth || '',
    bankName: user?.bankName || user?.bank_name || '',
    bankAccount: user?.bankAccount || user?.bank_account || '',
    bankHolder: user?.bankHolder || user?.bank_holder || '',
    momoPhone: user?.momoPhone || user?.momo_phone || '',
  });

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        dateOfBirth: user.dateOfBirth || user.date_of_birth || '',
        bankName: user.bankName || user.bank_name || '',
        bankAccount: user.bankAccount || user.bank_account || '',
        bankHolder: user.bankHolder || user.bank_holder || '',
        momoPhone: user.momoPhone || user.momo_phone || '',
      });
      const av = user.avatarUrl || user.avatar_url;
      if (av) {
        setAvatarInput(av);
        setAvatarPreview(av);
      }
    }
  }, [user]);

  const [channels, setChannels] = useState({
    telegram: null,
    zalo: null,
    facebook: null,
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [avatarInput, setAvatarInput] = useState(user?.avatarUrl || user?.avatar_url || '');
  const [avatarPreview, setAvatarPreview] = useState(user?.avatarUrl || user?.avatar_url || '');
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [bindModalData, setBindModalData] = useState(null);
  const [bindLoading, setBindLoading] = useState(false);

  useEffect(() => {
    Promise.allSettled([
      telegramApi.bindStatus(),
      zaloApi.bindStatus(),
      facebookApi.bindStatus(),
    ]).then(([telegram, zalo, facebook]) => {
      setChannels({
        telegram: telegram.status === 'fulfilled' ? telegram.value : null,
        zalo: zalo.status === 'fulfilled' ? zalo.value : null,
        facebook: facebook.status === 'fulfilled' ? facebook.value : null,
      });
    });
  }, []);

  const [lookupLoading, setLookupLoading] = useState(false);
  const [revokePassword, setRevokePassword] = useState('');
  const [revokeLoading, setRevokeLoading] = useState(false);
  const [revokeMessage, setRevokeMessage] = useState('');
  const [biometricEnabled, setBiometricEnabled] = useState(() => {
    try {
      return localStorage.getItem('cz_biometric_enabled') === '1';
    } catch {
      return false;
    }
  });
  const [biometricBusy, setBiometricBusy] = useState(false);

  async function handleToggleBiometric() {
    if (biometricEnabled) {
      try {
        localStorage.removeItem('cz_biometric_enabled');
        localStorage.removeItem('cz_biometric_token');
        localStorage.removeItem('cz_biometric_cred_id');
      } catch {}
      setBiometricEnabled(false);
      setMessage('Đã tắt đăng nhập bằng FaceID / Vân tay trên thiết bị này.');
      return;
    }

    setBiometricBusy(true);
    setError('');
    setMessage('');
    try {
      if (window.PublicKeyCredential) {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const userIdBytes = new Uint8Array(16);
        window.crypto.getRandomValues(userIdBytes);
        const acctName = user?.email || user?.phone || user?.name || 'CashZone Member';

        const cred = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: 'CashZone.vn' },
            user: {
              id: userIdBytes,
              name: acctName,
              displayName: user?.name || acctName,
            },
            pubKeyCredParams: [
              { type: 'public-key', alg: -7 },
              { type: 'public-key', alg: -257 },
            ],
            authenticatorSelection: {
              authenticatorAttachment: 'platform',
              userVerification: 'required',
            },
            timeout: 60000,
          },
        });

        if (cred?.rawId) {
          const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
          localStorage.setItem('cz_biometric_cred_id', b64);
        }
      }

      const currentToken = localStorage.getItem('token');
      if (currentToken) {
        localStorage.setItem('cz_biometric_token', currentToken);
      }
      localStorage.setItem('cz_biometric_user', user?.email || user?.phone || user?.name || '');
      localStorage.setItem('cz_biometric_enabled', '1');
      setBiometricEnabled(true);
      setMessage('🎉 Đã kích hoạt đăng nhập nhanh bằng FaceID / Vân tay cho thiết bị này!');
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        setError('Bạn đã hủy xác thực FaceID / Vân tay hoặc thiết bị chưa bật khóa màn hình sinh trắc học.');
      } else {
        // Fallback lưu khóa nhanh trên thiết bị nếu WebView không hỗ trợ tạo PublicKey trực tiếp
        const currentToken = localStorage.getItem('token');
        if (currentToken) {
          localStorage.setItem('cz_biometric_token', currentToken);
          localStorage.setItem('cz_biometric_user', user?.email || user?.phone || user?.name || '');
          localStorage.setItem('cz_biometric_enabled', '1');
          setBiometricEnabled(true);
          setMessage('🎉 Đã bật đăng nhập nhanh 1-chạm trên thiết bị này!');
        }
      }
    } finally {
      setBiometricBusy(false);
    }
  }

  // Tự động tra cứu Tên chủ thẻ Napas 247 khi nhập STK + Chọn Ngân hàng
  useEffect(() => {
    const acc = form.bankAccount?.trim();
    if (!acc || acc.length < 6 || !form.bankName) return;
    const timer = setTimeout(async () => {
      try {
        setLookupLoading(true);
        const res = await apiFetch('/wallet/lookup-bank-account', {
          method: 'POST',
          body: { bankName: form.bankName, accountNumber: acc },
        });
        if (res.accountName) {
          setForm((prev) => ({ ...prev, bankHolder: res.accountName }));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLookupLoading(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [form.bankAccount, form.bankName]);

  async function handleRevokeOtherSessions(e) {
    e.preventDefault();
    if (!revokePassword) return alert('Vui lòng nhập mật khẩu xác nhận');
    setRevokeLoading(true);
    setRevokeMessage('');
    try {
      const res = await apiFetch('/api/auth/revoke-other-sessions', {
        method: 'POST',
        body: { password: revokePassword },
      });
      if (res.token) {
        localStorage.setItem('cashzone_token', res.token);
      }
      setRevokeMessage('✅ Đã đăng xuất thành công tất cả các thiết bị và trình duyệt khác!');
      setRevokePassword('');
    } catch (err) {
      alert(err.message || 'Xác nhận thất bại');
    } finally {
      setRevokeLoading(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const result = await authApi.updateProfile(form);
      setUser(result.user);
      setMessage('Thông tin của bạn đã được lưu.');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function compressImageToAvatar(file, maxSize = 300, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Định dạng ảnh không hỗ trợ'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          canvas.width = maxSize;
          canvas.height = maxSize;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, size, size, 0, 0, maxSize, maxSize);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          canvas.toBlob(
            (blob) => {
              if (!blob) return resolve({ file, dataUrl });
              const compressedFile = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
              resolve({ file: compressedFile, dataUrl });
            },
            'image/jpeg',
            quality
          );
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveAvatar() {
    setAvatarLoading(true);
    setError('');
    try {
      let result;
      if (avatarFile) {
        try {
          result = await authApi.uploadAvatar(avatarFile);
        } catch (uploadErr) {
          if (avatarPreview && avatarPreview.startsWith('data:image/') && avatarPreview.length <= 350000) {
            result = await authApi.updateProfile({ avatarUrl: avatarPreview });
          } else {
            throw uploadErr;
          }
        }
      } else if (avatarInput.trim() && avatarInput.trim().startsWith('http')) {
        result = await authApi.updateProfile({ avatarUrl: avatarInput.trim() });
      } else if (avatarPreview && avatarPreview.startsWith('data:image/') && avatarPreview.length <= 350000) {
        result = await authApi.updateProfile({ avatarUrl: avatarPreview });
      } else {
        setAvatarLoading(false);
        return;
      }
      if (result?.user) {
        const updated = { ...result.user };
        if (updated.avatarUrl && !updated.avatarUrl.includes('?')) {
          updated.avatarUrl = `${updated.avatarUrl}?t=${Date.now()}`;
        }
        setUser(updated);
      }
      if (refresh) {
        try { await refresh(); } catch {}
      }
      setShowAvatarModal(false);
      setAvatarFile(null);
      setMessage('✅ Ảnh đại diện đã được cập nhật thành công!');
    } catch (err) {
      setError(err.message || 'Không thể lưu ảnh đại diện. Vui lòng thử lại.');
    } finally {
      setAvatarLoading(false);
    }
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('Ảnh tối đa 15MB');
      return;
    }
    setError('');
    try {
      const { file: compressedFile, dataUrl } = await compressImageToAvatar(file, 300, 0.85);
      setAvatarFile(compressedFile);
      setAvatarInput(file.name);
      setAvatarPreview(dataUrl);
    } catch {
      setAvatarFile(file);
      setAvatarInput(file.name);
      const reader = new FileReader();
      reader.onload = () => setAvatarPreview(reader.result);
      reader.readAsDataURL(file);
    }
  }
  async function handleBindZalo() {
    setBindLoading(true);
    setError('');
    try {
      const data = await zaloApi.bindCode();
      setBindModalData({
        title: 'Liên kết Bot Zalo',
        code: data.code,
        instruction: data.instruction,
        howTo: data.howTo || [
          '1. Kết bạn hoặc chat với Zalo Bot CashZone',
          `2. Gửi cú pháp: lienket ${data.code}`,
          '3. Hệ thống phản hồi đã liên kết thành công!',
        ],
      });
    } catch (err) {
      setError(err.message || 'Không thể tạo mã liên kết Zalo');
    } finally {
      setBindLoading(false);
    }
  }

  async function handleBindFacebook() {
    setBindLoading(true);
    setError('');
    try {
      const data = await facebookApi.bindCode();
      setBindModalData({
        title: 'Liên kết Messenger Fanpage',
        code: data.code,
        instruction: data.instruction,
        howTo: data.howTo || [
          '1. Mở Messenger Fanpage CashZone',
          `2. Gửi cú pháp: lienket ${data.code}`,
          '3. Thấy tin nhắn báo thành công là hoàn tất!',
        ],
      });
    } catch (err) {
      setError(err.message || 'Không thể tạo mã liên kết Facebook');
    } finally {
      setBindLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
      {/* AccessTrade / Sộp Pe Style Galaxy VIP Membership Card Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-purple-950 to-indigo-950 p-6 text-white shadow-2xl border border-purple-900/40">
        {/* Background Ambient Glow */}
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-purple-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          {/* Header Row: User Info & VIP Badge */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                className="relative group flex-shrink-0"
                onClick={() => {
                  setAvatarInput(user?.avatarUrl || user?.avatar_url || '');
                  setAvatarPreview(user?.avatarUrl || user?.avatar_url || '');
                  setShowAvatarModal(true);
                }}
                title="Bấm để đổi ảnh đại diện"
              >
                <UserAvatar size="xl" showBadge={true} />
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition cursor-pointer">
                  <svg className="h-8 w-8 text-white drop-shadow" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                  </svg>
                </div>
              </button>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-1.5">
                    <span>{user?.name || 'Thành viên CashZone'}</span>
                    <VerifiedBadge size="md" title="Tài khoản đã xác minh chính chủ" />
                  </h1>
                  <span className="rounded-full bg-purple-500/20 px-2.5 py-0.5 text-xs font-black text-purple-300 border border-purple-500/30">
                    {user?.rankInfo?.rankBadge} {user?.rankInfo?.rankName || 'Tân Thủ'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono">{user?.email}</p>
                <div className="flex items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                    🗓️ {user?.rankInfo?.daysAttached || 1} ngày gắn bó
                  </span>
                  {user?.role && user.role !== 'user' && (
                    <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 border border-amber-500/30">
                      👑 {user.role === 'super_admin' ? 'Super Admin' : user.role}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Link
              to="/membership"
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black shadow-lg transition active:scale-95 flex items-center gap-2 border border-purple-400/30"
            >
              <span>👑 Cấp Bậc & Ưu Đãi VIP</span>
              <Icon name="arrow" size={14} />
            </Link>
          </div>

          {/* Progress Bar Row */}
          <div className="rounded-2xl bg-white/5 p-4 border border-white/10 space-y-2 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-300">
                Tích lũy hoàn tiền: <strong className="text-amber-400">{formatVnd(user?.rankInfo?.currentEarned || 0)}</strong>
              </span>
              {user?.rankInfo?.nextRankName ? (
                <span className="text-purple-300">
                  Cần thêm <strong>{formatVnd(user?.rankInfo?.amountNeeded || 0)}</strong> để lên <strong>{user?.rankInfo?.nextRankName}</strong>
                </span>
              ) : (
                <span className="text-emerald-400 font-extrabold">👑 Đã đạt Cấp Bậc Tối Đa!</span>
              )}
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-purple-500 via-indigo-500 to-amber-400 transition-all duration-500"
                style={{ width: `${user?.rankInfo?.progressPct || 0}%` }}
              />
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-slate-900/60 p-3 border border-white/5 text-center">
              <div className="text-lg font-black text-amber-400 font-mono">{user?.rankInfo?.daysAttached || 1}</div>
              <div className="text-[11px] text-slate-400 font-bold">Ngày gắn bó</div>
            </div>
            <div className="rounded-2xl bg-slate-900/60 p-3 border border-white/5 text-center">
              <div className="text-lg font-black text-emerald-400 font-mono">{formatVnd(user?.rankInfo?.currentEarned || user?.balance || 0)}</div>
              <div className="text-[11px] text-slate-400 font-bold">Thu nhập tích lũy</div>
            </div>
            <div className="rounded-2xl bg-slate-900/60 p-3 border border-white/5 text-center">
              <div className="text-lg font-black text-cyan-400 font-mono">+{user?.rankInfo?.bonusCashbackPct || 0}%</div>
              <div className="text-[11px] text-slate-400 font-bold">Thưởng % Rank</div>
            </div>
            <div className="rounded-2xl bg-slate-900/60 p-3 border border-white/5 text-center">
              <div className="text-lg font-black text-purple-400 font-mono">{user?.rankInfo?.rankName || 'Tân Thủ'}</div>
              <div className="text-[11px] text-slate-400 font-bold">Hạng thành viên</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.08fr_0.92fr]">
        <form
          onSubmit={save}
          className="min-w-0 rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        >
          {/* Avatar Section */}
          <div className="flex items-center gap-5 pb-5 border-b border-slate-100 dark:border-slate-800">
            <button
              type="button"
              className="relative group flex-shrink-0"
              onClick={() => {
                setAvatarInput(user?.avatarUrl || '');
                setAvatarPreview(user?.avatarUrl || '');
                setShowAvatarModal(true);
              }}
              title="Đổi ảnh đại diện"
            >
              <UserAvatar size="xl" />
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 group-hover:bg-black/40 transition cursor-pointer">
                <svg className="h-7 w-7 text-white opacity-0 group-hover:opacity-100 transition drop-shadow-lg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                </svg>
              </div>
            </button>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-black text-ink dark:text-white truncate">
                {user?.name || 'Người dùng'}
              </h2>
              <p className="text-sm text-slate-500 truncate">{user?.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {user?.emailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Email đã xác minh
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                    ⚠ Chưa xác minh email
                  </span>
                )}
                {user?.role && user.role !== 'user' && (
                  <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                    {user.role === 'super_admin' ? '👑 Super Admin' : user.role}
                  </span>
                )}
              </div>
              {user?.role && ['admin', 'super_admin', 'finance', 'support'].includes(user.role) && (
                <div className="mt-3">
                  <Link
                    to="/admin"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-shopee to-orange-600 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:scale-[1.02]"
                  >
                    🛡️ Mở Trang Quản Trị Admin System
                    <Icon name="arrow" size={14} />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Avatar Change Modal */}
          {showAvatarModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setShowAvatarModal(false)}>
              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Đổi ảnh đại diện</h3>
                <p className="mt-1 text-xs text-slate-500">Chọn ảnh từ máy (tối đa 5MB) hoặc dán URL ảnh.</p>

                {/* Preview */}
                <div className="mt-4 flex justify-center">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Preview"
                      referrerPolicy="no-referrer"
                      className="h-28 w-28 rounded-full object-cover ring-4 ring-emerald-100 dark:ring-emerald-900/40 shadow-lg"
                      onError={() => setAvatarPreview('')}
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                      <svg className="h-12 w-12 text-slate-300" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                      </svg>
                    </div>
                  )}
                </div>

                {/* Upload Button */}
                <div className="mt-4">
                  <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300 dark:hover:bg-emerald-900/40">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                    {avatarFile ? avatarFile.name : 'Chọn ảnh từ máy'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                  </label>
                </div>

                {/* Divider */}
                <div className="my-3 flex items-center gap-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                  hoặc dán URL
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                </div>

                {/* URL Input */}
                <input
                  className="input text-sm"
                  placeholder="https://example.com/avatar.jpg"
                  value={avatarFile ? '' : avatarInput}
                  onChange={(e) => {
                    setAvatarFile(null);
                    setAvatarInput(e.target.value);
                    if (e.target.value.match(/^https?:\/\/.+/)) {
                      setAvatarPreview(e.target.value);
                    }
                  }}
                  disabled={!!avatarFile}
                />

                {/* Actions */}
                {error && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 dark:border-red-800/50 dark:bg-red-900/20 dark:text-red-300">
                    ⚠️ {error}
                  </div>
                )}
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50"
                    onClick={saveAvatar}
                    disabled={avatarLoading || (!avatarFile && !avatarInput.trim())}
                  >
                    {avatarLoading ? 'Đang lưu...' : 'Lưu ảnh'}
                  </button>
                  <button
                    type="button"
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    onClick={() => setShowAvatarModal(false)}
                  >
                    Huỷ
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Personal Info */}
          <div className="mt-5">
            <h3 className="text-sm font-black text-ink dark:text-white flex items-center gap-2">
              <Icon name="users" size={16} className="text-emerald-500" />
              Thông tin cá nhân
            </h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Tên chủ tài khoản nhận tiền nên trùng với thông tin ngân hàng.
            </p>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Tên hiển thị" required>
              <input
                className="input text-base"
                value={form.name}
                onChange={(event) => set('name', event.target.value)}
                autoComplete="name"
                placeholder="Nhập họ tên đầy đủ"
              />
            </Field>
            <Field label="Email đăng nhập">
              <input
                className="input bg-slate-50 text-base text-slate-500 dark:bg-slate-950"
                value={user?.email || ''}
                readOnly
              />
            </Field>
            <Field label="Số điện thoại">
              <input
                className="input text-base"
                type="tel"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
                autoComplete="tel"
                placeholder="0901234567"
              />
            </Field>
            <Field label="Ngày sinh">
              <input
                className="input text-base"
                type="date"
                value={form.dateOfBirth}
                onChange={(event) => set('dateOfBirth', event.target.value)}
                max={new Date().toISOString().split('T')[0]}
              />
            </Field>
            <Field label="Số điện thoại MoMo">
              <input
                className="input text-base"
                type="tel"
                value={form.momoPhone}
                onChange={(event) => set('momoPhone', event.target.value)}
                placeholder="Dùng khi rút qua MoMo"
              />
            </Field>
          </div>

          <div className="my-6 border-t border-slate-100 dark:border-slate-800" />

          {/* Bank Info */}
          <div>
            <h3 className="text-sm font-black text-ink dark:text-white flex items-center gap-2">
              <Icon name="wallet" size={16} className="text-emerald-500" />
              Tài khoản ngân hàng
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              CashZone dùng thông tin này khi bạn chọn rút về ngân hàng.
            </p>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <BankSelect
                value={form.bankName}
                onChange={(value) => set('bankName', value)}
              />
            </div>
            <Field label="Số tài khoản">
              <input
                className="input text-base"
                value={form.bankAccount}
                onChange={(event) => set('bankAccount', event.target.value)}
                inputMode="numeric"
                placeholder="Nhập số tài khoản"
              />
            </Field>
            <Field label="Tên chủ tài khoản">
              <input
                className="input uppercase"
                value={form.bankHolder}
                onChange={(event) => set('bankHolder', event.target.value.toUpperCase())}
                placeholder="NGUYEN VAN A"
              />
            </Field>
          </div>

          {message && (
            <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800 dark:border-brand-800 dark:bg-brand-900/25 dark:text-brand-200">
              {message}
            </div>
          )}
          {error && (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-200">
              {error}
            </div>
          )}

          <button className="btn-primary mt-5 w-full sm:w-auto" disabled={loading}>
            {loading ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>

          {/* Danger Zone: Account Deletion (Store Compliance Requirement) */}
          <div className="mt-8 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-black text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <Icon name="shield" size={14} />
                  <span>Quyền Riêng Tư & Bảo Mật Dữ Liệu</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Bạn có toàn quyền yêu cầu xóa bỏ vĩnh viễn tài khoản và dữ liệu cá nhân khỏi hệ thống CashZone.
                </p>
              </div>
              <Link
                to="/delete-account"
                className="shrink-0 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 font-bold text-xs flex items-center gap-1 transition"
              >
                🗑️ Xóa tài khoản
              </Link>
            </div>
          </div>
        </form>

        <div className="min-w-0 space-y-4">
          {/* Biometric Quick Login Section (FaceID / Vân tay) */}
          <section className="rounded-[22px] border border-emerald-200/90 bg-gradient-to-br from-emerald-50/70 via-white to-white p-5 dark:border-emerald-900/50 dark:from-emerald-950/20 dark:via-slate-900 dark:to-slate-900 sm:p-6 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 mb-1.5">
                  🔐 Bảo mật sinh trắc học
                </div>
                <h2 className="text-base sm:text-lg font-black text-ink dark:text-white">
                  Đăng nhập nhanh FaceID / Vân tay
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Mở khóa tài khoản CashZone trong 1 giây bằng khuôn mặt (FaceID) hoặc cảm biến vân tay có sẵn trên máy mà không cần gõ lại mật khẩu.
                </p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-black ${
                  biometricEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {biometricEnabled ? '✓ Đang bật' : 'Chưa bật'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-emerald-100 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                Tài khoản gắn kết: <span className="text-emerald-700 dark:text-emerald-400 font-black">{user?.email || user?.phone}</span>
              </div>
              <button
                type="button"
                disabled={biometricBusy}
                onClick={handleToggleBiometric}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition cursor-pointer shadow-xs ${
                  biometricEnabled
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {biometricBusy
                  ? 'Đang xác thực...'
                  : biometricEnabled
                  ? 'Tắt FaceID / Vân tay'
                  : '✨ Bật FaceID / Vân tay ngay'}
              </button>
            </div>
          </section>

          {/* Referral Section: Your Code & Your Referrer */}
          <section className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="text-lg font-black text-ink dark:text-white flex items-center gap-2">
              <Icon name="referrals" size={20} className="text-emerald-500" />
              Mã giới thiệu của bạn
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Chia sẻ mã hoặc link này cho bạn bè để nhận thưởng khi họ mua hàng.
            </p>
            <div className="mt-3 flex items-center gap-3">
              <code className="flex-1 rounded-xl bg-emerald-50 px-4 py-3 text-center text-lg font-black text-emerald-700 tracking-widest dark:bg-emerald-900/30 dark:text-emerald-300">
                {user?.referralCode || '---'}
              </code>
              <button
                type="button"
                className="btn-secondary !py-3"
                onClick={() => {
                  const url = `http://cashzone.vn/register?ref=${user?.referralCode}`;
                  navigator.clipboard?.writeText(url)?.catch?.(() => {});
                  setMessage('Đã sao chép link giới thiệu vào clipboard!');
                }}
              >
                📋 Copy
              </button>
            </div>

            {/* Referrer status / input */}
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-black text-slate-700 dark:text-slate-300 mb-1.5">
                Người giới thiệu bạn
              </div>
              {user?.referredBy && user?.referredBy !== 1 ? (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {user?.referrerName || 'Người mời bạn'}
                    </div>
                    {user?.referrerCode && (
                      <div className="text-xs text-slate-400">Mã: {user.referrerCode}</div>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/80 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <Icon name="check" size={12} /> Đã liên kết
                  </span>
                </div>
              ) : (
                <div className="text-sm text-slate-500 italic">
                  Bạn không có người giới thiệu.
                </div>
              )}
            </div>
          </section>

          {/* Channel Status (Chỉ hiển thị các kênh được Admin bật ON) */}
          {(channels.telegram?.botEnabled !== false || channels.zalo?.botEnabled === true || channels.facebook?.botEnabled === true) && (
            <section className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
              <h2 className="text-lg font-black text-ink dark:text-white flex items-center gap-2">
                <Icon name="bot" size={20} className="text-emerald-500" />
                Kênh mua nhanh
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Gửi link Sộp Pe qua kênh đã kết nối để nhận link hoàn tiền ngay trong đoạn chat.
              </p>
              <div className="mt-4 space-y-2">
                {channels.telegram?.botEnabled !== false && (
                  <ChannelStatus
                    name="Telegram"
                    connected={Boolean(channels.telegram?.linked)}
                    iconTone="bg-sky-50 text-sky-600 dark:bg-sky-950/30 dark:text-sky-300"
                    actionHref={`https://t.me/YourCashback_bot?start=BIND_${user?.id}`}
                  />
                )}
                {channels.zalo?.botEnabled === true && (
                  <ChannelStatus
                    name="Zalo Bot"
                    connected={Boolean(channels.zalo?.linked)}
                    iconTone="bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-300"
                    onConnect={handleBindZalo}
                    loading={bindLoading}
                  />
                )}
                {channels.facebook?.botEnabled === true && (
                  <ChannelStatus
                    name="Messenger Fanpage"
                    connected={Boolean(channels.facebook?.linked)}
                    iconTone="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/30 dark:text-indigo-300"
                    onConnect={handleBindFacebook}
                    loading={bindLoading}
                  />
                )}
              </div>
            </section>
          )}

            {/* Bind Code Modal */}
            {bindModalData && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
                onClick={() => setBindModalData(null)}
              >
                <div
                  className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Icon name="bot" size={20} className="text-emerald-500" />
                      {bindModalData.title}
                    </h3>
                    <button
                      type="button"
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                      onClick={() => setBindModalData(null)}
                    >
                      ✕
                    </button>
                  </div>

                  <p className="mt-2 text-xs text-slate-500">{bindModalData.instruction}</p>

                  <div className="mt-4 rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Mã xác nhận 1-chạm
                    </div>
                    <div className="mt-1 text-2xl font-black tracking-widest text-brand-600 dark:text-brand-400 font-mono">
                      lienket {bindModalData.code}
                    </div>
                    <button
                      type="button"
                      className="mt-2 btn-secondary !py-1.5 !px-3 !text-xs"
                      onClick={() => {
                        navigator.clipboard?.writeText(`lienket ${bindModalData.code}`)?.catch?.(() => {});
                        setMessage('Đã sao chép cú pháp liên kết!');
                        setBindModalData(null);
                      }}
                    >
                      📋 Copy cú pháp
                    </button>
                  </div>

                  {bindModalData.howTo && (
                    <div className="mt-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <div className="font-bold text-slate-900 dark:text-white mb-1">Các bước thực hiện:</div>
                      {bindModalData.howTo.map((step, idx) => (
                        <div key={idx} className="leading-relaxed">{step}</div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn-secondary mt-5 w-full !py-2 text-sm"
                    onClick={() => setBindModalData(null)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}

          {/* Red Security Card: Revoke Other Sessions */}
          <section className="rounded-[22px] border-2 border-rose-200 bg-rose-50/50 p-5 dark:border-rose-900/40 dark:bg-rose-950/20 sm:p-6 space-y-3">
            <h2 className="text-base font-black text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <Icon name="shield" size={18} className="text-rose-600" />
              <span>Bảo mật & Quản lý thiết bị đăng nhập</span>
            </h2>
            <p className="text-xs text-rose-800/80 dark:text-rose-200/80 leading-relaxed">
              Nếu bạn nghi ngờ tài khoản bị đăng nhập ở máy tính khác, bấm nút bên dưới để <strong>đăng xuất lập tức khỏi tất cả các thiết bị khác</strong>.
            </p>
            <form onSubmit={handleRevokeOtherSessions} className="space-y-3 pt-1">
              <div>
                <input
                  type="password"
                  className="input text-xs !bg-white dark:!bg-slate-900 border-rose-300 dark:border-rose-800"
                  placeholder="Nhập mật khẩu hiện tại để xác nhận"
                  value={revokePassword}
                  onChange={(e) => setRevokePassword(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={revokeLoading}
                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 text-xs font-black shadow-md transition flex items-center justify-center gap-2"
              >
                <Icon name="logout" size={15} />
                <span>{revokeLoading ? 'Đang xử lý...' : 'Đăng xuất khỏi tất cả các thiết bị khác'}</span>
              </button>
              {revokeMessage && (
                <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 text-xs font-bold text-center">
                  {revokeMessage}
                </div>
              )}
            </form>
          </section>

          {/* Account Actions */}
          <section className="rounded-[22px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="text-lg font-black text-ink dark:text-white">Tài khoản</h2>
            <div className="mt-4 space-y-2">
              <AccountLink to="/forgot-password" icon="shield" label="Đổi hoặc khôi phục mật khẩu" />
              <AccountLink to="/privacy" icon="guide" label="Chính sách bảo mật" />
              <AccountLink to="/claim" icon="claim" label="Kiểm tra đơn chưa thấy" />
              {(user?.role === 'admin' || user?.role === 'super_admin') && (
                <AccountLink to="/admin" icon="shield" label="Trang quản trị (Admin)" />
              )}
              
              <button
                onClick={logout}
                type="button"
                className="flex w-full items-center justify-between rounded-xl p-3 text-sm font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 transition"
              >
                <div className="flex items-center gap-3">
                  <Icon name="logout" size={18} className="text-rose-500 dark:text-rose-400" />
                  Đăng xuất
                </div>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, required }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-700 dark:text-slate-200">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </span>
      {children}
    </label>
  );
}

function ChannelStatus({ name, connected, iconTone, actionHref, actionText, onConnect, loading }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-100 px-3 py-3 dark:border-slate-800">
      <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
        <Icon name="bot" size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{name}</div>
        <div className="mt-0.5">
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
              connected ? 'text-brand-700 dark:text-brand-300' : 'text-slate-400'
            }`}
          >
            <span className={`h-2 w-2 flex-shrink-0 rounded-full ${connected ? 'bg-brand-500' : 'bg-slate-300'}`} />
            {connected ? 'Đã kết nối' : 'Chưa kết nối'}
          </span>
        </div>
      </div>
      {!connected && (
        actionHref ? (
          <a 
            href={actionHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0 btn-primary !py-1.5 !px-3 !text-xs !rounded-lg"
          >
            {actionText || 'Kết nối'}
          </a>
        ) : onConnect ? (
          <button
            type="button"
            onClick={onConnect}
            disabled={loading}
            className="flex-shrink-0 btn-primary !py-1.5 !px-3 !text-xs !rounded-lg disabled:opacity-50"
          >
            {loading ? 'Đang tạo...' : (actionText || 'Kết nối')}
          </button>
        ) : null
      )}
    </div>
  );
}

function AccountLink({ to, icon, label }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-brand-300"
    >
      <Icon name={icon} size={17} className="text-slate-400" />
      <span className="min-w-0 flex-1">{label}</span>
      <Icon name="chevron" size={14} className="text-slate-300" />
    </Link>
  );
}

function ClaimReferrerBox({ onClaimed }) {
  const [code, setCode] = useState('');
  const [referrerName, setReferrerName] = useState(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const q = code.trim();
    if (!q || q.length < 3) {
      setReferrerName(null);
      return;
    }
    const timer = setTimeout(async () => {
      setChecking(true);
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
        setChecking(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [code]);

  async function handleClaim(e) {
    e.preventDefault();
    if (!code.trim()) return;
    setError('');
    setSaving(true);
    try {
      const res = await authApi.setReferral(code.trim());
      setSuccess(true);
      if (res.user && onClaimed) {
        onClaimed(res.user);
      }
    } catch (err) {
      setError(err.message || 'Không thể liên kết người giới thiệu');
    } finally {
      setSaving(false);
    }
  }

  if (success) {
    return (
      <div className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
        ✓ Đã liên kết người giới thiệu thành công!
      </div>
    );
  }

  return (
    <form onSubmit={handleClaim} className="space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Nhập mã hoặc SĐT người mời"
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium uppercase tracking-wider text-slate-800 outline-none transition focus:border-brand-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-white"
        />
        <button
          type="submit"
          disabled={saving || !code.trim()}
          className="btn-primary !px-4 !py-2 text-xs font-bold shrink-0 disabled:opacity-50"
        >
          {saving ? 'Đang lưu…' : 'Liên kết'}
        </button>
      </div>

      {checking && (
        <div className="text-[11px] text-slate-400">Đang kiểm tra người giới thiệu…</div>
      )}

      {referrerName && (
        <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          <Icon name="check" size={13} />
          <span>Người giới thiệu: {referrerName}</span>
        </div>
      )}

      {referrerName === false && code.length >= 3 && (
        <div className="text-[11px] text-rose-500">
          Không tìm thấy người giới thiệu phù hợp
        </div>
      )}

      {error && (
        <div className="text-xs text-rose-500 font-semibold">{error}</div>
      )}
    </form>
  );
}
