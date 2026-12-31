/**
 * Chuyển các cú pháp chỉ có ở SQLite sang Postgres, gọi tập trung trong pg.js.
 * Nhờ vậy cùng một câu SQL trong code chạy được trên cả hai loại database.
 */
const FMT = { '%Y': 'YYYY', '%m': 'MM', '%d': 'DD', '%H': 'HH24', '%M': 'MI', '%S': 'SS' };
const DATE_FN = /\b(datetime|date|strftime)\(\s*((?:'[^']*'|[^()'])*)\)/gi;
const STRING_LITERAL = /('(?:[^']|'')*')/;
const CACHE_MAX = 1000;
const cache = new Map();

/** Chỉ áp dụng fn cho phần nằm ngoài chuỗi '...' */
export function mapOutsideStrings(sql, fn) {
  return sql
    .split(STRING_LITERAL)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join('');
}

function convertDateFn(fn, rawArgs, original) {
  const args = (rawArgs.match(/'[^']*'|[^,]+/g) || []).map((a) => a.trim()).filter(Boolean);
  const format = fn === 'strftime' ? args.shift() : null;
  const [base, ...mods] = args;
  if (!base || (fn !== 'strftime' && base !== "'now'" && !mods.length)) return original;
  if (!mods.every((m) => /^'[+-]\d+ \w+'$/.test(m))) return original;

  let expr = base === "'now'" ? 'NOW()' : base === '?' ? '?::timestamptz' : base;
  // Có lệch múi giờ (+7 hours) hoặc cần lấy ngày/giờ hiển thị: quy về giờ UTC trước khi cộng
  const isLocal = fn !== 'datetime' || mods.some((m) => /^'\+\d+ hours'$/.test(m));
  if (isLocal) expr = `(${expr} AT TIME ZONE 'UTC')`;
  for (const m of mods) expr += ` + INTERVAL ${m.replace("'+", "'")}`;

  if (fn === 'date') return `(${expr})::date`;
  if (fn === 'strftime') {
    return `to_char(${expr}, ${format.replace(/%[YmdHMS]/g, (t) => FMT[t])})`;
  }
  return `(${expr})`;
}

/** Postgres đổi alias không có ngoặc kép về chữ thường (totalOrders thành totalorders) */
function quoteCamelCaseAliases(sql) {
  const names = new Set();
  mapOutsideStrings(sql, (part) => {
    for (const m of part.matchAll(/\b[aA][sS]\s+([a-z][a-z0-9_]*[A-Z]\w*)/g)) names.add(m[1]);
    return part;
  });
  if (!names.size) return sql;
  const re = new RegExp(`(?<![\\w".])(${[...names].join('|')})(?![\\w"(])`, 'g');
  return mapOutsideStrings(sql, (part) => part.replace(re, '"$1"'));
}

function translate(sql) {
  let out = sql;
  if (/\b(datetime|date|strftime)\(/i.test(out)) {
    out = out.replace(DATE_FN, (all, fn, args) => convertDateFn(fn.toLowerCase(), args, all));
  }
  if (/AUTOINCREMENT/i.test(out)) {
    out = out
      .replace(/INTEGER PRIMARY KEY AUTOINCREMENT/gi, 'SERIAL PRIMARY KEY')
      .replace(/\b(\w+_at)\s+TEXT\b/gi, '$1 TIMESTAMPTZ');
  }
  if (/INSERT OR IGNORE INTO/i.test(out)) {
    out = `${out.replace(/INSERT OR IGNORE INTO/i, 'INSERT INTO').replace(/;?\s*$/, '')} ON CONFLICT DO NOTHING`;
  }
  // MAX(0, x) của SQLite là hàm lấy số lớn hơn, Postgres dùng GREATEST
  out = out.replace(/\bMAX\(\s*0\s*,/gi, 'GREATEST(0,');
  // LIKE của SQLite không phân biệt hoa thường
  out = mapOutsideStrings(out, (part) => part.replace(/\bLIKE\b/gi, 'ILIKE'));
  return quoteCamelCaseAliases(out);
}

export function sqliteToPg(sql) {
  const key = String(sql);
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const out = translate(key);
  if (cache.size >= CACHE_MAX) cache.clear();
  cache.set(key, out);
  return out;
}
