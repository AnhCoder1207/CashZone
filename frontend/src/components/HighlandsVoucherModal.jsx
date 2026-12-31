import React, { useState, useEffect } from 'react';
import Icon from './Icon';
import { apiUrl } from '../lib/api';

export default function HighlandsVoucherModal({ voucher, onClose }) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!voucher) return;
    setLoading(true);

    fetch(apiUrl('/api/highlands/get-code'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voucherId: voucher.id, code: voucher.code }),
    })
      .then((res) => res.json())
      .then((resData) => {
        setData(resData);
        setLoading(false);
      })
      .catch(() => {
        setData({ posCode: voucher.code });
        setLoading(false);
      });
  }, [voucher]);

  if (!voucher) return null;

  const posCode = data?.posCode || voucher.code;

  // Generate SVG QR Code matrix visually
  const qrSvgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    posCode
  )}&color=8b0000&bgcolor=ffffff`;

  const copyCode = () => {
    navigator.clipboard?.writeText(posCode)?.catch?.(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-md overflow-hidden bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/40 rounded-3xl shadow-2xl transition-all">
        {/* Top Highlands Brand Header */}
        <div className="bg-gradient-to-r from-[#8b0000] via-[#a00000] to-[#700000] p-6 text-white text-center relative overflow-hidden">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/20 hover:bg-black/40 text-white flex items-center justify-center transition"
          >
            ✕
          </button>
          
          <div className="w-14 h-14 mx-auto mb-2 rounded-2xl bg-white p-1 shadow-md">
            <img src="/brands/highlands.png" alt="Highlands Coffee" className="w-full h-full object-cover rounded-xl" />
          </div>

          <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
            Highlands Coffee Voucher Official
          </div>
          <h3 className="text-lg font-black mt-1 leading-snug text-amber-50">
            {voucher.title}
          </h3>
        </div>

        {/* Content & Code Area */}
        <div className="p-6 space-y-5 text-center">
          {loading ? (
            <div className="py-12 space-y-3">
              <div className="w-8 h-8 mx-auto border-3 border-[#8b0000] border-t-transparent rounded-full animate-spin" />
              <p className="text-xs font-bold text-slate-500">Đang khởi tạo mã QR voucher...</p>
            </div>
          ) : (
            <>
              {/* QR Code Container */}
              <div className="relative inline-block p-4 rounded-2xl bg-gradient-to-b from-amber-50 to-white dark:from-slate-800 dark:to-slate-900 border-2 border-amber-200 dark:border-amber-800/40 shadow-inner">
                <img
                  src={qrSvgUrl}
                  alt={`QR Code ${posCode}`}
                  className="w-48 h-48 mx-auto rounded-lg object-contain shadow-xs"
                />
                <div className="mt-2 font-mono font-black text-sm tracking-wider text-[#8b0000] dark:text-amber-400">
                  MÃ POS: {posCode}
                </div>
              </div>

              {/* Instructions */}
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/40 text-left space-y-1.5">
                <div className="text-xs font-black text-[#8b0000] dark:text-amber-300 flex items-center gap-1.5">
                  <Icon name="check-circle" size={14} /> Hướng Dẫn Sử Dụng Tại Quầy:
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                  Hãy mở sẵn màn hình này và <b>đưa cho nhân viên thu ngân Highlands Coffee</b> quét mã QR hoặc nhập Mã POS Code trước khi thanh toán.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={copyCode}
                  className="py-3 px-4 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-extrabold text-xs shadow-md hover:opacity-90 active:scale-95 transition flex items-center justify-center gap-2"
                >
                  <Icon name={copied ? 'check' : 'copy'} size={14} />
                  <span>{copied ? 'Đã chép mã!' : 'Sao chép POS'}</span>
                </button>

                <a
                  href={qrSvgUrl}
                  download={`Highlands-Voucher-${posCode}.png`}
                  className="py-3 px-4 rounded-2xl bg-[#8b0000] hover:bg-[#a00000] text-white font-extrabold text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-2"
                >
                  <Icon name="download" size={14} />
                  <span>Tải mã QR</span>
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
