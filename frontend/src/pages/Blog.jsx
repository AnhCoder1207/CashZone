import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { JourneyThing } from '../components/Journey';
import SeoHead from '../components/SeoHead';
import useShop from '../components/useShop';
import { CopyButton, Empty, Field, Loading, Notice, Page, PageHead, SearchBox, Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { blogApi } from '../lib/api';
import { day } from '../lib/format';
import { SITE_URL } from '../lib/seo';

const SORTS = [
  { id: 'trending', label: 'Đang được đọc' },
  { id: 'latest', label: 'Mới nhất' },
  { id: 'views', label: 'Xem nhiều' },
  { id: 'comments', label: 'Nhiều bình luận' },
];
const THINGS = ['parcel', 'slip', 'stamp', 'wallet'];
const number = (value) => Number(value || 0).toLocaleString('vi-VN');

/** Ảnh bìa; bài không có ảnh, hoặc ảnh hỏng, thì thay bằng hình vẽ của trang. */
function Cover({ post, className = '' }) {
  const [broken, setBroken] = useState(false);
  if (post.coverUrl && !broken) {
    return <img src={post.coverUrl} alt="" loading="lazy" onError={() => setBroken(true)} className={`object-cover ${className}`} />;
  }
  return (
    <div className={`scene grid place-items-center ${className}`}>
      <JourneyThing name={THINGS[Number(post.id || 0) % 4]} className="h-3/5 max-h-40" />
    </div>
  );
}

function Facts({ post }) {
  return (
    <p className="text-sm soft">
      {day(post.createdAt)}
      {Number(post.views) > 0 && `, ${number(post.views)} lượt xem`}
      {Number(post.commentsCount) > 0 && `, ${number(post.commentsCount)} bình luận`}
    </p>
  );
}

export default function Blog() {
  const { slug } = useParams();
  return slug ? <Post key={slug} slug={slug} /> : <List />;
}

function List() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'trending';
  const [posts, setPosts] = useState(null);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    blogApi
      .categories?.()
      .then((data) => setCategories(data.categories || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    setPosts(null);
    setPage(1);
    setError('');
    blogApi
      .list({ category: category || undefined, sort, page: 1, limit: 24 })
      .then((data) => {
        if (!alive) return;
        setPosts(data.posts || []);
        setMore(Boolean(data.pagination?.hasMore));
      })
      .catch((err) => {
        if (!alive) return;
        setPosts([]);
        setError(err.message || 'Chưa tải được bài viết. Bạn thử tải lại trang.');
      });
    return () => {
      alive = false;
    };
  }, [category, sort]);

  async function loadMore() {
    setBusy(true);
    try {
      const data = await blogApi.list({ category: category || undefined, sort, page: page + 1, limit: 24 });
      setPosts((list) => [...list, ...(data.posts || [])]);
      setPage(page + 1);
      setMore(Boolean(data.pagination?.hasMore));
    } catch (err) {
      setError(err.message || 'Chưa tải thêm được.');
    } finally {
      setBusy(false);
    }
  }

  const go = (next) => {
    const all = { category, sort, ...next };
    setParams({ ...(all.category && { category: all.category }), ...(all.sort !== 'trending' && { sort: all.sort }) });
  };

  const shown = useMemo(() => {
    const text = query.trim();
    if (!posts || !text) return posts || [];
    return posts.filter((post) => window.kit.has(`${post.title} ${post.excerpt || ''} ${post.category || ''}`, text));
  }, [posts, query]);
  const [first, ...rest] = shown;

  return (
    <Page>
      <SeoHead title="Mẹo mua sắm và hoàn tiền | CashZone" description="Cách dùng mã giảm giá, tạo link hoàn tiền và rút tiền trên CashZone." path="/blog" />
      <PageHead title="Mẹo mua sắm" text="Cách ghép mã giảm giá với hoàn tiền, và những chuyện hay gặp với đơn hàng." />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem_14rem]">
        <SearchBox value={query} onChange={setQuery} placeholder="Tìm bài viết" />
        <select className="input" aria-label="Chủ đề" value={category} onChange={(event) => go({ category: event.target.value })}>
          <option value="">Tất cả chủ đề</option>
          {categories.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name} ({item.count})
            </option>
          ))}
        </select>
        <select className="input" aria-label="Sắp xếp" value={sort} onChange={(event) => go({ sort: event.target.value })}>
          {SORTS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>
      <Notice tone="bad">{error}</Notice>
      {!posts ? (
        <Loading rows={5} />
      ) : !shown.length ? (
        !error && (
          <Empty
            icon="file"
            title={query ? 'Không có bài nào khớp' : 'Chưa có bài viết'}
            text={query ? 'Bạn thử từ khác, hoặc chọn chủ đề khác.' : 'Bài mới sẽ hiện ở đây.'}
          />
        )
      ) : (
        <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <article className="min-w-0 self-start lg:sticky lg:top-8">
            <Link to={`/blog/${first.slug}`} className="group block no-underline">
              <Cover post={first} className="aspect-[16/10] w-full rounded-2xl" />
              <h2 className="mt-4 text-2xl font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300" data-cut="3">
                {first.title}
              </h2>
              {first.excerpt && (
                <p className="mt-2 soft" data-cut="3">
                  {first.excerpt}
                </p>
              )}
            </Link>
            <div className="mt-2">
              <Facts post={first} />
            </div>
          </article>
          {rest.length > 0 && (
            <ul className="min-w-0 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {rest.map((post) => (
                <li key={post.id}>
                  <Link to={`/blog/${post.slug}`} className="group flex gap-4 py-4 no-underline">
                    <Cover post={post} className="aspect-[4/3] w-28 shrink-0 self-start rounded-xl sm:w-40" />
                    <span className="min-w-0 flex-1">
                      <span data-cut="2" className="font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300">
                        {post.title}
                      </span>
                      <span data-cut="2" className="mt-1 hidden soft sm:[display:-webkit-box]">
                        {post.excerpt}
                      </span>
                      <span className="mt-1.5 block">
                        <Facts post={post} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {more && !query.trim() && (
        <div className="text-center">
          <button type="button" className="btn-secondary" onClick={loadMore} disabled={busy}>
            {busy && <Spinner />}
            {busy ? 'Đang tải' : 'Xem thêm bài'}
          </button>
        </div>
      )}
    </Page>
  );
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Bài viết là HTML. Bài cũ gõ bằng chữ thường có dấu ## và - thì đổi sang HTML để không lộ ký hiệu. */
function toHtml(content) {
  if (/<(p|h\d|div|ul|ol|table)\b/i.test(content)) return content;
  const bold = (text) => escape(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return content
    .split(/\n{2,}|\n(?=#)/)
    .map((block) => {
      const [line, ...rest] = block.trim().split('\n');
      const head = line.match(/^(#{1,4})\s+(.*)/);
      if (head) return `<h${head[1].length < 3 ? 2 : 3}>${bold(head[2])}</h${head[1].length < 3 ? 2 : 3}>${rest.length ? `<p>${rest.map(bold).join('<br>')}</p>` : ''}`;
      if (/^[-*]\s/.test(line)) return `<ul>${[line, ...rest].map((item) => `<li>${bold(item.replace(/^[-*]\s+/, ''))}</li>`).join('')}</ul>`;
      return line ? `<p>${[line, ...rest].map(bold).join('<br>')}</p>` : '';
    })
    .join('');
}

function prepare(content) {
  const contents = [];
  const html = toHtml(content || '').replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/gi, (_all, attrs, inside) => {
    const id = `muc-${contents.length + 1}`;
    contents.push({ id, title: inside.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() });
    return `<h2 id="${id}"${attrs.replace(/\sid="[^"]*"/i, '')}>${inside}</h2>`;
  });
  return { html, contents };
}

const SHOPS = { 'shopee.vn': 'shopee', 'lazada.vn': 'lazada', 'tiki.vn': 'tiki', 'tiktok.com': 'tiktok', 'agoda.com': 'agoda', 'vexere.com': 'vexere' };

function Progress() {
  const bar = useRef(null);
  useEffect(() => {
    const move = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${height > 0 ? Math.min(1, window.scrollY / height) : 0})`;
    };
    move();
    window.addEventListener('scroll', move, { passive: true });
    return () => window.removeEventListener('scroll', move);
  }, []);
  return <div ref={bar} aria-hidden="true" className="fixed inset-x-0 top-0 z-50 h-1 origin-left scale-x-0 bg-brand-600 dark:bg-brand-400" />;
}

function Products({ found, track }) {
  const shop = useShop();
  const products = (found?.products || []).filter((item) => {
    try {
      return new URL(item.originalUrl || item.affUrl).pathname.length > 1;
    } catch {
      return false;
    }
  });
  if (!products.length && !found?.searchUrl) return null;
  const open = (url, name) => {
    track(url, name, 'shopee');
    shop.open(url, { id: name, ask: true });
  };
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Món hàng nhắc tới trong bài</h2>
          <p className="mt-0.5 soft">Mở qua CashZone để đơn được hoàn tiền.</p>
        </div>
        {found.searchUrl && (
          <button type="button" className="btn-secondary" disabled={Boolean(shop.busy)} onClick={() => open(found.searchUrl, `Tìm kiếm Sộp Pe: ${found.searchKeyword}`)}>
            Tìm trên Sộp Pe
          </button>
        )}
      </div>
      {products.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-3">
          {products.map((item) => (
            <li key={item.id || item.title} className="flex min-w-0 flex-col">
              <img src={item.img} alt="" loading="lazy" className="aspect-square w-full rounded-xl bg-slate-100 object-cover dark:bg-slate-800" />
              <h3 data-cut="2" className="mt-2.5 font-semibold">
                {item.title}
              </h3>
              <button type="button" className="btn-secondary mt-auto w-full" disabled={Boolean(shop.busy)} onClick={() => open(item.originalUrl || item.affUrl, item.title)}>
                {shop.busy === item.title ? 'Đang mở' : 'Xem món này'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {shop.dialog}
    </section>
  );
}

function Comments({ slug }) {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [liked, setLiked] = useState(() => new Set());

  useEffect(() => {
    blogApi
      .comments?.(slug)
      .then((data) => setList(data.comments || []))
      .catch(() => setList([]));
  }, [slug]);

  async function send(event) {
    event.preventDefault();
    if (text.trim().length < 3) return setMessage({ tone: 'bad', text: 'Bình luận cần ít nhất 3 ký tự.' });
    setBusy(true);
    setMessage(null);
    try {
      const data = await blogApi.postComment(slug, { authorName: user?.name || name.trim() || 'Khách', content: text.trim() });
      if (data?.comment) setList((all) => [data.comment, ...all]);
      setText('');
      setMessage({ tone: 'good', text: 'Đã đăng bình luận.' });
    } catch (err) {
      setMessage({ tone: 'bad', text: err.message || 'Chưa gửi được bình luận. Bạn thử lại nhé.' });
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  async function like(id) {
    setLiked((all) => new Set([...all, id]));
    try {
      const data = await blogApi.likeComment(slug, id);
      setList((all) => all.map((item) => (item.id === id ? { ...item, likesCount: data.likesCount } : item)));
    } catch {
      setLiked((all) => new Set([...all].filter((one) => one !== id)));
    }
  }

  return (
    <section id="binh-luan" className="scroll-mt-24">
      <h2 className="text-lg font-bold">{list.length ? `${list.length} bình luận` : 'Bình luận'}</h2>
      <form noValidate onSubmit={send} className="mt-4 grid gap-4">
        {!user && (
          <Field label="Tên của bạn">
            <input className="input" type="text" autoComplete="name" maxLength={50} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
        )}
        <Field label="Câu hỏi hoặc kinh nghiệm của bạn">
          <textarea className="input" rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div>
          <button type="submit" className="btn-secondary" disabled={busy}>
            {busy ? 'Đang gửi' : 'Gửi bình luận'}
          </button>
        </div>
      </form>
      {list.length > 0 && (
        <ul className="mt-6 divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {list.map((item) => (
            <li key={item.id} className="py-4">
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0">
                  <span className="font-semibold">{item.authorName}</span>
                  <span className="ml-2 text-sm soft">{day(item.createdAt)}</span>
                  {item.isVerifiedBuyer && <span className="block text-sm leaf">Đã nhận hoàn tiền qua CashZone</span>}
                </p>
                <button type="button" className="btn-quiet shrink-0" disabled={liked.has(item.id)} onClick={() => like(item.id)}>
                  <Icon name="heart" size={17} />
                  Hữu ích{Number(item.likesCount) > 0 ? ` ${item.likesCount}` : ''}
                </button>
              </div>
              <p className="mt-1 whitespace-pre-line">{item.content}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Post({ slug }) {
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    blogApi
      .get(slug)
      .then((found) => (found?.post ? setData(found) : setMissing(true)))
      .catch(() => setMissing(true));
  }, [slug]);

  const post = data?.post;
  const { html, contents } = useMemo(() => prepare(post?.content), [post]);

  if (missing) {
    return (
      <Page>
        <Empty icon="file" title="Không tìm thấy bài viết" text="Bài có thể đã được gỡ hoặc đổi địa chỉ.">
          <Link to="/blog" className="btn-secondary no-underline">
            Xem các bài khác
          </Link>
        </Empty>
      </Page>
    );
  }
  if (!post) {
    return (
      <Page>
        <SeoHead path={`/blog/${slug}`} type="article" />
        <Loading rows={6} />
      </Page>
    );
  }

  const path = `/blog/${slug}`;
  const about = post.metaDescription || post.excerpt || post.title;
  const track = (targetUrl, productName, merchant) =>
    blogApi.trackClick?.({ slug: post.slug, postId: post.id, targetUrl, productName: String(productName).slice(0, 150), merchant }).catch(() => {});

  function clicked(event) {
    const link = event.target.closest('a');
    const href = link?.getAttribute('href') || '';
    if (!href || href.startsWith('#')) return;
    const merchant = Object.entries(SHOPS).find(([host]) => href.includes(host))?.[1] || 'other';
    track(href, (link.innerText || link.textContent || '').trim(), merchant);
  }

  const list = contents.length > 1 && (
    <ol className="grid gap-1 text-sm">
      {contents.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`} className="block py-1.5 text-slate-700 no-underline hover:text-brand-700 dark:text-slate-200 dark:hover:text-brand-300">
            {item.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <Page>
      <Progress />
      <SeoHead
        title={post.metaTitle || `${post.title} | CashZone`}
        description={about}
        path={path}
        type="article"
        image={post.coverUrl || undefined}
        keywords={post.tags?.join(', ') || post.title}
        articleMeta={{ datePublished: post.createdAt, dateModified: post.updatedAt || post.createdAt }}
      />
      <header className="max-w-4xl">
        <p className="text-sm">
          <Link to="/blog">Mẹo mua sắm</Link>
          {post.category && (
            <>
              {' / '}
              <Link to={`/blog?category=${encodeURIComponent(post.category)}`}>{post.category}</Link>
            </>
          )}
        </p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{post.title}</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm soft">
            {post.author || 'CashZone'}, {day(post.createdAt)}, đọc khoảng {post.estimatedReadMinutes || 4} phút
          </p>
          <CopyButton text={`${SITE_URL}${path}`} label="Chép link bài" />
        </div>
      </header>

      <div className="grid gap-x-14 gap-y-8 xl:grid-cols-[minmax(0,46rem)_minmax(0,1fr)]">
        <div className="min-w-0">
          {post.coverUrl && <Cover post={post} className="mb-6 aspect-[16/9] w-full rounded-2xl" />}
          {list && (
            <details className="mb-6 rounded-xl bg-slate-100 px-4 py-3 dark:bg-slate-800 xl:hidden">
              <summary className="cursor-pointer font-semibold">Trong bài này</summary>
              <div className="mt-2">{list}</div>
            </details>
          )}
          <div className="prose-blog" onClick={clicked} dangerouslySetInnerHTML={{ __html: html }} />
          {post.tags?.length > 0 && <p className="mt-6 text-sm soft">Từ khóa: {post.tags.join(', ')}</p>}
        </div>
        <aside className="hidden xl:block">
          <div className="sticky top-8 max-w-sm">
            {list && (
              <nav aria-label="Trong bài này" className="mb-8">
                <h2 className="mb-1 font-bold">Trong bài này</h2>
                {list}
              </nav>
            )}
            <h2 className="font-bold">Sắp mua món gì?</h2>
            <p className="mt-1 soft">Dán link vào CashZone trước khi thanh toán để xem số tiền hoàn.</p>
            <Link to="/links" className="btn-primary mt-4 no-underline">
              Tạo link hoàn tiền
            </Link>
          </div>
        </aside>
      </div>

      <div className="xl:hidden">
        <Link to="/links" className="btn-primary btn-tall no-underline">
          Tạo link hoàn tiền
        </Link>
      </div>

      <Products found={data.matchedShopee} track={track} />

      <div className="max-w-[46rem]">
        <Comments slug={slug} />
      </div>

      {data.relatedPosts?.length > 0 && (
        <section>
          <h2 className="text-lg font-bold">Đọc tiếp</h2>
          <ul className="mt-4 grid gap-6 sm:grid-cols-3">
            {data.relatedPosts.slice(0, 3).map((item) => (
              <li key={item.id}>
                <Link to={`/blog/${item.slug}`} className="group flex gap-4 no-underline sm:block">
                  <Cover post={item} className="aspect-[4/3] w-28 shrink-0 rounded-xl sm:aspect-[16/10] sm:w-full" />
                  <span className="min-w-0 sm:mt-3 sm:block">
                    <span data-cut="2" className="font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-sm soft">{day(item.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
