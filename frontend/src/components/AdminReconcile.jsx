import { useState } from 'react';
import { adminApi, formatVnd, getToken, apiUrl } from '../lib/api';
import Icon from './Icon';

export default function AdminReconcile() {
  const [csvText, setCsvText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Camlink State
  const [syncingCamlink, setSyncingCamlink] = useState(false);
  const [camlinkMsg, setCamlinkMsg] = useState(null);

  // RioHub Tóp Tóp State
  const [syncingRioHub, setSyncingRioHub] = useState(false);
  const [riohubMsg, setRiohubMsg] = useState(null);

  const handleSyncCamlink = async () => {
    setSyncingCamlink(true);
    setCamlinkMsg(null);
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
      if (!res.ok) throw new Error(data.error || 'Lỗi khi đồng bộ từ Cookie Sộp Pe');
      setCamlinkMsg({ 
        success: true, 
        message: `✅ Đã đồng bộ Sộp Pe thành công! ${data.result?.synced ?? data.synced ?? 0} đơn xử lý · ${data.result?.created ?? data.created ?? 0} đơn mới · ${data.result?.updated ?? data.updated ?? 0} đơn cập nhật.` 
      });
    } catch (err) {
      setCamlinkMsg({ success: false, message: `❌ Lỗi: ${err.message}` });
    } finally {
      setSyncingCamlink(false);
    }
  };

  const handleSyncRioHub = async () => {
    setSyncingRioHub(true);
    setRiohubMsg(null);
    try {
      const token = getToken();
      const res = await fetch(apiUrl('/api/admin/reconcile/riohub-sync'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({ sinceDays: 30 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi khi đồng bộ Tóp Tóp từ RioHub API');
      setRiohubMsg({
        success: true,
        message: `✅ Đã đồng bộ Tóp Tóp Sốp thành công! ${data.synced ?? 0} đơn xử lý · ${data.created ?? 0} đơn mới · ${data.updated ?? 0} đơn cập nhật.`,
      });
    } catch (err) {
      setRiohubMsg({ success: false, message: `❌ Lỗi: ${err.message}` });
    } finally {
      setSyncingRioHub(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setCsvText(event.target.result);
    };
    reader.readAsText(file);
  };

  const handleReconcile = async () => {
    if (!csvText.trim()) {
      setError('Vui lòng dán hoặc tải lên tệp CSV/TXT đối soát.');
      return;
    }
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await adminApi.reconcileCsv(csvText);
      if (res.success) {
        setResult(res);
      } else {
        setError(res.error || 'Có lỗi xảy ra khi đối soát.');
      }
    } catch (err) {
      setError(err.message || 'Lỗi mạng hoặc máy chủ không khả dụng.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 🌟 1. APICAM.HOANTIENZ.COM AUTO-RECONCILE (ƯU TIÊN HÀNG ĐẦU) */}
      <div className="card bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-300 dark:border-emerald-900/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider">
                COOKIE AFFILIATE V3
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                ● COOKIE LIVE (Hoạt Động 100%)
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                (Tự động quét ngầm mỗi 10 phút 24/7)
              </span>
            </div>

            <h4 className="text-base font-black text-slate-900 dark:text-white mt-1.5">
              Tự Động Đối Soát & Kéo Đơn Trực Tiếp Bằng Cookie Sộp Pe Affiliate
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Hệ thống kết nối trực tiếp với Sộp Pe Affiliate v3 bằng Cookie nội bộ để kéo danh sách đơn hàng, khớp Sub-ID và cộng tiền vào ví tạm giữ (Held) cho User hoàn toàn tự động (tự chuyển dự phòng AddLiveTag + báo Telegram nếu Cookie hết hạn).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingCamlink}
              onClick={handleSyncCamlink}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Icon name="refresh" size={15} />
              <span>{syncingCamlink ? 'Đang đối soát...' : '⚡️ Đối Soát & Kéo Đơn Ngay'}</span>
            </button>
          </div>
        </div>

        {camlinkMsg && (
          <div className={`p-3 rounded-xl text-xs font-bold ${camlinkMsg.success ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`}>
            {camlinkMsg.message}
          </div>
        )}
      </div>

      {/* 🎵 1B. RIOHUB.VN TÓP TÓP SỐP AUTO-RECONCILE */}
      <div className="card bg-gradient-to-r from-cyan-500/10 via-slate-900/5 to-transparent border border-cyan-300 dark:border-cyan-900/60 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-cyan-300 font-black text-[10px] uppercase tracking-wider">
                🎵 RIOHUB.VN OFFICIAL
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-200">
                🟢 TÓP TÓP SỐP LIVE (Tự động 100%)
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                (Tự động quét ngầm mỗi 10 phút + Webhook Real-time)
              </span>
            </div>

            <h4 className="text-base font-black text-slate-900 dark:text-white mt-1.5">
              Tự Động Đối Soát & Kéo Đơn Tóp Tóp Sốp Qua RioHub API
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Kết nối trực tiếp RioHub Tóp Tóp Affiliate API, tự động nhận diện đơn phát sinh, đơn quyết toán (SETTLED) và đơn hoàn trả (REFUNDED) theo Sub-ID thành viên.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncingRioHub}
              onClick={handleSyncRioHub}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 border border-cyan-500/30"
            >
              <Icon name="refresh" size={15} />
              <span>{syncingRioHub ? 'Đang kéo đơn TikTok...' : '🎵 Kéo Đơn Tóp Tóp Ngay'}</span>
            </button>
          </div>
        </div>

        {riohubMsg && (
          <div className={`p-3 rounded-xl text-xs font-bold ${riohubMsg.success ? 'bg-cyan-100 text-cyan-900 border border-cyan-300' : 'bg-rose-100 text-rose-800 border border-rose-300'}`}>
            {riohubMsg.message}
          </div>
        )}
      </div>

      {/* 📁 2. DỰ PHÒNG: ĐỐI SOÁT QUA TỆP CSV/TXT */}
      <div className="card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
        <div>
          <h4 className="text-base font-bold text-slate-900 dark:text-white">
            📁 Dự Phòng: Nhập Tệp Báo Cáo Đối Soát Thủ Công (CSV / TXT)
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Dán nội dung hoặc tải lên tệp xuất ra từ Sộp Pe Affiliate Portal (hỗ trợ phân cách dấu phẩy, chấm phẩy hoặc tab).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="btn-secondary text-xs font-semibold px-3 py-2 cursor-pointer flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700">
            <Icon name="upload" size={14} />
            <span>Tải tệp .csv / .txt</span>
            <input
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>
          <span className="text-xs text-slate-400">hoặc dán trực tiếp vào ô bên dưới</span>
        </div>

        <textarea
          rows={6}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="Dán nội dung CSV tại đây..."
          className="w-full text-xs font-mono p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
        />

        {error && (
          <div className="p-3 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={handleReconcile}
            className="btn-primary text-xs font-bold px-5 py-2.5 flex items-center gap-2 rounded-xl"
          >
            {loading && <Icon name="refresh" className="animate-spin" size={14} />}
            <span>{loading ? 'Đang đối soát...' : 'Bắt đầu đối soát tệp'}</span>
          </button>
        </div>
      </div>

      {/* 📊 3. KẾT QUẢ ĐỐI SOÁT TỆP */}
      {result && (
        <div className="card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <h4 className="text-base font-bold text-slate-900 dark:text-white">
            Kết quả đối soát tệp
          </h4>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 font-medium">Tổng dòng</span>
              <p className="text-lg font-bold text-slate-900 dark:text-white">{result.total_rows || 0}</p>
            </div>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/40">
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">Khớp đơn</span>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{result.matched_count || 0}</p>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-100 dark:border-amber-900/40">
              <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">Chưa khớp</span>
              <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{result.unmatched_count || 0}</p>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/40">
              <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">Tổng tiền hoàn</span>
              <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{formatVnd(result.total_cashback || 0)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
