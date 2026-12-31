/* Super-Designer kit: what every product needs and nobody should write twice.
   No look of its own, no dependencies, no build step. A plain script, so it runs from any server, a double click
   or an app's WebView:  <script src="kit.js"></script>  before your own script. All of it is on `kit`. */
(() => {
  'use strict';
  const kit = (window.kit = {}), doc = document, root = doc.documentElement;
  const all = (q, el = doc) => (typeof q === 'string' ? [...el.querySelectorAll(q)] : q instanceof Element ? [q] : [...q]);
  const LOCALE = !root.lang || root.lang.startsWith('vi') ? 'vi-VN' : root.lang;
  const words = Object.assign({ yes: 'Đồng ý', no: 'Thôi', undo: 'Hoàn tác', need: 'Mục này cần điền', wrong: 'Chưa đúng, xem lại giúp', phone: 'Số điện thoại gồm 10 số, bắt đầu bằng 0', email: 'Email chưa đúng, ví dụ ten@gmail.com', min: 'Ít nhất là ', max: 'Nhiều nhất là ', from: 'Sớm nhất là ', till: 'Muộn nhất là ', more: 'Chức năng', back: 'Tháng trước', next: 'Tháng sau', dmy: ['ngày', 'tháng', 'năm'] }, LOCALE === 'vi-VN' ? {} : { yes: 'Yes', no: 'Cancel', undo: 'Undo', need: 'Please fill this in', wrong: 'Please check this', phone: 'Please check the phone number', email: 'Please check the email address', min: 'At least ', max: 'At most ', from: 'From ', till: 'Until ', more: 'Actions', back: 'Previous month', next: 'Next month', dmy: ['dd', 'mm', 'yyyy'] });
  let stale = () => {}; // an offered undo goes away when something newer happens
  kit.words = words; // change any of them to the product's own voice

  // ---- Days, money, search. Local days: toISOString() gives yesterday in Vietnam before 7 in the morning
  const fmt = (o, k = JSON.stringify(o)) => (fmt[k] ||= new Intl.DateTimeFormat(LOCALE, o));
  const toDate = (d) => (d instanceof Date ? d : /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(...d.split('-').map((x, i) => x - (i === 1))) : new Date(d));
  kit.iso = (d = new Date()) => { d = toDate(d); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-'); };
  kit.day = (n = 0, from = new Date()) => { const d = toDate(from); return kit.iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
  kit.date = (d, o) => fmt(o || { weekday: 'long', day: 'numeric', month: 'numeric', ...(Math.abs(kit.daysTo(d)) > 300 && { year: 'numeric' }) }).format(toDate(d)); // a far day needs its year
  kit.time = (d) => fmt({ hour: '2-digit', minute: '2-digit', hour12: false }).format(toDate(d));
  kit.daysTo = (d) => Math.round((toDate(kit.iso(d)) - toDate(kit.day())) / 864e5);
  kit.num = (n, digits = 0) => new Intl.NumberFormat(LOCALE, { maximumFractionDigits: digits }).format(n);
  kit.money = (n, currency = 'VND') => new Intl.NumberFormat(LOCALE, { style: 'currency', currency, maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(n);
  kit.plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
  kit.has = (text, query) => kit.plain(query).split(/\s+/).every((w) => kit.plain(text).includes(w));
  kit.query = Object.fromEntries(new URLSearchParams(location.search));

  // ---- One store for all pages and tabs. Works on without storage; seed dates never go stale
  kit.store = (name, seed, version = 1) => {
    const key = `${name}@${version}`, copy = (x) => JSON.parse(JSON.stringify(x)), ears = new Set();
    const fresh = () => ({ state: copy(typeof seed === 'function' ? seed() : seed), day: kit.day(), touched: false });
    const bag = () => { try { return JSON.parse(window.name)?.kit || {}; } catch { return {}; } }; // storage refused: the tab carries it from page to page
    const get = () => { try { return localStorage.getItem(key); } catch { return bag()[key]; } };
    const read = () => { try { const s = JSON.parse(get()); return s && (s.touched || s.day === kit.day()) ? s : null; } catch { return null; } };
    const write = () => { try { localStorage.setItem(key, JSON.stringify(now)); } catch { window.name = JSON.stringify({ kit: { ...bag(), [key]: JSON.stringify(now) } }); } };
    const tell = () => ears.forEach((f) => f(now.state));
    let now = read() || fresh();
    addEventListener('storage', (e) => { if (e.key === key || e.key === null) { stale(); now = read() || fresh(); tell(); } });
    addEventListener('pageshow', (e) => { if (e.persisted) { now = read() || now; tell(); } }); // back button brings an old page
    return {
      get state() { return now.state; },
      change(fn) { // returns an undo that only takes back this change while it is still the last one
        const before = now, next = copy(now.state);
        fn(next); stale();
        now = { ...now, state: next, touched: true };
        const mine = now; write(); tell();
        return () => { if (now !== mine) return false; now = { ...before, touched: true }; write(); tell(); return true; };
      },
      on(fn) { ears.add(fn); return () => ears.delete(fn); },
      reset() { now = fresh(); write(); tell(); },
    };
  };

  // ---- Text into the page, always escaped; a repaint keeps focus, typing, open dialogs and running animations
  class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
  const put = (v) => (v == null || typeof v === 'boolean' ? '' : Array.isArray(v) ? v.map(put).join('') : v instanceof Safe ? v.s : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`));
  kit.html = (t, ...v) => new Safe(t.reduce((a, s, i) => a + put(v[i - 1]) + s));
  const name = (n) => (n.nodeType === 1 && (n.dataset?.key || n.id)) || null;
  const OWN = { DIALOG: ['open'], DETAILS: ['open'] }; // the browser changes these, not the page
  const same = (a, b) => {
    if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
    if (a.dataset?.keep !== undefined) return;
    const was = { v: a.getAttribute('value'), c: a.hasAttribute('checked'), t: a.tagName === 'TEXTAREA' && a.textContent, s: a.tagName === 'SELECT' && a.querySelector('[selected]')?.value };
    for (const { name: n, value } of [...b.attributes]) if (a.getAttribute(n) !== value) a.setAttribute(n, value);
    for (const { name: n } of [...a.attributes]) if (!b.hasAttribute(n) && !OWN[a.tagName]?.includes(n) && n !== 'data-shown' && n !== 'data-typing') a.removeAttribute(n);
    kids(a, b);
    if (a.matches('input,textarea,select')) { // only when the page itself wants another value; never under the user's fingers
      if (/^(checkbox|radio)$/.test(a.type)) { if (was.c !== a.hasAttribute('checked')) a.checked = a.hasAttribute('checked'); return; }
      if (a === doc.activeElement && a.tagName !== 'SELECT') return;
      if (a.tagName === 'SELECT') { const s = a.querySelector('[selected]')?.value; if (s !== was.s && s !== undefined) a.value = s; } else if (a.tagName === 'TEXTAREA') { if (was.t !== a.textContent) a.value = a.textContent; } else if (was.v !== a.getAttribute('value')) a.value = a.getAttribute('value') || '';
    }
  };
  const kids = (a, b) => {
    const keyed = new Map([...a.childNodes].filter(name).map((n) => [name(n), n]));
    let at = a.firstChild;
    for (const n of [...b.childNodes]) {
      const k = name(n); let m = k ? keyed.get(k) : at;
      if (!k) while (m && (name(m) || m.nodeName !== n.nodeName)) m = m.nextSibling;
      if (!m || m.nodeName !== n.nodeName) { a.insertBefore(n, at); continue; }
      if (m === at) at = at.nextSibling; else a.insertBefore(m, at);
      same(m, n);
    }
    while (at) { const gone = at; at = at.nextSibling; gone.remove(); }
  };
  kit.view = (el, draw, ...stores) => { // draw() returns kit.html`...`; painted now and after every change of the stores
    const [box] = all(el);
    if (!box) return () => {};
    const paint = () => { const t = doc.createElement('template'); t.innerHTML = put(draw()); kids(box, t.content); };
    stores.forEach((s) => s.on(paint));
    paint();
    return paint;
  };

  // ---- <button data-do="add" data-id="7"> or <form data-do="order"> calls act({ add({ id }, el), order(fields, form) })
  const acts = {}, busy = new WeakSet(), late = new WeakMap();
  const TYPED = /^(date|time|month|week|datetime-local)$/; // browsers report every keystroke in these
  kit.act = (map) => Object.assign(acts, map);
  const clear = (f) => { f.removeAttribute('aria-invalid'); f._note?.remove(); f._note = null; };
  const complain = (f, text) => {
    clear(f);
    const p = (f._note = doc.createElement('p')), id = `say-${f.name || f.id || Math.random().toString(36).slice(2)}`;
    Object.assign(p, { id, className: 'kit-wrong', textContent: text });
    p.setAttribute('role', 'alert');
    f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', id);
    const group = f.type === 'radio' && f.closest('fieldset');
    const box = group || f.closest('label'); // inside, so that it never becomes a cell of its own in a grid
    box ? box.append(p) : f.after(p);
  };
  const fault = (f) => {
    const v = f.validity, val = typeof f.value === 'string' ? f.value.trim() : '';
    if (f.disabled || f.type === 'hidden' || f.type === 'submit') return '';
    if (v.valueMissing || (f.required && f.type !== 'checkbox' && f.type !== 'radio' && !val)) return f.dataset.need || words.need;
    if (f.type === 'tel' && val && !/^(0|\+?84)\d{9,10}$|^\+(?!84)\d{7,14}$/.test(val.replace(/[\s.()-]/g, ''))) return f.dataset.wrong || words.phone;
    if (val && f.min && (f.type === 'number' ? +val < +f.min : val < f.min)) return f.dataset.wrong || (f.type === 'date' ? words.from + kit.date(f.min) : words.min + f.min); // iPhones ignore min and max on dates
    if (val && f.max && (f.type === 'number' ? +val > +f.max : val > f.max)) return f.dataset.wrong || (f.type === 'date' ? words.till + kit.date(f.max) : words.max + f.max);
    return v.valid ? '' : f.dataset.wrong || (f.type === 'email' ? words.email : words.wrong);
  };
  const right = (form) => {
    const bad = [...form.elements].filter((f, i, l) => f.validity && f.tagName !== 'FIELDSET' && (f.type !== 'radio' || l.findIndex((x) => x.name === f.name) === i)).map((f) => [f, fault(f)]).filter(([f, t]) => (t ? (complain(f, t), true) : (clear(f), false)));
    if (!bad.length) return true;
    bad[0][0].focus({ preventScroll: true }); bad[0][0].scrollIntoView({ block: 'center', behavior: kit.still ? 'auto' : 'smooth' });
    return false;
  };
  kit.complain = (f, text) => { complain(f, text); f.focus(); }; // for what only the product can know: sold out, taken, too late
  const run = async (e) => {
    const el = e.target.closest?.('[data-do]');
    if (e.type === 'input' && e.target._note) clear(e.target);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const kind = el.matches('form') ? 'submit' : el.matches('input,select,textarea') ? (el.dataset.live !== undefined ? 'input' : 'change') : 'click';
    if (e.type !== kind) return;
    if (kind === 'submit' || (el.tagName === 'A' && /^#?$/.test(el.getAttribute('href') || ''))) e.preventDefault();
    if (kind === 'submit' && !right(el)) return;
    if (kind === 'change' && TYPED.test(el.type) && e.type === 'change' && !e.settled) {
      const go = () => { clearTimeout(late.get(el)?.t); if (!late.delete(el)) return; el.removeEventListener('blur', go); run({ type: 'change', target: el, settled: true }); };
      if (late.has(el)) clearTimeout(late.get(el).t); else el.addEventListener('blur', go);
      late.set(el, { t: setTimeout(go, 900) });
      return;
    }
    const f = acts[el.dataset.do];
    if (!f) return console.error(`kit: nothing is called "${el.dataset.do}"`);
    if (busy.has(el)) return; // a second press while the first is still working
    busy.add(el); el.setAttribute('aria-busy', 'true');
    if (el._note) clear(el);
    try { await f(kind === 'submit' ? Object.fromEntries(new FormData(el)) : { ...el.dataset, value: el.value, checked: el.checked }, el, e); if (kind === 'submit') await new Promise((r) => setTimeout(r, 900)); /* a double click, or the next page still loading */ } finally { busy.delete(el); el.removeAttribute('aria-busy'); }
  };
  ['click', 'submit', 'change', 'input'].forEach((t) => doc.addEventListener(t, run));
  // the browser's own bubbles speak another language and are missing in some apps
  ['click', 'keydown'].forEach((t) => doc.addEventListener(t, (e) => { const f = e.target.closest?.('form[data-do]'); if (f) f.noValidate = true; }, true));

  // ---- Layers: <button data-open="#cart">, <button data-close>. The browser keeps focus, Escape and the layer on top
  kit.open = (el) => { const [d] = all(el); if (d && !d.open) { d._from = doc.activeElement; d.showModal ? d.showModal() : d.setAttribute('open', ''); } return d; };
  kit.close = (el) => { const [d] = all(el); if (d?.open) d.close ? d.close() : d.removeAttribute('open'); };
  doc.addEventListener('click', (e) => {
    const o = e.target.closest?.('[data-open]'), c = e.target.closest?.('[data-close]'), d = e.target;
    if (o) { if (o.tagName === 'A') e.preventDefault(); kit.open(o.dataset.open); }
    if (c) kit.close(c.dataset.close || c.closest('dialog'));
    if (d.tagName === 'DIALOG' && d.dataset.firm === undefined) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) kit.close(d); }
  });
  const top = () => all('dialog[open]').pop() || doc.body; // whatever is outside an open dialog cannot be pressed
  kit.ask = (text, yes = words.yes, no = words.no) => new Promise((done) => { // instead of confirm(), which apps leave out
    const d = doc.createElement('dialog');
    d.className = 'kit-ask';
    d.innerHTML = put(kit.html`<p>${text}</p><footer><button type="button" data-close>${no}</button><button type="button" value="yes">${yes}</button></footer>`);
    d.querySelector('[value=yes]').onclick = () => { d.returnValue = 'yes'; d.close('yes'); };
    d.addEventListener('close', () => { done(d.returnValue === 'yes'); d.remove(); });
    doc.body.append(d); kit.open(d);
  });
  const bar = Object.assign(doc.createElement('div'), { className: 'kit-say' }); let timer;
  bar.setAttribute('role', 'status');
  const hush = () => { clearTimeout(timer); stale = () => {}; bar.replaceChildren(); };
  const rest = (ms) => { clearTimeout(timer); timer = setTimeout(() => (bar.matches(':hover, :focus-within') ? rest(ms) : hush()), ms); };
  kit.say = (text, undo, label = words.undo) => { // one line about what just happened; undo is what store.change() gave back
    if (bar.parentNode !== top()) top().append(bar);
    hush();
    const at = doc.activeElement?.getBoundingClientRect();
    bar.classList.toggle('up', !!at && doc.activeElement !== doc.body && at.bottom > innerHeight - 130 && at.top < innerHeight); // never on top of what was just pressed
    bar.innerHTML = put(kit.html`<span>${text}</span>${undo && kit.html`<button type="button">${label}</button>`}`);
    if (undo) { stale = hush; bar.querySelector('button').onclick = () => { hush(); undo(); }; }
    rest(undo ? 8000 : 4500);
  };
  addEventListener('DOMContentLoaded', () => doc.body.append(bar)); // a screen reader only follows a line that was already there

  // ---- One floating panel for every list, calendar and whole text; it keeps inside the window and closes by itself
  let panel = null;
  const shut = (focus) => { if (!panel) return; const { box, from } = panel; panel = null; box.remove(); if (from.matches('button,select,input')) from.setAttribute('aria-expanded', 'false'); if (focus) from.focus({ preventScroll: true }); };
  const place = () => {
    const { box, from, wide } = panel, r = from.getBoundingClientRect(), W = root.clientWidth, H = innerHeight, below = H - r.bottom - 12, above = r.top - 12;
    if (wide) box.style.minWidth = `${Math.min(r.width, W - 16)}px`;
    box.style.maxHeight = 'none';
    const h = box.offsetHeight, up = h > below && above > below;
    box.style.maxHeight = `${Math.max(120, up ? above : below)}px`;
    box.style.left = `${Math.max(8, Math.min(r.left, W - box.offsetWidth - 8))}px`;
    box.style.top = `${up ? Math.max(8, r.top - 4 - Math.min(h, above)) : r.bottom + 4}px`;
  };
  const pop = (from, box, wide) => {
    shut();
    box.classList.add('kit-pop'); box.id = 'kit-pop';
    (from.closest('dialog[open]') || doc.body).append(box);
    if (box.showPopover) { box.popover = 'manual'; box.showPopover(); }
    panel = { box, from, wide }; place();
    if (from.matches('button,select,input')) { from.setAttribute('aria-expanded', 'true'); from.setAttribute('aria-controls', 'kit-pop'); }
    return box;
  };
  const box = (role, html = '') => { const b = doc.createElement('div'); if (role) b.setAttribute('role', role); b.innerHTML = put(html); return b; };
  const tell = (f) => ['input', 'change'].forEach((t) => f.dispatchEvent(new Event(t, { bubbles: true })));
  ['pointerdown', 'touchstart'].forEach((t) => doc.addEventListener(t, (e) => { if (panel && !panel.box.contains(e.target) && !panel.from.contains(e.target)) shut(); }, { capture: true, passive: true }));
  addEventListener('scroll', (e) => { if (panel && !panel.box.contains(e.target)) { const r = panel.from.getBoundingClientRect(); r.bottom < 0 || r.top > innerHeight || panel.tip ? shut() : place(); } }, { capture: true, passive: true });
  addEventListener('resize', () => shut());

  // <select>: the real element keeps the value, only the list that opens is ours
  const list = (f) => {
    const b = box('listbox', [...f.options].map((o, i) => o.hidden ? '' : kit.html`<button type="button" role="option" data-i="${i}" aria-selected="${String(i === f.selectedIndex)}" ${o.disabled ? new Safe('disabled') : ''}>${o.label || '\u00a0'}</button>`));
    b.onclick = (e) => { const o = e.target.closest('[data-i]'); if (!o) return; const was = f.selectedIndex; f.selectedIndex = +o.dataset.i; shut(true); if (was !== f.selectedIndex) tell(f); };
    pop(f, b, true);
    (b.querySelector('[aria-selected=true]') || b.querySelector('button'))?.focus();
  };
  // <input type=date>: typing still works, the calendar is ours and knows min and max
  const month = (f, at = f.value || (f.min > kit.day() ? f.min : kit.day())) => {
    const d = toDate(at), y = d.getFullYear(), m = d.getMonth(), first = kit.iso(new Date(y, m, 1)), lead = (new Date(y, m, 1).getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    const b = box('dialog', kit.html`<div class="kit-month"><button type="button" data-go="-1" aria-label="${words.back}">‹</button><strong>${fmt({ month: 'long', year: 'numeric' }).format(d)}</strong><button type="button" data-go="1" aria-label="${words.next}">›</button></div>
      <div class="kit-days">${[...Array(7)].map((_, i) => kit.html`<span>${fmt({ weekday: 'narrow' }).format(new Date(2024, 0, 1 + i))}</span>`)}${[...Array(lead)].map(() => kit.html`<i></i>`)}${[...Array(n)].map((_, i) => { const k = kit.day(i, first); return kit.html`<button type="button" data-day="${k}" aria-label="${kit.date(k)}" aria-selected="${String(k === f.value)}" ${(f.min && k < f.min) || (f.max && k > f.max) ? new Safe('disabled') : ''}>${i + 1}</button>`; })}</div>`);
    b.setAttribute('aria-label', fmt({ month: 'long', year: 'numeric' }).format(d));
    b.onclick = (e) => { const t = e.target.closest('button'); if (!t) return; if (t.dataset.go) return month(f, kit.iso(new Date(y, m + +t.dataset.go, 1))); f.value = t.dataset.day; shut(true); tell(f); };
    pop(f, b);
    (b.querySelector(`[data-day="${at}"]:enabled`) || b.querySelector('[data-day]:enabled') || b.querySelector('[data-go]')).focus();
  };
  // A date field shows its day in the page's language, whatever language the browser speaks. While someone types, the browser's own field is back
  if (!('mozInnerScreenX' in window)) {
    const own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), order = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' });
    const hint = order.formatToParts(new Date(2024, 0, 1)).map((x) => ({ day: words.dmy[0], month: words.dmy[1], year: words.dmy[2] })[x.type] || x.value).join('');
    const write = (f) => { if (f.type !== 'date' || f.dataset.system !== undefined) return; const v = own.get.call(f), t = v ? order.format(toDate(v)) : hint; if (f.dataset.shown !== t) f.dataset.shown = t; };
    const every = (el) => all('input[type=date]', el).forEach(write);
    Object.defineProperty(HTMLInputElement.prototype, 'value', { ...own, set(v) { own.set.call(this, v); if (this.type === 'date') write(this); } });
    ['input', 'change'].forEach((t) => doc.addEventListener(t, (e) => e.target.matches?.('input[type=date]') && write(e.target), true));
    doc.addEventListener('reset', (e) => setTimeout(() => every(e.target)), true);
    doc.addEventListener('keydown', (e) => { if (e.target.matches?.('input[type=date]') && /^\d$/.test(e.key)) e.target.dataset.typing = ''; }, true);
    doc.addEventListener('focusout', (e) => { if (e.target.dataset?.typing !== undefined) { delete e.target.dataset.typing; write(e.target); } }, true);
    addEventListener('DOMContentLoaded', () => { every(doc); new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) n.matches('input[type=date]') ? write(n) : every(n); }))).observe(doc.body, { childList: true, subtree: true }); });
  }
  const ours = (f) => (f?.matches?.('select:not([multiple], [size], [data-system])') ? list : f?.matches?.('input[type=date]:not([data-system])') ? month : null);
  const press = (e) => { const f = e.target, open = ours(f); if (!open || f.disabled || f.readOnly) return false; if (open === month && e.type === 'mousedown' && f.getBoundingClientRect().right - e.clientX > 34) return false; e.preventDefault(); panel?.from === f ? shut() : open(f); return true; };
  doc.addEventListener('mousedown', (e) => { if (e.button === 0) press(e); });
  let down = null; // a finger: only a tap opens it, not a scroll that began on it
  doc.addEventListener('touchstart', (e) => { down = ours(e.target) && e.touches[0]; }, { passive: true });
  doc.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (down && Math.hypot(t.clientX - down.clientX, t.clientY - down.clientY) < 10) press(e); down = null; }, { passive: false });
  doc.addEventListener('keydown', (e) => {
    const f = e.target;
    if (panel && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(true); }
    if (panel?.box.contains(f)) {
      const all = [...panel.box.querySelectorAll('button:enabled')], days = f.dataset.day, i = all.indexOf(f);
      const go = { ArrowDown: days ? 7 : 1, ArrowUp: days ? -7 : -1, ArrowRight: days ? 1 : 0, ArrowLeft: days ? -1 : 0 }[e.key];
      if (go) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, i + go))].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); all.at(e.key === 'Home' ? 0 : -1).focus(); }
      else if (e.key === 'Tab') { if (!days && f.dataset.go === undefined) { e.preventDefault(); shut(true); } }
      else if (e.key.length === 1 && e.key !== ' ' && !days) [...all.slice(i + 1), ...all.slice(0, i + 1)].find((b) => kit.plain(b.textContent).startsWith(kit.plain(e.key)))?.focus();
      return;
    }
    const open = ours(f);
    if (open && !f.disabled && (e.key === 'ArrowDown' && (open === list || e.altKey) || (open === list && /^(Enter| |ArrowUp)$/.test(e.key)))) { e.preventDefault(); open(f); }
  }, true);

  // <div data-tools>: main buttons (data-main) stay out; when the row is too short, all others go into one list
  const lists = new WeakMap();
  const fit = (bar) => {
    const own = [...bar.children].filter((x) => !x.classList.contains('kit-more')), rest = own.filter((x) => x.dataset.main === undefined);
    let more = bar.querySelector(':scope > .kit-more');
    const set = (off) => { rest.forEach((x) => x.toggleAttribute('data-in-list', off)); if (more) more.hidden = !off; };
    const wide = () => { const g = parseFloat(getComputedStyle(bar).columnGap) || 0; const v = own.filter((x) => x.offsetWidth); return v.reduce((a, x) => a + x.getBoundingClientRect().width + g, -g); };
    if (!bar.clientWidth) return;
    set(false);
    const s = getComputedStyle(bar), room = bar.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (bar.dataset.tools !== 'list' && (rest.length < 2 || wide() <= room + 1)) return;
    if (!more) {
      more = Object.assign(doc.createElement('button'), { type: 'button', className: 'kit-more' });
      more.setAttribute('aria-haspopup', 'menu');
      if (rest[0].className) more.className += ' ' + rest[0].className;
      bar.append(more);
    }
    const name = bar.dataset.more || words.more; if (more.textContent !== name) more.textContent = name;
    set(true);
  };
  const inList = (bar) => [...bar.children].filter((x) => x.dataset.inList !== undefined);
  doc.addEventListener('click', (e) => {
    const m = e.target.closest?.('.kit-more');
    if (!m) return;
    if (panel?.from === m) return shut();
    const of = inList(m.parentNode).sort((a, b) => (a.dataset.danger !== undefined) - (b.dataset.danger !== undefined));
    const b = box('menu', of.map((x, i) => kit.html`<button type="button" role="menuitem" data-i="${i}" ${x.disabled ? new Safe('disabled') : ''} ${x.dataset.danger !== undefined ? new Safe('data-danger') : ''}>${x.getAttribute('aria-label') || x.textContent.trim()}</button>`));
    b.onclick = (ev) => { const t = ev.target.closest('[data-i]'); if (!t) return; ev.stopPropagation(); shut(true); of[+t.dataset.i].click(); };
    pop(m, b); b.querySelector('button:enabled')?.focus();
  });
  const wait = new Set(); let soon = 0;
  const later = (bar) => { wait.add(bar); soon ||= requestAnimationFrame(() => { soon = 0; const l = [...wait]; wait.clear(); l.forEach((x) => x.isConnected && fit(x)); }); };
  const eye = 'ResizeObserver' in window ? new ResizeObserver((l) => l.forEach((x) => later(x.target))) : null;
  kit.tools = (el = doc) => all('[data-tools]', el instanceof Element ? el.parentNode || el : doc).forEach((bar) => { if (!lists.has(bar)) { lists.set(bar, 1); eye?.observe(bar); } later(bar); });
  addEventListener('DOMContentLoaded', () => { kit.tools(); new MutationObserver((l) => { if (l.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.matches('.kit-pop,.kit-more')) || [...m.removedNodes].some((n) => n.nodeType === 1 && !n.matches('.kit-pop')))) kit.tools(); }).observe(doc.body, { childList: true, subtree: true }); });
  doc.fonts?.ready.then(() => kit.tools());

  // Whatever ends in three dots shows itself whole: hover, focus, or a tap
  const cutOff = (t) => { for (let x = t?.closest?.('[data-cut], [data-cut] td, [data-cut] th'); x; x = null) if (x.tagName !== 'TABLE' && (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 2)) return x; return null; };
  const show = (x) => { if (!x || panel?.from === x || (panel && !panel.tip)) return; const b = box('tooltip'); b.classList.add('kit-tip'); b.textContent = x.innerText || x.textContent; pop(x, b); panel.tip = true; };
  doc.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const x = cutOff(e.target); if (x) show(x); else if (panel?.tip) shut(); });
  doc.addEventListener('focusin', (e) => { const x = cutOff(e.target) || cutOff(e.target.querySelector?.('[data-cut]')); if (x && e.target.matches(':focus-visible')) show(x); else if (panel?.tip) shut(); });
  doc.addEventListener('click', (e) => { if (e.target.closest?.('button,a,input,select,label,[data-do],[data-open]')) return; const x = cutOff(e.target); if (x) show(x); });
  doc.documentElement.addEventListener('pointerleave', () => { if (panel?.tip) shut(); });

  // ---- Movement that stops when nobody sees it
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  Object.defineProperty(kit, 'still', { get: () => calm.matches });
  kit.seen = (q, fn = (el) => el.classList.add('seen'), at = '0px 0px -12% 0px') => { // once, when it comes into view
    if (!('IntersectionObserver' in window)) return all(q).forEach(fn);
    const io = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); fn(x.target); } }), { rootMargin: at });
    all(q).forEach((el) => io.observe(el));
  };
  kit.loop = (el, draw) => { // draw(seconds, step): only while on screen; one finished picture for people who want it still
    const [box] = all(el); let on = false, id = 0, t = 0, last = 0;
    if (!box) return () => {};
    const tick = (n) => { const dt = Math.min(0.05, last ? (n - last) / 1000 : 0.016); last = n; t += dt; draw(t, dt); id = requestAnimationFrame(tick); };
    const set = () => { cancelAnimationFrame(id); last = 0; if (on && !doc.hidden && !kit.still) id = requestAnimationFrame(tick); else if (kit.still && on) draw(+(box.dataset.stillAt || 3), 0); };
    const io = new IntersectionObserver(([x]) => { on = x.isIntersecting; set(); }); io.observe(box);
    doc.addEventListener('visibilitychange', set); calm.addEventListener?.('change', set);
    return () => { cancelAnimationFrame(id); io.disconnect(); doc.removeEventListener('visibilitychange', set); };
  };
  kit.canvas = (el, draw) => { // draw(ctx, width, height, seconds, step) in CSS pixels, sharp but never more than 1.5x
    const [c] = all(el), g = c?.getContext('2d'); let w = 0, h = 0, last = kit.still ? +(c.dataset.stillAt || 3) : 0;
    if (!g) return () => {};
    const size = () => { const k = Math.min(devicePixelRatio || 1, 1.5); w = c.clientWidth; h = c.clientHeight; c.width = Math.round(w * k); c.height = Math.round(h * k); g.setTransform(k, 0, 0, k, 0, 0); if (w) draw(g, w, h, last, 0); };
    new ResizeObserver(size).observe(c);
    return kit.loop(c, (t, dt) => { last = t; if (w) draw(g, w, h, t, dt); });
  };
  kit.move = (fn) => { // change the page and let the browser carry things over; a plain change where it cannot
    if (kit.still || !doc.startViewTransition) return void fn();
    doc.startViewTransition(fn).ready.catch(() => {}); // interrupted by the next one: fine
  };
  root.classList.add('kit');
})();
