/* ===========================================================================
   Android APK bridge (does nothing in a normal browser)
   - Inside the Android Studio WebView app, window.NexoraNative exists (see
     NativeBridge.java).  This file then:
       * saves blob/data "download" links (receipt PNG, PDF statement, zip ...)
         to the phone's Downloads / Pictures
       * makes navigator.share() / canShare() work (receipt Save / Share)
       * opens PDF previews (window.open(blob)) in a PDF viewer app
       * handles the phone's Back button (window.nxAndroidBack)
       * Admin Panel > 15. App Icon & Name: switch between the 6 icons (+ their
         names) that were built into the APK
   =========================================================================== */
(function () {
  'use strict';
  var N = window.NexoraNative;
  var $ = function (id) { return document.getElementById(id); };
  var toastT;
  function toast(m) { var e = $('tbToast'); if (!e) return; e.textContent = m; e.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('show'); }, 2600); }

  /* ------------------------- 15. App Icon & Name (admin UI) ------------------------- */
  function initIconUi() {
    var sec = $('icSec'); if (!sec) return;
    var note = $('icNote'), grid = $('icGrid'), btn = $('icApply');
    if (!N) { note.textContent = 'Yeh option sirf installed APK (Android Studio wali app) mein chalta hai. Browser mein sirf dekhne ke liye hai.'; btn.disabled = true; grid.innerHTML = ''; return; }
    var icons = [], pick = -1;
    function draw() {
      grid.innerHTML = icons.map(function (o) {
        return '<button type="button" class="ic-it' + (o.index === pick ? ' pick' : '') + (o.active ? ' act' : '') + '" data-i="' + o.index + '">' +
          '<img alt="" src="' + o.png + '"><b>' + String(o.label).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }) + '</b>' +
          '<span>' + (o.active ? 'Active' : (o.index === pick ? 'Selected' : '')) + '</span></button>';
      }).join('');
      btn.disabled = pick < 0 || icons.some(function (o) { return o.index === pick && o.active; });
    }
    function load() {
      try { icons = JSON.parse(N.getIcons()); } catch (e) { icons = []; }
      var a = icons.filter(function (o) { return o.active; })[0]; pick = a ? a.index : -1; draw();
    }
    grid.addEventListener('click', function (e) { var b = e.target.closest('.ic-it'); if (!b) return; pick = +b.dataset.i; draw(); });
    btn.addEventListener('click', function () {
      if (pick < 0) return;
      var r = N.setAppIcon(pick);
      toast(r === 'ok' ? 'Icon & name badal gaya. Home screen par dekhen (app ek bar band ho sakti hai).' : 'Icon nahi badla: ' + r);
      setTimeout(load, 700);
    });
    sec.querySelector('.tb-sh').addEventListener('click', load);
    note.textContent = 'APK banane se pehle jo 6 icon + naam daale gaye the unmein se ek chunen. Naam / icon phone ke home screen par badal jata hai.';
    load();
  }

  if (!N) { window.nxNative = false; if (document.readyState !== 'loading') initIconUi(); else document.addEventListener('DOMContentLoaded', initIconUi); return; }
  window.nxNative = true;
  document.documentElement.classList.add('nx-native');
  window.nxSetInsets = function (top) { document.documentElement.style.setProperty('--sat', (top || 0) + 'px'); };   // called by the Android app when the status-bar height is known / changes

  /* ------------------------- helpers ------------------------- */
  function blobToB64(blob) { return new Promise(function (res) { var r = new FileReader(); r.onloadend = function () { res(String(r.result).split(',')[1] || ''); }; r.readAsDataURL(blob); }); }
  function getBlob(u) { return fetch(u).then(function (r) { return r.blob(); }); }

  /* ------------------------- downloads (a[download] with blob:/data:) ------------------------- */
  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var a = this, href = a.href || '';
    if (a.hasAttribute('download') && /^(blob:|data:)/.test(href)) {
      var name = a.getAttribute('download') || 'file';
      getBlob(href).then(function (b) { return blobToB64(b).then(function (s) { N.saveFile(name, b.type || 'application/octet-stream', s); }); }).catch(function () { toast('Save nahi ho saka'); });
      return;
    }
    return origClick.apply(a, arguments);
  };

  /* ------------------------- share ------------------------- */
  navigator.canShare = function (d) { return !!(d && (d.files || d.text || d.url)); };
  navigator.share = function (d) {
    d = d || {};
    if (d.files && d.files.length) {
      var f = d.files[0];
      return blobToB64(f).then(function (s) { N.shareFile(f.name || 'file', f.type || 'image/png', s, d.title || '', d.text || ''); });
    }
    N.shareText(d.title || '', [d.text, d.url].filter(Boolean).join('\n'));
    return Promise.resolve();
  };

  /* ------------------------- window.open (PDF preview / links) ------------------------- */
  var origOpen = window.open;
  window.open = function (u) {
    u = String(u || '');
    if (/^(blob:|data:)/.test(u)) {
      getBlob(u).then(function (b) { return blobToB64(b).then(function (s) { N.openFile('preview.' + (/pdf/.test(b.type) ? 'pdf' : 'bin'), b.type || 'application/pdf', s); }); }).catch(function () {});
      return null;
    }
    if (/^https?:/.test(u)) { N.openUrl(u); return null; }
    return origOpen ? origOpen.apply(window, arguments) : null;
  };

  /* ------------------------- phone Back button ------------------------- */
  window.nxAndroidBack = function () {
    var best = null, bestZ = -1, btnSel = '[id$="Back"],.tx-back,[aria-label="Back"],#tsX,[aria-label="Close"]';
    var nodes = document.querySelectorAll('.open,[aria-hidden="false"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i], cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      var r = el.getBoundingClientRect(); if (r.width < innerWidth * 0.8 || r.height < innerHeight * 0.3) continue;
      var b = el.querySelector(btnSel); if (!b) continue;
      var z = parseInt(cs.zIndex, 10); z = isNaN(z) ? 0 : z;
      if (z >= bestZ) { bestZ = z; best = b; }
    }
    if (best) { best.click(); return true; }
    return false;
  };

  if (document.readyState !== 'loading') initIconUi(); else document.addEventListener('DOMContentLoaded', initIconUi);
})();
