/* ============================================================
   English / Urdu switch  (My Account > Preferences > Language)
   - Urdu: every visible text, placeholder, aria-label and title is replaced through the
     dictionary in js/i18n-ur.js (original English is remembered and restored on switching back)
   - the layout turns right-to-left (css/styles.rtl.css is the auto-mirrored copy of styles.css,
     css/rtl-fix.css has the few hand-made exceptions)
   - text added later by the app (toasts, history rows, dialogs...) is translated as it appears
   - the Admin Panel always stays English / left-to-right
   ============================================================ */
(function () {
  const app = document.querySelector('.app');
  if (!app) return;
  const UR = window.NX_UR || {}, KEY = 'nxLang_v1';
  const ltrCss = document.getElementById('cssLtr'), rtlCss = document.getElementById('cssRtl'), fixCss = document.getElementById('cssRtlFix');
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  const SKIP_TAG = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/;
  let lang = 'en', observer = null, adminOpen = false;

  /* ---------- translating one string ---------- */
  const KEYS = Object.keys(UR).filter(k => k.length >= 4).sort((a, b) => b.length - a.length);
  const DATE_RE = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/;
  const TOK_RE = new RegExp(DATE_RE.source + '|\\b(AM|PM|at)\\b', 'g');
  const RULES = [
    [/^Send Rs\.?\s*(.*)$/, (m) => 'رقم بھیجیں Rs. ' + m[1]],
    [/^Saved: (.+)$/, m => 'محفوظ ہو گیا: ' + m[1]],
    [/^Reading text\.\.\. (\d+)%$/, m => 'متن پڑھا جا رہا ہے... ' + m[1] + '%'],
    [/^QR found ✓ (.+)$/, m => 'QR مل گیا ✓ ' + m[1]],
    [/^(\d+) contacts loaded$/, m => m[1] + ' رابطے لوڈ ہو گئے'],
    [/^Statement sent to (.+)$/, m => 'اسٹیٹمنٹ بھیج دی گئی: ' + m[1]],
    [/^Account # (.+)$/, m => 'اکاؤنٹ # \u2066' + m[1] + '\u2069'],
    [/^([A-Za-z]{3,9}) (\d{1,2}),(\d{4}) at (\d{1,2}:\d{2})$/, m => '\u2066' + m[2] + '\u2069 ' + (UR[m[1]] || m[1]) + '\u060C \u2066' + m[3] + '\u2069 \u2066' + m[4] + '\u2069'],
    [/^Nexora - (.+)$/, m => 'Nexora - ' + m[1]],
    [/^(\d+)\/(\d+)$/, null]
  ];
  const cache = new Map();
  const affix = s => {
    for (const k of KEYS) {
      if (s.length <= k.length) continue;
      if (s.startsWith(k)) { const rest = s.slice(k.length); if (!/[A-Za-z]/.test(rest.replace(/Rs\.?/g, ''))) return UR[k] + rest; }
      else if (s.endsWith(k)) { const rest = s.slice(0, -k.length); if (!/[A-Za-z]/.test(rest.replace(/Rs\.?/g, ''))) return rest + UR[k]; }
    }
  };
  const tr0 = s => {
    if (cache.has(s)) return cache.get(s);
    let r = UR[s];
    if (r === undefined) for (const [re, fn] of RULES) { if (!fn) continue; const m = s.match(re); if (m) { r = fn(m); break; } }
    if (r === undefined && DATE_RE.test(s)) { const t = s.replace(TOK_RE, w => UR[w] || (w === 'at' ? 'بجے' : w)); if (t !== s) r = t; }
    if (r === undefined) r = affix(s);
    if (r === undefined) r = null;
    if (cache.size > 4000) cache.clear();
    if (r && /Rs\.$/.test(r)) r += '\u200E';
    cache.set(s, r); return r;
  };

  /* the brand name is swappable (Admin > Brand): look words up with the canonical name, show the real one */
  const tr = s => { const r = tr0(window.NX_BRAND ? NX_BRAND.norm(s) : s); return r === null || !window.NX_BRAND ? r : NX_BRAND.out(r); };
  const bsw = t => window.NX_BRAND ? NX_BRAND.swap(t) : t;

  /* ---------- arrows and chevrons that point "forward / back" are mirrored in right-to-left ---------- */
  const FLIP = new Set(['M20 12H4.5M10.5 5.5 4 12l6.5 6.5', 'M20 12H4.5M10.500 5.500 4 12l6.500 6.500', 'M20 12H5M11 5.5 4.5 12l6.5 6.5', 'M4 12h15M13 6l6 6-6 6', 'M3.5 12h16M14 6l6 6-6 6',
    'm2 2 6 6-6 6', 'M9 4.5 16.5 12 9 19.5', 'M9 5l7 7-7 7', 'm14.5 6-6 6 6 6']);
  const flipSvgs = root => {
    const list = root.matches && root.matches('svg') ? [root] : root.querySelectorAll ? root.querySelectorAll('svg') : [];
    list.forEach(sv => {
      if (sv.__nxf !== undefined) return;
      const p = sv.querySelector('path'), d = p && p.getAttribute('d');
      sv.__nxf = !!(d && FLIP.has(d.trim())); if (sv.__nxf) sv.classList.add('nx-flip');
    });
  };

  /* ---------- text nodes + attributes ---------- */
  const TORIG = new WeakMap(), TSET = new WeakMap();           // node -> english, node -> value we wrote
  const AORIG = new WeakMap();                                   // element -> { attr: [english, ourValue] }
  const skipEl = el => !el || SKIP_TAG.test(el.tagName) || el.closest('#tbPage, [data-i18n="off"]');

  const doText = n => {
    const v = n.nodeValue;
    if (TSET.get(n) === v) return;                               // our own translation
    const m = v.match(/^(\s*)([\s\S]*?)(\s*)$/); if (!m[2]) return;
    if (!/[A-Za-z]/.test(m[2])) return;
    const r = tr(m[2].replace(/\s+/g, ' ')); if (r === null) return;
    TORIG.set(n, v); const out = m[1] + r + m[3]; TSET.set(n, out); n.nodeValue = out;
  };
  const doAttrs = el => {
    for (const a of ATTRS) {
      const v = el.getAttribute(a); if (v === null) continue;
      let rec = AORIG.get(el); if (rec && rec[a] && rec[a][1] === v) continue;
      const r = /[A-Za-z]/.test(v) ? tr(v.replace(/\s+/g, ' ').trim()) : null; if (r === null) continue;
      if (!rec) AORIG.set(el, rec = {}); rec[a] = [v, r]; el.setAttribute(a, r);
    }
  };
  const doTree = root => {
    if (root.nodeType === 3) { if (!skipEl(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    flipSvgs(root);
    if (root.matches('[aria-label],[placeholder],[title],[alt]')) doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: n => n.nodeType === 1 ? (skipEl(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT
    });
    let n; while ((n = w.nextNode())) doText(n);
    root.querySelectorAll('[aria-label],[placeholder],[title],[alt]').forEach(e => { if (!skipEl(e)) doAttrs(e); });
  };
  const undoTree = root => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { if (TORIG.has(n) && TSET.get(n) === n.nodeValue) { n.nodeValue = bsw(TORIG.get(n)); } TORIG.delete(n); TSET.delete(n); }
    root.querySelectorAll('[aria-label],[placeholder],[title],[alt]').forEach(e => {
      const rec = AORIG.get(e); if (!rec) return;
      for (const a in rec) if (e.getAttribute(a) === rec[a][1]) e.setAttribute(a, bsw(rec[a][0]));
      AORIG.delete(e);
    });
  };

  const onMut = list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(n => doTree(n));
      else if (m.type === 'characterData') { if (!skipEl(m.target.parentElement)) doText(m.target); }
      else if (m.type === 'attributes') { if (!skipEl(m.target)) doAttrs(m.target); }
    }
  };

  /* ---------- layout (direction, font, stylesheets) ---------- */
  const layout = () => {
    const rtl = lang === 'ur' && !adminOpen;
    ltrCss.media = rtl ? 'not all' : 'all';
    rtlCss.media = rtl ? 'all' : 'not all';
    fixCss.media = rtl ? 'all' : 'not all';
    if (rtl) app.setAttribute('dir', 'rtl'); else app.removeAttribute('dir');
    document.documentElement.lang = lang === 'ur' ? 'ur' : 'en';
    document.documentElement.classList.toggle('ur', lang === 'ur');
  };

  /* ---------- the switch on My Account ---------- */
  const syncSwitch = () => {
    const sw = document.getElementById('maLang'), lab = document.getElementById('maLangLabel'), knob = document.getElementById('maKnob');
    if (!sw) return;
    sw.classList.toggle('ur-mode', lang === 'ur');
    if (knob) knob.textContent = lang === 'ur' ? 'اردو' : 'ENG';
    if (lab) lab.textContent = lang === 'ur' ? 'زبان (اردو)' : 'Language (English)';
  };

  const set = (l, save) => {
    l = l === 'ur' ? 'ur' : 'en';
    if (save !== false) { try { localStorage.setItem(KEY, l); } catch (e) {} }
    if (observer) { observer.disconnect(); observer = null; }
    const was = lang; lang = l;
    layout();
    if (l === 'ur') {
      doTree(app);
      observer = new MutationObserver(onMut);
      observer.observe(app, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    } else if (was === 'ur') undoTree(app);
    syncSwitch();
    document.dispatchEvent(new CustomEvent('nxlang', { detail: l }));
  };

  window.nxLang = { get: () => lang, set, toggle: () => set(lang === 'ur' ? 'en' : 'ur') };

  const sw = document.getElementById('maLang');
  if (sw) sw.addEventListener('click', e => { e.stopImmediatePropagation(); window.nxLang.toggle(); }, true);

  /* the Admin Panel is English only: show it left-to-right while it is open */
  const tb = document.getElementById('tbPage');
  if (tb) new MutationObserver(() => { adminOpen = tb.getAttribute('aria-hidden') === 'false'; layout(); }).observe(tb, { attributes: true, attributeFilter: ['aria-hidden'] });

  let saved = 'en'; try { saved = localStorage.getItem(KEY) || 'en'; } catch (e) {}
  if (saved === 'ur') set('ur', false); else syncSwitch();
})();
