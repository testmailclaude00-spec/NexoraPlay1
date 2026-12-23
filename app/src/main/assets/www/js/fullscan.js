/* ============================================================
   Saved QR records + hidden "Full Page Scan"
   - 5 quick taps on the QR tab opens Full Page Scan (poster photo: name + QR + Till ID)
   - QR is decoded with jsQR, name / Till ID / number are read with OCR (Tesseract, bundled offline)
   - you check / fix the fields, press Done -> record saved (this browser)
   - Admin Panel > "6. Saved QR Records" lists / edits / deletes / exports them
   - later, scanning just that QR (js/main.js -> nxQrBook.find) loads the saved name + number
   ============================================================ */

/* ---------- storage ---------- */
(function () {
  const KEY = 'nxQrBook_v1';
  const load = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const store = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { return false; } window.dispatchEvent(new Event('nxqrbook')); return true; };
  const t = s => String(s == null ? '' : s).trim();
  const digits = s => t(s).replace(/\D/g, '');
  const clean = r => ({
    id: r.id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
    name: t(r.name).replace(/\s+/g, ' ').toUpperCase().slice(0, 40),
    num: digits(r.num).slice(0, 13), till: digits(r.till).slice(0, 14), qr: t(r.qr), t: r.t || Date.now()
  });
  window.nxQrBook = {
    all: load,
    find: text => { text = t(text); return text ? (load().find(r => r.qr === text) || null) : null; },
    save: rec => {
      const r = clean(rec); if (!r.qr) return false;
      const l = load(), i = l.findIndex(x => x.qr === r.qr);
      if (i > -1) { r.id = l[i].id; l[i] = r; } else l.unshift(r);
      return store(l);
    },
    update: (id, patch) => { const l = load(), i = l.findIndex(x => x.id === id); if (i < 0) return false; l[i] = clean(Object.assign({}, l[i], patch)); return store(l); },
    remove: id => store(load().filter(x => x.id !== id)),
    importList: list => {
      if (!Array.isArray(list)) return -1;
      const l = load(); let n = 0;
      list.forEach(x => { if (!x || !t(x.qr)) return; const r = clean(x), i = l.findIndex(y => y.qr === r.qr); if (i > -1) { r.id = l[i].id; l[i] = r; } else l.push(r); n++; });
      store(l); return n;
    }
  };
})();

/* ---------- OCR (runs from file:// too: worker, core and language data are embedded in one bundle) ---------- */
(function () {
  let worker = null, loading = null, onProg = null;
  const addScript = src => new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.appendChild(s);
  });
  const build = async () => {
    if (!window.Tesseract) await addScript('assets/js/ocr/tesseract.min.js');
    if (!window.NX_OCR) await addScript('assets/js/ocr/ocr-bundle.js');
    const P = window.NX_OCR;
    const pre = 'self.__NXLANG="' + P.lang + '";' +
      'self.fetch=(function(f){return function(u){var s=String(u&&u.url||u);if(/eng\.traineddata/.test(s)){var b=atob(self.__NXLANG),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return Promise.resolve(new Response(a));}return f.apply(this,arguments);};})(self.fetch);\n';
    const url = URL.createObjectURL(new Blob([pre, P.core, '\n', P.worker], { type: 'text/javascript' }));
    return Tesseract.createWorker('eng', 1, {
      workerPath: url, workerBlobURL: false, corePath: 'core.js', langPath: 'lang', gzip: true, cacheMethod: 'none',
      logger: m => { if (onProg) onProg(m); }
    });
  };
  window.nxOcr = {
    ready: () => loading || (loading = build().then(w => (worker = w)).catch(e => { loading = null; throw e; })),
    /* normal reading of the whole page */
    run: async (canvas, prog) => {
      onProg = prog || null; const w = await window.nxOcr.ready();
      await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' });
      const r = await w.recognize(canvas); onProg = null; return r.data;
    },
    /* digits only, single line (for the Till ID boxes) */
    digits: async (canvas, psm) => {
      const w = await window.nxOcr.ready();
      await w.setParameters({ tessedit_char_whitelist: '0123456789', tessedit_pageseg_mode: psm || '7' });
      const r = await w.recognize(canvas); return String(r.data.text || '').replace(/\D/g, '');
    }
  };
})();

/* ---------- Full Page Scan page ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('fpPage'); if (!page) return;
  const video = $('fpVideo'), shot = $('fpShot'), busyBox = $('fpBusy'), form = $('fpForm');
  const work = document.createElement('canvas'), wx = work.getContext('2d', { willReadFrequently: true });
  let stream = null, isOpen = false, qrText = '', tt, token = 0;
  const toast = m => { const e = $('fpToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2400); };
  const setState = s => { page.classList.toggle('review', s === 'review'); page.classList.toggle('busy', s === 'busy'); busyBox.hidden = s !== 'busy'; form.hidden = s !== 'review'; };

  /* ----- camera ----- */
  const stopCam = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } video.srcObject = null; video.classList.remove('on'); };
  const startCam = async () => {
    if (stream) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Camera not available. Use the gallery button'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      if (!isOpen || !page.classList.contains('open') || form.hidden === false) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; video.srcObject = s; await video.play().catch(() => {}); video.classList.add('on');
    } catch (e) { toast('Allow camera access, or use the gallery button'); }
  };
  const showLive = () => { token++; shot.hidden = true; setState('live'); qrText = ''; startCam(); };

  /* ----- QR decode (several sizes, both polarities) ----- */
  const decodeQR = src => {
    for (const max of [1200, 800, 1700, 500]) {
      const k = Math.min(1, max / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
      work.width = w; work.height = h; wx.drawImage(src, 0, 0, w, h);
      const r = window.jsQR && jsQR(wx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
      if (r && r.data) {
        const L = r.location, xs = [L.topLeftCorner, L.topRightCorner, L.bottomLeftCorner, L.bottomRightCorner].map(p => p.x / k), ys = [L.topLeftCorner, L.topRightCorner, L.bottomLeftCorner, L.bottomRightCorner].map(p => p.y / k);
        return { data: r.data, box: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } };
      }
    }
    return null;
  };

  /* ----- reading name / till id / number from the OCR lines ----- */
  const STOP = ['nexora', 'easypaisa', 'easy paisa', 'raast', 'mastercard', 'merchant', 'till', 'scan', 'payment', 'accepted', 'cashback', 'digital bank', 'powered', 'visa', '1link', 'terms', 'qr code', 'offer'];
  const isStop = s => { s = s.toLowerCase(); return STOP.some(w => s.includes(w)); };
  const phoneOf = s => {
    s = String(s || '').replace(/[\s-]/g, ''); const re = /(\+92|0092|92|0)?(3\d{9})(?!\d)/g; let m;
    while ((m = re.exec(s))) { const p = s[m.index - 1]; if (p && /\d/.test(p)) continue; return '0' + m[2]; }
    return '';
  };
  const cleanName = s => String(s || '').replace(/[|_~*#@\\\/<>{}\[\]=+^`"]/g, ' ').replace(/\s*[-–—]\s*\d{3,6}\s*$/, '').replace(/[^A-Za-z0-9 &.'()\-]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 40);
  const extract = (data, qr, qrParsed) => {
    const lines = (data.lines && data.lines.length ? data.lines : String(data.text || '').split('\n').map(x => ({ text: x, bbox: null }))).map(l => ({ text: String(l.text || '').trim(), bb: l.bbox || null })).filter(l => l.text);
    const all = lines.map(l => l.text).join('\n');
    let num = (qrParsed && qrParsed.num && /^03\d{9}$/.test(qrParsed.num)) ? qrParsed.num : '';
    if (!num) for (const l of lines) { num = phoneOf(l.text); if (num) break; }
    /* till id: a line that is mostly digits, 6-10 long, not the mobile number; prefer below the QR */
    let till = '', best = -1;
    lines.forEach(l => {
      const d = l.text.replace(/\D/g, ''), letters = (l.text.match(/[A-Za-z]/g) || []).length;
      if (d.length < 6 || d.length > 10 || letters > 3 || (num && d.endsWith(num.slice(1)))) return;
      let sc = d.length;
      if (qr && l.bb) sc += l.bb.y0 >= qr.y1 - 5 ? 20 - Math.min(15, (l.bb.y0 - qr.y1) / 40) : 0;
      if (sc > best) { best = sc; till = d; }
    });
    /* name: letters-only line, nearest above the QR */
    let name = '', ns = -1e9;
    lines.forEach(l => {
      const nm = cleanName(l.text), letters = (nm.match(/[A-Z]/g) || []).length;
      if (letters < 4 || letters / Math.max(1, nm.replace(/\s/g, '').length) < 0.7 || isStop(l.text)) return;
      let sc = letters;
      if (qr && l.bb) sc = l.bb.y1 <= qr.y0 + (qr.y1 - qr.y0) * 0.15 ? 1000 + l.bb.y1 : -1000 + letters;
      else sc = 100 - lines.indexOf(l);
      if (sc > ns) { ns = sc; name = nm; }
    });
    if (!name && qrParsed && qrParsed.name) name = qrParsed.name;
    const lab = lines.find(l => /till\s*i?d?/i.test(l.text) && l.bb && l.text.replace(/[^A-Za-z]/g, '').length <= 8) || null;
    return { name, num, till, label: lab, text: all };
  };

  /* ----- Till ID boxes: crop the band, black & white, erase the box lines, read digits only ----- */
  const prepDigits = (src, x, y, w, h) => {
    x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.min(src.width - x, Math.round(w)); h = Math.min(src.height - y, Math.round(h));
    if (w < 20 || h < 12) return null;
    const k = Math.max(1, Math.min(3, 200 / h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const x2 = c.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, c.width, c.height); x2.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
    const im = x2.getImageData(0, 0, c.width, c.height), d = im.data, W = c.width, H = c.height, g = new Uint8Array(W * H), hist = new Array(256).fill(0);
    for (let i = 0; i < W * H; i++) { const v = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) | 0; g[i] = v; hist[v]++; }
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sB = 0, wB = 0, mx = 0, th = 128;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = W * H - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > mx) { mx = v; th = t; } }
    const bin = new Uint8Array(W * H); let ink = 0;
    for (let i = 0; i < W * H; i++) { bin[i] = g[i] < th ? 1 : 0; ink += bin[i]; }
    if (ink > W * H * 0.5) for (let i = 0; i < W * H; i++) bin[i] ^= 1;          // text is always the minority
    const minH = Math.round(H * 0.5), minW = Math.round(H * 0.6);                  // long straight runs = box borders
    for (let r = 0; r < H; r++) { let s0 = -1; for (let q = 0; q <= W; q++) { const v = q < W ? bin[r * W + q] : 0; if (v && s0 < 0) s0 = q; if (!v && s0 >= 0) { if (q - s0 >= minW) for (let z = s0; z < q; z++) bin[r * W + z] = 2; s0 = -1; } } }
    for (let q = 0; q < W; q++) { let s0 = -1; for (let r = 0; r <= H; r++) { const v = r < H ? bin[r * W + q] : 0; if (v && s0 < 0) s0 = r; if (!v && s0 >= 0) { if (r - s0 >= minH) for (let z = s0; z < r; z++) bin[z * W + q] = 2; s0 = -1; } } }
    for (let i = 0; i < W * H; i++) { const v = bin[i] === 1 ? 0 : 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    x2.putImageData(im, 0, 0); return c;
  };
  /* connected ink blobs of the black & white band */
  const blobs = c => {
    const W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, ink = new Uint8Array(W * H), lab = new Int32Array(W * H), list = [], st = [];
    for (let i = 0; i < W * H; i++) ink[i] = d[i * 4] < 128 ? 1 : 0;
    for (let i = 0; i < W * H; i++) {
      if (!ink[i] || lab[i]) continue;
      const id = list.length + 1; let x0 = W, x1 = 0, y0 = H, y1 = 0, a = 0; st.push(i); lab[i] = id;
      while (st.length) {
        const j = st.pop(), x = j % W, y = (j / W) | 0; a++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = ny * W + nx; if (ink[k] && !lab[k]) { lab[k] = id; st.push(k); } }
      }
      list.push({ id, x0, x1, y0, y1, a, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    }
    return { W, H, lab, list };
  };
  /* draw only some blobs onto a clean white canvas, scaled so the digits are ~64px tall */
  const drawBlobs = (B, keep, hd) => {
    const ids = new Set(keep.map(o => o.id)), pad = 14;
    const x0 = Math.min(...keep.map(o => o.x0)), x1 = Math.max(...keep.map(o => o.x1)), y0 = Math.min(...keep.map(o => o.y0)), y1 = Math.max(...keep.map(o => o.y1));
    const w = x1 - x0 + 1 + pad * 2, h = y1 - y0 + 1 + pad * 2, t = document.createElement('canvas'); t.width = w; t.height = h;
    const tx = t.getContext('2d'); tx.fillStyle = '#fff'; tx.fillRect(0, 0, w, h);
    const im = tx.getImageData(0, 0, w, h), o = im.data;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (ids.has(B.lab[y * B.W + x])) { const q = ((y - y0 + pad) * w + (x - x0 + pad)) * 4; o[q] = o[q + 1] = o[q + 2] = 0; }
    tx.putImageData(im, 0, 0);
    const k = 64 / hd, r = document.createElement('canvas'); r.width = Math.max(1, Math.round(w * k)); r.height = Math.max(1, Math.round(h * k));
    const rx = r.getContext('2d'); rx.fillStyle = '#fff'; rx.fillRect(0, 0, r.width, r.height); rx.imageSmoothingEnabled = true; rx.drawImage(t, 0, 0, r.width, r.height); return r;
  };
  const digitRow = B => {
    const cand = B.list.filter(o => o.h >= 18 && o.h < B.H * 0.95 && o.w <= o.h * 1.3 && o.a > o.w * o.h * 0.12);
    let best = null;
    cand.forEach(p => {
      const g = cand.filter(o => Math.abs((o.y0 + o.y1) / 2 - (p.y0 + p.y1) / 2) < 0.5 * p.h && o.h > p.h * 0.7 && o.h < p.h * 1.4);
      if (!best || g.length > best.g.length) best = { p, g };
    });
    if (!best || best.g.length < 5) return null;
    const hs = best.g.map(o => o.h).sort((a, b) => a - b), hd = hs[hs.length >> 1], yc = (best.p.y0 + best.p.y1) / 2;
    const keep = B.list.filter(o => o.h > hd * 0.7 && o.h < hd * 1.4 && o.w <= o.h * 3 && Math.abs((o.y0 + o.y1) / 2 - yc) < 0.5 * hd);
    return { keep: keep.sort((a, b) => a.x0 - b.x0), hd };
  };
  const readTill = async (src, label, q) => {
    let band = null;
    if (label && label.bb) band = [0, label.bb.y1 - (label.bb.y1 - label.bb.y0) * 0.1, src.width, Math.max(70, (label.bb.y1 - label.bb.y0) * 6)];
    else if (q) { const qh = q.box.y1 - q.box.y0; band = [0, q.box.y1 + qh * 0.04, src.width, qh * 0.55]; }
    if (!band) return '';
    const c = prepDigits(src, band[0], band[1], band[2], band[3]); if (!c) return '';
    const B = blobs(c), row = digitRow(B); if (!row) return '';
    const clean = drawBlobs(B, row.keep, row.hd);
    for (const psm of ['7', '6']) { const d = await window.nxOcr.digits(clean, psm); if (d.length >= 6 && d.length <= 12) return d; }
    /* last try: one digit at a time */
    let out = '';
    for (const o of row.keep) { const one = drawBlobs(B, [o], row.hd), d = await window.nxOcr.digits(one, '10'); out += d.slice(0, 1); }
    return out.length >= 6 && out.length <= 12 ? out : '';
  };

  /* ----- processing one photo ----- */
  const process = async src => {
    const my = ++token;
    stopCam(); setState('busy');
    $('fpBusyT').textContent = 'Reading page...';
    /* picture shown while editing */
    const sh = document.createElement('canvas'), k = Math.min(1, 1100 / Math.max(src.width, src.height));
    sh.width = Math.round(src.width * k); sh.height = Math.round(src.height * k); sh.getContext('2d').drawImage(src, 0, 0, sh.width, sh.height);
    try { shot.src = sh.toDataURL('image/jpeg', 0.8); shot.hidden = false; } catch (e) {}
    await new Promise(r => setTimeout(r, 30));
    const q = decodeQR(src); qrText = q ? q.data : '';
    let qp = null; if (qrText && /^0002/.test(qrText) && window.nxQr) qp = window.nxQr.parse(qrText);
    let res = { name: '', num: '', till: '' }, ocrFail = false;
    try {
      const o = document.createElement('canvas'), ko = Math.min(1, 1800 / Math.max(src.width, src.height)); o.width = Math.round(src.width * ko); o.height = Math.round(src.height * ko);
      o.getContext('2d').drawImage(src, 0, 0, o.width, o.height);
      const data = await window.nxOcr.run(o, m => {
        if (my !== token) return;
        const st = String(m.status || ''), p = Math.round((m.progress || 0) * 100);
        $('fpBusyT').textContent = /loading|initializ/i.test(st) ? 'Loading text reader...' : (/recogniz/i.test(st) ? 'Reading text... ' + p + '%' : 'Reading page...');
      });
      const qb = q ? { x0: q.box.x0 * ko, x1: q.box.x1 * ko, y0: q.box.y0 * ko, y1: q.box.y1 * ko } : null;
      res = extract(data, qb, qp);
      if (!res.till) {
        $('fpBusyT').textContent = 'Reading Till ID...';
        const lb = res.label ? { bb: { y0: res.label.bb.y0 / ko, y1: res.label.bb.y1 / ko } } : null;
        res.till = await readTill(src, lb, q);
      }
    } catch (e) { ocrFail = true; }
    if (my !== token || !isOpen) return;
    if (qp) { res.num = res.num || (qp.num && /^03\d{9}$/.test(qp.num) ? qp.num : ''); res.name = res.name || qp.name || ''; }
    $('fpName').value = res.name || ''; $('fpNum').value = res.num || ''; $('fpTill').value = res.till || '';
    const qe = $('fpQr');
    if (qrText) { qe.className = 'fp-qr'; qe.textContent = 'QR found ✓ ' + (qrText.length > 46 ? qrText.slice(0, 46) + '...' : qrText); }
    else { qe.className = 'fp-qr no'; qe.textContent = 'QR code not found in this photo. Retake with the QR clearly visible.'; }
    $('fpDone').disabled = !qrText;
    setState('review');
    if (qrText && !window.nxQrBook.find(qrText)) toast('New QR: check the details, then press Done');
    if (ocrFail) toast('Text could not be read automatically. Please type the details.');
  };

  /* ----- buttons ----- */
  $('fpShut').addEventListener('click', () => {
    if (!stream || !video.videoWidth) { toast('Camera is not ready'); return; }
    const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0);
    process(c);
  });
  $('fpGal').addEventListener('click', () => $('fpFile').click());
  const loadFile = f => {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(url); process(c); };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not open this image'); showLive(); };
    img.src = url;
  };
  $('fpFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    loadFile(f);
  });
  $('fpRetake').addEventListener('click', showLive);
  ['fpNum', 'fpTill'].forEach(i => $(i).addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); }));
  $('fpDone').addEventListener('click', () => {
    if (!qrText) return;
    const name = $('fpName').value.trim(), num = $('fpNum').value.trim(), till = $('fpTill').value.trim();
    if (!name && !num && !till) { toast('Name ya number likhein'); return; }
    if (!window.nxQrBook.save({ name, num, till, qr: qrText })) { toast('Could not save (browser storage is full or blocked)'); return; }
    const n = name || num || till;
    close();
    if (window.nxQr) window.nxQr.toast('Saved: ' + n);
  });
  $('fpBack').addEventListener('click', () => close());

  /* ----- open / close ----- */
  function open() {
    if (isOpen) return; isOpen = true;
    if (window.nxQr) window.nxQr.pause();
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
    showLive();
    window.nxOcr.ready().catch(() => {});            // warm up the text reader while the person frames the poster
  }
  /* from the scanner's gallery button: open straight on a chosen photo (no live camera) */
  function openImage(file) {
    if (isOpen) return; isOpen = true;
    if (window.nxQr) window.nxQr.pause();
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
    token++; shot.hidden = true; qrText = ''; setState('busy'); $('fpBusyT').textContent = 'Reading page...';
    window.nxOcr.ready().catch(() => {});
    loadFile(file);
  }
  function close() {
    isOpen = false; token++; stopCam();
    page.classList.remove('open', 'review', 'busy'); page.setAttribute('aria-hidden', 'true');
    form.hidden = true; busyBox.hidden = true; shot.hidden = true;
    if (window.nxQr) window.nxQr.resume();
  }
  window.nxFullScan = { open, openImage, close, isOpen: () => isOpen };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if (isOpen && form.hidden && !page.classList.contains('busy')) startCam(); });
})();

/* ---------- Admin Panel > 6. Saved QR Records ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const list = $('qbList'); if (!list) return;
  const B = window.nxQrBook; let editing = false;
  const field = (ph, val, inputmode, max, onChange, numeric) => {
    const i = document.createElement('input'); i.className = 'tb-in'; i.placeholder = ph; i.value = val || ''; i.maxLength = max; i.autocomplete = 'off';
    if (inputmode) i.setAttribute('inputmode', inputmode);
    i.addEventListener('input', () => { if (numeric) i.value = i.value.replace(/\D/g, ''); });
    i.addEventListener('change', () => { editing = true; try { onChange(i.value); } finally { editing = false; } });
    return i;
  };
  const render = () => {
    const rows = B.all(); list.textContent = '';
    $('qbCount').textContent = rows.length + (rows.length === 1 ? ' record' : ' records');
    if (!rows.length) { const p = document.createElement('p'); p.className = 'qb-none'; p.textContent = 'No saved QR records yet.'; list.appendChild(p); return; }
    rows.forEach(r => {
      const d = document.createElement('div'); d.className = 'qb-row';
      d.appendChild(field('Name', r.name, '', 40, v => B.update(r.id, { name: v })));
      d.appendChild(field('Mobile number', r.num, 'numeric', 13, v => B.update(r.id, { num: v }), true));
      d.appendChild(field('Till ID', r.till, 'numeric', 14, v => B.update(r.id, { till: v }), true));
      const q = document.createElement('div'); q.className = 'qb-qr'; q.textContent = r.qr; d.appendChild(q);
      const x = document.createElement('button'); x.type = 'button'; x.className = 'qb-del'; x.textContent = 'Delete';
      x.addEventListener('click', () => { if (x.dataset.sure) { B.remove(r.id); return; } x.dataset.sure = '1'; x.textContent = 'Tap again to delete'; setTimeout(() => { x.dataset.sure = ''; x.textContent = 'Delete'; }, 2500); });
      d.appendChild(x); list.appendChild(d);
    });
  };
  window.addEventListener('nxqrbook', () => { if (!editing) render(); });   /* edits in a field already show; rebuild only for add / delete */
  const dot = $('maTestDot'); if (dot) dot.addEventListener('click', render);
  $('qbSec').querySelector('.tb-sh').addEventListener('click', render);
  $('qbExp').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(B.all(), null, 2)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'nexora-qr-records.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('qbImp').addEventListener('click', () => $('qbFile').click());
  $('qbFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { let n = -1; try { n = B.importList(JSON.parse(rd.result)); } catch (x) {} $('qbCount').textContent = n < 0 ? 'Import failed: not a valid records file' : n + ' records imported'; if (n >= 0) setTimeout(render, 1500); };
    rd.readAsText(f);
  });
  render();
})();
