/* ===========================================================================
   Admin 18: Phone app - Last Transactions
   Every transaction (sent / received) is pushed to the separate "Phone" app on the same phone
   through its ContentProvider (content://<package>.bridge, method push / replace / delete / ping).
   No internet. Unsent items wait in an outbox and are retried until the Phone app answers.
   =========================================================================== */
(function () {
  'use strict';
  var CFG = 'nxPhone_v1', BOX = 'nxPhoneOutbox_v1', SENT = 'nxPhoneSent_v1';
  var DEF = { key: '', pkg: 'com.myphone.app', auto: true, limit: 50 };
  var RETRY_MS = 15000;
  var N = window.NexoraNative, hasN = !!(N && typeof N.phoneCall !== 'undefined');
  function $(id) { return document.getElementById(id); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var cfg = Object.assign({}, DEF, jget(CFG, {}));
  var box = jget(BOX, []), sent = jget(SENT, []);
  if (!Array.isArray(box)) box = []; if (!Array.isArray(sent)) sent = [];
  var st = { ok: null, msg: '', items: 0 }, flushing = null, seq = 0, ui = null, lastErr = '';

  var ERR = {
    wrong_key: 'Key galat hai', phone_app_not_found: 'Phone app nahi mili (install hai? package naam theek hai?)', bad_json: 'Phone app ne data nahi liya (bad_json)',
    too_many_items: 'Phone app me 200 items ho gaye (purane hata den)', bad_id: 'Item id theek nahi', unknown_method: 'Phone app ye method nahi jaanti'
  };
  var PERMANENT = { wrong_key: 1, bad_json: 1, too_many_items: 1, bad_id: 1, unknown_method: 1 };
  function errText(e) { return ERR[e] || ('Phone app error: ' + e); }
  function authority() { return String(cfg.pkg || '').trim() + '.bridge'; }
  function normKey(k) { return String(k == null ? '' : k).replace(/\s+/g, ''); }

  /* ---------- bridge ---------- */
  var pend = {};
  window.nxPhoneCb = function (id, json) { var p = pend[id]; if (!p) return; delete pend[id]; clearTimeout(p.t); var r; try { r = JSON.parse(json); } catch (e) { r = { ok: false, error: 'phone_app_not_found' }; } p.res(r); };
  function call(method, arg, itemsJson) {
    if (!hasN) return Promise.resolve({ ok: false, error: 'only_apk' });
    if (!/^[A-Za-z0-9._]+$/.test(String(cfg.pkg || '').trim())) return Promise.resolve({ ok: false, error: 'phone_app_not_found' });
    return new Promise(function (res) {
      var id = 'p' + (++seq);
      pend[id] = { res: res, t: setTimeout(function () { delete pend[id]; res({ ok: false, error: 'phone_app_not_found' }); }, 12000) };
      try { N.phoneCall(id, authority(), method, normKey(cfg.key), arg || '', itemsJson || ''); } catch (e) { clearTimeout(pend[id].t); delete pend[id]; res({ ok: false, error: 'phone_app_not_found' }); }
    });
  }

  /* ---------- transaction -> item ---------- */
  function money(n) { return 'Rs. ' + (Math.round((+n || 0) * 100) / 100).toFixed(2); }
  function buildItem(t) {
    var rec = t.rec || {}, rp = t.rp || {}, out = t.dir !== 'in', L = [];
    var party = out ? (rec.name || t.name || rp.nm || '') : (rec.name || t.name || '');
    var acc = out ? (rp.acc || rp.num || rec.acc || '') : (rec.acc || t.acc || '');
    var bank = out ? (rp.bank || t.bank || '') : (rec.bankLine || '');
    var when = rec.when || String(t.dt || '').replace('T', ' ');
    L.push(out ? 'Bheja gaya (Sent)' : 'Mila (Received)');
    L.push('Amount: ' + money(t.amt));
    if (t.fee || rec.fee) L.push('Fee: ' + money(t.fee || rec.fee));
    L.push((out ? 'Kisko bheja: ' : 'Kis se mila: ') + (party || String(t.sub || '-')));
    if (acc) L.push('Account / Number: ' + acc);
    if (bank) L.push('Bank / Wallet: ' + bank);
    if (rp.pu) L.push('Purpose: ' + rp.pu);
    if (out && (rec.fromName || rec.fromAcc)) L.push('Apni taraf se: ' + [rec.fromName, rec.fromAcc].filter(Boolean).join(' - '));
    L.push('Date: ' + when);
    L.push('Transaction ID: ' + t.id);
    var title = 'Last Transaction: ' + (out ? '' : '+') + money(t.amt) + (out ? ' > ' : ' < ') + (party || 'Nexora');
    return { id: ('tx_' + String(t.id)).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40), title: title.slice(0, 100), content: L.join('\n').slice(0, 5000) };
  }

  /* ---------- outbox ---------- */
  function save() { jset(BOX, box); jset(SENT, sent); }
  function enqueue(op) { box.push(op); save(); render(); }
  function flush() {
    if (flushing) return flushing;
    flushing = (function loop() {
      if (!box.length || !cfg.key || !hasN) return Promise.resolve();
      var op = box[0];
      var p = op.op === 'delete' ? call('delete', op.id) : call('push', '', JSON.stringify([op.item]));
      return p.then(function (r) {
        if (r.ok) { box.shift(); save(); lastErr = ''; st.ok = true; if (typeof r.items === 'number') st.items = r.items; render(); return loop(); }
        lastErr = errText(r.error);
        if (PERMANENT[r.error]) { box.shift(); save(); st.ok = false; render(); return loop(); }
        st.ok = false; render();   // phone app missing right now: keep, retry later
      });
    })().then(function () { flushing = null; }, function () { flushing = null; });
    return flushing;
  }
  setInterval(function () { if (box.length && !flushing) flush(); }, RETRY_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && box.length) flush(); });

  function onTx(t) {
    if (!cfg.auto || !cfg.key || !t || t.id == null) return;
    var item = buildItem(t);
    box = box.filter(function (o) { return !(o.op === 'push' && o.item.id === item.id); });
    enqueue({ op: 'push', item: item, ts: Date.now() });
    sent = sent.filter(function (i) { return i !== item.id; }); sent.unshift(item.id);
    var lim = Math.max(1, Math.min(200, +cfg.limit || 50));
    while (sent.length > lim) enqueue({ op: 'delete', id: sent.pop() });   // keep only the latest N in the Phone app
    save(); flush();
  }
  /* every new transaction of the app goes through nxAddTx (send flow and Admin > Receive Money) */
  function hook() {
    var orig = window.nxAddTx; if (typeof orig !== 'function' || orig.__nxPhone) return false;
    var w = function (t) { var r = orig.apply(this, arguments); try { onTx(t); } catch (e) {} return r; }; w.__nxPhone = true; window.nxAddTx = w; return true;
  }
  var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 50) clearInterval(iv); }, 200); hook();

  /* ---------- admin UI ---------- */
  function render() {
    if (!ui) return;
    var cls = !cfg.key ? 'idle' : st.ok === true ? 'on' : st.ok === false ? 'off' : 'idle';
    ui.status.className = 'nc-status ' + cls;
    ui.txt.textContent = !hasN ? 'Ye sirf installed APK me chalta hai' : !cfg.key ? 'Phone app ki key save karen' : st.ok === true ? 'Phone app connected' + (st.items ? ' (' + st.items + ' items)' : '') : st.ok === false ? 'Phone app connect nahi' : 'Connect dabayen';
    ui.sub.textContent = st.ok === false ? (lastErr || st.msg) : '';
    ui.pend.hidden = !box.length;
    ui.pendTxt.textContent = box.length + ' item pending' + (lastErr ? ' - ' + lastErr : '') + ' (har 15 second me dobara koshish)';
  }
  function res(ok, m) { ui.res.className = 'nc-res ' + (ok ? 'ok' : 'bad'); ui.res.textContent = m; }
  function read() {
    cfg.key = normKey(ui.key.value); cfg.pkg = String(ui.pkg.value || '').trim() || DEF.pkg; cfg.limit = Math.max(1, Math.min(200, parseInt(ui.limit.value, 10) || 50));
    ui.key.value = cfg.key; ui.pkg.value = cfg.pkg; ui.limit.value = cfg.limit; jset(CFG, cfg);
  }
  function paintAuto() { ui.auto.setAttribute('aria-checked', String(!!cfg.auto)); }
  function connect() {
    read(); if (!cfg.key) { res(false, 'Phone app ki key paste karen'); return Promise.resolve(); }
    if (!/^[0-9a-fA-F]{32}$/.test(cfg.key)) res(true, 'Note: key aam taur par 32 hex characters hoti hai');
    return call('ping').then(function (r) {
      if (r.ok) { st.ok = true; st.items = r.items || 0; lastErr = ''; res(true, 'Connected. Phone app me ' + (r.items || 0) + ' items hain'); if (box.length) flush(); }
      else { st.ok = false; lastErr = r.error === 'only_apk' ? 'Ye sirf installed APK me chalta hai' : errText(r.error); res(false, lastErr); }
      render();
    });
  }
  function mount() {
    var root = $('phSec'); if (!root || ui) return;
    ui = { status: root.querySelector('.nc-status'), txt: $('phStatusTxt'), sub: $('phStatusSub'), key: $('phKey'), pkg: $('phPkg'), limit: $('phLimit'), auto: $('phAuto'), pend: $('phPend'), pendTxt: $('phPendTxt'), res: $('phRes') };
    ui.key.value = cfg.key; ui.pkg.value = cfg.pkg; ui.limit.value = cfg.limit; paintAuto();
    $('phConnect').addEventListener('click', connect);
    ui.auto.addEventListener('click', function () { read(); cfg.auto = !cfg.auto; jset(CFG, cfg); paintAuto(); res(true, cfg.auto ? 'Auto bhejna ON' : 'Auto bhejna OFF'); });
    var armed = 0;
    $('phAll').addEventListener('click', function () {
      read(); if (!cfg.key) { res(false, 'Pehle key save karen'); return; }
      var b = $('phAll'); if (!armed) { armed = setTimeout(function () { armed = 0; b.textContent = 'Sab dobara bhejein'; }, 5000); b.textContent = 'Pakka? Phone ka sara data badal jayega - dobara dabayen'; return; }
      clearTimeout(armed); armed = 0; b.textContent = 'Sab dobara bhejein';
      var list = (window.nxTx || []).slice(0, cfg.limit), items = list.map(buildItem);
      call('replace', '', JSON.stringify(items)).then(function (r) {
        if (r.ok) { sent = items.map(function (i) { return i.id; }); box = []; save(); st.ok = true; st.items = r.items || items.length; lastErr = ''; res(true, items.length + ' transactions Phone app me bhej di (purana data badal gaya)'); }
        else { st.ok = false; lastErr = r.error === 'only_apk' ? 'Ye sirf installed APK me chalta hai' : errText(r.error); res(false, lastErr); }
        render();
      });
    });
    $('phRetry').addEventListener('click', function () { flush().then(function () { res(!box.length, box.length ? lastErr || 'Abhi nahi gaya' : 'Sab bhej diya'); }); });
    $('phClear').addEventListener('click', function () { box = []; save(); lastErr = ''; render(); res(true, 'Pending hata diye'); });
    root.querySelector('.tb-sh').addEventListener('click', function () { if (root.classList.contains('open') && cfg.key && hasN) connect(); });
    render(); if (cfg.key && hasN) { call('ping').then(function (r) { st.ok = !!r.ok; st.items = r.items || 0; if (!r.ok) lastErr = errText(r.error); render(); }); if (box.length) flush(); }
  }
  window.NexoraPhone = { onTx: onTx, flush: flush, buildItem: buildItem, pending: function () { return box.length; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
