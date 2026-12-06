import { useEffect, useState, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { blogApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import SeoHead from '../components/SeoHead';

export default function Blog() {
  const { slug } = useParams();
  if (slug) return <BlogPost slug={slug} />;
  return <BlogList />;
}

const SORT_TABS = [
  { key: 'trending', label: '🔥 Thịnh hành' },
  { key: 'views', label: '⭐ Xem nhiều nhất' },
  { key: 'comments', label: '💬 Thảo luận sôi nổi' },
  { key: 'latest', label: '🏷️ Mới nhất' },
];

function BlogList() {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const cat = params.get('category') || '';
  const sort = params.get('sort') || 'trending';
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalPosts, setTotalPosts] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setPage(1);
    blogApi
      .list({ category: cat || undefined, sort, page: 1, limit: 24 })
      .then((d) => {
        setPosts(d.posts || []);
        setHasMore(Boolean(d.pagination?.hasMore));
        setTotalPosts(d.pagination?.total || (d.posts || []).length);
      })
      .catch(console.error);
  }, [cat, sort]);

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    blogApi
      .list({ category: cat || undefined, sort, page: nextPage, limit: 24 })
      .then((d) => {
        setPosts((prev) => [...prev, ...(d.posts || [])]);
        setPage(nextPage);
        setHasMore(Boolean(d.pagination?.hasMore));
      })
      .catch(console.error)
      .finally(() => setLoadingMore(false));
  };

  useEffect(() => {
    blogApi.categories?.().then((d) => setCategories(d.categories || [])).catch(() => {});
  }, []);

  const filteredPosts = useMemo(() => {
    if (!search.trim()) return posts;
    const q = search.toLowerCase();
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.excerpt && p.excerpt.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
    );
  }, [posts, search]);

  const updateFilter = (nextCat, nextSort) => {
    const next = {};
    if (nextCat) next.category = nextCat;
    if (nextSort && nextSort !== 'trending') next.sort = nextSort;
    setParams(next);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 pb-20">
      <SeoHead
        title="Blog Mẹo Mua Sắm, Săn Mã Giảm Giá Sộp Pe & Cashback 2026 | CashZone"
        description="Cẩm nang tổng hợp mẹo săn voucher Sộp Pe, Tóp Tóp Sốp, hướng dẫn tạo link hoàn tiền và rút tiền mặt 0đ phí tại CashZone.vn"
        path="/blog"
      />

      {/* Hero Banner Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-800 p-6 sm:p-8 text-white shadow-2xl">
        <div className="relative z-10 max-w-3xl">
          <span className="inline-block rounded-full bg-white/20 px-3.5 py-1 text-xs font-black uppercase tracking-wider backdrop-blur-md">
            📚 Cẩm Nang Mua Sắm Thông Minh 2026
          </span>
          <h1 className="mt-3 text-3xl font-black sm:text-5xl leading-tight">
            Blog Hoàn Tiền Sộp Pe &amp; Mẹo Săn Sale
          </h1>
          <p className="mt-3 text-emerald-100 text-sm sm:text-base leading-relaxed">
            Hướng dẫn tạo link hoàn tiền tự động 25.8%, kiểm tra vùng giá đáy/đỉnh, gộp voucher và bí quyết tiết kiệm hàng triệu đồng mỗi tháng từ chuyên gia CashZone.vn.
          </p>

          {/* Search Box */}
          <div className="mt-6 flex max-w-md items-center rounded-2xl bg-white/10 p-1.5 backdrop-blur-md border border-white/20">
            <input
              type="text"
              placeholder="Tìm bài viết (Sộp Pe, Tóp Tóp, voucher, hoàn tiền...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent px-3 py-2 text-sm text-white placeholder-emerald-100/70 focus:outline-none"
            />
            <button
              type="button"
              className="shrink-0 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-black text-emerald-800 shadow-md cursor-pointer hover:bg-emerald-50 transition"
            >
              Tìm kiếm
            </button>
          </div>
        </div>
      </div>

      {/* Smart Engagement Sorting Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {SORT_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => updateFilter(cat, tab.key)}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                sort === tab.key
                  ? 'bg-slate-900 text-amber-300 dark:bg-emerald-600 dark:text-white shadow-md'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800/80 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="text-xs font-semibold text-slate-400">
          Hiển thị {filteredPosts.length} / {totalPosts || posts.length} bài viết chuyên sâu
        </div>
      </div>

      {/* 5 Canonical Topic Silos Filter */}
      {categories.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 mr-1">Chuyên mục:</span>
          <button
            type="button"
            onClick={() => updateFilter('', sort)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
              !cat
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Tất cả
          </button>
          {categories.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => updateFilter(c.name, sort)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                cat === c.name
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {c.name} ({c.count})
            </button>
          ))}
        </div>
      )}

      {/* Blog Cards Grid */}
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {filteredPosts.map((p) => (
          <Link
            key={p.id}
            to={`/blog/${p.slug}`}
            className="group flex flex-col overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-900/60 dark:border-slate-800"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
              {p.coverUrl ? (
                <img
                  src={p.coverUrl}
                  alt={p.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src =
                      'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80';
                  }}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-500 to-teal-700 text-3xl font-black text-white">
                  CashZone
                </div>
              )}
              {p.category && (
                <span className="absolute top-3 left-3 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-bold text-emerald-400 backdrop-blur-md shadow-md">
                  {p.category}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h2 className="font-bold text-base text-slate-800 dark:text-white line-clamp-2 group-hover:text-emerald-500 transition">
                  {p.title}
                </h2>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {p.excerpt}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400 font-medium">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                    🔥 {Number(p.views || 0).toLocaleString('vi-VN')}
                  </span>
                  <span className="flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
                    💬 {Number(p.commentsCount || 0)}
                  </span>
                </div>
                <span>{new Date(p.createdAt).toLocaleDateString('vi-VN')}</span>
              </div>
            </div>
          </Link>
        ))}

        {!filteredPosts.length && (
          <div className="col-span-full py-16 text-center text-slate-400">
            Không tìm thấy bài viết nào phù hợp với từ khóa &ldquo;{search}&rdquo;.
          </div>
        )}
      </div>

      {/* Load More Button */}
      {hasMore && !search.trim() && (
        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={loadingMore}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition duration-300 hover:bg-emerald-700 hover:shadow-xl active:scale-95 disabled:opacity-50"
          >
            {loadingMore ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Đang tải thêm bài viết...
              </>
            ) : (
              <>
                <span>Xem thêm bài viết khác</span>
                <span className="text-emerald-200">({posts.length} / {totalPosts})</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

function BlogPost({ slug }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toc, setToc] = useState([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [copiedShare, setCopiedShare] = useState(false);

  // Comments state
  const [comments, setComments] = useState([]);
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [commentSuccess, setCommentSuccess] = useState('');

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight > 0) {
        setScrollProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setLoading(true);
    blogApi
      .get(slug)
      .then((d) => {
        setData(d);
        setLoading(false);

        if (d.post?.content) {
          const regex = /<h2[^>]*>(.*?)<\/h2>/gi;
          const items = [];
          let match;
          let idx = 0;
          while ((match = regex.exec(d.post.content)) !== null) {
            const cleanText = match[1].replace(/<[^>]+>/g, '');
            items.push({ id: `toc-heading-${idx}`, title: cleanText });
            idx++;
          }
          setToc(items);
        }
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });

    blogApi
      .comments?.(slug)
      .then((res) => setComments(res.comments || []))
      .catch(() => setComments([]));
  }, [slug]);

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    setCommentError('');
    setCommentSuccess('');
    if (!commentText.trim() || commentText.trim().length < 3) {
      setCommentError('Vui lòng nhập nội dung bình luận từ 3 ký tự trở lên.');
      return;
    }
    setSubmittingComment(true);
    try {
      const res = await blogApi.postComment(slug, {
        authorName: user?.name || commentName.trim() || 'Thành viên Săn Sale',
        content: commentText.trim(),
      });
      if (res?.comment) {
        setComments((prev) => [res.comment, ...prev]);
        setCommentText('');
        setCommentSuccess('Đã đăng bình luận của bạn thành công!');
      }
    } catch (err) {
      setCommentError(err.message || 'Không thể gửi bình luận lúc này.');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleLikeComment = async (commentId) => {
    try {
      const res = await blogApi.likeComment(slug, commentId);
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, likesCount: res.likesCount } : c))
      );
    } catch {}
  };

  const handleCopyArticleUrl = () => {
    const shareUrl = `https://cashzone.vn/blog/${slug}`;
    navigator.clipboard?.writeText(shareUrl)?.catch?.(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <SeoHead path={`/blog/${slug}`} type="article" />
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
        <p className="mt-3 text-sm font-medium text-slate-500">Đang tải bài viết chuẩn SEO Mega...</p>
      </div>
    );
  }

  const post = data?.post;
  const relatedPosts = data?.relatedPosts || [];

  if (!post) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Bài viết không tồn tại</h2>
        <p className="mt-2 text-sm text-slate-500">
          Bài viết bạn tìm kiếm có thể đã bị xóa hoặc thay đổi đường dẫn.
        </p>
        <Link
          to="/blog"
          className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md"
        >
          ← Quay lại trang Blog
        </Link>
      </div>
    );
  }

  let processedContent = post.content || '';
  let h2Count = 0;
  processedContent = processedContent.replace(/<h2([^>]*)>(.*?)<\/h2>/gi, (_match, attrs, content) => {
    const id = `toc-heading-${h2Count++}`;
    return `<h2 id="${id}" ${attrs}>${content}</h2>`;
  });

  const path = `/blog/${slug}`;
  const desc = post.metaDescription || post.excerpt || post.title;
  const readMins = post.estimatedReadMinutes || 4;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://cashzone.vn/blog/${slug}`,
    },
    headline: post.title,
    description: desc,
    image: post.coverUrl ? [post.coverUrl] : ['https://cashzone.vn/cashzone_logo_1080x1080.jpg'],
    datePublished: post.createdAt,
    dateModified: post.updatedAt || post.createdAt,
    author: {
      '@type': 'Person',
      name: post.author || 'Chuyên Gia Săn Sale CashZone',
    },
    publisher: {
      '@type': 'Organization',
      name: 'CashZone.vn',
      logo: {
        '@type': 'ImageObject',
        url: 'https://cashzone.vn/cashzone_logo_512x512.jpg',
      },
    },
  };

  return (
    <>
      {/* Top Sticky Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-slate-200/40 dark:bg-slate-800/40">
        <div
          className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <article className="mx-auto max-w-4xl px-4 py-10 pb-20">
        <SeoHead
          title={post.metaTitle || `${post.title} | CashZone.vn`}
          description={desc}
          path={path}
          type="article"
          keywords={post.tags?.join(', ') || `${post.title}, hoàn tiền shopee, voucher shopee 2026`}
          articleMeta={{ datePublished: post.createdAt }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-4">
          <Link to="/" className="hover:text-emerald-500">
            Trang chủ
          </Link>
          <span>/</span>
          <Link to="/blog" className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline">
            Blog Hoàn Tiền
          </Link>
          <span>/</span>
          <Link
            to={`/blog?category=${encodeURIComponent(post.category || 'Cẩm Nang Tiết Kiệm')}`}
            className="text-slate-500 dark:text-slate-400 hover:underline"
          >
            {post.category || 'Cẩm Nang Tiết Kiệm'}
          </Link>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-black text-slate-900 dark:text-white sm:text-4xl leading-tight">
          {post.title}
        </h1>

        {/* Author & Engagement Metrics Header */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-700 text-white font-black text-sm shadow-md">
              {(post.author || 'C')[0]}
            </div>
            <div>
              <div className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span>{post.author || 'Chuyên Gia Săn Sale CashZone'}</span>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                  ✓ Đã kiểm chứng
                </span>
              </div>
              <div>
                {new Date(post.createdAt).toLocaleDateString('vi-VN')} · ⏱️ {readMins} phút đọc
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
              🔥 {Number(post.views || 0).toLocaleString('vi-VN')} lượt xem
            </span>
            <a
              href="#blog-comments"
              className="font-semibold text-sky-600 dark:text-sky-400 bg-sky-500/10 px-3 py-1.5 rounded-full border border-sky-500/20 hover:bg-sky-500/20 transition"
            >
              💬 {comments.length} bình luận
            </a>
            <button
              type="button"
              onClick={handleCopyArticleUrl}
              className="font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 hover:bg-slate-200 transition"
            >
              {copiedShare ? '✓ Đã sao chép link' : '🔗 Chia sẻ'}
            </button>
          </div>
        </div>

        {/* Banner Image */}
        {post.coverUrl && (
          <div className="my-6 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md">
            <img
              src={post.coverUrl}
              alt={post.title}
              className="w-full max-h-[450px] object-cover"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src =
                  'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=1200&q=80';
              }}
            />
          </div>
        )}

        {/* Table of Contents (TOC) Box */}
        {toc.length > 0 && (
          <div className="my-6 rounded-2xl bg-slate-50 dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h3 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
              📋 Mục Lục Nội Dung Bài Viết ({toc.length} phần):
            </h3>
            <ul className="mt-3 space-y-1.5 text-sm">
              {toc.map((item, idx) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-medium flex items-center gap-2"
                  >
                    <span className="text-xs text-slate-400 font-bold">{idx + 1}.</span> {item.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Main Rich Content */}
        <div
          className="prose-blog mt-6 text-slate-800 dark:text-slate-200 leading-relaxed space-y-4"
          dangerouslySetInnerHTML={{ __html: processedContent }}
          onClick={(e) => {
            const anchor = e.target.closest('a');
            if (!anchor) return;
            const href = anchor.getAttribute('href') || '';
            if (href.startsWith('#')) return;
            let merchant = 'other';
            if (href.includes('shopee.vn')) merchant = 'shopee';
            else if (href.includes('lazada.vn')) merchant = 'lazada';
            else if (href.includes('tiki.vn')) merchant = 'tiki';
            else if (href.includes('tiktok.com')) merchant = 'tiktok';
            else if (href.includes('agoda.com')) merchant = 'agoda';
            else if (href.includes('vexere.com')) merchant = 'vexere';

            const text = (anchor.innerText || anchor.textContent || '').trim().slice(0, 150);
            blogApi
              .trackClick?.({
                slug: post.slug,
                postId: post.id,
                targetUrl: href,
                productName: text,
                merchant,
              })
              .catch(() => {});
          }}
        />

        {/* Contextual Sộp Pe Product Showcase Matched to Article Topic */}
        {data?.matchedShopee?.products?.length > 0 && (
          <section className="mt-10 rounded-3xl border-2 border-orange-400/50 bg-gradient-to-br from-orange-50/90 via-white to-amber-50/70 dark:from-slate-900 dark:via-slate-900/95 dark:to-orange-950/20 dark:border-orange-500/40 p-5 sm:p-6 shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-orange-200/70 dark:border-slate-800 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-orange-700 dark:text-orange-300">
                  <span>🛍️ Chủ đề: {data.matchedShopee.topicName}</span>
                </div>
                <h3 className="mt-1.5 text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  Sản Phẩm Sộp Pe Chính Hãng Phù Hợp Với Bài Viết
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Đã chọn lọc tự động theo nội dung bài viết · Mua qua CashZone nhận thêm tới 25.8% tiền hoàn về ngân hàng.
                </p>
              </div>
              {data.matchedShopee.searchUrl && (
                <a
                  href={data.matchedShopee.searchUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  onClick={() => {
                    blogApi
                      .trackClick?.({
                        slug: post.slug,
                        postId: post.id,
                        targetUrl: data.matchedShopee.searchUrl,
                        productName: `Tìm kiếm Sộp Pe: ${data.matchedShopee.searchKeyword}`,
                        merchant: 'shopee',
                      })
                      .catch(() => {});
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition"
                >
                  <span>🔍 Xem thêm trên Sộp Pe ↗</span>
                </a>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {data.matchedShopee.products.map((prod) => (
                <div
                  key={prod.id || prod.title}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950/80 p-3.5 shadow-xs hover:border-orange-400 transition"
                >
                  <div>
                    <div className="relative overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 aspect-square mb-3">
                      <img
                        src={prod.img}
                        alt={prod.title}
                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                        loading="lazy"
                      />
                      <span className="absolute top-2 left-2 rounded-lg bg-orange-600/95 px-2 py-0.5 text-[10px] font-black text-white shadow-xs">
                        {prod.badge || 'Sộp Pe Mall'}
                      </span>
                      {prod.cashbackText && (
                        <span className="absolute bottom-2 right-2 rounded-lg bg-emerald-600/95 px-2 py-0.5 text-[10px] font-black text-white shadow-xs">
                          💸 {prod.cashbackText}
                        </span>
                      )}
                    </div>
                    <h4
                      className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug"
                      title={prod.title}
                    >
                      {prod.title}
                    </h4>
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                      {prod.desc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <a
                      href={prod.affUrl}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      onClick={() => {
                        blogApi
                          .trackClick?.({
                            slug: post.slug,
                            postId: post.id,
                            targetUrl: prod.affUrl,
                            productName: prod.title,
                            merchant: 'shopee',
                          })
                          .catch(() => {});
                      }}
                      className="flex w-full items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-500 py-2 text-xs font-black text-white shadow-xs transition"
                    >
                      <span>👉 Mua Trên Sộp Pe ↗</span>
                    </a>
                    <Link
                      to={`/links?url=${encodeURIComponent(prod.originalUrl || prod.affUrl)}`}
                      className="flex w-full items-center justify-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 py-1.5 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 transition"
                    >
                      <span>⚡ Dán Link Nhận Hoàn Tiền</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Author E-E-A-T Verification Box */}
        <div className="mt-10 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-xl font-black text-white shadow-md">
            CZ
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Biên soạn &amp; Kiểm chứng bởi {post.author || 'Chuyên Gia Săn Sale CashZone'}
              </h4>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                Chứng thực E-E-A-T
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {post.authorBio ||
                'Đội ngũ chuyên gia phân tích lịch sử giá, kiểm chứng mã giảm giá và tối ưu hoàn tiền Sộp Pe & Tóp Tóp Sốp tại CashZone.vn.'}
            </p>
          </div>
        </div>

        {/* Hashtags Grid */}
        {post.tags && post.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-400 py-1">Hashtags:</span>
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* CTA Box */}
        <div className="my-10 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-800 p-6 sm:p-8 text-white shadow-2xl text-center">
          <h3 className="text-2xl font-black mb-2">🎁 Mua Sắm Sộp Pe &amp; Tóp Tóp Sốp Ngay Hôm Nay?</h3>
          <p className="text-sm opacity-90 max-w-xl mx-auto mb-6">
            Dán link sản phẩm vào CashZone trước khi chốt đơn để kiểm tra Vùng Giá Đáy/Đỉnh và nhận lại tới 25.8% tiền hoàn trực tiếp về Ngân hàng!
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/links"
              className="rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-emerald-700 shadow-xl hover:bg-emerald-50 transition"
            >
              ⚡ Tạo Link Hoàn Tiền Ngay
            </Link>
            <Link
              to="/vouchers"
              className="rounded-2xl bg-white/20 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md border border-white/30 hover:bg-white/30 transition"
            >
              🏷️ Kho Voucher Sộp Pe 2026
            </Link>
          </div>
        </div>

        {/* Community Comments Section with Verified Cashback Buyer Badge */}
        <section
          id="blog-comments"
          className="mt-12 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 sm:p-7 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>💬 Thảo Luận &amp; Đánh Giá Từ Cộng Đồng</span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  {comments.length}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chia sẻ kinh nghiệm săn sale, mã giảm giá hoặc hỏi đáp trực tiếp cùng các thành viên đã nhận hoàn tiền.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitComment} className="space-y-3 mb-6">
            {!user && (
              <div>
                <input
                  type="text"
                  placeholder="Tên hiển thị của bạn (Ví dụ: Minh Anh Săn Sale)"
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  maxLength={50}
                  className="input w-full sm:max-w-xs text-xs py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            )}
            <div>
              <textarea
                rows={3}
                placeholder={
                  user
                    ? `Bình luận dưới tên ${user.name || user.email} (Kèm huy hiệu thành viên)...`
                    : 'Nhập câu hỏi hoặc mẹo săn sale của bạn cho bài viết này...'
                }
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={1000}
                className="input w-full text-sm p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            {commentError && (
              <div className="text-xs font-bold text-rose-500">⚠️ {commentError}</div>
            )}
            {commentSuccess && (
              <div className="text-xs font-bold text-emerald-500">✅ {commentSuccess}</div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                {user
                  ? '🏅 Tài khoản có đơn hoàn tiền sẽ tự động gắn huy hiệu Đã Nhận Hoàn Tiền.'
                  : '💡 Đăng nhập để nhận huy hiệu 🏅 Đã Nhận Hoàn Tiền khi bình luận.'}
              </span>
              <button
                type="submit"
                disabled={submittingComment}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs font-black shadow-md transition disabled:opacity-50"
              >
                {submittingComment ? 'Đang gửi...' : 'Gửi bình luận'}
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-8 text-center text-xs text-slate-400">
              Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận về bài viết này!
            </div>
          ) : (
            <div className="space-y-3.5">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600/20 text-emerald-500 font-black text-xs">
                        {(c.authorName || 'U')[0].toUpperCase()}
                      </div>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {c.authorName}
                      </span>
                      {c.isVerifiedBuyer && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-black text-amber-600 dark:text-amber-300">
                          🏅 Đã Nhận Hoàn Tiền
                        </span>
                      )}
                      <span className="text-[11px] text-slate-400">
                        · {new Date(c.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleLikeComment(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-500/40 transition"
                    >
                      <span>👍 Hữu ích</span>
                      {c.likesCount > 0 && (
                        <span className="text-emerald-500">({c.likesCount})</span>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {c.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-6">
              📌 Bài viết liên quan nên đọc
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  to={`/blog/${rel.slug}`}
                  className="group rounded-2xl bg-slate-50 dark:bg-slate-900 p-4 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-500/50 transition"
                >
                  <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 group-hover:text-emerald-500 line-clamp-2">
                    {rel.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-2">{rel.excerpt}</p>
                  <div className="mt-3 text-[11px] text-emerald-600 font-semibold">
                    🔥 {Number(rel.views || 0).toLocaleString('vi-VN')} lượt xem
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </article>
    </>
  );
}
