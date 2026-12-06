import { useEffect } from 'react';

const DEFAULT_TITLE = 'CashZone.vn | Hoàn Tiền Sộp Pe & Tóp Tóp Sốp Đến 25.8% - Rút Tiền Thật Về Bank/MoMo';
const DEFAULT_DESCRIPTION = 'CashZone.vn là nền tảng hoàn tiền mua sắm hàng đầu Việt Nam. Tự động nhận hoàn tiền Sộp Pe, Tóp Tóp Sốp, Highlands Coffee đến 25.8%. Rút tiền về Ngân hàng hoặc MoMo dễ dàng, miễn phí 100%.';
const DEFAULT_IMAGE = 'https://cashzone.vn/social-cover.jpg';
const SITE_URL = 'https://cashzone.vn';

/**
 * Cập nhật động toàn bộ thẻ Title, Description, Canonical, OpenGraph, Twitter Cards
 */
export function updatePageSEO({
  title,
  description,
  keywords,
  canonical,
  ogImage,
  ogType = 'website',
}) {
  const pageTitle = title ? `${title} | CashZone.vn` : DEFAULT_TITLE;
  const pageDesc = description || DEFAULT_DESCRIPTION;
  const pageImage = ogImage || DEFAULT_IMAGE;
  const currentPath =
    typeof window !== 'undefined' && window.location?.pathname
      ? window.location.pathname
      : '/';
  const fallbackCanonical =
    currentPath === '/' ? `${SITE_URL}/` : `${SITE_URL}${currentPath.replace(/\/$/, '')}`;
  const pageCanonical = canonical
    ? canonical.startsWith('http')
      ? canonical
      : `${SITE_URL}${canonical}`
    : fallbackCanonical;

  // 1. Update Title
  document.title = pageTitle;

  // 2. Helper to set/update meta tag
  const setMeta = (attr, val, content) => {
    let el = document.querySelector(`meta[${attr}="${val}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, val);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  // 3. Primary Meta Tags
  setMeta('name', 'description', pageDesc);
  if (keywords) setMeta('name', 'keywords', keywords);

  // 4. OpenGraph Tags
  setMeta('property', 'og:title', pageTitle);
  setMeta('property', 'og:description', pageDesc);
  setMeta('property', 'og:url', pageCanonical);
  setMeta('property', 'og:image', pageImage);
  setMeta('property', 'og:type', ogType);

  // 5. Twitter Cards
  setMeta('name', 'twitter:title', pageTitle);
  setMeta('name', 'twitter:description', pageDesc);
  setMeta('name', 'twitter:image', pageImage);

  // 6. Canonical Link
  let canonicalEl = document.querySelector('link[rel="canonical"]');
  if (!canonicalEl) {
    canonicalEl = document.createElement('link');
    canonicalEl.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalEl);
  }
  canonicalEl.setAttribute('href', pageCanonical);
}

export const setPageSeo = updatePageSEO;

/**
 * React Hook cập nhật SEO tự động khi mount component và dọn dẹp khi unmount
 */
export function usePageSEO(seoConfig) {
  useEffect(() => {
    if (seoConfig) {
      updatePageSEO(seoConfig);
    }
  }, [JSON.stringify(seoConfig)]);
}
