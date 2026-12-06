import { useState } from 'react';
import { adminApi } from '../lib/api';

const Send = ({ className = 'w-5 h-5' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
);

export default function AdminBroadcast() {
  const [form, setForm] = useState({ title: '', message: '', url: '' });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ msg: '', type: '' });

  const handleSend = async (e) => {
    e.preventDefault();
    if (!confirm('Hành động này sẽ gửi thông báo đến TẤT CẢ người dùng. Tiếp tục?')) return;
    
    setSubmitting(true);
    try {
      const res = await adminApi.sendBroadcast(form);
      setFeedback({ msg: res.message || 'Gửi thành công', type: 'success' });
      setForm({ title: '', message: '', url: '' });
    } catch (e) {
      setFeedback({ msg: e.message || 'Lỗi', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card max-w-2xl">
      <div className="mb-6">
        <h3 className="text-lg font-bold flex items-center gap-2 mb-2">
          <Send className="text-brand-600" /> Phát thông báo toàn hệ thống (Broadcast)
        </h3>
        <p className="text-sm text-slate-500">
          Gửi thông báo đẩy vào biểu tượng chuông (Notifications) của tất cả người dùng.
          Thích hợp cho các chiến dịch ra mắt tính năng, thưởng sự kiện, hoặc tin tức quan trọng.
        </p>
      </div>

      <form onSubmit={handleSend} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Tiêu đề thông báo *</label>
          <input 
            required
            type="text" 
            className="input" 
            placeholder="VD: Cập nhật tính năng mới!"
            value={form.title} 
            onChange={e => setForm({...form, title: e.target.value})} 
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Nội dung chi tiết *</label>
          <textarea 
            required
            className="input min-h-[100px]" 
            placeholder="Nội dung sẽ hiển thị khi người dùng mở thông báo..."
            value={form.message} 
            onChange={e => setForm({...form, message: e.target.value})} 
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Đường dẫn đính kèm (URL)</label>
          <input 
            type="text" 
            className="input" 
            placeholder="https://... (Không bắt buộc)"
            value={form.url} 
            onChange={e => setForm({...form, url: e.target.value})} 
          />
        </div>
        
        {feedback.msg && (
          <div className={`p-3 rounded-lg text-sm font-medium ${feedback.type === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
            {feedback.msg}
          </div>
        )}
        
        <button type="submit" disabled={submitting} className="btn-primary w-full sm:w-auto">
          {submitting ? 'Đang gửi hàng loạt...' : 'Gửi Broadcast ngay'}
        </button>
      </form>
    </div>
  );
}
