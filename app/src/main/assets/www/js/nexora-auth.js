/* ===========================================================================
   Login gate + real fingerprint
   1) Logged out (before MPIN login): tapping ANY feature opens the MPIN login page instead.
   2) Fingerprint: Admin > 10 "Apna fingerprint lagayen" (real scan) -> My Account > Biometric Permission on/off.
      In the Android APK the check is done by the phone (BiometricPrompt, fingerprints enrolled in phone settings).
      In a normal browser (preview) it is simulated (Admin > 10 test switch).
   =========================================================================== */
(function () {
  'use strict';
  var N = window.NexoraNative, hasN = !!(N && typeof N.bioAuth !== 'undefined');
  var $ = function (id) { return document.getElementById(id); };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- toast ---------- */
  var tEl, tT;
  function toast(m) {
    if (!tEl) { tEl = document.createElement('div'); tEl.className = 'nxa-toast'; document.body.appendChild(tEl); }
    tEl.textContent = m; tEl.classList.add('show'); clearTimeout(tT); tT = setTimeout(function () { tEl.classList.remove('show'); }, 2800);
  }

  /* ---------- fingerprint API ---------- */
  var pend = {}, seq = 0;
  window.nxBioCb = function (id, res) { var p = pend[id]; if (!p) return; delete pend[id]; p(String(res)); };
  var api = window.nxBio = {
    native: hasN,
    enrolled: function () { return get('nxFpEnrolled_v1') === '1'; },
    on: function () { return get('nxBioOn_v1') === '1'; },
    usable: function () { return api.enrolled() && api.on(); },
    status: function () { try { return hasN ? String(N.bioStatus()) : 'ok'; } catch (e) { return 'nohw'; } },
    /* -> Promise: 'ok' | 'fail' | 'cancel' | 'unavailable:nohw|none' */
    auth: function (title, sub) {
      if (!hasN) return Promise.resolve(window.nxFpMatch && !window.nxFpMatch() ? 'fail' : 'ok');   // browser preview: simulated
      return new Promise(function (res) {
        var id = 'b' + (++seq); pend[id] = res;
        try { N.bioAuth(id, title || 'Nexora', sub || ''); } catch (e) { delete pend[id]; res('unavailable:error'); }
      });
    }
  };
  function unavail(r) { return r.indexOf('none') > -1 ? 'Phone me fingerprint set nahi hai (Settings > Security > Fingerprint)' : r.indexOf('nohw') > -1 ? 'Is phone me fingerprint sensor nahi hai' : 'Fingerprint check nahi ho saka'; }
  function sync() {
    document.documentElement.classList.toggle('nx-fp-off', !api.usable());   // fingerprint key on the PIN pages only when set + ON
    var sw = $('maBio'); if (sw) { var on = api.usable(); sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); }
    var st = $('fpStat'); if (st) st.textContent = api.enrolled() ? 'Lag chuka hai' + (api.on() ? ' (login me ON)' : ' (login me OFF)') : 'Set nahi hai';
    var cl = $('fpClear'); if (cl) cl.hidden = !api.enrolled();
  }

  /* ---------- Admin 10: enrol with the real finger ---------- */
  function initAdmin() {
    var en = $('fpEnrol'), cl = $('fpClear'); if (!en) return;
    en.addEventListener('click', function () {
      api.auth('Nexora', 'Admin: apna fingerprint scan karen').then(function (r) {
        if (r === 'ok') { set('nxFpEnrolled_v1', '1'); set('nxBioOn_v1', '1'); sync(); toast('Fingerprint lag gaya. Ab fingerprint login ON hai'); }
        else if (r === 'fail') toast('Fingerprint match nahi hua');
        else if (r.indexOf('unavailable') === 0) toast(unavail(r));
      });
    });
    cl.addEventListener('click', function () { set('nxFpEnrolled_v1', '0'); set('nxBioOn_v1', '0'); sync(); toast('Fingerprint hata diya'); });
  }

  /* ---------- Accounts: Biometric Permission on / off ---------- */
  function onDocClick(e) {
    var t = e.target; if (!t || !t.closest || !t.closest('#maBio')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (api.on()) { set('nxBioOn_v1', '0'); sync(); toast('Fingerprint login band kar diya'); return; }
    if (!api.enrolled()) { sync(); toast('Pehle Admin > 10 me apna fingerprint lagayen'); return; }
    api.auth('Nexora', 'Fingerprint login ON karne ke liye scan karen').then(function (r) {
      if (r === 'ok') { set('nxBioOn_v1', '1'); toast('Fingerprint login ON'); }
      else if (r === 'fail') toast('Fingerprint match nahi hua');
      else if (r.indexOf('unavailable') === 0) toast(unavail(r));
      sync();
    });
  }

  /* ---------- login gate ---------- */
  var ALLOW = '#loginCta,.login-cta,#loginBtn,#mpin,#sessionLayer,.session-layer,#netLayer,#failLayer,#loginLoader,#bioLayer,.head-actions .account,#myAcct #maBack,#maTestDot,#tbPage,#atxPage,#spCrop,.nxa-toast';
  function clickable(el, app) {
    for (; el && el !== app && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      if (el.matches('button,a,[role="button"],[tabindex],input,select,textarea,label,summary,.service')) return true;
      try { if (getComputedStyle(el).cursor === 'pointer') return true; } catch (e) {}
    }
    return false;
  }
  function gate(e) {
    var app = document.querySelector('.app'); if (!app || !app.classList.contains('logged-out')) return;
    var t = e.target; if (!t || !t.closest || t.closest(ALLOW) || !clickable(t, app)) return;
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    var mp = $('mpin'); if (mp && !mp.hidden) return;
    var cta = $('loginCta'); if (cta) cta.click();   // opens the MPIN login page
  }
  document.addEventListener('click', gate, true);
  document.addEventListener('keydown', gate, true);
  document.addEventListener('click', onDocClick, true);

  function init() { initAdmin(); sync(); var dot = $('maTestDot'); if (dot) dot.addEventListener('click', sync); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
