/* ===========================================================================
   Admin 17: "my nexora personal data" - Connect
   Nexora -> relay -> "my nexora personal data" app (separate app, separate APK).
   - POST {relay}/api/connect/push    {key, sender, text, id}  -> {ok:true}
   - GET  {relay}/api/connect/status?key=KEY -> {ok, dataOnline, lastPush, lastPull, queued}
   Works with https://... and plain http://192.168.x.x:4100 (local WiFi / hotspot, no internet).
   Never checks navigator.onLine: it calls the relay directly. If the relay can not be reached the
   message stays in a local "outbox" (localStorage) and is retried every 5 s until it is delivered.
   Use from any Nexora flow:   NexoraConnect.send("text", "sender naam")
   =========================================================================== */
(function () {
  'use strict';

  var DEFAULT_RELAY = '';              // <- default Relay URL yahan likh den (e.g. 'http://192.168.1.5:4100'); khali = user khud likhe
  var DEFAULT_SENDER = 'Nexora';
  var MAX_SENDER = 40;
  var RETRY_MS = 5000, POLL_MS = 15000, TIMEOUT_MS = 8000;
  var CFG_KEY = 'nxConnect_v1', BOX_KEY = 'nxConnectOutbox_v1';
  var ERR_UNREACH = 'Relay tak nahi pahunch saka (WiFi ya URL check karo)';
  var ERR_SETUP = 'Pehle Key aur Relay URL save karen';

  /* ---------- storage ---------- */
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- normalisers ---------- */
  function normKey(k) { return String(k == null ? '' : k).trim().toUpperCase(); }
  function normUrl(u) {
    u = String(u == null ? '' : u).trim().replace(/\/+$/, '');
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:|\/|$)/i.test(u) ? 'http://' : 'https://') + u;
    return u;
  }
  function normSender(s) {
    s = String(s == null ? '' : s);
    if (s.trim() === '') return DEFAULT_SENDER;          // koi aur rule nahi: naam, digits, "12 se ali", "bubo pro" sab chalega
    return Array.from(s).slice(0, MAX_SENDER).join('');
  }

  var cfg = (function () {
    var c = jget(CFG_KEY, {}) || {};
    return { key: normKey(c.key), relayUrl: c.relayUrl == null ? normUrl(DEFAULT_RELAY) : normUrl(c.relayUrl), sender: normSender(c.sender) };
  })();
  var box = jget(BOX_KEY, []); if (!Array.isArray(box)) box = [];
  var done = {};                                          // id -> {ok, error}  (terminal result of a message)
  var st = { online: null, detail: '', relayErr: false, lastErr: '', queuedAtRelay: 0 };
  var ui = null, flushing = null, polling = false, seq = 0;

  function saveCfg() { jset(CFG_KEY, cfg); }
  function saveBox() { jset(BOX_KEY, box); }
  function uid() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  /* ---------- transport: native bridge (APK: http:// ok, no CORS) or fetch (browser) ---------- */
  var pend = {};
  window.nxNetCb = function (id, json) {
    var p = pend[id]; if (!p) return; delete pend[id]; clearTimeout(p.t);
    var r; try { r = JSON.parse(json); } catch (e) { r = { error: 'bad reply' }; }
    if (r.error) p.rej({ net: true, msg: r.error }); else p.res({ status: r.status, text: r.body || '' });
  };
  function hasNative() { var N = window.NexoraNative; return !!(N && typeof N.httpRequest !== 'undefined'); }
  function req(method, url, body) {
    if (hasNative()) {
      return new Promise(function (res, rej) {
        var id = 'n' + (++seq);
        pend[id] = { res: res, rej: rej, t: setTimeout(function () { delete pend[id]; rej({ net: true, msg: 'timeout' }); }, TIMEOUT_MS + 3000) };
        try { window.NexoraNative.httpRequest(id, method, url, body || '', TIMEOUT_MS); }
        catch (e) { clearTimeout(pend[id].t); delete pend[id]; rej({ net: true, msg: String(e) }); }
      });
    }
    return new Promise(function (res, rej) {
      var ac = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); rej({ net: true, msg: 'timeout' }); }, TIMEOUT_MS);
      var o = { method: method, cache: 'no-store' };
      if (ac) o.signal = ac.signal;
      if (method === 'POST') { o.headers = { 'Content-Type': 'application/json' }; o.body = body; }
      fetch(url, o).then(function (r) { return r.text().then(function (tx) { clearTimeout(t); res({ status: r.status, text: tx }); }); })
        .catch(function (e) { clearTimeout(t); rej({ net: true, msg: String(e && e.message || e) }); });
    });
  }
  function parse(tx) { try { return JSON.parse(tx); } catch (e) { return null; } }

  /* ---------- outbox ---------- */
  function pendingCount() { return box.length; }
  function enqueue(sender, text) {
    var m = { id: uid(), sender: normSender(sender), text: String(text), ts: Date.now() };
    box.push(m); saveBox(); render(); return m;
  }
  function flush() {
    if (flushing) return flushing;                        // one sender at a time -> a message is never sent twice in parallel
    flushing = (function loop() {
      if (!box.length) return Promise.resolve();
      if (!cfg.key || !cfg.relayUrl) { st.lastErr = ERR_SETUP; return Promise.resolve(); }
      var m = box[0];
      return req('POST', cfg.relayUrl + '/api/connect/push', JSON.stringify({ key: cfg.key, sender: m.sender, text: m.text, id: m.id })).then(function (r) {
        var j = parse(r.text);
        if (r.status >= 200 && r.status < 300 && !(j && j.ok === false)) {
          box.shift(); saveBox(); done[m.id] = { ok: true }; st.lastErr = ''; st.relayErr = false; render(); return loop();
        }
        var msg = (j && (j.error || j.message)) || ('Relay ne message nahi liya (HTTP ' + r.status + ')');
        if (r.status >= 500 || r.status === 408 || r.status === 429) { st.lastErr = msg; render(); return; }   // temporary: keep and retry
        box.shift(); saveBox(); done[m.id] = { ok: false, error: msg }; st.lastErr = msg; render(); return loop();   // permanent (e.g. wrong key): retrying will not help
      }, function () { st.lastErr = ERR_UNREACH; st.relayErr = true; render(); });
    })().then(function () { flushing = null; }, function () { flushing = null; });
    return flushing;
  }
  setInterval(function () { if (box.length && !flushing) flush(); }, RETRY_MS);

  /* ---------- public send ---------- */
  function send(text, sender) {
    text = String(text == null ? '' : text);
    if (!text.trim()) return Promise.resolve({ ok: false, error: 'Message khali hai' });
    var m = enqueue(sender == null ? cfg.sender : sender, text);
    return flush().then(function () {
      if (done[m.id]) { var d = done[m.id]; delete done[m.id]; return d.ok ? { ok: true } : { ok: false, error: d.error }; }
      return { ok: false, queued: true, error: st.lastErr || ERR_UNREACH };
    });
  }

  /* ---------- status (every 15 s) ---------- */
  function poll() {
    if (polling) return Promise.resolve();
    if (!cfg.key || !cfg.relayUrl) { st.online = null; st.detail = ''; st.relayErr = false; render(); return Promise.resolve(); }
    polling = true;
    return req('GET', cfg.relayUrl + '/api/connect/status?key=' + encodeURIComponent(cfg.key)).then(function (r) {
      var j = parse(r.text);
      st.relayErr = false;
      if (r.status >= 200 && r.status < 300 && j && j.ok !== false) { st.online = !!j.dataOnline; st.detail = '', st.queuedAtRelay = +j.queued || 0; st.lastPull = j.lastPull; st.lastPush = j.lastPush; }
      else { st.online = false; st.detail = (j && (j.error || j.message)) || ('Relay jawab: HTTP ' + r.status); }
    }, function () { st.online = false; st.relayErr = true; st.detail = ERR_UNREACH; })
      .then(function () { polling = false; render(); }, function () { polling = false; });
  }
  setInterval(function () { if (!document.hidden) poll(); }, POLL_MS);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });

  /* ---------- admin UI ---------- */
  function $(id) { return document.getElementById(id); }
  function rel(ts) { if (!ts) return ''; var s = Math.max(0, Math.round((Date.now() - ts) / 1000)); return s < 60 ? s + ' sec pehle' : s < 3600 ? Math.round(s / 60) + ' min pehle' : Math.round(s / 3600) + ' ghante pehle'; }
  function render() {
    if (!ui) return;
    var on = st.online === true;
    ui.status.className = 'nc-status ' + (st.online === null ? 'idle' : on ? 'on' : 'off');
    ui.statusTxt.textContent = st.online === null ? 'Key + Relay URL save karen' : on ? 'my nexora personal data app online' : 'my nexora personal data app offline';
    var sub = [];
    if (st.online !== null && st.detail) sub.push(st.detail);
    if (on && st.lastPull) sub.push('last check ' + rel(+st.lastPull));
    ui.sub.textContent = sub.join(' · ');
    var n = pendingCount();
    ui.pend.hidden = !n;
    ui.pendTxt.textContent = n + ' message pending' + (st.lastErr ? ' – ' + st.lastErr : '') + ' (har 5 second me dobara koshish)';
  }
  function showRes(ok, text) { ui.res.className = 'nc-res ' + (ok ? 'ok' : 'bad'); ui.res.textContent = text; }
  function readInputs() {
    cfg.key = normKey(ui.key.value); cfg.relayUrl = normUrl(ui.relay.value); cfg.sender = normSender(ui.sender.value);
    ui.key.value = cfg.key; ui.relay.value = cfg.relayUrl; ui.sender.value = cfg.sender === DEFAULT_SENDER && !ui.sender.value.trim() ? '' : cfg.sender;
    saveCfg();
  }
  function fillInputs() { ui.key.value = cfg.key; ui.relay.value = cfg.relayUrl; ui.sender.value = cfg.sender === DEFAULT_SENDER ? '' : cfg.sender; }
  function report(r, okText) {
    if (r.ok) showRes(true, okText);
    else if (r.queued) showRes(false, r.error + ' – message pending me hai, jaise hi relay mila chala jayega.');
    else showRes(false, r.error || 'Message nahi gaya');
    poll();
  }
  function ensureSetup() {
    readInputs();
    if (!cfg.key) { showRes(false, 'my nexora personal data app ki Key paste karen'); return false; }
    if (!cfg.relayUrl) { showRes(false, 'Relay URL likhen'); return false; }
    return true;
  }

  function mount(root) {
    root = typeof root === 'string' ? $(root) : root; if (!root || ui) return;
    ui = { status: root.querySelector('.nc-status'), statusTxt: $('ncStatusTxt'), sub: $('ncStatusSub'), key: $('ncKey'), relay: $('ncRelay'), sender: $('ncSender'),
      msg: $('ncTestMsg'), pend: $('ncPend'), pendTxt: $('ncPendTxt'), res: $('ncRes') };
    fillInputs();
    $('ncSave').addEventListener('click', function () {
      readInputs(); showRes(true, 'Save ho gaya'); poll();
      if (cfg.key && !/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(cfg.key)) showRes(true, 'Save ho gaya (note: key ka format aam taur par XXXX-XXXX-XXXX-XXXX hota hai)');
    });
    $('ncTest').addEventListener('click', function () {
      if (!ensureSetup()) return;
      var t = ui.msg.value.trim() ? ui.msg.value : 'Test message from Nexora';
      showRes(true, 'Bhej raha hoon...'); send(t, cfg.sender).then(function (r) { report(r, 'Message chala gaya (sender: ' + cfg.sender + ')'); });
    });
    $('ncRand').addEventListener('click', function () {
      if (!ensureSetup()) return;
      var a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a);
      var code = String(a[0] % 1000000); while (code.length < 6) code = '0' + code;
      showRes(true, 'Code ' + code + ' bhej raha hoon...'); send(code, cfg.sender).then(function (r) { report(r, 'Code ' + code + ' chala gaya (sender: ' + cfg.sender + ')'); });
    });
    $('ncClear').addEventListener('click', function () { box = []; saveBox(); st.lastErr = ''; render(); showRes(true, 'Pending messages hata diye'); });
    root.querySelector('.tb-sh').addEventListener('click', function () { if (root.classList.contains('open')) poll(); });
    render(); poll();
    if (box.length) flush();
  }

  window.NexoraConnect = {
    mount: mount, send: send, poll: poll, flush: flush,
    config: function () { return { key: cfg.key, relayUrl: cfg.relayUrl, sender: cfg.sender }; },
    configure: function (o) { o = o || {}; if ('key' in o) cfg.key = normKey(o.key); if ('relayUrl' in o) cfg.relayUrl = normUrl(o.relayUrl); if ('sender' in o) cfg.sender = normSender(o.sender); saveCfg(); if (ui) fillInputs(); return poll(); },
    pending: pendingCount, status: function () { return { online: st.online, detail: st.detail, lastError: st.lastErr }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mount('ncSec'); }); else mount('ncSec');
})();
