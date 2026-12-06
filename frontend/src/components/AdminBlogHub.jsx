import React, { useState, useEffect, useCallback } from 'react';
import Icon from './Icon';
import { blogApi, adminApi, formatVnd } from '../lib/api';

const CATEGORIES = [
  'Tất cả',
  'Mẹo Săn Sale',
  'Gaming & Công Nghệ',
  'Thời Trang & Đồ Đông',
  'Mẹo Bếp Núc',
  'Mẹo Vặt Cuộc Sống',
  'Đồ Gia Dụng',
  'Du Lịch & Vé Xe',
  'Cẩm Nang Tiết Kiệm',
  'Voucher & Ưu Đãi',
  'Review Sản Phẩm',
  'Đồ Công Nghệ',
];

export default function AdminBlogHub({ onNotification }) {
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'queue' | 'settings' | 'create'
  
  // Tab 1: Posts Management
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState({ total: 0, published: 0, drafts: 0, totalViews: 0 });
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('Tất cả');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'published' | 'draft'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'views' | 'clicks'
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalPostsCount, setTotalPostsCount] = useState(0);

  // Modals
  const [editModalPost, setEditModalPost] = useState(null);
  const [editing, setEditing] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [approvingId, setApprovingId] = useState(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkActing, setBulkActing] = useState(false);

  // Tab 2: Queue & Google Trends
  const [queue, setQueue] = useState([]);
  const [queueStats, setQueueStats] = useState({});
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [crawlInput, setCrawlInput] = useState('');
  const [crawlMode, setCrawlMode] = useState('cashzone_seo');
  const [articlesPerKeyword, setArticlesPerKeyword] = useState(3);
  const [submittingCrawl, setSubmittingCrawl] = useState(false);
  const [syncingAutoBlog, setSyncingAutoBlog] = useState(false);
  const [googleTrends, setGoogleTrends] = useState([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [selectedTrends, setSelectedTrends] = useState([]);
  const [submittingTrends, setSubmittingTrends] = useState(false);
  const [refreshingCoverId, setRefreshingCoverId] = useState(null);
  const [coverVariantMap, setCoverVariantMap] = useState({});

  // Tab 3: Settings
  const [autoSettings, setAutoSettings] = useState({
    auto_mode: 'on',
    approval_mode: 'auto',
    daily_post_limit: 5,
    posting_hours: '07:00,12:00,18:00',
    news_sources: {
      vnexpress: true,
      dantri: true,
      tuoitre: true,
      cafef: true,
      genk: true,
      kenh14: true
    }
  });
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Tab 4: Create Form
  const [createForm, setCreateForm] = useState({
    title: '',
    category: 'Mẹo Săn Sale',
    coverUrl: '',
    excerpt: '',
    content: '',
    published: 1,
  });
  const [creating, setCreating] = useState(false);

  // Tab 5: AI Studio & Self-Learning Bot Memory
  const [aiStudioPrompt, setAiStudioPrompt] = useState('So sánh Top 6 thẻ ngân hàng & thẻ tín dụng hoàn tiền (Cashback) đáng mở nhất 2026 kèm bảng so sánh & gắn link kết hợp mở thẻ nhận thưởng');
  const [aiStudioLinks, setAiStudioLinks] = useState('');
  const [generatingSmartPost, setGeneratingSmartPost] = useState(false);
  const [lastGeneratedPost, setLastGeneratedPost] = useState(null);
  const [botMemory, setBotMemory] = useState({ learnedRules: [], affiliateLinks: {} });
  const [loadingMemory, setLoadingMemory] = useState(false);
  const [newRuleText, setNewRuleText] = useState('');
  const [newLinkKey, setNewLinkKey] = useState('mbbank');
  const [newLinkName, setNewLinkName] = useState('MBBank (Thẻ Đa Năng Hybrid & App MBBank)');
  const [newLinkUrl, setNewLinkUrl] = useState('https://cashzone.vn/earn?partner=mbbank&ref=blog_card_compare');
  const [newLinkReward, setNewLinkReward] = useState('Thưởng 60.000đ - 150.000đ + Hoàn tiền 10% mua sắm');
  const [savingMemory, setSavingMemory] = useState(false);

  const notify = (msg, type = 'success') => {
    if (onNotification) onNotification({ message: msg, type });
    else alert(msg);
  };

  // --- FETCH BOT MEMORY ---
  const fetchBotMemory = useCallback(async () => {
    setLoadingMemory(true);
    try {
      const res = await adminApi.getBotMemory();
      if (res && res.memory) {
        setBotMemory(res.memory);
      }
    } catch (err) {
      console.error('[fetchBotMemory error]:', err);
    } finally {
      setLoadingMemory(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'ai_studio') {
      fetchBotMemory();
    }
  }, [activeTab, fetchBotMemory]);

  // --- FETCH POSTS ---
  const fetchPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const res = await blogApi.adminList({
        page,
        limit: 15,
        q: search.trim() || undefined,
        category: selectedCat !== 'Tất cả' ? selectedCat : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        sort: sortBy,
      });
      setPosts(res.posts || []);
      if (res.stats) setStats(res.stats);
      if (res.pagination) {
        setTotalPages(res.pagination.totalPages || 1);
        setTotalPostsCount(res.pagination.total || 0);
      }
    } catch (err) {
      console.error('[fetchPosts error]:', err);
    } finally {
      setLoadingPosts(false);
    }
  }, [page, search, selectedCat, statusFilter, sortBy]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // --- FETCH QUEUE ---
  const fetchQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const res = await adminApi.autoblogQueue(25);
      if (res && res.queue) {
        setQueue(res.queue);
        setQueueStats(res.stats || {});
      }
    } catch (err) {
      console.error('[fetchQueue error]:', err);
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  // Polling queue every 5s if on queue tab or active items exist
  const fetchGoogleTrends = useCallback(async () => {
    setLoadingTrends(true);
    try {
      const res = await adminApi.autoblogGoogleTrends();
      if (res && Array.isArray(res.trends)) {
        setGoogleTrends(res.trends);
      }
    } catch (err) {
      console.error('[fetchGoogleTrends error]:', err);
    } finally {
      setLoadingTrends(false);
    }
  }, []);

  useEffect(() => {
    let timer;
    if (activeTab === 'queue') {
      fetchQueue();
      if (googleTrends.length === 0) fetchGoogleTrends();
      timer = setInterval(fetchQueue, 5000);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [activeTab, fetchQueue, fetchGoogleTrends, googleTrends.length]);

  // --- FETCH SETTINGS ---
  const fetchSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await adminApi.autoblogGetSettings();
      if (res && res.settings) {
        setAutoSettings(prev => ({
          ...prev,
          ...res.settings,
          news_sources: {
            ...prev.news_sources,
            ...(res.settings.news_sources || {})
          }
        }));
      }
    } catch (err) {
      console.error('[fetchSettings error]:', err);
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'settings') {
      fetchSettings();
    }
  }, [activeTab, fetchSettings]);

  // --- ACTIONS ---
  const handleApprove = async (id) => {
    setApprovingId(id);
    try {
      await blogApi.approve(id);
      notify('Đã duyệt và xuất bản bài viết lên website thành công!');
      fetchPosts();
    } catch (err) {
      notify(`Lỗi duyệt bài: ${err.message}`, 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleBulkApprove = async () => {
    if (!window.confirm('Bạn có chắc chắn muốn duyệt xuất bản tất cả các bài viết đang chờ duyệt?')) return;
    setBulkApproving(true);
    try {
      const res = await blogApi.bulkApprove();
      notify(res.message || 'Đã duyệt toàn bộ bài chờ thành công!');
      fetchPosts();
    } catch (err) {
      notify(`Lỗi: ${err.message}`, 'error');
    } finally {
      setBulkApproving(false);
    }
  };

  // --- MULTI-SELECT BULK ACTIONS ---
  const toggleSelectPost = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const allOnPageSelected = posts.length > 0 && posts.every(p => selectedIds.includes(p.id));

  const toggleSelectAllOnPage = () => {
    const pageIds = posts.map(p => p.id);
    if (allOnPageSelected) {
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const selectAllDraftsOnPage = () => {
    const draftIds = posts.filter(p => !p.published).map(p => p.id);
    setSelectedIds(prev => Array.from(new Set([...prev, ...draftIds])));
  };

  const runBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    if (action === 'delete' && !window.confirm(`Xóa vĩnh viễn ${selectedIds.length} bài viết đã chọn? Thao tác không thể hoàn tác.`)) return;
    setBulkActing(true);
    try {
      let res;
      if (action === 'approve') res = await blogApi.bulkApprove(selectedIds);
      else if (action === 'unpublish') res = await blogApi.bulkUnpublish(selectedIds);
      else if (action === 'delete') res = await blogApi.bulkDelete(selectedIds);
      notify(res?.message || 'Đã thực hiện thao tác hàng loạt thành công!');
      setSelectedIds([]);
      fetchPosts();
    } catch (err) {
      notify(`Lỗi thao tác hàng loạt: ${err.message}`, 'error');
    } finally {
      setBulkActing(false);
    }
  };

  const handleDeletePost = async () => {
    if (!deleteConfirmId) return;
    try {
      await blogApi.remove(deleteConfirmId);
      notify('Đã xóa bài viết thành công.');
      setDeleteConfirmId(null);
      fetchPosts();
    } catch (err) {
      notify(`Lỗi khi xóa: ${err.message}`, 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalPost) return;
    setEditing(true);
    try {
      await blogApi.update(editModalPost.id, {
        title: editModalPost.title,
        category: editModalPost.category,
        coverUrl: editModalPost.cover_url,
        excerpt: editModalPost.excerpt,
        content: editModalPost.content,
        published: editModalPost.published ? 1 : 0,
      });
      notify('Cập nhật bài viết thành công!');
      setEditModalPost(null);
      fetchPosts();
    } catch (err) {
      notify(`Lỗi cập nhật: ${err.message}`, 'error');
    } finally {
      setEditing(false);
    }
  };

  const handleRefreshCover = async (post) => {
    if (!post || refreshingCoverId === post.id) return;
    const nextVariant = (coverVariantMap[post.id] || 0) + 1;
    setRefreshingCoverId(post.id);
    try {
      const res = await blogApi.refreshCover(post.id, nextVariant);
      setCoverVariantMap(prev => ({ ...prev, [post.id]: nextVariant }));
      if (res && res.cover_url) {
        setPosts(prev => prev.map(item => item.id === post.id ? { ...item, cover_url: `${res.cover_url}?t=${Date.now()}` } : item));
      }
      notify(res.message || 'Đã tìm và cập nhật ảnh bìa HD mới sát chủ đề bài viết!');
    } catch (err) {
      notify(`Lỗi đổi ảnh bìa: ${err.message}`, 'error');
    } finally {
      setRefreshingCoverId(null);
    }
  };

  const handleEnqueue = async (e) => {
    e.preventDefault();
    if (!crawlInput.trim()) return;
    setSubmittingCrawl(true);
    try {
      const lines = crawlInput
        .split(/\r?\n/)
        .map(s => s.trim())
        .filter(Boolean);
      const res = await adminApi.autoblogEnqueue({
        items: lines,
        mode: crawlMode,
        articlesPerKeyword: Number(articlesPerKeyword) || 3,
      });
      notify(res.message || `Đã thêm ${lines.length} mục vào hàng đợi cào AI!`);
      setCrawlInput('');
      fetchQueue();
      fetchPosts();
    } catch (err) {
      notify(`Lỗi gửi hàng đợi: ${err.message}`, 'error');
    } finally {
      setSubmittingCrawl(false);
    }
  };

  const handleSmartGeneratePost = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!aiStudioPrompt.trim() || generatingSmartPost) return;
    setGeneratingSmartPost(true);
    try {
      const customLinksObj = {};
      if (aiStudioLinks.trim()) {
        aiStudioLinks
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((line, idx) => {
            const m = line.match(/^([^|:=-]+)[:|=-]\s*(https?:\/\/\S+)(?:\s*\|\s*(.+))?$/i);
            if (m) {
              const name = m[1].trim();
              const url = m[2].trim();
              const reward = m[3] ? m[3].trim() : 'Nhận ưu đãi độc quyền & hoàn tiền kép qua CashZone';
              const key = name.toLowerCase().replace(/[^a-z0-9]/g, '') || `link_${idx}`;
              customLinksObj[key] = { name, url, reward };
            }
          });
      }
      const res = await adminApi.smartBlogGenerate({
        prompt: aiStudioPrompt.trim(),
        customLinks: customLinksObj,
        autoPublish: true,
      });
      if (res && res.post) {
        setLastGeneratedPost(res.post);
      }
      notify(res.message || 'Đã tạo và xuất bản bài viết AI thành công!');
      fetchPosts();
      fetchBotMemory();
    } catch (err) {
      notify(`Lỗi tạo bài AI: ${err.message}`, 'error');
    } finally {
      setGeneratingSmartPost(false);
    }
  };

  const handleTeachBotRule = async (e) => {
    e.preventDefault();
    if (!newRuleText.trim() || savingMemory) return;
    setSavingMemory(true);
    try {
      const res = await adminApi.teachBotMemory({
        ruleText: newRuleText.trim(),
      });
      if (res && res.memory) setBotMemory(res.memory);
      setNewRuleText('');
      notify(res.message || 'Bot đã học và ghi nhớ quy tắc mới!');
    } catch (err) {
      notify(`Lỗi dạy Bot: ${err.message}`, 'error');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleSaveAffiliateLinkMemory = async (e) => {
    e.preventDefault();
    if (!newLinkKey.trim() || !newLinkUrl.trim() || savingMemory) return;
    setSavingMemory(true);
    try {
      const key = newLinkKey.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      const res = await adminApi.teachBotMemory({
        ruleText: `Cập nhật link chiến dịch ${newLinkName || key}: ${newLinkUrl.trim()} (${newLinkReward})`,
        affiliateLinks: {
          [key]: {
            name: newLinkName.trim() || key.toUpperCase(),
            url: newLinkUrl.trim(),
            reward: newLinkReward.trim() || 'Hoàn tiền & ưu đãi độc quyền',
          },
        },
      });
      if (res && res.memory) setBotMemory(res.memory);
      notify(`Đã lưu cấu hình Link Kết Hợp (${newLinkName || key}) vào bộ nhớ Bot!`);
    } catch (err) {
      notify(`Lỗi lưu link: ${err.message}`, 'error');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleDeleteMemoryRule = async (ruleId) => {
    try {
      const res = await adminApi.deleteBotMemoryRule(ruleId);
      if (res && res.memory) setBotMemory(res.memory);
      notify('Đã xóa quy tắc khỏi bộ nhớ Bot.');
    } catch (err) {
      notify(`Lỗi xóa quy tắc: ${err.message}`, 'error');
    }
  };

  const toggleSelectTrend = (kw) => {
    setSelectedTrends(prev =>
      prev.includes(kw) ? prev.filter(x => x !== kw) : [...prev, kw]
    );
  };

  const handleCrawlSelectedTrends = async (customKeywords = null) => {
    const list = Array.isArray(customKeywords) ? customKeywords : selectedTrends;
    if (!list.length) {
      notify('Vui lòng chọn ít nhất 1 từ khóa xu hướng Google Trends!', 'error');
      return;
    }
    setSubmittingTrends(true);
    try {
      const res = await adminApi.autoblogEnqueue({
        items: list,
        mode: crawlMode,
        articlesPerKeyword: Number(articlesPerKeyword) || 3,
      });
      notify(res.message || `Đã đưa ${list.length} xu hướng Google Trends vào hàng đợi cào đa bài!`);
      if (!Array.isArray(customKeywords)) setSelectedTrends([]);
      fetchQueue();
    } catch (err) {
      notify(`Lỗi cào Google Trends: ${err.message}`, 'error');
    } finally {
      setSubmittingTrends(false);
    }
  };

  const handleRetryQueue = async (id) => {
    try {
      await adminApi.autoblogRetryQueue(id);
      notify(`Đã đưa tác vụ #${id} trở lại hàng đợi xử lý!`);
      fetchQueue();
    } catch (err) {
      notify(`Lỗi: ${err.message}`, 'error');
    }
  };

  const handleDeleteQueue = async (id) => {
    try {
      await adminApi.autoblogDeleteQueue(id);
      notify(`Đã xóa tác vụ #${id} khỏi hàng đợi.`);
      fetchQueue();
    } catch (err) {
      notify(`Lỗi: ${err.message}`, 'error');
    }
  };

  const handleSyncFromAutoBlog = async () => {
    setSyncingAutoBlog(true);
    try {
      const res = await adminApi.autoblogSync({ limit: 50, forceUpdate: false });
      notify(res.message || 'Đồng bộ từ AutoBlog thành công!');
      fetchPosts();
      fetchQueue();
    } catch (err) {
      notify(`Lỗi đồng bộ: ${err.message}`, 'error');
    } finally {
      setSyncingAutoBlog(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminApi.autoblogUpdateSettings(autoSettings);
      notify('Đã lưu cấu hình AutoBlog & Chế độ duyệt thành công!');
    } catch (err) {
      notify(`Lỗi lưu cấu hình: ${err.message}`, 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.title.trim() || !createForm.content.trim()) {
      notify('Vui lòng nhập đầy đủ tiêu đề và nội dung bài viết.', 'error');
      return;
    }
    setCreating(true);
    try {
      await blogApi.create(createForm);
      notify('Tạo bài viết mới thành công!');
      setCreateForm({
        title: '',
        category: 'Mẹo Săn Sale',
        coverUrl: '',
        excerpt: '',
        content: '',
        published: 1,
      });
      setActiveTab('posts');
      fetchPosts();
    } catch (err) {
      notify(`Lỗi: ${err.message}`, 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER KPI STATS */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tổng Bài Viết</span>
            <Icon name="activity" size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            {stats.total.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Kho nội dung SEO</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Đã Xuất Bản</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.published.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-600/80 mt-0.5">Đang hiển thị trên web</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Bản Nháp / Chờ Duyệt</span>
            <span className="w-2 h-2 rounded-full bg-amber-500"></span>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {stats.drafts.toLocaleString()}
          </div>
          <div className="text-[11px] text-amber-600/80 mt-0.5">Cần duyệt hoặc ẩn</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lượt Đọc Toàn Bộ</span>
            <Icon name="trending" size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-black text-blue-600 dark:text-blue-400">
            {stats.totalViews.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Lũy kế độc giả</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Hàng Đợi AutoBlog</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded">
              Port 3000
            </span>
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
            <span>{queue.filter(q => q.status === 'crawling' || q.status === 'rewriting' || q.status === 'pending').length}</span>
            <span className="text-xs text-slate-400 font-normal">đang xử lý</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Hybrid AI 24/7</div>
        </div>
      </div>

      {/* SUB-TABS NAVIGATION */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'posts'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Icon name="file" size={14} />
            <span>Quản Lý Bài Viết &amp; Phê Duyệt</span>
            {stats.drafts > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-white font-black">
                {stats.drafts}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ai_studio')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'ai_studio'
                ? 'bg-gradient-to-r from-indigo-600 to-emerald-600 text-white shadow-sm'
                : 'text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100'
            }`}
          >
            <span>🧠</span>
            <span>Nuôi Bot Tự Học &amp; Viết Bài AI</span>
            <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[9px] bg-emerald-500 text-white font-black uppercase">
              MỚI
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'queue'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Icon name="refresh" size={14} className={queue.some(q => q.status === 'crawling' || q.status === 'rewriting') ? 'animate-spin text-indigo-500' : ''} />
            <span>Tiến Trình Cào Bài Live</span>
            {queue.filter(q => q.status === 'pending' || q.status === 'crawling').length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-600 text-white font-black">
                {queue.filter(q => q.status === 'pending' || q.status === 'crawling').length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'settings'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Icon name="settings" size={14} />
            <span>Cấu Hình Cào Tự Động &amp; SEO</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'create'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Icon name="plus" size={14} />
            <span>Soạn Thảo Bài Mới</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {stats.drafts > 0 && (
            <button
              type="button"
              onClick={handleBulkApprove}
              disabled={bulkApproving}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white transition shadow-sm"
            >
              <Icon name="check" size={14} />
              <span>{bulkApproving ? 'Đang duyệt...' : `Duyệt nhanh tất cả (${stats.drafts})`}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSyncFromAutoBlog}
            disabled={syncingAutoBlog}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-sm"
          >
            <Icon name="refresh" size={14} className={syncingAutoBlog ? 'animate-spin' : ''} />
            <span>{syncingAutoBlog ? 'Đang kéo bài...' : 'Đồng bộ từ AutoBlog'}</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: QUẢN LÝ BÀI VIẾT & PHÊ DUYỆT */}
      {/* ========================================================================= */}
      {activeTab === 'posts' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800">
            {/* Search */}
            <div className="md:col-span-4 relative">
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Tìm tiêu đề bài viết, slug..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <span className="absolute left-3 top-2.5 text-slate-400">
                <Icon name="search" size={14} />
              </span>
            </div>

            {/* Category Filter */}
            <div className="md:col-span-3">
              <select
                value={selectedCat}
                onChange={(e) => { setSelectedCat(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="md:col-span-3 flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => { setStatusFilter('all'); setPage(1); }}
                className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${statusFilter === 'all' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => { setStatusFilter('published'); setPage(1); }}
                className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${statusFilter === 'published' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}
              >
                Đã duyệt
              </button>
              <button
                type="button"
                onClick={() => { setStatusFilter('draft'); setPage(1); }}
                className={`flex-1 py-1 rounded-lg text-xs font-bold transition ${statusFilter === 'draft' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500'}`}
              >
                Chờ duyệt
              </button>
            </div>

            {/* Sort Dropdown */}
            <div className="md:col-span-2">
              <select
                value={sortBy}
                onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
              >
                <option value="newest">Mới nhất</option>
                <option value="views">Nhiều lượt đọc</option>
                <option value="clicks">Nhiều click tiếp thị</option>
              </select>
            </div>
          </div>

          {/* Bulk Action Bar */}
          <div className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl border transition ${
            selectedIds.length > 0
              ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800'
              : 'bg-white border-slate-200/80 dark:bg-[#111c18] dark:border-slate-800'
          }`}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {selectedIds.length > 0 ? `✅ Đã chọn ${selectedIds.length} bài viết` : 'Tích chọn bài viết để thao tác hàng loạt'}
              </span>
              <button
                type="button"
                onClick={selectAllDraftsOnPage}
                className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 font-bold hover:bg-amber-100 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300"
              >
                Chọn tất cả bài Chờ duyệt (trang này)
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="px-2.5 py-1 rounded-lg text-slate-500 font-bold hover:text-slate-800 dark:hover:text-white"
                >
                  Bỏ chọn
                </button>
              )}
            </div>
            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bulkActing}
                  onClick={() => runBulkAction('approve')}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50"
                >
                  <Icon name="check" size={13} />
                  <span>{bulkActing ? 'Đang xử lý...' : `Duyệt ${selectedIds.length} bài đã chọn`}</span>
                </button>
                <button
                  type="button"
                  disabled={bulkActing}
                  onClick={() => runBulkAction('unpublish')}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-sm disabled:opacity-50"
                >
                  Gỡ về Chờ duyệt
                </button>
                <button
                  type="button"
                  disabled={bulkActing}
                  onClick={() => runBulkAction('delete')}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm disabled:opacity-50"
                >
                  <Icon name="trash" size={12} />
                  <span>Xóa</span>
                </button>
              </div>
            )}
          </div>

          {/* Posts Table */}
          <div className="rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="pl-4 pr-1 py-3 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={allOnPageSelected}
                        onChange={toggleSelectAllOnPage}
                        title="Chọn tất cả bài trên trang này"
                        className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </th>
                    <th className="px-4 py-3 w-16 text-center">Ảnh</th>
                    <th className="px-4 py-3">Tiêu đề bài viết &amp; Slug</th>
                    <th className="px-3 py-3 w-36">Chuyên mục</th>
                    <th className="px-3 py-3 w-28 text-center">Lượt đọc / Click</th>
                    <th className="px-3 py-3 w-28 text-center">Trạng thái</th>
                    <th className="px-4 py-3 w-36 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingPosts ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-12 text-center text-slate-400">
                        <Icon name="refresh" size={20} className="animate-spin inline-block mr-2" />
                        Đang tải danh sách bài viết...
                      </td>
                    </tr>
                  ) : posts.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-12 text-center text-slate-400">
                        Không tìm thấy bài viết nào phù hợp với bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    posts.map((p) => (
                      <tr key={p.id} className={`transition ${selectedIds.includes(p.id) ? 'bg-emerald-50/70 dark:bg-emerald-950/20' : 'hover:bg-slate-50/60 dark:hover:bg-slate-900/40'}`}>
                        {/* Select Checkbox */}
                        <td className="pl-4 pr-1 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() => toggleSelectPost(p.id)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>
                        {/* Cover Image */}
                        <td className="px-4 py-3 text-center">
                          <div className="relative group w-14 h-12 mx-auto">
                            <img
                              src={p.cover_url || '/placeholder.png'}
                              alt=""
                              onError={(e) => { e.target.src = '/blog_covers/post_1_1774169503175.png'; }}
                              className="w-14 h-12 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                            />
                            <button
                              type="button"
                              onClick={() => handleRefreshCover(p)}
                              disabled={refreshingCoverId === p.id}
                              title="Tìm & đổi ảnh bìa HD mới sát tiêu đề bài viết (1-Click)"
                              className="absolute inset-0 bg-black/65 text-white rounded-lg opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-[10px] font-bold"
                            >
                              {refreshingCoverId === p.id ? '...' : '🖼️ Đổi'}
                            </button>
                          </div>
                        </td>

                        {/* Title & Slug */}
                        <td className="px-4 py-3 max-w-md">
                          <a
                            href={`https://cashzone.vn/blog/${p.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 line-clamp-2 leading-relaxed"
                          >
                            {p.title}
                          </a>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                            <span className="font-mono truncate max-w-[240px]">/{p.slug}</span>
                            <span>•</span>
                            <span>{new Date(p.created_at).toLocaleDateString('vi-VN')}</span>
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-3 py-3">
                          <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {p.category || 'Mẹo Săn Sale'}
                          </span>
                        </td>

                        {/* Views / Clicks */}
                        <td className="px-3 py-3 text-center">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {(p.views || 0).toLocaleString()} <span className="text-[10px] text-slate-400 font-normal">views</span>
                          </div>
                          <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            {p.total_clicks || 0} <span className="text-[10px] text-slate-400 font-normal">clicks</span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-3 py-3 text-center">
                          {p.published ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Đã xuất bản
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                              Chờ duyệt
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!p.published && (
                              <button
                                type="button"
                                onClick={() => handleApprove(p.id)}
                                disabled={approvingId === p.id}
                                title="Duyệt bài viết lên web ngay"
                                className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400 transition"
                              >
                                <Icon name="check" size={14} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRefreshCover(p)}
                              disabled={refreshingCoverId === p.id}
                              title="Tìm & Đổi ảnh bìa HD mới theo tiêu đề bài viết"
                              className="px-2 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 transition text-[10px] font-bold flex items-center gap-1"
                            >
                              <Icon name="refresh" size={12} className={refreshingCoverId === p.id ? 'animate-spin' : ''} />
                              <span>Đổi ảnh</span>
                            </button>

                            <a
                              href={`https://cashzone.vn/blog/${p.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Xem bài viết trên web"
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 transition"
                            >
                              <Icon name="externalLink" size={14} />
                            </a>

                            <button
                              type="button"
                              onClick={() => setEditModalPost({ ...p })}
                              title="Chỉnh sửa bài viết"
                              className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-400 transition"
                            >
                              <Icon name="edit" size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(p.id)}
                              title="Xóa bài viết"
                              className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-400 transition"
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <div>
                Hiển thị <strong>{posts.length}</strong> / <strong>{totalPostsCount}</strong> bài viết
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Trang trước
                </button>
                <span className="px-3 py-1.5 font-bold text-slate-700 dark:text-slate-300">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Trang sau
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: TIẾN TRÌNH CÀO BÀI LIVE (AUTOBLOG QUEUE & GOOGLE TRENDS) */}
      {/* ========================================================================= */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          {/* Bulk Multi-Keyword & Multi-URL Enqueue Box */}
          <form onSubmit={handleEnqueue} className="p-5 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Icon name="plus" size={16} className="text-emerald-500" />
                <span>Cào Hàng Loạt Nhiều Từ Khóa &amp; Nhiều Link Báo (Lọc Trùng Lặp + Ảnh Bìa HD Sát Tiêu Đề)</span>
              </h4>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                ⚡ Hỗ trợ dán nhiều dòng cùng lúc (Từ khóa + Link báo)
              </span>
            </div>

            <textarea
              rows={4}
              required
              value={crawlInput}
              onChange={(e) => setCrawlInput(e.target.value)}
              placeholder={"Nhập mỗi dòng 1 Từ khóa SEO hoặc 1 Link bài báo (có thể trộn lẫn nhiều từ khóa và nhiều link):\nVí dụ:\niPhone 17 Pro Max giảm giá\nmáy hút ẩm mùa nồm loại nào tốt\nhttps://vnexpress.net/...\nhttps://dantri.com.vn/..."}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium leading-relaxed"
            />

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Số bài cào / 1 từ khóa:</span>
                  <select
                    value={articlesPerKeyword}
                    onChange={(e) => setArticlesPerKeyword(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-300 font-black focus:outline-none"
                  >
                    <option value={1}>1 bài / từ khóa</option>
                    <option value={2}>2 bài khác nhau / từ khóa</option>
                    <option value={3}>3 bài khác nhau / từ khóa (Khuyên dùng)</option>
                    <option value={4}>4 bài khác nhau / từ khóa (Độ phủ cao)</option>
                    <option value={5}>5 bài khác nhau / từ khóa</option>
                    <option value={6}>6 bài khác nhau / từ khóa</option>
                  </select>
                </div>

                <select
                  value={crawlMode}
                  onChange={(e) => setCrawlMode(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white font-medium focus:outline-none"
                >
                  <option value="cashzone_seo">Chế độ Mega SEO 60/40 + Quảng Cáo CashZone (Khuyên dùng)</option>
                  <option value="marketing">Chế độ Tin Tức &amp; Marketing</option>
                  <option value="auto">Chế độ Tự Động Phân Tách Link</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submittingCrawl || !crawlInput.trim()}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <Icon name="check" size={14} />
                <span>{submittingCrawl ? 'Đang phân tích & lọc trùng...' : `🚀 Cào Ngay (${articlesPerKeyword} bài/key)`}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              💡 <em>Với mỗi từ khóa, hệ thống tự động tìm các bài báo có lượt đề xuất tốt nhất, <strong>so sánh chéo Jaccard Shingle để lọc bỏ bài trùng lặp</strong>, chia thành {articlesPerKeyword} góc tiếp cận độc lập, tự tìm <strong>ảnh bìa HD + 2 ảnh minh họa trong bài</strong> sát tiêu đề và lồng ghép khéo léo quảng cáo hoàn tiền CashZone 25.8%.</em>
            </p>
          </form>

          {/* Google Trends Vietnam Live Panel */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>🔥 Xu Hướng Google Trends Việt Nam Đang Thịnh Hành (Real-time)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    LIVE RSS VN
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tích chọn 1 hoặc nhiều từ khóa xu hướng đang có lượng tìm kiếm đột biến để cào tự động {articlesPerKeyword} bài viết/key không trùng lặp.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {selectedTrends.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleCrawlSelectedTrends()}
                    disabled={submittingTrends}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition shadow-sm flex items-center gap-1.5"
                  >
                    <Icon name="bolt" size={13} />
                    <span>
                      {submittingTrends
                        ? 'Đang đưa vào hàng đợi...'
                        : `🚀 Cào ${selectedTrends.length} Trend Đã Chọn (${selectedTrends.length * articlesPerKeyword} bài)`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={fetchGoogleTrends}
                  disabled={loadingTrends}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1"
                >
                  <Icon name="refresh" size={12} className={loadingTrends ? 'animate-spin' : ''} />
                  <span>Cập nhật Trend</span>
                </button>
              </div>
            </div>

            {loadingTrends && googleTrends.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <Icon name="refresh" size={18} className="animate-spin inline-block mr-2" />
                Đang lấy dữ liệu xu hướng tìm kiếm trực tiếp từ Google Trends Việt Nam...
              </div>
            ) : googleTrends.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                Chưa tải được danh sách Google Trends. Nhấn &quot;Cập nhật Trend&quot; để thử lại.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {googleTrends.map((t, idx) => {
                  const isSelected = selectedTrends.includes(t.keyword);
                  const topNews = Array.isArray(t.newsItems) && t.newsItems[0] ? t.newsItems[0] : null;
                  return (
                    <div
                      key={`${t.keyword}-${idx}`}
                      onClick={() => toggleSelectTrend(t.keyword)}
                      className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${
                        isSelected
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30'
                          : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 bg-slate-50/50 dark:bg-slate-900/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="mt-1 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-black text-xs text-slate-900 dark:text-white truncate">
                            #{idx + 1}. {t.keyword}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                            🔥 {t.traffic || 'Hot'}
                          </span>
                        </div>
                        {topNews && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-1" title={topNews.title}>
                            📰 {topNews.title}
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] text-slate-400">
                            {Array.isArray(t.newsItems) ? `${t.newsItems.length} nguồn báo đề xuất` : 'Xu hướng tìm kiếm'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCrawlSelectedTrends([t.keyword]);
                            }}
                            className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 underline"
                          >
                            + Cào {articlesPerKeyword} bài ngay
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live Queue Table */}
          <div className="rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Tiến Trình Xử Lý Hàng Đợi Thời Gian Thực (Tự động cập nhật mỗi 5s)
                </h4>
              </div>
              <button
                type="button"
                onClick={fetchQueue}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white flex items-center gap-1"
              >
                <Icon name="refresh" size={12} className={loadingQueue ? 'animate-spin' : ''} />
                Làm mới
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 w-16">ID</th>
                    <th className="px-4 py-3">Từ khóa / URL Nguồn</th>
                    <th className="px-3 py-3 w-48">Tiến trình xử lý</th>
                    <th className="px-3 py-3 w-28 text-center">Trạng thái</th>
                    <th className="px-3 py-3 w-32">Thời gian</th>
                    <th className="px-4 py-3 w-24 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {queue.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-4 py-12 text-center text-slate-400">
                        Hàng đợi trống. Nhập từ khóa phía trên để bắt đầu cào bài mới.
                      </td>
                    </tr>
                  ) : (
                    queue.map((item) => {
                      const isPending = item.status === 'pending';
                      const isRunning = item.status === 'crawling' || item.status === 'rewriting' || item.status === 'moderating' || item.status === 'generating_image';
                      const isCompleted = item.status === 'completed';
                      const isFailed = item.status === 'failed' || item.status === 'skipped';

                      let stepLabel = 'Chờ xử lý';
                      let stepColor = 'text-slate-500';
                      let progressPct = item.progress || 0;

                      if (item.step === 'crawling') {
                        stepLabel = '🕷️ Đang cào dữ liệu & ảnh...';
                        stepColor = 'text-blue-600 dark:text-blue-400';
                        progressPct = Math.max(progressPct, 20);
                      } else if (item.step === 'ai_writing') {
                        stepLabel = '🧠 AI đang viết bài & chuẩn hóa SEO...';
                        stepColor = 'text-purple-600 dark:text-purple-400';
                        progressPct = Math.max(progressPct, 50);
                      } else if (item.step === 'seo_moderating') {
                        stepLabel = '🛡️ Kiểm duyệt SEO & Heading...';
                        stepColor = 'text-teal-600 dark:text-teal-400';
                        progressPct = Math.max(progressPct, 70);
                      } else if (item.step === 'image_processing') {
                        stepLabel = '🎨 Tải & xử lý ảnh minh họa...';
                        stepColor = 'text-amber-600 dark:text-amber-400';
                        progressPct = Math.max(progressPct, 85);
                      } else if (isCompleted) {
                        stepLabel = '✅ Đã hoàn thành 100%';
                        stepColor = 'text-emerald-600 dark:text-emerald-400';
                        progressPct = 100;
                      } else if (isFailed) {
                        stepLabel = item.error_msg ? `Lỗi: ${item.error_msg.slice(0, 35)}...` : '❌ Thất bại';
                        stepColor = 'text-red-500';
                      }

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition">
                          <td className="px-4 py-3 font-mono text-slate-400 font-bold">
                            #{item.id}
                          </td>

                          <td className="px-4 py-3 max-w-sm">
                            <div className="font-bold text-slate-900 dark:text-white line-clamp-1">
                              {item.url}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Chế độ: <span className="font-semibold text-slate-600 dark:text-slate-300">{item.mode}</span>
                            </div>
                          </td>

                          <td className="px-3 py-3">
                            <div className={`text-[11px] font-bold ${stepColor} mb-1 flex items-center justify-between`}>
                              <span>{stepLabel}</span>
                              <span className="font-mono text-[10px]">{progressPct}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isCompleted ? 'bg-emerald-500' : (isFailed ? 'bg-red-500' : 'bg-gradient-to-r from-blue-500 to-indigo-600')
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </td>

                          <td className="px-3 py-3 text-center">
                            {isCompleted && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Hoàn thành
                              </span>
                            )}
                            {isRunning && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 animate-pulse">
                                Đang chạy
                              </span>
                            )}
                            {isPending && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                                Chờ tới lượt
                              </span>
                            )}
                            {isFailed && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                                Bị lỗi / Bỏ qua
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 text-slate-400 text-[11px]">
                            {item.created_at ? new Date(item.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'}
                          </td>

                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {isFailed && (
                                <button
                                  type="button"
                                  onClick={() => handleRetryQueue(item.id)}
                                  title="Thử lại tác vụ này"
                                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 transition"
                                >
                                  <Icon name="refresh" size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteQueue(item.id)}
                                title="Xóa khỏi hàng đợi"
                                className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-red-50 hover:text-red-600 transition"
                              >
                                <Icon name="trash" size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CẤU HÌNH CÀO TỰ ĐỘNG & CHẾ ĐỘ DUYỆT BÀI */}
      {/* ========================================================================= */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
            <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Icon name="settings" size={18} className="text-emerald-500" />
              <span>Cấu Hình Tự Động Hóa &amp; Cơ Chế Phê Duyệt Nội Dung</span>
            </h4>

            {/* Approval Mode */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                1. Chế Độ Phê Duyệt Bài Viết Sau Khi Cào (Approval Mode):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                  autoSettings.approval_mode === 'auto'
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200 font-bold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-600'
                }`}>
                  <input
                    type="radio"
                    name="approval_mode"
                    value="auto"
                    checked={autoSettings.approval_mode === 'auto'}
                    onChange={() => setAutoSettings(prev => ({ ...prev, approval_mode: 'auto' }))}
                    className="mt-0.5 text-emerald-600"
                  />
                  <div>
                    <div className="text-xs font-bold">🟢 Tự Động Duyệt (Auto-Approve)</div>
                    <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                      Bài viết cào xong tự động xuất bản ngay lên website để độc giả đọc và Google index 24/7.
                    </div>
                  </div>
                </label>

                <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                  autoSettings.approval_mode === 'manual'
                    ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 font-bold'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-600'
                }`}>
                  <input
                    type="radio"
                    name="approval_mode"
                    value="manual"
                    checked={autoSettings.approval_mode === 'manual'}
                    onChange={() => setAutoSettings(prev => ({ ...prev, approval_mode: 'manual' }))}
                    className="mt-0.5 text-amber-600"
                  />
                  <div>
                    <div className="text-xs font-bold">🟡 Duyệt Thủ Công (Manual Review)</div>
                    <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                      Bài viết được lưu ở trạng thái bản nháp. Admin kiểm tra trước rồi mới bấm duyệt đưa lên web.
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {/* Daily Post Limit & Hours */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  2. Số lượng bài viết cào tự động tối đa mỗi ngày:
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={autoSettings.daily_post_limit}
                  onChange={(e) => setAutoSettings(prev => ({ ...prev, daily_post_limit: Number(e.target.value) || 5 }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">Đề xuất: 3 - 6 bài/ngày để tránh bị Google coi là spam nội dung.</p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  3. Khung giờ quét tin tự động trong ngày:
                </label>
                <input
                  type="text"
                  value={autoSettings.posting_hours}
                  onChange={(e) => setAutoSettings(prev => ({ ...prev, posting_hours: e.target.value }))}
                  placeholder="07:00,12:00,18:00"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                />
                <p className="text-[10px] text-slate-400 mt-1">Các mốc giờ quét RSS, cách nhau bằng dấu phẩy.</p>
              </div>
            </div>

            {/* Major News Sources */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                4. Nguồn Báo Chí &amp; Tin Tức Chính Thống Lớn Tại Việt Nam (Bật / Tắt):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { key: 'vnexpress', label: 'VnExpress (Số Hóa & Kinh Doanh)', badge: 'Báo uy tín #1' },
                  { key: 'dantri', label: 'Dân Trí (Tiêu Dùng & Công Nghệ)', badge: 'Độc giả lớn' },
                  { key: 'tuoitre', label: 'Tuổi Trẻ (Đời Sống Số & Du Lịch)', badge: 'Chính thống' },
                  { key: 'cafef', label: 'CafeF (Tài Chính & Tiêu Dùng)', badge: 'Thị trường' },
                  { key: 'genk', label: 'GenK (Đồ Chơi Số & Thiết Bị)', badge: 'Chuyên công nghệ' },
                  { key: 'kenh14', label: 'Kênh 14 (Mẹo Mua Sắm & Gen Z)', badge: 'Bắt trend' },
                ].map((s) => (
                  <label key={s.key} className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSettings.news_sources[s.key] !== false}
                      onChange={(e) => setAutoSettings(prev => ({
                        ...prev,
                        news_sources: { ...prev.news_sources, [s.key]: e.target.checked }
                      }))}
                      className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{s.label}</div>
                      <div className="text-[10px] text-slate-400">{s.badge}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Copyright & SEO Guidelines */}
            <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200 space-y-2 leading-relaxed">
              <div className="font-bold flex items-center gap-1.5 text-blue-800 dark:text-blue-300">
                <span>🛡️</span> BẢO ĐẢM BẢN QUYỀN &amp; TỐI ƯU GOOGLE SEO TOP 1 TỪ KHÓA RỘNG
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px]">
                <li><strong>Ghi nhận nguồn tham khảo:</strong> Hệ thống tự động đính kèm Box bản quyền chuẩn mực ở cuối bài với link trích dẫn nguồn báo chính thống và tuyên bố miễn trừ trách nhiệm.</li>
                <li><strong>AI Tái cấu trúc độc lập:</strong> Không copy nguyên văn câu chữ để tránh thuật toán chống Duplicate Content của Google, tổng hợp thông số và thêm góc nhìn cẩm nang tiêu dùng thực tế.</li>
                <li><strong>Tự động tích hợp Box Sộp Pe/Du lịch:</strong> Tự động quét từ khóa để chèn Box sản phẩm chính hãng Sộp Pe Mall và link hoàn tiền CashZone.</li>
              </ul>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm flex items-center gap-2"
              >
                <Icon name="check" size={14} />
                <span>{savingSettings ? 'Đang lưu cấu hình...' : 'Lưu Thay Đổi Cấu Hình'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: SOẠN THẢO BÀI MỚI */}
      {/* ========================================================================= */}
      {activeTab === 'create' && (
        <form onSubmit={handleCreateSubmit} className="p-6 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <h4 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Icon name="plus" size={18} className="text-emerald-500" />
            <span>Soạn Thảo Bài Viết Mới Chuẩn SEO</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Tiêu đề bài viết:</label>
              <input
                type="text"
                required
                value={createForm.title}
                onChange={(e) => setCreateForm(prev => ({ ...prev, title: e.target.value }))}
                placeholder="VD: Cẩm nang săn sale Sộp Pe 11/11 hoàn tiền kép..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Chuyên mục:</label>
              <select
                value={createForm.category}
                onChange={(e) => setCreateForm(prev => ({ ...prev, category: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white font-medium focus:outline-none"
              >
                {CATEGORIES.filter(c => c !== 'Tất cả').map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2 space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">URL Ảnh Bìa (Cover Image):</label>
              <input
                type="url"
                value={createForm.coverUrl}
                onChange={(e) => setCreateForm(prev => ({ ...prev, coverUrl: e.target.value }))}
                placeholder="https://images.unsplash.com/... hoặc đường dẫn ảnh tĩnh"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Trạng thái đăng:</label>
              <select
                value={createForm.published}
                onChange={(e) => setCreateForm(prev => ({ ...prev, published: Number(e.target.value) }))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white font-medium focus:outline-none"
              >
                <option value={1}>Xuất bản công khai ngay</option>
                <option value={0}>Lưu bản nháp chờ duyệt</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Tóm tắt ngắn (Excerpt / Meta Description):</label>
            <input
              type="text"
              value={createForm.excerpt}
              onChange={(e) => setCreateForm(prev => ({ ...prev, excerpt: e.target.value }))}
              placeholder="Tóm tắt ngắn 150-160 ký tự hiển thị trên Google..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Nội dung bài viết (Hỗ trợ HTML &amp; Heading H2, H3, Bảng):</label>
              <span className="text-[11px] text-slate-400">Độ dài: {createForm.content.length} ký tự</span>
            </div>
            <textarea
              required
              rows={12}
              value={createForm.content}
              onChange={(e) => setCreateForm(prev => ({ ...prev, content: e.target.value }))}
              placeholder="Nhập nội dung bài viết định dạng HTML hoặc Markdown..."
              className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white font-mono leading-relaxed focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={creating}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition shadow-sm flex items-center gap-2"
            >
              <Icon name="check" size={14} />
              <span>{creating ? 'Đang tạo bài...' : 'Đăng Bài Viết'}</span>
            </button>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: NUÔI BOT TỰ HỌC & VIẾT BÀI AI CHUYÊN SÂU (SO SÁNH / GẮN LINK) */}
      {/* ========================================================================= */}
      {activeTab === 'ai_studio' && (
        <div className="space-y-6">
          {/* Phần 1: Viết Bài AI Tự Động So Sánh & Gắn Link Kết Hợp */}
          <form
            onSubmit={handleSmartGeneratePost}
            className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 text-white border border-indigo-500/30 shadow-xl space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10px] font-black uppercase tracking-wider mb-1.5">
                  <span>⚡ AI Smart Blog &amp; Affiliate Writer v2.0</span>
                  <span>•</span>
                  <span>100% Ảnh HD Đúng Chủ Đề</span>
                </div>
                <h4 className="text-base sm:text-lg font-black text-white">
                  Giao Việc Cho Bot Tự Viết Bài So Sánh &amp; Gắn Link Kết Hợp (Xuất Bản Ngay)
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  Bot sử dụng bộ nhớ đã học + kho ảnh ngữ cảnh HD chống ảnh rác để tự lập bảng so sánh, nhúng nút CTA gắn link mở thẻ / hoàn tiền kép và xuất bản trong 3 giây.
                </p>
              </div>
            </div>

            {/* Gợi ý nhanh */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-indigo-200">Mẫu chủ đề 1-click:</span>
              {[
                {
                  label: '💳 Top 6 Thẻ Ngân Hàng & Thẻ Tín Dụng Hoàn Tiền',
                  prompt: 'So sánh Top 6 thẻ ngân hàng & thẻ tín dụng hoàn tiền (Cashback) đáng mở nhất 2026 kèm bảng so sánh & gắn link kết hợp mở thẻ nhận thưởng',
                },
                {
                  label: '🛍️ So Sánh Sộp Pe vs Tóp Tóp Sốp Hoàn Tiền Kép',
                  prompt: 'So sánh săn sale Sộp Pe Mall và Tóp Tóp Sốp 2026: Mua sàn nào rẻ hơn, cách dán link nhận hoàn tiền kép CashZone tới 30%',
                },
                {
                  label: '📈 Giá Vàng, Tỷ Giá USD & Gửi Tiết Kiệm Số Lãi Cao',
                  prompt: 'Phân tích giá vàng, tỷ giá USD hôm nay và so sánh các ngân hàng số (Cake, TPBank, MBBank) gửi tiết kiệm & chi tiêu hoàn tiền tốt nhất',
                },
              ].map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAiStudioPrompt(preset.prompt)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-indigo-200">
                  Yêu cầu chủ đề bài viết / so sánh cho Bot thực hiện:
                </label>
                <textarea
                  rows={3}
                  required
                  value={aiStudioPrompt}
                  onChange={(e) => setAiStudioPrompt(e.target.value)}
                  placeholder="VD: Viết bài so sánh thẻ ngân hàng MBBank, TPBank EVO, Cake, VIB gắn link kết hợp mở thẻ nhận thưởng..."
                  className="w-full p-3.5 rounded-xl bg-slate-950/70 border border-indigo-400/30 text-xs sm:text-sm text-white font-semibold placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-emerald-300">
                  Gắn thêm Link Kết Hợp tùy chỉnh (Tùy chọn - Bot tự nhớ):
                </label>
                <textarea
                  rows={3}
                  value={aiStudioLinks}
                  onChange={(e) => setAiStudioLinks(e.target.value)}
                  placeholder={`MBBank: https://cashzone.vn/earn?partner=mbbank | Thưởng 150K\nTPBank EVO: https://cashzone.vn/earn?partner=tpbank | Hoàn 10%`}
                  className="w-full p-3 rounded-xl bg-slate-950/70 border border-emerald-400/30 text-[11px] text-emerald-100 font-mono placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[11px] text-slate-300">
                💡 Bạn cũng có thể nhắn trực tiếp qua <strong>Telegram Bot</strong> (<code>/vietbai &lt;chủ đề&gt;</code>) hoặc <strong>Trợ Lý Admin Ops AI</strong> ở góc phải màn hình.
              </div>
              <button
                type="submit"
                disabled={generatingSmartPost}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 disabled:opacity-50 text-white font-black text-xs sm:text-sm shadow-lg transition flex items-center gap-2 cursor-pointer"
              >
                <span>{generatingSmartPost ? '⏳ Bot đang viết bài & chọn ảnh HD...' : '🚀 Cho Bot Viết Bài & Xuất Bản Ngay'}</span>
              </button>
            </div>

            {lastGeneratedPost && (
              <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-400/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {lastGeneratedPost.cover_url && (
                    <img
                      src={lastGeneratedPost.cover_url}
                      alt={lastGeneratedPost.title}
                      className="w-16 h-12 rounded-lg object-cover border border-emerald-400/30 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase text-emerald-300">
                      ✅ Đã xuất bản thành công (ID #{lastGeneratedPost.id}) · Chủ đề ảnh: {lastGeneratedPost.clusterId}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white truncate">
                      {lastGeneratedPost.title}
                    </div>
                  </div>
                </div>
                <a
                  href={`/blog/${lastGeneratedPost.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 transition"
                >
                  Xem bài viết ↗
                </a>
              </div>
            )}
          </form>

          {/* Phần 2: Nuôi Bot Tự Học & Quản Lý Kho Link Kết Hợp (Affiliate Memory) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Cột trái: Quy tắc kiến thức & phong cách viết đã dạy cho Bot */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h5 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>🧠</span>
                    <span>Bộ Nhớ Tự Học Của Bot ({botMemory.learnedRules?.length || 0} Quy Tắc)</span>
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Mọi kiến thức bạn dạy tại đây (hoặc qua lệnh <code>/daybot</code> trên Telegram) được Bot ghi nhớ vĩnh viễn khi viết bài.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchBotMemory}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  {loadingMemory ? 'Đang tải...' : 'Làm mới'}
                </button>
              </div>

              <form onSubmit={handleTeachBotRule} className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  + Dạy thêm quy tắc / kiến thức mới cho Bot:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newRuleText}
                    onChange={(e) => setNewRuleText(e.target.value)}
                    placeholder="VD: Khi viết bài thẻ tín dụng luôn ưu tiên giới thiệu MBBank và TPBank EVO ở đầu bài..."
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-ink dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={savingMemory || !newRuleText.trim()}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shrink-0 transition cursor-pointer"
                  >
                    Dạy Bot
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {(botMemory.learnedRules || []).map((rule) => (
                  <div
                    key={rule.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 flex items-start justify-between gap-2.5 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="text-slate-800 dark:text-slate-200 font-medium leading-relaxed">
                        {rule.text}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Nguồn: {rule.source || 'admin'} · {rule.learnedAt ? new Date(rule.learnedAt).toLocaleString('vi-VN') : 'Mặc định'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMemoryRule(rule.id)}
                      className="text-slate-400 hover:text-red-600 font-bold text-xs px-1.5 py-0.5 rounded"
                      title="Xóa quy tắc này"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột phải: Kho Link Kết Hợp (Affiliate Links) tự động nhúng vào bài viết */}
            <div className="p-5 rounded-2xl bg-white dark:bg-[#111c18] border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div>
                <h5 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>🔗</span>
                  <span>Kho Link Kết Hợp Tự Động Nhúng ({Object.keys(botMemory.affiliateLinks || {}).length} Chiến Dịch)</span>
                </h5>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Khi Bot viết bài so sánh thẻ ngân hàng hoặc sàn TMĐT, các link dưới đây sẽ tự động được gắn vào Bảng so sánh &amp; Nút đăng ký.
                </p>
              </div>

              <form onSubmit={handleSaveAffiliateLinkMemory} className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-2.5">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Cập nhật hoặc Thêm Link Chiến Dịch Mở Thẻ / Affiliate:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newLinkKey}
                    onChange={(e) => setNewLinkKey(e.target.value)}
                    placeholder="Mã định danh (vd: mbbank, tpbank, cake...)"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                  <input
                    type="text"
                    value={newLinkName}
                    onChange={(e) => setNewLinkName(e.target.value)}
                    placeholder="Tên hiển thị (VD: MBBank Hybrid)"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>
                <input
                  type="url"
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  placeholder="URL Affiliate / Link kết hợp (https://...)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newLinkReward}
                    onChange={(e) => setNewLinkReward(e.target.value)}
                    placeholder="Ưu đãi hiển thị (VD: Thưởng 150K + Hoàn tiền 10%)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={savingMemory}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition cursor-pointer"
                  >
                    Lưu Link
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {Object.entries(botMemory.affiliateLinks || {}).map(([key, item]) => (
                  <div
                    key={key}
                    onClick={() => {
                      setNewLinkKey(key);
                      setNewLinkName(item.name || key);
                      setNewLinkUrl(item.url || '');
                      setNewLinkReward(item.reward || '');
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/90 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800 cursor-pointer transition flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        <span className="uppercase text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 mr-1.5">
                          {key}
                        </span>
                        {item.name}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold truncate mt-0.5">
                        🎁 {item.reward}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono truncate">
                        {item.url}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-600 shrink-0">Sửa</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL CHỈNH SỬA NHANH (QUICK EDIT) */}
      {/* ========================================================================= */}
      {editModalPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111c18] dark:border dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h4 className="font-black text-ink dark:text-white text-base">
                Chỉnh Sửa Bài Viết #{editModalPost.id}
              </h4>
              <button
                type="button"
                onClick={() => setEditModalPost(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tiêu đề:</label>
                <input
                  type="text"
                  required
                  value={editModalPost.title}
                  onChange={(e) => setEditModalPost({ ...editModalPost, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Chuyên mục:</label>
                  <select
                    value={editModalPost.category || 'Mẹo Săn Sale'}
                    onChange={(e) => setEditModalPost({ ...editModalPost, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  >
                    {CATEGORIES.filter(c => c !== 'Tất cả').map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Trạng thái:</label>
                  <select
                    value={editModalPost.published ? 1 : 0}
                    onChange={(e) => setEditModalPost({ ...editModalPost, published: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value={1}>🟢 Đã xuất bản lên web</option>
                    <option value={0}>🟡 Bản nháp chờ duyệt</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Ảnh bìa (Cover URL):</label>
                <input
                  type="text"
                  value={editModalPost.cover_url || ''}
                  onChange={(e) => setEditModalPost({ ...editModalPost, cover_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Tóm tắt ngắn:</label>
                <input
                  type="text"
                  value={editModalPost.excerpt || ''}
                  onChange={(e) => setEditModalPost({ ...editModalPost, excerpt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Nội dung HTML:</label>
                <textarea
                  rows={8}
                  value={editModalPost.content || ''}
                  onChange={(e) => setEditModalPost({ ...editModalPost, content: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditModalPost(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={editing}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                >
                  {editing ? 'Đang lưu...' : 'Lưu Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL XÁC NHẬN XÓA BÀI VIẾT */}
      {/* ========================================================================= */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111c18] dark:border dark:border-slate-800 space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto text-xl font-bold">
              ✕
            </div>
            <div>
              <h4 className="font-black text-slate-900 dark:text-white text-base">Xác Nhận Xóa Bài Viết?</h4>
              <p className="text-xs text-slate-500 mt-1">
                Hành động này sẽ xóa vĩnh viễn bài viết #{deleteConfirmId} khỏi hệ thống CashZone.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleDeletePost}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition shadow-sm"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
