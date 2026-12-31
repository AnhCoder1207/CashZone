// Ngày giờ hiện cho khách. SQLite trả giờ UTC không ghi múi giờ, Postgres trả ISO: đọc được cả hai.
export function toDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const text = String(raw).trim();
  const date = /^\d{4}-\d\d-\d\d$/.test(text)
    ? new Date(`${text}T00:00:00`)
    : new Date(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(text) && !/[Z+]/.test(text) ? `${text.replace(' ', 'T')}Z` : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

const two = (n) => String(n).padStart(2, '0');

export function day(raw) {
  const date = toDate(raw);
  return date ? `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}` : '–';
}

export function clock(raw) {
  const date = toDate(raw);
  return date ? `${two(date.getHours())}:${two(date.getMinutes())}` : '–';
}

export const dayTime = (raw) => (toDate(raw) ? `${clock(raw)}, ${day(raw)}` : '–');

/** 2026-12-30, theo giờ của máy khách */
export function ymd(raw) {
  const date = toDate(raw);
  return date ? `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}` : '';
}

/** Bỏ biểu tượng cảm xúc trong lời máy chủ gửi về, để chữ cùng một kiểu với trang */
export const plain = (text) =>
  String(text || '')
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[ \t]+/gm, '')
    .trim();
