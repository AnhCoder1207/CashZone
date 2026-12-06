import React, { useState, useRef } from 'react';
import Icon from './Icon';

export default function WithdrawalQrModal({ withdrawal, onClose, onConfirm }) {
  const [copied, setCopied] = useState('');
  const [billImage, setBillImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  if (!withdrawal) return null;

  const handleCopy = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopied(field);
    setTimeout(() => setCopied(''), 2000);
  };

  const memo = withdrawal.memo || `CashZone CT ${withdrawal.id}`;
  const isBank = withdrawal.method === 'bank';
  const qrUrl = isBank ? withdrawal.vietqrUrl : `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(`2|99|${withdrawal.momoPhone}|||0|0|${Math.round(withdrawal.amount)}|${memo}`)}`;
  const hasQr = !!qrUrl;
  const formattedAmount = new Intl.NumberFormat('vi-VN').format(withdrawal.amount || 0);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => setBillImage(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-4xl my-8 rounded-2xl bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col font-sans">
        
        {/* Header Reminder */}
        <div className="px-6 py-4 flex items-center justify-center gap-3 bg-white text-slate-800 text-[15px] font-medium border-b border-slate-100 relative">
          <Icon name="lightbulb" size={20} className="text-amber-500" />
          <p>Mở App Ngân hàng bất kỳ để <strong className="font-bold">quét mã VietQR</strong> hoặc <strong className="font-bold">chuyển khoản</strong> chính xác số tiền bên dưới</p>
          <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
            <Icon name="x" size={20} />
          </button>
        </div>

        <div className="grid md:grid-cols-[1fr_1.1fr] min-h-[480px]">
          
          {/* CỘT TRÁI: QR CODE */}
          <div className="p-6 md:p-8 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-100 bg-slate-50/50 relative">
            
            {isBank ? (
              <>
                <div className="flex items-center justify-center gap-1 mb-6">
                  <span className="text-red-500 font-black text-2xl tracking-tighter">VIETQR</span>
                  <span className="bg-yellow-400 text-slate-900 font-bold px-1.5 py-0.5 rounded text-sm ml-1">PRO</span>
                </div>

                <div className="bg-white p-3 rounded-2xl shadow-sm border border-slate-100 mb-6">
                  <div className="relative">
                    <img src={qrUrl} alt="QR Code" className="w-[260px] h-[260px] object-contain" />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                       <div className="bg-white p-1 rounded-lg shadow-sm">
                         <span className="text-red-500 font-black text-xl">v</span>
                       </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm font-bold text-[#1F3D7C] opacity-80 mb-8 md:mb-0">
                  <span>napas 247</span>
                  <span className="w-px h-4 bg-slate-300"></span>
                  <span>{withdrawal.bankName}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="px-3.5 py-1 rounded-xl bg-pink-600 text-white font-black text-sm tracking-wider shadow-md">
                    MOMO WALLET
                  </span>
                </div>

                <div className="bg-gradient-to-br from-pink-500 to-rose-600 p-6 rounded-3xl shadow-xl text-white w-[260px] flex flex-col items-center text-center space-y-4 mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl font-black shadow-inner">
                    📱
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-pink-100 uppercase tracking-widest">SỐ VÍ MOMO</div>
                    <div className="text-xl font-black font-mono tracking-wider mt-0.5 select-all">{withdrawal.momoPhone}</div>
                  </div>
                  <div className="w-full pt-3 border-t border-white/20">
                    <div className="text-[11px] font-bold text-pink-100">SỐ TIỀN CHUYỂN</div>
                    <div className="text-2xl font-black mt-0.5">{formattedAmount}đ</div>
                  </div>
                </div>

                <div className="text-xs font-bold text-pink-700 dark:text-pink-300 bg-pink-100 dark:bg-pink-950/60 px-3 py-1.5 rounded-full text-center mb-8 md:mb-0">
                  ⚡ 1-Chạm Sao chép thông tin bên phải
                </div>
              </>
            )}

            <div className="hidden md:flex absolute bottom-6 left-6 gap-3">
              <button onClick={onClose} className="px-6 py-2.5 rounded-lg border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors text-sm">
                Huỷ
              </button>
            </div>
          </div>

          {/* CỘT PHẢI: INFO */}
          <div className="p-6 md:p-8 flex flex-col">
            
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-full bg-blue-700 flex items-center justify-center text-white shrink-0">
                <Icon name="building" size={20} />
              </div>
              <div>
                <div className="text-sm text-slate-500">Ngân hàng</div>
                <div className="font-bold text-[17px] text-slate-900 leading-tight">
                  {isBank ? withdrawal.bankName : 'Ví điện tử MoMo'}
                </div>
              </div>
            </div>

            <div className="space-y-6 flex-1">
              {/* Row: Tên */}
              <div>
                <div className="text-[13px] text-slate-500 mb-0.5">Chủ tài khoản:</div>
                <div className="font-bold text-[17px] text-slate-900 uppercase">
                  {isBank ? withdrawal.bankHolder : withdrawal.userName}
                </div>
              </div>

              {/* Row: Số tài khoản */}
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-[13px] text-slate-500 mb-0.5">Số tài khoản:</div>
                  <div className="font-bold text-[17px] text-slate-900 break-all">
                    {isBank ? withdrawal.bankAccount : withdrawal.momoPhone}
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(isBank ? withdrawal.bankAccount : withdrawal.momoPhone, 'acc')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors shrink-0 ${copied === 'acc' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#EAF5F0] text-[#1B704E] hover:bg-[#DDF0E7]'}`}
                >
                  {copied === 'acc' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              {/* Row: Số tiền */}
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-[13px] text-slate-500 mb-0.5">Số tiền:</div>
                  <div className="font-bold text-[17px] text-slate-900">
                    {formattedAmount} vnd
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(withdrawal.amount.toString(), 'amount')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors shrink-0 ${copied === 'amount' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#EAF5F0] text-[#1B704E] hover:bg-[#DDF0E7]'}`}
                >
                  {copied === 'amount' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              {/* Row: Nội dung */}
              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-[13px] text-slate-500 mb-0.5">Nội dung:</div>
                  <div className="font-bold text-[17px] text-slate-900 break-words line-clamp-2">
                    {memo}
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(memo, 'note')}
                  className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors shrink-0 ${copied === 'note' ? 'bg-emerald-100 text-emerald-700' : 'bg-[#EAF5F0] text-[#1B704E] hover:bg-[#DDF0E7]'}`}
                >
                  {copied === 'note' ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              {!isBank && (
                <div className="p-3.5 rounded-xl bg-pink-50 border border-pink-200 dark:bg-pink-950/40 dark:border-pink-900/50 space-y-2 mt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-pink-700 dark:text-pink-300 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-pink-600 animate-pulse"></span>
                      Chuỗi Dán Tự Động Ví MoMo (1-Click Copy)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(`${withdrawal.momoPhone} ${withdrawal.amount} ${memo}`, 'momoFull')}
                      className="px-3 py-1 rounded-lg text-xs font-bold bg-pink-600 text-white hover:bg-pink-700 transition-colors shadow-xs shrink-0 cursor-pointer"
                    >
                      {copied === 'momoFull' ? '✓ Đã chép chuỗi' : '📋 Copy Cả Chuỗi MoMo'}
                    </button>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-pink-100 dark:border-slate-800 font-mono text-xs font-bold text-slate-900 dark:text-pink-200 break-all select-all">
                    {`${withdrawal.momoPhone} ${withdrawal.amount} ${memo}`}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-[15px] text-slate-700 mb-6">
                Lưu ý : Nhập chính xác số tiền <strong className="font-bold">{formattedAmount}</strong> khi chuyển khoản
              </p>

              {/* ADMIN ACTION: UPLOAD BILL & DUYỆT */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
                  
                  <div 
                    className={`flex-1 h-14 border border-dashed rounded-lg flex items-center justify-center cursor-pointer transition-colors relative overflow-hidden group ${isDragging ? 'border-brand-500 bg-brand-50' : billImage ? 'border-emerald-300 bg-emerald-50' : 'border-slate-300 hover:border-brand-400 bg-white'}`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                        const reader = new FileReader();
                        reader.onload = (ev) => setBillImage(ev.target.result);
                        reader.readAsDataURL(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                    
                    {billImage ? (
                      <>
                        <img src={billImage} alt="Bill" className="absolute inset-0 w-full h-full object-cover opacity-30" />
                        <div className="relative z-10 flex items-center gap-2 text-emerald-700 font-medium text-sm">
                          <Icon name="check-circle" size={16} /> Bill đã chọn (Click đổi)
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 text-sm font-medium flex items-center gap-2">
                        <Icon name="upload-cloud" size={18} /> Đính kèm Bill (Tuỳ chọn)
                      </div>
                    )}
                  </div>

                  <button 
                    className={`px-6 h-14 rounded-lg font-bold text-white flex items-center justify-center gap-2 transition-all ${billImage ? 'bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20' : 'bg-brand-600 hover:bg-brand-700'}`}
                    onClick={async (e) => {
                      const btn = e.currentTarget;
                      btn.disabled = true;
                      btn.innerHTML = '<span class="animate-spin inline-block mr-2 border-2 border-white border-t-transparent rounded-full w-4 h-4"></span> Đang xử lý...';
                      withdrawal.note = billImage ? 'Đã duyệt kèm theo bill ảnh' : 'Đã duyệt thủ công';
                      await onConfirm(withdrawal);
                    }}
                  >
                    <Icon name="check" size={18} />
                    {billImage ? 'Duyệt & Lưu' : 'Xác nhận Duyệt'}
                  </button>
                </div>
              </div>
            </div>
            
            {/* Nút Huỷ trên Mobile */}
            <div className="mt-4 md:hidden flex justify-center">
              <button onClick={onClose} className="px-6 py-2.5 rounded-lg border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 w-full">
                Huỷ
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
