/* ===========================================================================
   Brand engine  (name + logo + loader + optional splash image)
   - Source files use the canonical name "Nexora".  At start-up every visible
     "Nexora" (text, placeholders, alt, titles) is swapped for the name saved
     in Admin Panel > Brand.  JS-made text uses NX_BRAND.name().
   - Logo  : every <img data-nx-logo> + receipt + cards + biometric popups.
   - Loader: CSS variable --nx-loader (used by .logo-loader, all page loaders).
   - Brand pack (.zip): brand.json + logo.* + loader.* (+ splash.*), import / export.
   =========================================================================== */
(function () {
  'use strict';
  var SRC = 'Nexora', KEY = 'nxBrand_v1', SPL = 'nxSplashImg';
  var DEF_LOGO_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"310\" height=\"174\" viewBox=\"150 219 310 174\"><polygon fill=\"#014874\" points=\"327,222 251,222 153,390 211,389 289,253 322,310 350,263\"/><polygon fill=\"#72c825\" points=\"457,222 400,222 322,357 289,300 261,348 283,389 361,389\"/></svg>", DEF_LOADER_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"200\" height=\"200\" viewBox=\"0 0 200 200\">\n<style>\n.p{transform-box:view-box;transform-origin:100px 100px}\n.n{animation:n 1.9s cubic-bezier(.45,0,.2,1) infinite}\n.g{animation:g 1.9s cubic-bezier(.45,0,.2,1) infinite}\n.s{animation:s 1.9s ease-in-out infinite;transform-box:view-box;transform-origin:100px 100px}\n@keyframes n{0%{transform:translate(-46px,34px);opacity:0}34%{transform:translate(0,0);opacity:1}72%{transform:translate(0,0);opacity:1}100%{transform:translate(-46px,34px);opacity:0}}\n@keyframes g{0%{transform:translate(46px,-34px);opacity:0}34%{transform:translate(0,0);opacity:1}72%{transform:translate(0,0);opacity:1}100%{transform:translate(46px,-34px);opacity:0}}\n@keyframes s{0%,34%{transform:scale(1)}52%{transform:scale(1.1)}70%,100%{transform:scale(1)}}\n</style>\n<g class=\"s\"><g transform=\"translate(100 100) scale(.5) translate(-305 -306)\">\n<polygon class=\"p n\" fill=\"#014874\" points=\"327,222 251,222 153,390 211,389 289,253 322,310 350,263\"/><polygon class=\"p g\" fill=\"#72c825\" points=\"457,222 400,222 322,357 289,300 261,348 283,389 361,389\"/></g></g></svg>";
  var svgUrl = function (s) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); };
  var DEF = { name: SRC, logo: svgUrl(DEF_LOGO_SVG), loader: svgUrl(DEF_LOADER_SVG) };
  var st = { name: '', logo: '', loader: '' };
  try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); if (o && typeof o === 'object') st = Object.assign(st, o); } catch (e) {}

  var esc = function (s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var name = function () { return (st.name || SRC).trim() || SRC; };
  var logo = function () { return st.logo || DEF.logo; };
  var loader = function () { return st.loader || DEF.loader; };
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };

  /* ---- name <-> canonical (used by the Urdu translator so dictionary keys stay brand independent) ---- */
  var normRe = null;
  var buildRe = function () {
    var n = name(); if (n === SRC) { normRe = null; return; }
    var a = /^[A-Za-z0-9]/.test(n) ? '(?<![A-Za-z0-9])' : '', b = /[A-Za-z0-9]$/.test(n) ? '(?![A-Za-z0-9])' : '';
    try { normRe = new RegExp(a + esc(n) + b, 'g'); } catch (e) { normRe = null; }
  };
  buildRe();
  var norm = function (s) { return normRe && typeof s === 'string' ? s.replace(normRe, SRC) : s; };
  var out = function (s) { return name() !== SRC && typeof s === 'string' && s.indexOf(SRC) > -1 ? s.split(SRC).join(name()) : s; };
  /* canonical -> current, only used on source text */
  var swap = function (s) { return s.indexOf(SRC) > -1 ? s.split(SRC).join(name()) : s; };

  /* ---- CSS variables + early splash logo ---- */
  var rootStyle = function () {
    var r = document.documentElement;
    r.style.setProperty('--nx-loader', 'url("' + loader() + '")');
    r.style.setProperty('--nx-logo', 'url("' + logo() + '")');
  };
  rootStyle();

  var ATTRS = ['alt', 'aria-label', 'placeholder', 'title'];
  var applyDom = function () {
    var n = name();
    document.querySelectorAll('img[data-nx-logo]').forEach(function (im) { im.src = logo(); });
    document.querySelectorAll('[data-nx-name]').forEach(function (e) { e.textContent = n; });
    if (n === SRC) return;
    document.title = swap(document.title);
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null), nd, els = [];
    while ((nd = w.nextNode())) {
      if (nd.nodeType === 3) {
        var p = nd.parentNode && nd.parentNode.nodeName;
        if (p !== 'SCRIPT' && p !== 'STYLE' && nd.nodeValue.indexOf(SRC) > -1) nd.nodeValue = swap(nd.nodeValue);
      } else els.push(nd);
    }
    els.forEach(function (e) {
      if (e.nodeName === 'SCRIPT') return;
      ATTRS.forEach(function (a) { var v = e.getAttribute(a); if (v && v.indexOf(SRC) > -1) e.setAttribute(a, swap(v)); });
    });
  };

  /* ---- helpers for files ---- */
  var MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', apng: 'image/png' };
  var extOf = function (u) { var m = /^data:([^;,]+)/.exec(u || ''); var t = m ? m[1] : ''; return t === 'image/svg+xml' ? 'svg' : t === 'image/jpeg' ? 'jpg' : t === 'image/gif' ? 'gif' : t === 'image/webp' ? 'webp' : 'png'; };
  var dataToBlob = function (u) {
    var i = u.indexOf(','), head = u.slice(5, i), body = u.slice(i + 1), mime = head.split(';')[0];
    if (/;base64/.test(head)) { var bin = atob(body), a = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k); return a; }
    return new TextEncoder().encode(decodeURIComponent(body));
  };
  var blobToData = function (b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(b); }); };
  var fixSvg = function (txt) {   /* make sure the svg has an intrinsic size (needed for canvas drawing) */
    var m = /<svg\b[^>]*>/i.exec(txt); if (!m) return txt;
    var tag = m[0]; if (/\swidth=/.test(tag) && /\sheight=/.test(tag)) return txt;
    var vb = /viewBox=["']\s*([-\d.]+)[ ,]+([-\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(tag);
    var w = vb ? +vb[3] : 200, h = vb ? +vb[4] : 200;
    var t2 = tag.replace(/\s(width|height)=["'][^"']*["']/g, '').replace(/<svg/i, '<svg width="' + w + '" height="' + h + '"');
    return txt.replace(tag, t2);
  };
  var fileToLogo = async function (blob, ext) {   /* -> data URL, raster logos are scaled to max 600px wide */
    ext = (ext || '').toLowerCase();
    if (ext === 'svg' || blob.type === 'image/svg+xml') { var t = fixSvg(await blob.text()); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); }
    var url = await blobToData(new Blob([blob], { type: MIME[ext] || blob.type || 'image/png' }));
    var im = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('bad image')); }; i.src = url; });
    var W = im.naturalWidth, H = im.naturalHeight, k = Math.min(1, 600 / Math.max(W, H));
    if (k === 1 && /png|webp/.test(ext)) return url;
    var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  };
  var fileToLoader = async function (blob, ext) {
    ext = (ext || '').toLowerCase();
    if (blob.size > 3.5 * 1024 * 1024) throw new Error('Loader file bohat bara hai (max 3.5 MB)');
    if (ext === 'svg' || blob.type === 'image/svg+xml') { var t = fixSvg(await blob.text()); return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t); }
    return blobToData(new Blob([blob], { type: MIME[ext] || blob.type || 'image/png' }));
  };

  var cleanName = function (n) { n = String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim(); return n.slice(0, 24); };

  var api = {
    SRC: SRC, DEF: DEF, name: name, logo: logo, loader: loader, norm: norm, out: out, swap: swap, applyDom: applyDom,
    isDefault: function () { return !st.name && !st.logo && !st.loader && !localStorage.getItem(SPL); },
    hasCustom: function () { return { name: !!st.name, logo: !!st.logo, loader: !!st.loader, splash: !!localStorage.getItem(SPL) }; },
    /* safe for file names */
    fileName: function () { return name().replace(/[^A-Za-z0-9؀-ۿ]+/g, '-').replace(/^-+|-+$/g, '') || 'Brand'; },
    /* <img> html for the logo (JS built markup) */
    imgTag: function (cls, alt) { return '<img' + (cls ? ' class="' + cls + '"' : '') + ' data-nx-logo src="' + logo() + '" alt="' + (alt || '') + '" draggable="false">'; },
    setName: function (n) { n = cleanName(n); if (n.length < 2) return false; st.name = n === SRC ? '' : n; return save(); },
    setLogo: async function (blob, ext) { st.logo = await fileToLogo(blob, ext); return save(); },
    setLoader: async function (blob, ext) { st.loader = await fileToLoader(blob, ext); return save(); },
    setSplash: function (d) { try { if (d) localStorage.setItem(SPL, d); else localStorage.removeItem(SPL); return true; } catch (e) { return false; } },
    reset: function (what) {
      if (!what || what === 'all') { st = { name: '', logo: '', loader: '' }; try { localStorage.removeItem(SPL); } catch (e) {} }
      else st[what] = '';
      return save();
    },

    /* ---------- export: brand.json + logo.* + loader.* (+ splash.*) as a zip ---------- */
    exportZip: async function () {
      if (!window.JSZip) throw new Error('JSZip load nahi hua');
      var z = new JSZip(), meta = { format: 'nx-brand-pack', version: 1, name: name(), exported: new Date().toISOString() };
      var le = extOf(logo()), de = extOf(loader());
      meta.logo = 'logo.' + le; meta.loader = 'loader.' + de;
      z.file(meta.logo, dataToBlob(logo())); z.file(meta.loader, dataToBlob(loader()));
      var sp = ''; try { sp = localStorage.getItem(SPL) || ''; } catch (e) {}
      if (sp) { meta.splash = 'splash.' + extOf(sp); z.file(meta.splash, dataToBlob(sp)); }
      z.file('brand.json', JSON.stringify(meta, null, 2));
      z.file('README.txt', 'Brand pack\n\nbrand.json  - name + file names\nlogo.*     - logo (svg / png / webp)  used in header badges, receipt, cards, biometric popups\nloader.*   - loader animation (svg / gif / webp / png)  used for every page / popup loader\nsplash.*   - optional full-screen splash image\n\nAdmin Panel > Brand > Import brand pack  -> choose this zip.\nOnly logo.* and loader.* are required; names can also be just "logo" / "loader".\n');
      return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    },

    /* ---------- import: reads a zip, applies what it finds, returns a summary ---------- */
    importZip: async function (file) {
      if (!window.JSZip) throw new Error('JSZip load nahi hua');
      var z = await JSZip.loadAsync(file), files = [];
      z.forEach(function (p, e) { if (!e.dir && !/^__MACOSX\//.test(p) && !/(^|\/)\./.test(p)) files.push({ p: p, e: e, b: p.split('/').pop(), l: p.split('/').pop().toLowerCase() }); });
      files.sort(function (x, y) { return x.p.split('/').length - y.p.split('/').length; });   /* files in the zip root win over sub folders */
      var meta = {}, mf = files.find(function (f) { return f.l === 'brand.json'; });
      if (mf) { try { meta = JSON.parse(await mf.e.async('string')) || {}; } catch (e) { meta = {}; } }
      var IMG = /\.(svg|png|jpe?g|webp|gif|apng)$/i, ex = function (b) { return (/\.([a-z0-9]+)$/i.exec(b) || [, ''])[1].toLowerCase(); };
      var byMeta = function (k) { var n = meta[k]; return n ? files.find(function (f) { return f.p === n || f.l === String(n).toLowerCase(); }) : null; };
      var imgs = files.filter(function (f) { return IMG.test(f.b); });
      var fLogo = byMeta('logo') || imgs.find(function (f) { return /^logo\.[a-z0-9]+$/.test(f.l); }) || imgs.find(function (f) { return /logo/.test(f.l) && !/load|splash/.test(f.l); });
      var fLoad = byMeta('loader') || imgs.find(function (f) { return /^(loader|loading|logo-loader)\.[a-z0-9]+$/.test(f.l); }) || imgs.find(function (f) { return /load/.test(f.l); });
      var fSpl = byMeta('splash') || imgs.find(function (f) { return /splash/.test(f.l); });
      var nm = cleanName(meta.name), done = [];
      if (!nm && !fLogo && !fLoad && !fSpl) throw new Error('Zip me logo / loader / brand.json nahi mila');
      var nst = { name: st.name, logo: st.logo, loader: st.loader };
      if (nm && nm.length >= 2) { nst.name = nm === SRC ? '' : nm; done.push('name'); }
      if (fLogo) { nst.logo = await fileToLogo(await fLogo.e.async('blob'), ex(fLogo.b)); done.push('logo'); }
      if (fLoad) { nst.loader = await fileToLoader(await fLoad.e.async('blob'), ex(fLoad.b)); done.push('loader'); }
      var spl = null;
      if (fSpl) { spl = await blobToData(new Blob([await fSpl.e.async('blob')], { type: MIME[ex(fSpl.b)] || 'image/jpeg' })); done.push('splash'); }
      var old = JSON.stringify(st), oldSp = ''; try { oldSp = localStorage.getItem(SPL) || ''; } catch (e) {}
      st = nst;
      if (!save()) { st = JSON.parse(old); throw new Error('Browser storage full - chhoti files use karein'); }
      if (mf && !fSpl) api.setSplash('');   /* a full pack without a splash image = default live splash */
      if (spl && !api.setSplash(spl)) { st = JSON.parse(old); save(); throw new Error('Splash image bohat bari hai'); }
      return done;
    }
  };
  window.NX_BRAND = api;
  window.nxName = name;
  document.addEventListener('DOMContentLoaded', function () { try { applyDom(); } catch (e) {} });
})();
