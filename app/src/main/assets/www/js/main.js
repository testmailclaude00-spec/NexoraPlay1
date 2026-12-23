/* Nexora wallet mockup - every screen is built to match the ChatGPT designs, made for Nexora. */
// =====================================================================
// Wallet home mockup — behaviour
// =====================================================================

// ---- Data ---------------------------------------------------------------
// Header balance. Low balance capsule shows only when balance <= LOW_LIMIT.
// Preview a low balance without editing code: index.html?balance=50
const LOW_LIMIT = 100;
let BALANCE = 122340.00;
const qBal = parseFloat(new URLSearchParams(location.search).get('balance'));
try { const sv = parseFloat(localStorage.getItem('nxAdminBalance')); if (!isNaN(sv)) BALANCE = sv; } catch (e) {}
if (!isNaN(qBal)) BALANCE = qBal;
// ACTUAL = real balance (drops the moment a transfer is sent); BALANCE = what the header shows.
// After a send the header keeps the old amount: the 1st refresh still shows it, the 2nd refresh shows the cut balance.
let ACTUAL = BALANCE, BAL_PEND = 0;
try { const sa = parseFloat(localStorage.getItem('nxActualBalance')), sp = parseInt(localStorage.getItem('nxBalPend'), 10); if (isNaN(qBal) && !isNaN(sa)) { ACTUAL = sa; BAL_PEND = isNaN(sp) ? 0 : sp; } } catch (e) {}
const balSave = () => { try { localStorage.setItem('nxAdminBalance', String(BALANCE)); localStorage.setItem('nxActualBalance', String(ACTUAL)); localStorage.setItem('nxBalPend', String(BAL_PEND)); } catch (e) {} };

const DOTS_SVG = (function () {
  const ring = (r, cls, rot) => '<path class="' + cls + '"' + (rot ? ' transform="rotate(180)"' : '') +
    ' pathLength="100" d="M ' + (-r) + ' 0 A ' + r + ' ' + r + ' 0 1 1 ' + r + ' 0 A ' + r + ' ' + r + ' 0 1 1 ' + (-r) + ' 0"/>';
  return '<svg viewBox="-48 -48 96 96" aria-hidden="true">' + ring(31, 'o', 0) + ring(31, 'o', 1) + ring(10.3, 'n', 0) + ring(10.3, 'n', 1) + '</svg>';
})();

/* Logo loader (same swirl as the Nexora design) + the two sounds */
const logoLoader = label => '<span class="logo-loader" role="status" aria-label="' + label + '"></span>';
window.nxSound = (function () {
  const mk = f => { const a = new Audio('assets/audio/' + f + '.mp3'); a.preload = 'auto'; return a; };
  const S = { send: mk('send'), error: mk('error') };
  return { play: n => { const a = S[n]; if (!a) return; try { a.pause(); a.currentTime = 0; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
})();

(function () {
  const app = document.querySelector('.app');
  const amountEl = document.getElementById('balanceAmount');
  const lowEl = document.getElementById('lowBalance');
  const chevBtn = document.getElementById('chevBtn');
  const popups = document.getElementById('acctPopups');
  const refreshBtn = document.getElementById('refreshBtn');
  const refreshText = document.getElementById('refreshText');
  const cards = Array.from(popups.querySelectorAll('.acct-card'));

  // Dial-pad style bold asterisk (5 arms, one pointing up)
  const AST_PATH = 'M12 12V1.5M12 12L22 8.8M12 12l6.2 8.5M12 12l-6.2 8.5M12 12L2 8.8';
  const AST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + AST_PATH + '"/></svg>';
  const starsN = n => '<span class="stars">' + AST.repeat(n) + '</span>';
  const stars = starsN(2);
  const mask = '<small class="mask">.' + '<svg class="ast" viewBox="0 0 24 24" aria-hidden="true"><path d="' + AST_PATH + '"/></svg>'.repeat(1) + '<svg class="ast" viewBox="0 0 24 24" aria-hidden="true"><path d="' + AST_PATH + '"/></svg></small>';
  // Every balance has its OWN hidden state: the header and each popup card are independent.
  let hdrHidden = false;
  let loading = false;
  const cardHidden = cards.map(() => false);

  // ---- Render --------------------------------------------------------------
  function renderHeader() {
    app.classList.toggle('is-hidden', hdrHidden);
    if (loading) {
      amountEl.innerHTML = '<span class="dots-loader" role="status" aria-label="Refreshing balance">' + DOTS_SVG + '</span>';
    } else if (hdrHidden) {
      amountEl.innerHTML = stars + mask;
    } else {
      const [whole, dec] = BALANCE.toFixed(2).split('.');
      amountEl.innerHTML = Number(whole).toLocaleString('en-US') + '<small>.' + dec + '</small>';
    }
    lowEl.hidden = loading || !(BALANCE <= LOW_LIMIT);
    app.classList.toggle('is-loading', loading);
    refreshText.textContent = hdrHidden ? 'Tap to view balance' : 'Refresh balance';
  }
  function renderCard(i) {
    const card = cards[i];
    const value = parseFloat(card.dataset.balance);
    card.classList.toggle('is-hidden', cardHidden[i]);
    card.querySelector('.acct-amount').innerHTML = cardHidden[i]
      ? '<span class="cur">Rs.</span>' + starsN(i === 0 ? 2 : 4) + mask
      : (() => { const [w, d] = value.toFixed(2).split('.'); return '<span class="cur">Rs.</span>' + Number(w).toLocaleString('en-US') + '<small>.' + d + '</small>'; })();
    card.querySelector('.eye-btn').setAttribute('aria-label', cardHidden[i] ? 'Show balance' : 'Hide balance');
  }
  function render() { renderHeader(); cards.forEach((_, i) => renderCard(i)); }

  // ---- Popups (zoom in / zoom out together) --------------------------------
  function setOrigin() {
    // grow from / shrink back to the chevron capsule
    const a = popups.getBoundingClientRect();
    const c = chevBtn.getBoundingClientRect();
    const scale = a.width ? popups.offsetWidth / a.width : 1;
    popups.style.setProperty('--ox', ((c.left + c.width / 2 - a.left) * scale) + 'px');
    popups.style.setProperty('--oy', ((c.top + c.height / 2 - a.top) * scale) + 'px');
  }
  function openPopups() {
    cards.forEach((card) => {
      const r = card.getBoundingClientRect(), p = popups.getBoundingClientRect(), c = chevBtn.getBoundingClientRect();
      const k = card.offsetWidth / (r.width || 1);
      card.style.setProperty('--ox', ((c.left + c.width / 2 - r.left) * k) + 'px');
      card.style.setProperty('--oy', ((c.top + c.height / 2 - r.top) * k) + 'px');
    });
    popups.classList.add('open');
    popups.setAttribute('aria-hidden', 'false');
    chevBtn.setAttribute('aria-expanded', 'true');
  }
  function closePopups() {
    popups.classList.remove('open');
    popups.setAttribute('aria-hidden', 'true');
    chevBtn.setAttribute('aria-expanded', 'false');
  }
  chevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    popups.classList.contains('open') ? closePopups() : openPopups();
  });
  document.addEventListener('click', (e) => {
    if (popups.classList.contains('open') && !popups.contains(e.target)) closePopups();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopups(); });

  // ---- Hide / show balance (each one separately) ----------------------------
  cards.forEach((card, i) =>
    card.querySelector('.eye-btn').addEventListener('click', (e) => {
      e.stopPropagation(); cardHidden[i] = !cardHidden[i]; renderCard(i);
      if (i === 0) { hdrHidden = cardHidden[0]; renderHeader(); }   // Nexora card = header balance
    }));
  // Header: tap the amount to hide / show it; "Tap to view balance" shows it again
  // Header and the Nexora card always hide / show together
  function setMain(h) { hdrHidden = h; if (cards[0]) { cardHidden[0] = h; renderCard(0); } renderHeader(); }
  document.getElementById('balanceTap').addEventListener('click', () => setMain(!hdrHidden));
  refreshBtn.addEventListener('click', () => {
    if (loading) return;
    if (hdrHidden) { setMain(false); return; }
    // Refresh: amount -> 4 orbiting yellow dots, then the balance comes back
    loading = true; renderHeader();
    setTimeout(() => {
      loading = false;
      if (BAL_PEND > 0 && --BAL_PEND === 0) { BALANCE = ACTUAL; if (cards[0]) { cards[0].dataset.balance = String(BALANCE); renderCard(0); } }   // 2nd refresh after a send: now it is cut
      balSave(); renderHeader();
    }, 2400);
  });

  // Test hook: used by the Test Balance page (My Account > small dot)
  window.setTestBalance = function (v) {
    v = Math.max(0, Math.round(v * 100) / 100);
    BALANCE = ACTUAL = v; BAL_PEND = 0; balSave();
    if (cards[0]) cards[0].dataset.balance = String(v);
    render();
    return v;
  };
  window.getTestBalance = () => ACTUAL;   // real balance (used for the Insufficient-balance checks and the admin page)
  window.nxCreditBalance = a => { a = +a || 0; ACTUAL = Math.round((ACTUAL + a) * 100) / 100; BALANCE = Math.round((BALANCE + a) * 100) / 100; if (cards[0]) { cards[0].dataset.balance = String(BALANCE); renderCard(0); } balSave(); renderHeader(); };   // money received: header + card go up now
  window.nxDeductBalance = a => { ACTUAL = Math.max(0, Math.round((ACTUAL - (+a || 0)) * 100) / 100); BAL_PEND = 2; balSave(); };   // header is NOT touched here
  window.getLowLimit = () => LOW_LIMIT;

  if (cards[0]) cards[0].dataset.balance = String(BALANCE);
  render();
})();

// ---- Banner carousel dots + mouse drag (desktop testing) ------------------
(function () {
  const rail = document.querySelector('.banner-carousel');
  const dots = Array.from(document.querySelectorAll('.banner-dots i'));
  if (!rail || !dots.length) return;
  const cards = Array.from(rail.querySelectorAll('.promo-card'));

  function updateDots() {
    const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2;
    let active = 0;
    if (atEnd) {
      active = cards.length - 1;
    } else {
      let best = Infinity;
      const left = rail.getBoundingClientRect().left;
      cards.forEach((card, i) => {
        const d = Math.abs(card.getBoundingClientRect().left - left);
        if (d < best) { best = d; active = i; }
      });
    }
    dots.forEach((dot, i) => dot.classList.toggle('active', i === active));
  }
  rail.addEventListener('scroll', updateDots, { passive: true });

  let down = false, startX = 0, startScroll = 0;
  rail.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse') return;
    down = true; startX = e.clientX; startScroll = rail.scrollLeft;
    rail.classList.add('dragging');
  });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    rail.scrollLeft = startScroll - (e.clientX - startX);
  });
  window.addEventListener('pointerup', () => {
    if (!down) return;
    down = false; rail.classList.remove('dragging');
    const w = cards[0].getBoundingClientRect().width + 9;
    rail.scrollTo({ left: Math.round(rail.scrollLeft / w) * w, behavior: 'smooth' });
  });
  updateDots();
})();


// ---- Scroll: header collapses (dp / name / Reward Hub -> left, Card / Loan -> right) ----
(function () {
  const app = document.querySelector('.app');
  const sc = document.querySelector('main');
  const popups = document.getElementById('acctPopups');
  const RANGE_OUT = 111, RANGE_IN = 145;   // logged-in header is taller, so it scrolls a little further          // header 205px -> 94px; moves 1:1 with the scroll so the content never leaves a gap
  let tick = false;
  function update() {
    tick = false;
    const p = Math.min(1, Math.max(0, sc.scrollTop / (app.classList.contains('logged-out') ? RANGE_OUT : RANGE_IN)));
    app.style.setProperty('--p', p.toFixed(4));
    app.classList.toggle('collapsed', p > 0.5);
  }
  sc.addEventListener('scroll', () => {
    if (popups && popups.classList.contains('open')) document.body.click();   // close account cards when scrolling
    if (!tick) { tick = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
})();


// ---- Service pages: swipe left/right, page dots, mouse drag for desktop testing ----
(function () {
  const pager = document.getElementById('svcPager');
  const dots = Array.from(document.querySelectorAll('#svcDots i'));
  if (!pager) return;
  function upd() {
    const i = Math.round(pager.scrollLeft / (pager.clientWidth || 1));
    dots.forEach((d, k) => d.classList.toggle('active', k === i));
  }
  pager.addEventListener('scroll', upd, { passive: true });
  let down = false, sx = 0, ss = 0, moved = false;
  pager.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; ss = pager.scrollLeft; });
  window.addEventListener('pointermove', (e) => {
    if (!down) return;
    if (Math.abs(e.clientX - sx) > 5) { moved = true; pager.classList.add('dragging'); }
    if (moved) pager.scrollLeft = ss - (e.clientX - sx);
  });
  window.addEventListener('pointerup', () => {
    if (!down) return; down = false;
    if (moved) { pager.classList.remove('dragging'); const w = pager.clientWidth; pager.scrollTo({ left: Math.round(pager.scrollLeft / w) * w, behavior: 'smooth' }); }
  });
  pager.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  upd();
})();

// ---- Desktop preview only: fit the 390-wide frame to the window height ------
(function () {
  const app = document.querySelector('.app');
  function fit() {
    if (window.innerWidth <= 520) { app.style.zoom = ''; return; }
    app.style.zoom = 1; app.style.zoom = Math.min(1, (window.innerHeight - 32) / app.offsetHeight);
  }
  window.addEventListener('resize', fit);
  fit();
})();


// ---- Idle session timeout -> "Oops!" popup -> MPIN screen -------------------
// Idle limit is 5 minutes. To test quickly: index.html?idle=10  (seconds)
(function () {
  const qIdle = parseFloat(new URLSearchParams(location.search).get('idle'));
  const IDLE_MS = (!isNaN(qIdle) && qIdle > 0 ? qIdle : 5 * 60) * 1000;

  const layer = document.getElementById('sessionLayer');
  const mpin = document.getElementById('mpin');
  const dots = Array.from(document.querySelectorAll('#mpinDots i'));
  const popups = document.getElementById('acctPopups');
  let timer = null, pin = '', locked = false, fromHome = false;
  const app = document.querySelector('.app');
  const loggedOut = () => app.classList.contains('logged-out');

  function startTimer() { clearTimeout(timer); if (!locked && !loggedOut()) timer = setTimeout(expire, IDLE_MS); }
  function expire() {
    locked = true;
    popups.classList.remove('open');
    layer.hidden = false;
    mpin.hidden = true;
  }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, startTimer, { passive: true }));
  document.addEventListener('scroll', startTimer, { capture: true, passive: true });

  function paint() { dots.forEach((d, i) => d.classList.toggle('on', i < pin.length)); }
  function resetPin() { pin = ''; paint(); }
  let unlock = function () {
    locked = false; fromHome = false; app.classList.remove('logged-out');
    layer.hidden = true; mpin.hidden = true; resetPin(); startTimer();
  };

  document.getElementById('loginBtn').addEventListener('click', () => {
    layer.hidden = true; mpin.hidden = false; resetPin();
  });
  const backToPopup = () => {
    mpin.hidden = true; resetPin();
    if (fromHome) { fromHome = false; return; }   // opened from the header "Log in": back to home
    layer.hidden = false;
  };

  // header "Log in →" (logged-out state) opens the MPIN page
  document.getElementById('loginCta').addEventListener('click', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fromHome = true; layer.hidden = true; mpin.hidden = false; resetPin();
    if (!isOnline()) showNet();
  });
  document.getElementById('mpinBack').addEventListener('click', backToPopup);
  document.getElementById('mpinHome').addEventListener('click', backToPopup);

  document.getElementById('mpinPad').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.k !== undefined && pin.length < 4) {
      pin += b.dataset.k; paint();
      if (pin.length === 4) setTimeout(unlock, 280);   // mockup: 4 digits sign in
    } else if (b.id === 'mpinDel') {
      pin = pin.slice(0, -1); paint();
    }
  });

  // ---- No internet while on the MPIN page -> "Service Unavailable" popup -------
  const net = document.getElementById('netLayer');
  const netCard = net.querySelector('.net-card');
  const retry = document.getElementById('netRetry');
  let online = navigator.onLine;
  const isOnline = () => online && navigator.onLine;
  const mpinOpen = () => !mpin.hidden;
  const showNet = () => { net.hidden = false; };
  new MutationObserver(() => { if (!net.hidden) window.nxSound.play('error'); }).observe(net, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('offline', () => { online = false; if (mpinOpen()) showNet(); });
  window.addEventListener('online', () => { online = true; });   // popup stays until Try Again

  document.getElementById('loginBtn').addEventListener('click', () => { fromHome = false; if (!isOnline()) showNet(); });
  // "Service Unavailable" -> Okay just closes the popup and clears the MPIN
  retry.addEventListener('click', () => { net.hidden = true; resetPin(); });
  // signing in needs a connection: with 4 digits typed while offline, show the popup instead of continuing
  const origUnlock = unlock;
  // ---- Wrong MPIN -> "Login Failed" popup --------------------------------
  // Mockup MPIN is 1234. Change it here, or test with index.html?pin=4321
  const CORRECT_PIN = new URLSearchParams(location.search).get('pin') || '1234';
  const fail = document.getElementById('failLayer');
  // Login Failed popup is shared: wrong MPIN / fingerprint mismatch at login, on Confirm Transfer and on Change MPIN
  let failCb = null;
  window.nxLoginFailed = cb => { failCb = cb || null; fail.hidden = false; };
  window.nxFpMatch = () => { try { return localStorage.getItem('nxFpOk_v1') !== '0'; } catch (e) { return true; } };
  document.getElementById('failOk').addEventListener('click', () => { fail.hidden = true; resetPin(); if (failCb) { const c = failCb; failCb = null; c(); } });
  unlock = function () {
    if (!isOnline()) { showNet(); return; }
    if (pin !== CORRECT_PIN) { fail.hidden = false; return; }
    // correct MPIN: centred loading dots, then sign in
    const ll = document.getElementById('loginLoader');
    ll.innerHTML = logoLoader('Logging in');
    if (!ll.hidden) return;
    ll.hidden = false;
    setTimeout(() => { ll.hidden = true; origUnlock(); }, 2400);
  };
  const mo = new MutationObserver(() => { if (!mpinOpen()) { net.hidden = true; fail.hidden = true; } });
  mo.observe(mpin, { attributes: true, attributeFilter: ['hidden'] });

  // ---- Fingerprint key -> phone-style biometric sheet ------------------------
  const bioLayer = document.getElementById('bioLayer'), bioFp = document.getElementById('bioFp'), bioHint = document.getElementById('bioHint');
  const bioOpen = () => { bioFp.classList.remove('ok'); bioHint.textContent = 'Touch the fingerprint sensor'; bioLayer.hidden = false; };
  const bioClose = () => { bioLayer.hidden = true; };
  document.getElementById('mpinBio').addEventListener('click', () => {
    if (window.nxBio && window.nxBio.native) {   // APK: the phone's own fingerprint sheet (real match)
      window.nxBio.auth('Nexora', 'Biometric login for Nexora').then(r => {
        if (r === 'ok') { pin = CORRECT_PIN; paint(); unlock(); }
        else if (r === 'fail') window.nxLoginFailed();
      });
    } else bioOpen();   // browser preview: simulated sheet
  });
  document.getElementById('bioUse').addEventListener('click', bioClose);
  bioLayer.addEventListener('click', (e) => { if (e.target === bioLayer) bioClose(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !bioLayer.hidden) bioClose(); });
  // mockup: tapping the sensor counts as a matching fingerprint
  bioFp.addEventListener('click', () => {
    if (bioFp.classList.contains('ok')) return;
    if (!window.nxFpMatch()) {   // wrong finger (Admin Panel > 10. Fingerprint) -> Login Failed
      bioHint.textContent = 'Fingerprint not recognised';
      setTimeout(() => { bioHint.textContent = 'Touch the fingerprint sensor'; bioClose(); window.nxLoginFailed(); }, 650);
      return;
    }
    bioFp.classList.add('ok'); bioHint.textContent = 'Fingerprint recognised';
    setTimeout(() => { bioClose(); pin = CORRECT_PIN; paint(); unlock(); }, 650);
  });
  new MutationObserver(() => { if (mpin.hidden) bioClose(); }).observe(mpin, { attributes: true, attributeFilter: ['hidden'] });

  startTimer();
})();

/* ---------- Bottom sheets: Money Transfer + Bill Payment (same behaviour) ---------- */
function setupSheet(triggerId, layerId) {
  const trigger = document.getElementById(triggerId);
  const layer = document.getElementById(layerId);
  if (!trigger || !layer) return;
  const sheet = layer.querySelector('.mt-sheet');
  const session = document.getElementById('sessionLayer');
  let timer = null, startY = null, dy = 0;

  function open() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // closes balance popups first
    clearTimeout(timer);
    layer.hidden = false;
    sheet.scrollTop = 0;
    void layer.offsetWidth;
    layer.classList.add('show');
    sheet.focus && sheet.setAttribute('tabindex', '-1');
  }
  function close() {
    if (layer.hidden) return;
    layer.classList.remove('show');
    sheet.style.transform = '';
    timer = setTimeout(() => { layer.hidden = true; }, 300);
  }
  trigger.addEventListener('click', open);
  trigger.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

  // swipe down on the title area to close
  const head = layer.querySelector('.mt-title');
  head.addEventListener('pointerdown', (e) => { startY = e.clientY; dy = 0; head.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
  head.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.clientY - startY);
    sheet.style.transform = 'translateY(' + dy + 'px)';
  });
  function end() {
    if (startY === null) return;
    startY = null; sheet.style.transition = '';
    if (dy > 70) close(); else sheet.style.transform = '';
  }
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);

  // tile press: mockup only, give a tiny tap feedback
  layer.querySelectorAll('.mt-item').forEach((b) => b.addEventListener('click', (e) => e.stopPropagation()));

  // session popup / MPIN take over: close the sheet
  if (session) new MutationObserver(() => { if (!session.hidden) { layer.hidden = true; layer.classList.remove('show'); } })
    .observe(session, { attributes: true, attributeFilter: ['hidden'] });
}
setupSheet('svcMoney', 'mtLayer');
setupSheet('svcBill', 'bpLayer');
setupSheet('svcLoad', 'lpLayer');
setupSheet('svcBank', 'fnLayer');
setupSheet('svcTravel', 'tvLayer');
setupSheet('svcMarket', 'mkLayer');

/* ---------- Logged-out header: rotating "to ..." text ---------- */
(function () {
  const rot = document.getElementById('loginRot');
  if (!rot) return;
  const words = ['Make Payments', 'Manage Account', 'Transfer Money'];
  let i = 0;
  setInterval(() => {
    if (!document.querySelector('.app').classList.contains('logged-out')) return;
    i = (i + 1) % words.length;
    const old = rot.querySelector('.cur');
    const nw = document.createElement('span');
    nw.className = 'cur in'; nw.textContent = words[i];
    old.className = 'out';
    rot.appendChild(nw);
    setTimeout(() => old.remove(), 460);
  }, 2400);
})();

/* ---- My Account page: opens from the top-right account icon ---- */
(function () {
  const page = document.getElementById('myAcct');
  const btn = document.querySelector('.head-actions .account');
  if (!page || !btn) return;
  const open = () => {
    if (document.body.click) document.body.click();      // close account-card popups if open
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
    document.getElementById('maScroll').scrollTop = 0;
  };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  btn.addEventListener('click', open);
  document.getElementById('maBack').addEventListener('click', close);
  document.getElementById('maLevelX').addEventListener('click', () => document.getElementById('maLevel').classList.add('gone'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && page.classList.contains('open')) close(); });
})();

/* ---- My Account: toggles, language switch, logout ---- */
(function () {
  const app = document.querySelector('.app');
  const page = document.getElementById('myAcct');
  if (!page) return;
  page.querySelectorAll('.ma-sw').forEach(sw => sw.addEventListener('click', () => {
    const on = !sw.classList.contains('on');
    sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on));
    if (sw.id === 'maBanner') { const r = document.querySelector('.userline .reward'); if (r) r.style.visibility = on ? '' : 'hidden'; }
  }));
  const lang = document.getElementById('maLang'), label = document.getElementById('maLangLabel');
  lang.addEventListener('click', () => {
    const urMode = lang.classList.toggle('ur-mode');
    document.getElementById('maKnob').textContent = urMode ? '\u0627\u0631\u062f\u0648' : 'ENG';
    label.textContent = urMode ? 'Language (\u0627\u0631\u062f\u0648)' : 'Language (English)';
  });
  document.getElementById('maLogout').addEventListener('click', () => {
    page.classList.remove('open'); page.setAttribute('aria-hidden', 'true');
    setTimeout(() => { app.classList.add('logged-out'); app.style.setProperty('--p', 0); const m = document.querySelector('main'); if (m) m.scrollTop = 0; }, 330);
  });
})();

/* ---- Profile page: View Profile -> profile, edit-picture sheet, permission dialog, gallery/camera, edit dialogs ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('pfPage'); if (!page) return;
  const view = $('maViewProfile');
  const open = () => { page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); page.querySelector('.pf-scroll').scrollTop = 0; };
  const close = () => { hideAll(); page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  view.addEventListener('click', open);
  view.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  $('pfBack').addEventListener('click', close);
  function shareAcc() {
    const text = $('pfName').textContent + ' - Account: ' + $('pfAcc').textContent + '\nIBAN: ' + $('pfIban').textContent;
    if (navigator.share) { navigator.share({ title: 'My Account', text }).catch(() => {}); return; }
    const done = () => toast('Account details copied');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
  }
  $('pfShare').addEventListener('click', shareAcc);
  const vIc = view.querySelector('svg');
  if (vIc) vIc.addEventListener('click', e => { e.stopPropagation(); shareAcc(); });

  const sheet = $('pfSheetLayer'), perm = $('pfPermLayer'), ed = $('pfEditLayer');
  function hideAll() { sheet.hidden = perm.hidden = ed.hidden = true; if (nmLayer) { closeNameSheet(); closeEmailPage(); } }
  let toastT; function toast(t) { const el = $('pfToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800); }

  // same dots loader as the login screen: show it first, then apply the change
  const LOAD_MS = 2400;
  function withLoader(label, fn) {
    const ll = document.getElementById('loginLoader');
    ll.innerHTML = logoLoader(label);
    ll.hidden = false;
    setTimeout(() => { ll.hidden = true; fn(); }, LOAD_MS);
  }

  // picture sheet
  $('pfDp').addEventListener('click', () => { sheet.hidden = false; });
  $('pfCancel').addEventListener('click', () => { sheet.hidden = true; });
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.hidden = true; });

  // choose photo -> permission dialog (asked until allowed)
  let allowed = false;
  $('pfChoose').addEventListener('click', () => { sheet.hidden = true; if (allowed) $('pfGallery').click(); else perm.hidden = false; });
  $('pfAllow').addEventListener('click', () => { allowed = true; perm.hidden = true; $('pfGallery').click(); });
  $('pfDeny').addEventListener('click', () => { perm.hidden = true; });
  $('pfTake').addEventListener('click', () => { sheet.hidden = true; $('pfCamera').click(); });

  const img = $('pfDpImg'), mainAv = document.querySelector('.ma-avatar'), hdrAv = document.querySelector('.userline .avatar');
  // One place keeps the header avatar, My Account avatar and Profile circle in sync:
  // photo if one is set, otherwise the capital initials (1 or 2 letters) of the saved name.
  let photo = 'assets/img/me.jpg';
  const initials = v => Array.from(String(v).trim().split(/\s+/).filter(Boolean).map(w => Array.from(w)[0] || '')).slice(0, 2).join('').toUpperCase();
  function paintAvatars() {
    const ini = initials($('pfName').textContent);
    $('pfInit').textContent = ini;
    [mainAv, hdrAv].forEach(el => {
      if (!el) return;
      el.textContent = ini;
      if (photo) { el.style.backgroundImage = 'url("' + photo + '")'; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center'; el.style.backgroundRepeat = 'no-repeat'; el.style.color = 'transparent'; }
      else { ['backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'color'].forEach(k => { el.style[k] = ''; }); }
    });
  }
  window.nxProfilePhoto = () => photo;
  setTimeout(() => { if (photo && img) { img.style.backgroundImage = 'url("' + photo + '")'; img.classList.add('has'); } paintAvatars(); }, 0);
  function setPhoto(url) {
    photo = url || '';
    if (url) { img.style.backgroundImage = 'url("' + url + '")'; img.classList.add('has'); }
    else { img.style.backgroundImage = ''; img.classList.remove('has'); }
    paintAvatars();
  }
  [$('pfGallery'), $('pfCamera')].forEach(inp => inp.addEventListener('change', () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => withLoader('Updating profile picture', () => { setPhoto(r.result); toast('Profile picture updated'); }); r.readAsDataURL(f); inp.value = '';
  }));
  $('pfDelete').addEventListener('click', () => { sheet.hidden = true; withLoader('Removing profile picture', () => { setPhoto(null); toast('Profile picture removed'); }); });

  // copy IBAN
  $('pfCopy').addEventListener('click', () => {
    const t = $('pfIban').textContent;
    const done = () => toast('IBAN copied');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, done); else done();
  });

  // ---- reusable on-screen mobile keyboard ----
  const ICO = {
    shift: '<svg viewBox="0 0 24 24"><path d="M12 4.5 4.5 12.5h4.2v6h6.6v-6h4.2z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M9 5.5h10.5a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H9L3 12z"/><path d="m11.8 9.6 4.8 4.8M16.6 9.6l-4.8 4.8"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="m5 12.8 4.6 4.6L19 7.6"/></svg>'
  };
  const TB = '<div class="pf-kb-tb"><span class="ar"><svg viewBox="0 0 24 24" style="width:15px;height:15px"><path d="m14.5 6-6 6 6 6"/></svg></span>' +
    '<span><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4"/><path d="M8.6 14.2c1 1.4 2.2 2 3.4 2s2.4-.6 3.4-2"/><circle cx="9.3" cy="10" r=".6"/><circle cx="14.7" cy="10" r=".6"/></svg></span>' +
    '<span class="gif">GIF</span>' +
    '<span><svg viewBox="0 0 24 24"><rect x="6" y="5" width="12" height="15" rx="2"/><path d="M9.5 5V3.8h5V5M9 10h6M9 13.5h6"/></svg></span>' +
    '<span><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18"/></svg></span>' +
    '<span class="sep"></span><span>&bull;&bull;&bull;</span>' +
    '<span><svg viewBox="0 0 24 24"><rect x="9.2" y="3.5" width="5.6" height="10" rx="2.8"/><path d="M6.2 11.4a5.8 5.8 0 0 0 11.6 0M12 17.2v3"/></svg></span></div>';
  const L1 = 'qwertyuiop'.split(''), L2 = 'asdfghjkl'.split(''), L3 = 'zxcvbnm'.split('');
  const N1 = '1234567890'.split(''), N2 = '@#$_&-+()/'.split(''), N3 = '*"\':;!?'.split('');
  function makeKb(host, kbEl, input, o) {
    let shift = !!o.autoCap, symbols = false;
    const key = (t, cls, act, hint) => '<button type="button" class="pf-k ' + (cls || '') + '" data-a="' + act + '">' + t + (hint ? '<sup>' + hint + '</sup>' : '') + '</button>';
    function build() {
      const up = c => shift && !symbols ? c.toUpperCase() : c;
      const row = (arr, hints) => arr.map((c, i) => key(symbols ? c : up(c), '', 'c:' + c, !symbols && hints ? N1[i] : '')).join('');
      kbEl.innerHTML = TB +
        '<div class="pf-kb-r">' + row(symbols ? N1 : L1, true) + '</div>' +
        '<div class="pf-kb-r' + (symbols ? '' : ' pad') + '">' + row(symbols ? N2 : L2) + '</div>' +
        '<div class="pf-kb-r">' + (symbols ? '' : key(ICO.shift, 'fn' + (shift ? ' on' : ''), 'shift')) + row(symbols ? N3 : L3) + key(ICO.back, 'fn', 'back') + '</div>' +
        '<div class="pf-kb-r">' + key(symbols ? 'ABC' : '?123', 'fn', 'sym') + key(',', '', 'c:,') + (o.at ? key('@', '', 'c:@') : '') + key('', 'sp', 'c: ') + key('.', '', 'c:.') + key(ICO.go, 'go', 'go') + '</div>';
    }
    function sel() { const s = input.selectionStart == null ? input.value.length : input.selectionStart; return [s, input.selectionEnd == null ? s : input.selectionEnd]; }
    function type(c) {
      const [s, e] = sel(); let v = input.value.slice(0, s) + (shift && !symbols ? c.toUpperCase() : c) + input.value.slice(e);
      if (o.max && v.length > o.max) return;
      input.value = v; const p = s + 1; input.setSelectionRange(p, p);
      shift = !!o.autoCap && c === ' '; o.onChange(); build();
    }
    function del() {
      const [s, e] = sel();
      if (s === e && s > 0) { input.value = input.value.slice(0, s - 1) + input.value.slice(e); input.setSelectionRange(s - 1, s - 1); }
      else if (s !== e) { input.value = input.value.slice(0, s) + input.value.slice(e); input.setSelectionRange(s, s); }
      if (!input.value) shift = !!o.autoCap;
      o.onChange(); build();
    }
    const show = () => { host.classList.add('kb'); kbEl.setAttribute('aria-hidden', 'false'); };
    const hide = () => { host.classList.remove('kb'); kbEl.setAttribute('aria-hidden', 'true'); input.blur(); };
    kbEl.addEventListener('pointerdown', e => e.preventDefault());
    kbEl.addEventListener('click', e => {
      e.stopPropagation();   // keys re-render the keyboard, so the clicked node is detached before it bubbles
      const b = e.target.closest('.pf-k'); if (!b) return; const a = b.dataset.a;
      if (a.startsWith('c:')) type(a.slice(2));
      else if (a === 'back') del();
      else if (a === 'shift') { shift = !shift; build(); }
      else if (a === 'sym') { symbols = !symbols; build(); }
      else if (a === 'go') hide();
    });
    input.addEventListener('focus', show);
    input.addEventListener('click', show);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); hide(); } });
    input.addEventListener('input', () => { if (o.max) input.value = input.value.slice(0, o.max); o.onChange(); });   // physical keyboard (desktop)
    return { build, show, hide, reset() { shift = !!o.autoCap; symbols = false; build(); }, isOpen: () => host.classList.contains('kb') };
  }

  window.pfMakeKb = makeKb;

  // ---- Edit Name bottom sheet ----
  const nmLayer = $('pfNameLayer'), nmIn = $('pfNmIn'), nmCnt = $('pfNmCnt'), nmGo = $('pfNmGo'), NM_MAX = 16;
  const nmKb = makeKb(nmLayer, $('pfKb'), nmIn, { max: NM_MAX, autoCap: true, onChange: nmUpdate });
  function nmUpdate() {
    nmCnt.textContent = nmIn.value.length + '/' + NM_MAX + ' characters remaining';
    nmGo.disabled = nmIn.value.trim().length === 0;
  }
  function openNameSheet() { nmIn.value = ''; nmKb.reset(); nmUpdate(); nmLayer.classList.remove('kb'); nmLayer.hidden = false; }
  function closeNameSheet() { nmLayer.hidden = true; nmLayer.classList.remove('kb'); nmIn.blur(); }
  function applyName(v) {
    $('pfName').textContent = v;
    const n = document.querySelector('.ma-name'); if (n) n.textContent = v;
    const hn = document.querySelector('.user-name'); if (hn) hn.textContent = v;
    paintAvatars();
  }
  nmGo.addEventListener('click', () => {
    const v = nmIn.value.trim().replace(/\s+/g, ' '); if (!v) return;
    closeNameSheet(); withLoader('Updating name', () => { applyName(v); toast('Name updated'); });
  });
  nmLayer.addEventListener('click', e => {
    if (e.target === nmLayer) { nmKb.isOpen() ? nmKb.hide() : closeNameSheet(); return; }
    if (e.target.closest('.pf-nm-field')) { nmIn.focus(); nmKb.show(); return; }
    if (!e.target.closest('.pf-nm-go,.pf-kb') && nmKb.isOpen()) nmKb.hide();
  });

  window.openEmailEdit = () => openEmailPage();
  // ---- Edit Email Address page ----
  const emPage = $('pfEmPage'), emIn = $('pfEmIn'), emGo = $('pfEmGo'), emErr = $('pfEmErr');
  const emKb = makeKb(emPage, $('pfEmKb'), emIn, { max: 60, autoCap: false, at: true, onChange: emUpdate });
  function emUpdate() { emGo.disabled = emIn.value.trim().length === 0; emErr.textContent = ''; }
  function openEmailPage() {
    emIn.value = ''; emIn.placeholder = 'Current: ' + $('pfEmail').textContent; emKb.reset(); emUpdate();
    emPage.classList.remove('kb'); emPage.classList.add('open'); emPage.setAttribute('aria-hidden', 'false');
  }
  function closeEmailPage() { emPage.classList.remove('open', 'kb'); emPage.setAttribute('aria-hidden', 'true'); emIn.blur(); }
  $('pfEmBack').addEventListener('click', closeEmailPage);
  $('pfEmClose').addEventListener('click', closeEmailPage);
  emPage.querySelector('.pf-em-body').addEventListener('click', e => { if (!e.target.closest('.pf-em-in,.pf-em-go,.pf-kb') && emKb.isOpen()) emKb.hide(); });
  emGo.addEventListener('click', () => {
    const v = emIn.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { emErr.textContent = 'Enter a valid email address'; return; }
    closeEmailPage(); withLoader('Updating email', () => { $('pfEmail').textContent = v; toast('Email updated'); });
  });

  // edit name / email / MPIN
  let mode = '', mpin = '1234';
  const inp = $('pfEdIn'), err = $('pfEdErr');
  page.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.edit; err.textContent = '';
    if (mode === 'name') { openNameSheet(); return; }
    if (mode === 'email') { openEmailPage(); return; }
    inp.type = mode === 'mpin' ? 'password' : 'text';
    inp.inputMode = mode === 'mpin' ? 'numeric' : 'text';
    inp.maxLength = mode === 'mpin' ? 4 : 60;
    inp.placeholder = mode === 'mpin' ? 'New 4-digit MPIN' : '';
    inp.value = mode === 'name' ? $('pfName').textContent : mode === 'email' ? $('pfEmail').textContent : '';
    $('pfEdT').textContent = mode === 'name' ? 'Edit name' : mode === 'email' ? 'Edit email' : 'Change MPIN';
    ed.hidden = false; setTimeout(() => inp.focus(), 60);
  }));
  $('pfEdCancel').addEventListener('click', () => { ed.hidden = true; });
  ed.addEventListener('click', e => { if (e.target === ed) ed.hidden = true; });
  function save() {
    const v = inp.value.trim();
    if (mode === 'name') {
      if (v.length < 2) { err.textContent = 'Enter a valid name'; return; }
      $('pfName').textContent = v;
      const n = document.querySelector('.ma-name'); if (n) n.textContent = v;
      const hn = document.querySelector('.user-name'); if (hn) hn.textContent = v;
      paintAvatars();
    } else if (mode === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { err.textContent = 'Enter a valid email'; return; }
      $('pfEmail').textContent = v;
    } else {
      if (!/^\d{4}$/.test(v)) { err.textContent = 'MPIN must be 4 digits'; return; }
      mpin = v;
    }
    ed.hidden = true; toast('Saved');
  }
  $('pfEdSave').addEventListener('click', save);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && page.classList.contains('open')) { if (!hideAllIfOpen()) close(); } });
  function hideAllIfOpen() { if (!sheet.hidden || !perm.hidden || !ed.hidden || !nmLayer.hidden || emPage.classList.contains('open')) { hideAll(); return true; } return false; }
  window.nxProfile = { setPhoto, setName: applyName };
})();

/* ---------- Transaction History page (opens from My Account > Transaction History) ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('txPage'), row = $('maTxRow'); if (!page || !row) return;
  const TX = [
    { id: 'NX250803141202', dir: 'in', amt: 1.00, sub: 'Transfer(B2C)', dt: '2025-08-03T14:12' },
    { id: 'NX261214161001', dir: 'out', amt: 5.00, sub: 'MUHAMMAD HAIDER ALI - United Bank Limited - 2258421498822', dt: '2026-12-14T16:10', bank: 'United Bank Limited', name: 'MUHAMMAD HAIDER ALI', rp: { t: 'bk', bank: 'United Bank Limited', acc: '2258421498822', nm: 'MUHAMMAD HAIDER ALI', pu: 'Others' }, fx: 1 },
    { id: 'NX261213212902', dir: 'out', amt: 5.00, sub: 'RAAST - PK*******************7665', dt: '2026-12-13T21:29', bank: 'Easypaisa Bank Limited', rp: { t: 'bk', bank: 'Easypaisa Bank Limited', acc: 'PK36EPBL0000000000007665', nm: '', pu: 'Others' }, fx: 1 },
    { id: 'NX261213211803', dir: 'out', amt: 5.00, sub: 'RAAST - PK*******************7665', dt: '2026-12-13T21:18', bank: 'Easypaisa Bank Limited', rp: { t: 'bk', bank: 'Easypaisa Bank Limited', acc: 'PK36EPBL0000000000007665', nm: '', pu: 'Others' }, fx: 1 },
    { id: 'NX261213202304', dir: 'out', amt: 5.00, sub: 'RAAST - PK*******************7665', dt: '2026-12-13T20:23', bank: 'Easypaisa Bank Limited', rp: { t: 'bk', bank: 'Easypaisa Bank Limited', acc: 'PK36EPBL0000000000007665', nm: '', pu: 'Others' }, fx: 1 },
    { id: 'NX261212170205', dir: 'out', amt: 100.00, sub: 'MUHAMMAD HAIDER ALI - United Bank Limited - 2258421498822', dt: '2026-12-12T17:02', bank: 'United Bank Limited', name: 'MUHAMMAD HAIDER ALI', rp: { t: 'bk', bank: 'United Bank Limited', acc: '2258421498822', nm: 'MUHAMMAD HAIDER ALI', pu: 'Others' }, fx: 1 },
    { id: 'NX261212192706', dir: 'out', amt: 102.00, sub: 'RAAST - PK*******************7665', dt: '2026-12-12T19:27', bank: 'Easypaisa Bank Limited', rp: { t: 'bk', bank: 'Easypaisa Bank Limited', acc: 'PK36EPBL0000000000007665', nm: '', pu: 'Others' }, fx: 1 },
    { id: '465205422538', dir: 'in', amt: 200.00, sub: 'RAAST Credit', dt: '2026-12-11T18:01', name: 'Muhammad Haider Ali', acc: 'PK*******************8822', fx: 1 },
    { id: 'NX250719091104', dir: 'in', amt: 1.00, sub: 'Transfer(B2C)', dt: '2025-07-19T09:11' }
  ].map(t => Object.assign({ ttl: 'Money Transfer', cat: 'Money Transfer' }, t));
  const shift = Math.floor((Date.now() - new Date('2025-08-03T23:59')) / 86400000);
  TX.forEach(t => { if (t.fx) return; const d = new Date(t.dt); d.setDate(d.getDate() + shift); t.dt = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + t.dt.slice(10); });
  window.nxTx = TX;
  window.nxAddTx = t => { TX.unshift(t); render(); };
  try { const del = JSON.parse(localStorage.getItem('nxTxDeleted_v1') || '[]'); for (let i = TX.length - 1; i >= 0; i--) if (del.indexOf(TX[i].id) >= 0) TX.splice(i, 1); } catch (e) {}
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const pad = n => String(n).padStart(2, '0');
  const dd = s => new Date(s);
  const fmtHead = s => { const d = dd(s); const h = d.getHours() % 12 || 12; return pad(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ', ' + d.getFullYear() + ' | ' + pad(h) + ':' + pad(d.getMinutes()) + ' ' + (d.getHours() < 12 ? 'AM' : 'PM'); };
  const mKey = s => s.slice(0, 7);
  const mLabel = k => MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
  const grp = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = n => { const p = n.toFixed(2).split('.'); return 'Rs. ' + grp(p[0]) + '.' + p[1]; };
  const moneySup = n => { const p = n.toFixed(2).split('.'); return 'Rs. ' + grp(p[0]) + '<sup>.' + p[1] + '</sup>'; };
  const IC = {
    in: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 9.5V18H9.5"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M6 18 18 6M9.5 6H18v8.5"/></svg>',
    rc: '<svg viewBox="0 0 24 24"><path d="M4 4.5a1.5 1.5 0 0 1 1.5-1.5h13A1.5 1.5 0 0 1 20 4.5V21l-2.7-1.2-2.6 1.2-2.7-1.2L9.3 21l-2.6-1.2L4 21z"/><path d="M7.8 12V8h1.5a1.1 1.1 0 0 1 0 2.2H7.8m1.6 0 1.2 1.8M15.8 10.2c-1.5-.8-2.5.6-.9.9s.7 1.6-.9.9M7.8 15.5h8.4"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="m5 12.8 4.6 4.6L19 7.6"/></svg>'
  };
  const st = { tab: 'all', in: false, out: false, range: 'all', cat: 'all' };
  const REF = Math.max.apply(null, TX.map(t => dd(t.dt).getTime())) + 86400000;   // "today" for the sample data = day after the latest transaction
  const RANGES = { week: 7, month: 30 };
  const PLANE = '<svg viewBox="84 98 555 530" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#222" stroke-width="30"><path d="M118 441 Q90 428 108 392 L588 118 Q624 106 622 146 L548 588 Q535 625 498 603 L347 440 Z"/><path d="M592 126 L347 440"/></g><path d="M292 448 V528 Q296 590 346 590 Q396 584 426 544" stroke="#c4252d" stroke-width="30"/></svg>';
  const CAL = n => '<svg viewBox="0 0 28 28"><rect x="3.5" y="5.5" width="21" height="19" rx="2.6"/><path d="M9.5 3v5M18.5 3v5M3.5 11h21"/><text x="14" y="21.6" text-anchor="middle">' + n + '</text></svg>';

  const sheetEl = $('txSheet'), catSheet = $('txCatSheet'), layer = $('txLayer');
  let toastT; function toast(t) { const el = $('txToast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1800); }
  function openSheet(html) { catSheet.hidden = true; sheetEl.hidden = false; sheetEl.innerHTML = '<div class="tx-grab"></div>' + html; layer.hidden = false; sheetEl.scrollTop = 0; }

  // categories: tall sheet with search + on-screen keyboard
  const search = $('txSearch');
  const kb = window.pfMakeKb(layer, $('txKb'), search, { max: 30, autoCap: false, onChange: () => catList() });
  const CATS = ['Money Transfer'];
  function catList() {
    const q = search.value.trim().toLowerCase();
    const items = CATS.filter(c => c.toLowerCase().indexOf(q) > -1);
    $('txCatList').innerHTML = items.length ? items.map(c => '<button type="button" class="tx-cat' + (st.cat === c ? ' on' : '') + '" data-c="' + c + '">' + PLANE + '<b>' + c + '</b></button>').join('') : '<div class="tx-nocat">No categories found</div>';
  }
  function openCats() { search.value = ''; kb.reset(); catList(); sheetEl.hidden = true; catSheet.hidden = false; layer.classList.remove('kb'); layer.hidden = false; }
  $('txCatList').addEventListener('click', e => {
    const b = e.target.closest('.tx-cat'); if (!b) return;
    st.cat = st.cat === b.dataset.c ? 'all' : b.dataset.c; closeSheet(); render();
  });
  catSheet.addEventListener('click', e => { if (!e.target.closest('.tx-search') && kb.isOpen()) kb.hide(); });
  function closeSheet() { layer.hidden = true; layer.classList.remove('kb'); search.blur(); }
  layer.addEventListener('click', e => { if (e.target === layer) { kb.isOpen() ? kb.hide() : closeSheet(); } });

  function filtered() {
    const dir = st.tab === 'spend' ? 'out' : (st.in && !st.out ? 'in' : st.out && !st.in ? 'out' : null);
    return TX.filter(t => (dir ? t.dir === dir : true) &&
      (st.range === 'all' || REF - dd(t.dt).getTime() <= RANGES[st.range] * 86400000) &&
      (st.cat === 'all' || t.cat === st.cat));
  }
  // Spending tab: month chip + donut ring + category rows (copied from the real app screenshot)
  const SP_COL = '#f8458f';
  const PLANE2 = '<svg viewBox="84 98 555 530"><path d="M118 441 Q90 428 108 392 L588 118 Q624 106 622 146 L548 588 Q535 625 498 603 L347 440 Z"/><path d="M592 126 L347 440"/><path d="M292 448 V528 Q296 590 346 590 Q396 584 426 544"/></svg>';
  const spOpen = {};
  let spBig = false;   // donut tapped: ring grows outward, tap again to go back
  function renderSpend(el) {
    const now = new Date(), key = now.getFullYear() + '-' + pad(now.getMonth() + 1);
    const list = TX.filter(t => t.dir === 'out' && mKey(t.dt) === key);
    const tot = list.reduce((a, t) => a + t.amt, 0);
    const cats = {};
    list.forEach(t => { const c = cats[t.cat] || (cats[t.cat] = { name: t.cat, amt: 0, n: 0, items: [] }); c.amt += t.amt; c.n++; c.items.push(t); });
    const rows = Object.keys(cats).map(k => cats[k]).sort((x, y) => y.amt - x.amt);
    const R = 99.75;
    let acc = 0, arcs = '', labels = '';
    rows.forEach(c => {
      const f = tot ? c.amt / tot : 0, len = f * 100;
      arcs += '<circle class="arc" cx="130" cy="130" r="' + R + '" pathLength="100" fill="none" stroke="' + SP_COL + '" stroke-dasharray="' + len.toFixed(3) + ' ' + (100 - len).toFixed(3) + '" stroke-dashoffset="' + (-acc * 100).toFixed(3) + '" transform="rotate(-90 130 130)"/>';
      const mid = (acc + f / 2) * 2 * Math.PI - Math.PI / 2, ux = Math.cos(mid), uy = Math.sin(mid);
      if (f >= .06) labels += '<text x="' + (130 + R * ux).toFixed(1) + '" y="' + (130 + R * uy + 3.4).toFixed(1) + '" text-anchor="middle" style="--dx:' + ux.toFixed(3) + ';--dy:' + uy.toFixed(3) + '">' + (f * 100).toFixed(1) + '%</text>';
      acc += f;
    });
    if (!rows.length) arcs = '<circle class="arc" cx="130" cy="130" r="' + R + '" fill="none" stroke="#ececee"/>';
    el.innerHTML = '<div class="sp-month">' + MONTHS[now.getMonth()].slice(0, 3) + ' ' + now.getFullYear() + '</div>' +
      '<div class="sp-donut' + (spBig ? ' big' : '') + '"><svg viewBox="0 0 260 260">' + arcs + labels + '</svg>' +
      '<div class="sp-mid"><small>Total Spend</small><b>' + moneySup(tot) + '</b><small>' + list.length + ' transaction' + (list.length === 1 ? '' : 's') + '</small></div></div>' +
      rows.map(c => '<div class="sp-cat' + (spOpen[c.name] ? ' open' : '') + '" data-c="' + c.name + '"><div class="sp-row"><i class="sp-bar"></i><span class="sp-ic">' + PLANE2 + '</span>' +
        '<div class="sp-t"><b>' + c.name + '</b><small>' + c.n + ' transaction' + (c.n === 1 ? '' : 's') + '</small></div>' +
        '<div class="sp-r"><b>' + money(c.amt) + '</b><small>' + (tot ? (c.amt / tot * 100).toFixed(1) : '0.0') + '%</small></div>' +
        '<svg class="sp-chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></div>' +
        (spOpen[c.name] ? '<div class="sp-list">' + c.items.map(t => '<div class="sp-li"><div><b>' + fmtHead(t.dt) + '</b><small>' + t.sub + '</small></div><span>' + money(t.amt) + '</span></div>').join('') + '</div>' : '') +
        '</div>').join('') +
      (rows.length ? '' : '<div class="sp-none">No spending this month</div>');
  }
  $('txSp2').addEventListener('click', e => {
    const dn = e.target.closest('.sp-donut');
    if (dn) { spBig = !spBig; dn.classList.toggle('big', spBig); return; }
    const r = e.target.closest('.sp-row'); if (!r) return;
    openSpd(r.parentNode.dataset.c);
  });
  // ---- Money Transfer detail page (tap a category row on the Spending tab) ----
  const SPD_BANK = '<svg viewBox="0 0 24 24"><path d="M3.8 9.4 12 4l8.2 5.4zM5.6 10.2v7M9.5 10.2v7M14.5 10.2v7M18.4 10.2v7M3.6 19.6h16.8M3.6 17.4h16.8"/></svg>';
  const SPD_WAL = '<svg viewBox="0 0 24 24"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V17a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H6.5A2.500 2.500 0 0 1 4 7.500zM16 13.500h.01"/></svg>';
  IC.rp = '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 0 1-13.700 5.600M4 12a8 8 0 0 1 13.700-5.600M18 3v4h-4M6 21v-4h4"/></svg>';
  const btnsHtml = t => '<div class="tx-btns">' + (t.dir === 'out' ? '<button type="button" class="tx-rp" data-id="' + t.id + '">' + IC.rp + 'Repeat</button>' : '') + '<button type="button" class="tx-rc" data-id="' + t.id + '">' + IC.rc + 'Receipt</button></div>';
  const rpOf = t => t.rp || (t.bank ? { t: 'bk', bank: t.bank, acc: /\*/.test(t.sub) ? '' : t.sub.split(' - ').pop(), nm: t.name || '', pu: 'Others' } : { t: 'nx', nm: t.name || '', num: (t.sub.match(/\d{7,}/) || [''])[0] });
  function repeatTx(t) {
    const r = rpOf(t);
    if (typeof closeSpk === 'function') closeSpk(); if (typeof closeSpb === 'function') closeSpb(); if (typeof closeSpd === 'function') closeSpd();
    const b = $('txBack'); if (b) b.click();
    const a = t.amt;
    if (r.t === 'bk' && window.nxRepeatBk) window.nxRepeatBk(r.bank, r.acc, r.nm, a, r.pu);
    else if (r.t === 'ow' && window.nxRepeatOw) window.nxRepeatOw(r.bank, r.acc, r.nm, a, r.pu);
    else if (window.nxRepeatNx) window.nxRepeatNx(r.nm, r.num, a);
  }
  const spdSub = t => (t.bank || /RAAST|PK\*/.test(t.sub)) ? 'Bank Transfer' : 'Nexora Wallet';
  let spdCmp = false;
  const weeks = arr => { const w = [0, 0, 0, 0]; arr.forEach(t => { w[Math.min(3, Math.floor((+t.dt.slice(8, 10) - 1) / 7))] += t.amt; }); return w; };
  function spdChart(cur, prv) {
    const W = 310, H = 205, L = 52, R = 298, T = 10, B = 165;
    const mx = Math.max.apply(null, cur.concat(prv)), raw = mx / 4 || 50;
    const steps = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
    const step = steps.find(s => s >= raw) || 100000;
    const top = Math.max(step * 4, mx * 1.1);
    const y = v => B - v / top * (B - T);
    const x = i => L + 4 + i * ((R - L - 12) / 3);
    let s = '<svg class="spd-ch" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
    for (let v = 0; v <= top + 0.001; v += step) s += '<text x="' + (L - 7) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">Rs ' + v + '</text>';
    s += '<path d="M' + L + ' ' + T + 'V' + B + 'H' + R + '" fill="none" stroke="#c8c8cd" stroke-width="1"/>';
    const line = (d, col) => {
      if (!d.some(v => v > 0)) return '';
      return '<polyline points="' + d.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ') + '" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        d.map((v, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.4" fill="' + col + '"/>').join('');
    };
    s += line(prv, '#b7bcc6') + line(cur, '#eab583');
    if (!prv.some(v => v > 0) && !cur.some(v => v > 0)) s += '<path d="M' + x(0) + ' ' + B + 'H' + x(3) + '" stroke="#eab583" stroke-width="1.6"/>';
    for (let i = 0; i < 4; i++) s += '<text x="' + x(i).toFixed(1) + '" y="' + (B + 21) + '" text-anchor="middle">Week ' + (i + 1) + '</text>';
    return s + '</svg>';
  }
  function openSpd(cat) {
    const pg = $('spdPage'); if (!pg) return;
    spdCmp = false;
    const now = new Date(), key = now.getFullYear() + '-' + pad(now.getMonth() + 1);
    const pm = new Date(now.getFullYear(), now.getMonth() - 1, 1), pkey = pm.getFullYear() + '-' + pad(pm.getMonth() + 1);
    const all = TX.filter(t => t.dir === 'out' && t.cat === cat);
    const list = all.filter(t => mKey(t.dt) === key), prev = all.filter(t => mKey(t.dt) === pkey);
    const tot = list.reduce((a, t) => a + t.amt, 0), ptot = prev.reduce((a, t) => a + t.amt, 0);
    const subs = {};
    list.forEach(t => { const k = spdSub(t); const s = subs[k] || (subs[k] = { name: k, amt: 0, n: 0, items: [] }); s.amt += t.amt; s.n++; s.items.push(t); });
    const rows = Object.keys(subs).map(k => subs[k]).sort((a, b) => b.amt - a.amt);
    const mx = Math.max(tot, ptot, 1);
    $('spdTitle').textContent = cat;
    $('spdBody').innerHTML =
      '<div class="spd-card' + (spdCmp ? ' open' : '') + '"><div class="spd-tot"><span class="spd-sq"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9.500 7H17v7.500"/></svg></span><div><small>Total Spend</small><b>' + moneySup(tot) + '</b></div></div>' +
      '<button type="button" class="spd-cmp' + (spdCmp ? ' open' : '') + '" id="spdCmp"><svg class="spd-tr" viewBox="0 0 24 24"><path d="M2.800 17.200 9 11l4 4 7.500-8M15 6.500h5.500V12"/></svg><span>Compare monthly spending</span><svg class="spd-dn" viewBox="0 0 24 24"><path d="m5.500 9 6.500 6.500L18.500 9"/></svg></button>' +
      '<div class="spd-cp"' + (spdCmp ? '' : ' hidden') + '>' +
        '<div class="spd-mb"><div class="spd-m p"><small>' + MONTHS[pm.getMonth()].slice(0, 3) + ' ' + pm.getFullYear() + '</small><b>' + (ptot ? moneySup(ptot) : '-') + '</b></div>' +
        '<div class="spd-m c"><small>' + MONTHS[now.getMonth()].slice(0, 3) + ' ' + now.getFullYear() + '</small><b>' + (tot ? moneySup(tot) : '-') + '</b></div></div>' +
        spdChart(weeks(list), weeks(prev)) + '</div></div>' +
      rows.map(s => '<div class="spd-cat" data-s="' + s.name + '"><div class="spd-row"><span class="spd-ic">' + (s.name === 'Bank Transfer' ? SPD_BANK : SPD_WAL) + '</span>' +
        '<div class="sp-t"><b>' + s.name + '</b><small>' + s.n + ' transaction' + (s.n === 1 ? '' : 's') + '</small></div>' +
        '<div class="sp-r"><b>' + money(s.amt) + '</b><small>' + (tot ? (s.amt / tot * 100).toFixed(1) : '0.0') + '%</small></div>' +
        '<svg class="sp-chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></div></div>').join('') +
      (rows.length ? '' : '<div class="sp-none">No spending this month</div>');
    pg.classList.add('open'); pg.setAttribute('aria-hidden', 'false');
  }
  function closeSpd() { const pg = $('spdPage'); if (!pg) return; pg.classList.remove('open'); pg.setAttribute('aria-hidden', 'true'); }
  if ($('spdPage')) {
    $('spdBack').addEventListener('click', closeSpd);
    $('spdHome').addEventListener('click', () => { closeSpd(); const b = $('txBack'); if (b) b.click(); const m = $('myAcct'); if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); } });
    $('spdBody').addEventListener('click', e => {
      const c = e.target.closest('#spdCmp');
      if (c) { spdCmp = !spdCmp; c.classList.toggle('open', spdCmp); c.parentNode.classList.toggle('open', spdCmp); c.parentNode.querySelector('.spd-cp').hidden = !spdCmp; return; }
    });
    const sess = document.querySelector('.session-layer');
    if (sess) new MutationObserver(() => { if (!sess.hidden) closeSpd(); }).observe(sess, { attributes: true, attributeFilter: ['hidden'] });
    $('txBack').addEventListener('click', closeSpd);
  }
  // ---- Bank Transfer page (tap the Bank Transfer row on the Money Transfer detail page) ----
  const rcOf = t => {
    if (t.rec) {
      const n = (($('pfName') || {}).textContent || '').trim(), a = (($('pfAcc') || {}).textContent || '').trim();
      if (n) t.rec.fromName = t.rec.recv ? n : n.toUpperCase(); if (a) t.rec.fromAcc = a;
      return t.rec;
    }
    const d = dd(t.dt), p = t.amt.toFixed(2).split('.'), el = id => document.getElementById(id);
    if (t.dir === 'in') return (t.rec = { recv: true, when: MONTHS[d.getMonth()] + ' ' + d.getDate() + ',' + d.getFullYear() + ' at ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), main: 'Rs. ' + (+p[0]).toLocaleString('en-US'), dec: '.' + p[1],
      name: t.name || t.sub, acc: t.acc ? 'Account # ' + t.acc : '', tid: t.id,
      fromName: ((el('pfName') || {}).textContent || '').trim() || 'Waqas Awan', fromAcc: ((el('pfAcc') || {}).textContent || '').trim() || '03001234567' });
    return (t.rec = { when: MONTHS[d.getMonth()] + ' ' + d.getDate() + ',' + d.getFullYear() + ' at ' + pad(d.getHours()) + ':' + pad(d.getMinutes()), main: 'Rs. ' + (+p[0]).toLocaleString('en-US'), dec: '.' + p[1],
      name: (t.name || t.bank || '').toUpperCase(), acc: 'Account # ' + t.sub.split(' - ').pop(), tid: t.id, fee: t.fee || 0,
      fromName: ((el('pfName') || {}).textContent || '').trim().toUpperCase() || 'WAQAS AWAN', fromAcc: ((el('pfAcc') || {}).textContent || '').trim() || '03001234567' });
  };
  const SPB_COL = ['#ff6fa9', '#f4503f', '#f59e2e', '#7c6cf0', '#2fb5a3', '#4a90e2'];
  function openSpb() {
    const pg = $('spbPage'); if (!pg) return;
    const now = new Date(), key = now.getFullYear() + '-' + pad(now.getMonth() + 1);
    const list = TX.filter(t => t.dir === 'out' && t.cat === 'Money Transfer' && spdSub(t) === 'Bank Transfer' && mKey(t.dt) === key);
    const tot = list.reduce((a, t) => a + t.amt, 0);
    const bk = {};
    list.forEach(t => { const k = t.bank || 'Bank Transfer'; const s = bk[k] || (bk[k] = { name: k, amt: 0, n: 0 }); s.amt += t.amt; s.n++; });
    const rows = Object.keys(bk).map(k => bk[k]).sort((a, b) => b.amt - a.amt);
    $('spbBody').innerHTML =
      '<div class="spb-card"><div class="spd-tot"><span class="spd-sq"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9.500 7H17v7.500"/></svg></span><div><small>Total Spend</small><b>' + moneySup(tot) + '</b></div></div></div>' +
      rows.map((s, i) => '<div class="spb-row" data-b="' + s.name + '"><i class="spb-dot" style="background:' + SPB_COL[i % SPB_COL.length] + '"></i>' +
        '<div class="sp-t"><b>' + s.name + '</b><small>' + s.n + ' transaction' + (s.n === 1 ? '' : 's') + '</small></div>' +
        '<div class="sp-r"><b>' + money(s.amt) + '</b><small>' + (tot ? (s.amt / tot * 100).toFixed(1) : '0.0') + '%</small></div>' +
        '<svg class="sp-chev" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></div>').join('') +
      (rows.length ? '' : '<div class="sp-none">No spending this month</div>');
    pg.classList.add('open'); pg.setAttribute('aria-hidden', 'false');
  }
  function closeSpb() { const pg = $('spbPage'); if (!pg) return; pg.classList.remove('open'); pg.setAttribute('aria-hidden', 'true'); }
  if ($('spbPage')) {
    $('spbBack').addEventListener('click', closeSpb);
    $('spbHome').addEventListener('click', () => { closeSpb(); closeSpd(); const b = $('txBack'); if (b) b.click(); const m = $('myAcct'); if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); } });
    $('txBack').addEventListener('click', closeSpb);
    $('spdBack').addEventListener('click', closeSpb);
    $('spdBody').addEventListener('click', e => { const r = e.target.closest('.spd-row'); if (r && r.parentNode.dataset.s === 'Bank Transfer') openSpb(); });
    const sess2 = document.querySelector('.session-layer');
    if (sess2) new MutationObserver(() => { if (!sess2.hidden) closeSpb(); }).observe(sess2, { attributes: true, attributeFilter: ['hidden'] });
  }
  // ---- one bank: its transactions (date header, amount, Receipt button) ----
  function openSpk(bank) {
    const pg = $('spkPage'); if (!pg) return;
    const now = new Date(), key = now.getFullYear() + '-' + pad(now.getMonth() + 1);
    const list = TX.filter(t => t.dir === 'out' && t.cat === 'Money Transfer' && spdSub(t) === 'Bank Transfer' && (t.bank || 'Bank Transfer') === bank && mKey(t.dt) === key)
      .sort((a, b) => dd(b.dt) - dd(a.dt));
    const tot = list.reduce((a, t) => a + t.amt, 0);
    $('spkTitle').textContent = bank;
    $('spkBody').innerHTML =
      '<div class="spb-card"><div class="spd-tot"><span class="spd-sq"><svg viewBox="0 0 24 24"><path d="M7 17 17 7M9.500 7H17v7.500"/></svg></span><div><small>Total Spend</small><b>' + moneySup(tot) + '</b></div></div></div>' +
      '<div class="spk-list">' + list.map(t => '<div class="tx-dh">' + fmtHead(t.dt) + '</div>' +
        '<div class="tx-row out rec" data-id="' + t.id + '">' + IC.out + '<div class="tx-m"><small>' + t.ttl + '</small><b>' + money(t.amt) + '</b><span>' + t.sub + '</span></div>' +
        btnsHtml(t) + '</div>').join('') + '</div>';
    pg.classList.add('open'); pg.setAttribute('aria-hidden', 'false'); $('spkBody').scrollTop = 0;
  }
  function closeSpk() { const pg = $('spkPage'); if (!pg) return; pg.classList.remove('open'); pg.setAttribute('aria-hidden', 'true'); }
  if ($('spkPage')) {
    $('spkBack').addEventListener('click', closeSpk);
    $('spkHome').addEventListener('click', () => { closeSpk(); closeSpb(); closeSpd(); const b = $('txBack'); if (b) b.click(); const m = $('myAcct'); if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); } });
    $('txBack').addEventListener('click', closeSpk); $('spdBack').addEventListener('click', closeSpk); $('spbBack').addEventListener('click', closeSpk);
    $('spbBody').addEventListener('click', e => { const r = e.target.closest('.spb-row'); if (r) openSpk(r.dataset.b); });
    $('spkBody').addEventListener('click', e => {
      const rp = e.target.closest('.tx-rp'); if (rp) { const t0 = TX.find(x => x.id === rp.dataset.id); if (t0) repeatTx(t0); return; }
      const b = e.target.closest('.tx-rc') || e.target.closest('.tx-row'); if (!b) return;
      const t = TX.find(x => x.id === b.dataset.id); if (t && window.nxReceipt) window.nxReceipt.open(rcOf(t), 'hist');
    });
    const sess3 = document.querySelector('.session-layer');
    if (sess3) new MutationObserver(() => { if (!sess3.hidden) closeSpk(); }).observe(sess3, { attributes: true, attributeFilter: ['hidden'] });
  }
  // ---- Admin > 13. Transaction History: same list as the app, plus long-press select / delete ----
  const atx = $('atxPage');
  if (atx) {
    const ast = { in: false, out: false, range: 'all', cat: 'all' }, sel = new Set(); let selMode = false;
    const aList = () => {
      let l = TX.slice().sort((a, b) => dd(b.dt) - dd(a.dt));
      if (ast.in && !ast.out) l = l.filter(t => t.dir === 'in'); else if (ast.out && !ast.in) l = l.filter(t => t.dir === 'out');
      if (ast.range !== 'all') { const lim = Date.now() - (ast.range === 'week' ? 7 : 30) * 864e5; l = l.filter(t => dd(t.dt) >= lim); }
      if (ast.cat !== 'all') l = l.filter(t => t.cat === ast.cat);
      return l;
    };
    const aModal = (title, body) => { $('atxMT').textContent = title; $('atxMB').innerHTML = body; $('atxModal').hidden = false; };
    const aModalClose = () => { $('atxModal').hidden = true; };
    function aRender() {
      $('atxRecv').innerHTML = moneySup(TX.filter(t => t.dir === 'in').reduce((a, t) => a + t.amt, 0));
      $('atxSent').innerHTML = moneySup(TX.filter(t => t.dir === 'out').reduce((a, t) => a + t.amt, 0));
      const list = aList(), ch = n => atx.querySelector('[data-chip="' + n + '"]');
      $('atxCount').textContent = list.length ? 'Last ' + list.length + ' transaction' + (list.length > 1 ? 's' : '') : 'No transactions';
      ch('date').classList.toggle('on', ast.range !== 'all'); ch('date').firstElementChild.textContent = ast.range === 'all' ? 'Date' : (ast.range === 'week' ? 'Last Week' : 'Last month');
      ch('cat').classList.toggle('on', ast.cat !== 'all'); ch('cat').firstElementChild.textContent = ast.cat === 'all' ? 'Categories' : ast.cat;
      ch('in').classList.toggle('on', ast.in); ch('out').classList.toggle('on', ast.out);
      const flat = ast.in || ast.out || ast.range !== 'all' || ast.cat !== 'all';
      $('atxList').classList.toggle('flat', flat);
      atx.classList.toggle('selmode', selMode);
      let html = '', day = '';
      list.forEach(t => {
        const d = t.dt.slice(0, 10);
        if (!flat && d !== day) { day = d; html += '<div class="tx-dh">' + fmtHead(t.dt) + '</div>'; }
        html += '<div class="tx-row ' + t.dir + ' rec' + (sel.has(t.id) ? ' picked' : '') + '" data-id="' + t.id + '"><i class="atx-cb"></i>' + IC[t.dir] +
          '<div class="tx-m"><small>' + t.ttl + '</small><b>' + money(t.amt) + '</b><span>' + t.sub + '</span></div>' +
          '<button type="button" class="tx-rc" data-id="' + t.id + '">' + IC.rc + 'Receipt</button></div>';
      });
      $('atxList').innerHTML = html || '<div class="tx-empty">No transactions found.</div>';
      $('atxSelBar').hidden = !selMode;
      $('atxSelN').textContent = sel.size + ' selected';
      $('atxTitle').textContent = selMode ? (sel.size + ' selected') : 'Transaction History';
      $('atxSelBtn').textContent = selMode ? 'Cancel' : 'Select';
      $('atxSelAll').textContent = list.length && list.every(t => sel.has(t.id)) ? 'Unselect all' : 'Select all';
    }
    window.nxAdminTxRender = aRender;
    function delTx(ids) {
      const s = new Set(ids); for (let i = TX.length - 1; i >= 0; i--) if (s.has(TX[i].id)) TX.splice(i, 1);
      try { const d = JSON.parse(localStorage.getItem('nxTxDeleted_v1') || '[]'); localStorage.setItem('nxTxDeleted_v1', JSON.stringify(d.concat(ids))); } catch (e) {}
      ids.forEach(i => sel.delete(i)); if (!sel.size) selMode = false;
      render(); aRender();
    }
    const confirmDel = (ids, label) => {
      aModal('Delete ' + label + '?', '<p>Yeh app ki Transaction History aur Spendings dono se bhi delete ho jayegi.</p><div class="atx-mbtn"><button type="button" id="atxNo">Cancel</button><button type="button" class="del" id="atxYes">Delete</button></div>');
      $('atxNo').onclick = aModalClose; $('atxYes').onclick = () => { aModalClose(); delTx(ids); };
    };
    const openAtx = () => { sel.clear(); selMode = false; aRender(); atx.classList.add('open'); atx.setAttribute('aria-hidden', 'false'); $('atxScroll').scrollTop = 0; };
    const closeAtx = () => { atx.classList.remove('open'); atx.setAttribute('aria-hidden', 'true'); sel.clear(); selMode = false; aModalClose(); };
    $('atxOpen').addEventListener('click', openAtx);
    $('atxBack').addEventListener('click', () => { if (selMode) { sel.clear(); selMode = false; aRender(); } else closeAtx(); });
    $('atxSelBtn').addEventListener('click', () => { selMode = !selMode; sel.clear(); aRender(); });
    $('atxSelAll').addEventListener('click', () => { const l = aList(); if (l.every(t => sel.has(t.id))) sel.clear(); else l.forEach(t => sel.add(t.id)); aRender(); });
    $('atxDel').addEventListener('click', () => { if (sel.size) confirmDel(Array.from(sel), sel.size + ' transaction' + (sel.size > 1 ? 's' : '')); });
    $('atxDelAll').addEventListener('click', () => { if (TX.length) confirmDel(TX.map(t => t.id), 'all ' + TX.length + ' transactions'); });
    $('atxModal').addEventListener('click', e => { if (e.target === $('atxModal')) aModalClose(); });
    $('txBack').addEventListener('click', () => { closeAtx(); const tb = $('tbPage'); if (tb && tb.classList.contains('open')) $('tbBack').click(); });
    atx.querySelectorAll('.tx-chip').forEach(c => c.addEventListener('click', () => {
      const k = c.dataset.chip;
      if (k === 'in') { ast.in = !ast.in; aRender(); } else if (k === 'out') { ast.out = !ast.out; aRender(); }
      else if (k === 'date') {
        aModal('Date', [['week', 'Last Week'], ['month', 'Last month']].map(o => '<button type="button" class="atx-opt' + (ast.range === o[0] ? ' on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>').join(''));
        $('atxMB').querySelectorAll('.atx-opt').forEach(b => b.onclick = () => { ast.range = ast.range === b.dataset.v ? 'all' : b.dataset.v; aModalClose(); aRender(); });
      } else {
        const cats = Array.from(new Set(TX.map(t => t.cat).filter(Boolean)));
        aModal('Categories', ['All'].concat(cats).map(n => '<button type="button" class="atx-opt' + ((n === 'All' ? ast.cat === 'all' : ast.cat === n) ? ' on' : '') + '" data-v="' + n + '">' + n + '</button>').join(''));
        $('atxMB').querySelectorAll('.atx-opt').forEach(b => b.onclick = () => { ast.cat = b.dataset.v === 'All' ? 'all' : b.dataset.v; aModalClose(); aRender(); });
      }
    }));
    // long press = select; tap while selecting = toggle; tap Receipt = open receipt
    const L = $('atxList'); let pt = null, pressed = false, sx = 0, sy = 0;
    const clearPt = () => { if (pt) { clearTimeout(pt); pt = null; } };
    L.addEventListener('pointerdown', e => {
      const row = e.target.closest('.tx-row'); if (!row) return;
      pressed = false; sx = e.clientX; sy = e.clientY; clearPt();
      pt = setTimeout(() => { pt = null; pressed = true; selMode = true; sel.add(row.dataset.id); if (navigator.vibrate) { try { navigator.vibrate(18); } catch (x) {} } aRender(); }, 550);
    });
    L.addEventListener('pointermove', e => { if (pt && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) clearPt(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => L.addEventListener(n, clearPt));
    L.addEventListener('scroll', clearPt); $('atxScroll').addEventListener('scroll', clearPt);
    L.addEventListener('contextmenu', e => e.preventDefault());
    L.addEventListener('click', e => {
      if (pressed) { pressed = false; return; }
      const row = e.target.closest('.tx-row'); if (!row) return;
      const t = TX.find(x => x.id === row.dataset.id); if (!t) return;
      if (selMode) { sel.has(t.id) ? sel.delete(t.id) : sel.add(t.id); aRender(); return; }
      if (e.target.closest('.tx-rc') && window.nxReceipt) window.nxReceipt.open(rcOf(t), 'hist');
    });
  }

  function render() {
    $('txRecv').innerHTML = moneySup(TX.filter(t => t.dir === 'in').reduce((a, t) => a + t.amt, 0));
    $('txSent').innerHTML = moneySup(TX.filter(t => t.dir === 'out').reduce((a, t) => a + t.amt, 0));
    const list = filtered();
    $('txCount').textContent = list.length ? 'Last ' + list.length + ' transaction' + (list.length > 1 ? 's' : '') : 'No transactions';
    const ch = n => page.querySelector('[data-chip="' + n + '"]');
    ch('date').classList.toggle('on', st.range !== 'all'); ch('date').firstElementChild.textContent = st.range === 'all' ? 'Date' : (st.range === 'week' ? 'Last Week' : 'Last month');
    ch('cat').classList.toggle('on', st.cat !== 'all'); ch('cat').firstElementChild.textContent = st.cat === 'all' ? 'Categories' : st.cat;
    ch('in').classList.toggle('on', st.in); ch('out').classList.toggle('on', st.out);
    ch('in').hidden = ch('out').hidden = st.tab === 'spend';
    const sp = $('txSpend'); sp.hidden = true; sp.innerHTML = '';
    page.classList.toggle('sp-on', st.tab === 'spend');
    const sp2 = $('txSp2'); sp2.hidden = st.tab !== 'spend';
    if (st.tab === 'spend') renderSpend(sp2);
    // default: grouped by day with date headers; once a filter is on: plain list with thin separators (as in the ChatGPT design)
    const flat = st.in || st.out || st.range !== 'all' || st.cat !== 'all';
    $('txList').classList.toggle('flat', flat);
    let html = '', day = '';
    list.forEach(t => {
      const d = t.dt.slice(0, 10);
      if (!flat && d !== day) { day = d; html += '<div class="tx-dh">' + fmtHead(t.dt) + '</div>'; }
      html += '<div class="tx-row ' + t.dir + (t.rec ? ' rec' : '') + '" data-id="' + t.id + '">' + IC[t.dir] + '<div class="tx-m"><small>' + t.ttl + '</small><b>' + money(t.amt) + '</b><span>' + t.sub + '</span></div>' +
        btnsHtml(t) + '</div>';
    });
    $('txList').innerHTML = html || '<div class="tx-empty">No transactions found for this filter.</div>';
  }

  // tabs
  page.querySelectorAll('.tx-tabs button').forEach(b => b.addEventListener('click', () => {
    st.tab = b.dataset.tab; spBig = false;
    page.querySelectorAll('.tx-tabs button').forEach(x => x.classList.toggle('on', x === b));
    $('txScroll').scrollTop = 0; render();
  }));
  // chips: Received / Sent are independent toggles (both on = everything); Date = 2 options; Categories = search sheet
  page.querySelectorAll('.tx-chip').forEach(c => c.addEventListener('click', () => {
    const k = c.dataset.chip;
    if (k === 'in') { st.in = !st.in; render(); }
    else if (k === 'out') { st.out = !st.out; render(); }
    else if (k === 'date') {
      openSheet('<div class="tx-st big">Date</div>' +
        [['week', 'Last Week', 7], ['month', 'Last month', 30]].map(o => '<button type="button" class="tx-dopt' + (st.range === o[0] ? ' on' : '') + '" data-v="' + o[0] + '">' + CAL(o[2]) + '<span>' + o[1] + '</span></button>').join(''));
      sheetEl.querySelectorAll('.tx-dopt').forEach(b => b.addEventListener('click', () => { st.range = st.range === b.dataset.v ? 'all' : b.dataset.v; closeSheet(); render(); }));
    } else openCats();
  }));
  // receipt
  $('txList').addEventListener('click', e => {
    const rp = e.target.closest('.tx-rp'); if (rp) { const t0 = TX.find(x => x.id === rp.dataset.id); if (t0) repeatTx(t0); return; }
    const b = e.target.closest('.tx-rc') || e.target.closest('.tx-row.rec'); if (!b) return;
    const t = TX.find(x => x.id === b.dataset.id); if (!t) return;
    if ((t.rec || t.bank || t.dir === 'in') && window.nxReceipt) { window.nxReceipt.open(rcOf(t), 'hist'); return; }   // sent from this app: opens the full receipt page
    const d = dd(t.dt), h = d.getHours() % 12 || 12;
    const when = pad(d.getDate()) + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ', ' + pad(h) + ':' + pad(d.getMinutes()) + ' ' + (d.getHours() < 12 ? 'AM' : 'PM');
    const acc = (document.getElementById('pfAcc') || {}).textContent || '03001234567';
    openSheet('<div class="tx-rcpt-h"><i>' + IC.ok + '</i><b>' + money(t.amt) + '</b><span>Transaction successful</span></div>' +
      [['Type', t.dir === 'out' ? 'Money Sent' : 'Money Received'], ['Service', t.ttl], [t.dir === 'out' ? 'To' : 'From', t.sub], ['Account', acc], ['Date & time', when], ['Fee', 'Rs. 0.00'], ['Transaction ID', t.id]]
        .map(r => '<div class="tx-kv"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('') +
      '<button type="button" class="tx-go" id="txShare">Share Receipt</button>');
    $('txShare').addEventListener('click', () => {
      const text = ((window.nxPdf && window.nxPdf.get().brand) || nxName()) + ' sample receipt\n' + t.ttl + ' - ' + money(t.amt) + '\n' + when + '\nTxn ID: ' + t.id;
      closeSheet();
      if (navigator.share) { navigator.share({ title: 'Receipt', text }).catch(() => {}); return; }
      const done = () => toast('Receipt copied');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
    });
  });
  // statement
  $('txStmt').addEventListener('click', () => {
    const cal = '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/></svg>';
    const field = (id, label) => '<label class="tx-df"><span>' + label + '</span><div role="button" tabindex="0" aria-label="' + label + ' date"><em id="' + id + 'V">DD / MM / YY</em>' + cal + '<input type="hidden" id="' + id + '"></div></label>';
    openSheet('<div class="tx-sh-t">Transaction History</div><p class="tx-note">Latest Transactions will be updated within 2 hours.<br>Last 20 Transactions will be shown in this section.<br>For more transactions generate account statement</p>' +
      '<div class="tx-dates">' + field('txFrom', 'From') + field('txTo', 'To') + '</div><button type="button" class="tx-gen" id="txStGo" disabled>Generate Statement<svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button>');
    const from = $('txFrom'), to = $('txTo'), go = $('txStGo');
    const now = new Date(), today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
    const upd = x => { const v = x.value.split('-'), el = $(x.id + 'V'); el.textContent = x.value ? v[2] + ' / ' + v[1] + ' / ' + v[0].slice(2) : 'DD / MM / YY'; el.classList.toggle('set', !!x.value); };
    [from, to].forEach(i => {
      const box = i.parentNode;
      const openCal = e => { e.preventDefault(); window.nxPickDate({ value: i.value, lo: i === to && from.value ? from.value : '2000-01-01', hi: today, cb: v => { i.value = v; i.dispatchEvent(new Event('change')); } }); };
      box.addEventListener('click', openCal);
      box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openCal(e); });
      i.addEventListener('change', () => {
        if (from.value && to.value && from.value > to.value) to.value = '';
        upd(from); upd(to);
        go.disabled = !(from.value && to.value && from.value <= to.value && to.value <= today);
      });
    });
    go.addEventListener('click', () => {
      closeSheet();
      const ll = $('loginLoader'); ll.innerHTML = logoLoader('Preparing statement'); ll.hidden = false;
      setTimeout(() => { ll.hidden = true; toast('Statement sent to ' + (($('pfEmail') || {}).textContent || 'your email')); }, 2400);
    });
  });

  // open / close
  const open = () => { st.tab = 'all'; st.in = st.out = false; st.range = 'all'; st.cat = 'all'; page.querySelectorAll('.tx-tabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === 'all')); render(); closeSheet(); $('txScroll').scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { closeSheet(); page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  $('txBack').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && page.classList.contains('open')) { if (!layer.hidden) closeSheet(); else close(); } });
  render();
})();

/* ---------- Self Service page (My Account > Self Service) ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('ssPage'), row = $('maSelfRow'); if (!page || !row) return;
  const show = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); };
  let t;
  const pick = e => {
    const r = e.target.closest('.ma-row'); if (!r) return;
    if (r.dataset.n === 'Account Statement') { window.openAccountStatement(); return; }
    if (r.dataset.n === 'Change MPIN' && window.openChangeMpin) { window.openChangeMpin(); return; }
    if (r.dataset.n === 'Manage Devices' && window.openManageDevices) { window.openManageDevices(); return; }
    const el = $('ssToast'); el.textContent = r.dataset.n + ': coming soon'; el.classList.add('show'); clearTimeout(t); t = setTimeout(() => el.classList.remove('show'), 1800);
  };
  row.addEventListener('click', e => { e.stopImmediatePropagation(); page.querySelector('.tx-scroll').scrollTop = 0; show(true); }, true);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') show(true); });
  page.addEventListener('click', pick);
  page.addEventListener('keydown', e => { if (e.key === 'Enter') pick(e); });
  $('ssBack').addEventListener('click', () => show(false));
})();

/* ---- Admin PDF settings (edited from the dot page: My Account > small dot) ---- */
window.nxPdf = (function () {
  const KEY = 'nxAdminPdf_v1';
  const DEF = { brand: '', sub: 'Account Statement (sample, not a real record)', head: '#262626', brandCol: '#f5b800', table: '#fce091',
    wmOn: true, wmText: 'SAMPLE - DEMO ONLY', wmSize: 46, wmOp: 26, wmAngle: 45, ftOn: true, ftText: 'SAMPLE - DEMO ONLY', pgOn: true };
  let cur = Object.assign({}, DEF);
  try { Object.assign(cur, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} };
  return {
    DEF, get: () => cur,
    set(k, v) { cur[k] = v; save(); },
    setMany(o) { Object.assign(cur, o); save(); },
    reset() { cur = Object.assign({}, DEF); try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})();

/* ---------- Account Statement page ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('asPage'); if (!page) return;
  const from = $('asFrom'), to = $('asTo'), go = $('asGo'), chips = page.querySelectorAll('.as-chips button');
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const show = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); };
  let t; const toast = m => { const el = $('asToast'); el.textContent = m; el.classList.add('show'); clearTimeout(t); t = setTimeout(() => el.classList.remove('show'), 2200); };
  function sync() {
    [from, to].forEach(i => { const el = $(i.id + 'V'); el.textContent = i.value ? long(i.value) : 'Select date'; el.classList.toggle('set', !!i.value); });
    to.min = from.value;
    go.disabled = !(from.value && to.value && from.value <= to.value && to.value <= iso(new Date()));
  }
  const mark = b => chips.forEach(c => c.classList.toggle('on', c === b));
  [from, to].forEach(i => {
    i.addEventListener('click', () => { try { i.showPicker(); } catch (e) {} });
    i.addEventListener('change', () => { mark(null); sync(); if (from.value && to.value && from.value > to.value) toast('End date must be after start date'); });
  });
  // Financial year runs 1 July to 30 June
  chips.forEach(b => b.addEventListener('click', () => {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), fy = m >= 6 ? y : y - 1;
    const back = n => new Date(y, m - n, Math.min(d, new Date(y, m - n + 1, 0).getDate()));
    const r = { '3m': [back(3), now], '1m': [back(1), now], '1w': [new Date(y, m, d - 7), now], ytd: [new Date(y, 0, 1), now], fytd: [new Date(fy, 6, 1), now], lfy: [new Date(fy - 1, 6, 1), new Date(fy, 5, 30)] }[b.dataset.r];
    from.value = iso(r[0]); to.value = iso(r[1]); mark(b); sync();
  }));
  const es = $('esLayer'), closeEs = () => { es.hidden = true; };
  go.addEventListener('click', () => { es.hidden = false; });
  es.addEventListener('click', e => { if (e.target === es) closeEs(); });
  const long = s => { const p = s.split('-'); return p[2] + ' ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][p[1] - 1] + ' ' + p[0]; };
  // small one-page PDF built in the browser from the sample transactions
  function makePdf() {
    const cfg = window.nxPdf.get(), F = from.value || '2000-01-01', T = to.value || iso(new Date());
    const okHex = (h, d) => /^#[0-9a-f]{6}$/i.test(h) ? h : d;
    const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(' '); };
    const lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    const headC = okHex(cfg.head, '#262626'), brandC = okHex(cfg.brandCol, '#f5b800'), tableC = okHex(cfg.table, '#fce091');
    const onHead = lum(headC) < 0.6 ? '1 1 1' : '0.11 0.11 0.13', onTable = lum(tableC) < 0.6 ? '1 1 1' : '0.11 0.11 0.13';
    const list = (window.nxTx || []).filter(t => t.dt.slice(0, 10) >= F && t.dt.slice(0, 10) <= T);
    const clean = v => String(v).replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&');
    const txt = (x, y, size, v, bold, col) => (col || '0.11 0.11 0.13') + ' rg BT /F' + (bold ? 2 : 1) + ' ' + size + ' Tf ' + x + ' ' + y + ' Td (' + clean(v) + ') Tj ET\n';
    const box = (x, y, w, h, col) => col + ' rg ' + x + ' ' + y + ' ' + w + ' ' + h + ' re f\n';
    const sum = d => 'Rs. ' + list.filter(t => t.dir === d).reduce((a, t) => a + t.amt, 0).toFixed(2);
    const name = (($('pfName') || {}).textContent || 'Demo User').trim();
    const COLS = [[40, 'Date'], [112, 'Description'], [330, 'Transaction ID'], [435, 'Received'], [500, 'Sent']];
    const per = 20, pages = Math.max(1, Math.ceil(list.length / per));
    const streams = [];
    for (let p = 0; p < pages; p++) {
      let c = '';
      const wmT = String(cfg.wmText || '').replace(/[^\x20-\x7e]/g, '?').trim();
      if (cfg.wmOn && wmT) {
        const cv = makePdf._cv || (makePdf._cv = document.createElement('canvas').getContext('2d'));
        cv.font = 'bold 100px Helvetica, Arial, sans-serif';
        const em = cv.measureText(wmT).width / 100;
        let size = Math.max(10, Math.min(120, +cfg.wmSize || 46)); if (em * size > 640) size = 640 / em;
        const w = em * size, h = size * 0.36, a = (+cfg.wmAngle || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
        const ox = 297.5 - (w / 2 * co - h * si), oy = 421 - (w / 2 * si + h * co);
        const g = (1 - Math.max(0, Math.min(100, +cfg.wmOp || 0)) / 100 * 0.35).toFixed(3);
        c += 'q ' + g + ' ' + g + ' ' + g + ' rg BT /F2 ' + size.toFixed(1) + ' Tf ' + co.toFixed(4) + ' ' + si.toFixed(4) + ' ' + (-si).toFixed(4) + ' ' + co.toFixed(4) + ' ' + ox.toFixed(1) + ' ' + oy.toFixed(1) + ' Tm (' + clean(wmT) + ') Tj ET Q\n';
      }
      c += box(0, 762, 595, 80, rgb(headC)) + txt(40, 800, 22, cfg.brand || nxName(), true, rgb(brandC)) + txt(40, 778, 11, cfg.sub || ' ', false, onHead);
      c += txt(40, 732, 11, 'Account holder: ' + name) + txt(40, 714, 11, 'Mobile: 03XX-XXXXXXX') + txt(330, 732, 11, 'From: ' + long(F)) + txt(330, 714, 11, 'To: ' + long(T));
      [['Total received', sum('in')], ['Total sent', sum('out')], ['Transactions', list.length]].forEach((k, i) => { const x = 40 + i * 175; c += box(x, 644, 165, 48, '0.95 0.95 0.96') + txt(x + 10, 674, 9, k[0]) + txt(x + 10, 654, 14, k[1], true); });
      c += box(32, 604, 531, 24, rgb(tableC)) + COLS.map(k => txt(k[0], 612, 9, k[1], true, onTable)).join('');
      list.slice(p * per, (p + 1) * per).forEach((t, i) => {
        const y = 586 - i * 26, sub = t.sub.length > 34 ? t.sub.slice(0, 12) + '...' + t.sub.slice(-8) : t.sub;
        [t.dt.slice(0, 10), sub, t.id, t.dir === 'in' ? t.amt.toFixed(2) : '-', t.dir === 'out' ? t.amt.toFixed(2) : '-'].forEach((v, n) => { c += txt(COLS[n][0], y, 9, v); });
        c += box(32, y - 10, 531, 0.6, '0.85 0.85 0.87');
      });
      if (!list.length) c += txt(40, 586, 10, 'No transactions in this period.');
      if (cfg.ftOn && cfg.ftText) c += txt(40, 34, 9, cfg.ftText);
      if (cfg.pgOn) c += txt(500, 34, 9, 'Page ' + (p + 1) + ' of ' + pages);
      streams.push(c);
    }
    const font = n => '<</Type/Font/Subtype/Type1/BaseFont/' + n + '>>';
    const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[' + streams.map((s, i) => (5 + i * 2) + ' 0 R').join(' ') + ']/Count ' + pages + '>>', font('Helvetica'), font('Helvetica-Bold')];
    streams.forEach((s, i) => objs.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ' + (6 + i * 2) + ' 0 R>>', '<</Length ' + s.length + '>>\nstream\n' + s + '\nendstream'));
    let pdf = '%PDF-1.4\n'; const off = [];
    objs.forEach((o, i) => { off.push(pdf.length); pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const x = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<</Size ' + (objs.length + 1) + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF';
    return new Blob([pdf], { type: 'application/pdf' });
  }
  window.nxMakePdf = makePdf;
  const download = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(makePdf()); a.download = 'sample-statement-' + from.value + '-to-' + to.value + '.pdf';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Statement downloaded');
  };
  $('esDown').addEventListener('click', () => { closeEs(); download(); });
  const emv = $('emView'), closeView = () => { emv.hidden = true; };
  $('okView').addEventListener('click', () => { $('okLayer').hidden = true; $('emTo').textContent = $('okMail').textContent; $('emBrand').textContent = window.nxPdf.get().brand || nxName(); $('emPeriod').textContent = long(from.value) + ' to ' + long(to.value); emv.hidden = false; });
  $('emDown').addEventListener('click', download);
  $('emViewBack').addEventListener('click', closeView);
  $('asHome').addEventListener('click', closeView);
  // confirm e-mail dialog
  const ec = $('emLayerC'), box = $('ecMail'), chg = $('ecChange');
  const valid = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const closeEc = () => { ec.hidden = true; };
  let mail = '';
  $('esMail').addEventListener('click', () => {
    closeEs();
    const saved = (($('pfEmail') || {}).textContent || '').trim();
    mail = mail || (valid(saved) ? saved : 'demo.user@example.com');
    box.textContent = mail; ec.hidden = false;
  });
  const save = () => {
    const v = inp.value.trim();
    if (!valid(v)) { toast('Enter a valid email address'); return false; }
    mail = box.textContent = v; editing(false); return true;
  };
  // Change Email ID opens the same Edit Email page as the profile, then returns here
  const emEd = $('pfEmPage'), home = emEd.parentNode, after = emEd.nextSibling;
  let borrowed = false;
  chg.addEventListener('click', () => {
    closeEc(); borrowed = true; page.appendChild(emEd); emEd.style.zIndex = 8;
    void emEd.offsetWidth; window.openEmailEdit();
  });
  new MutationObserver(() => {
    if (!borrowed || emEd.classList.contains('open')) return;
    borrowed = false; if (page.classList.contains('open')) ec.hidden = false;
    setTimeout(() => { if (!borrowed) { home.insertBefore(emEd, after); emEd.style.zIndex = ''; } }, 360);
  }).observe(emEd, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { mail = box.textContent = $('pfEmail').textContent.trim(); }).observe($('pfEmail'), { childList: true, characterData: true, subtree: true });
  $('ecSend').addEventListener('click', () => { closeEc();
    const ll = $('loginLoader'); ll.innerHTML = logoLoader('Sending statement'); ll.hidden = false;
    setTimeout(() => { ll.hidden = true; if (!page.classList.contains('open')) return; $('okMail').textContent = mail; $('okLayer').hidden = false; }, 2400);
  });
  const closeOk = () => { $('okLayer').hidden = true; };
  $('okDone').addEventListener('click', closeOk);
  $('asBack').addEventListener('click', closeOk); $('asHome').addEventListener('click', closeOk);
  ec.addEventListener('click', e => { if (e.target === ec) closeEc(); });
  $('asBack').addEventListener('click', closeEc); $('asHome').addEventListener('click', closeEc);
  $('asBack').addEventListener('click', closeEs); $('asHome').addEventListener('click', closeEs);
  // calendar dialog for Start date / End date
  const MN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const layer = $('calLayer'), grid = $('calGrid');
  document.querySelector('.app').appendChild(layer); // lives at app level so other pages (Transaction History) can use it too
  let field, sel, view, years = false, ext = null;
  const parse = s => { const p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); };
  const limits = () => ext ? [ext.lo, ext.hi] : [field === to && from.value ? from.value : '2000-01-01', iso(new Date())];
  function draw() {
    const [lo, hi] = limits(), y = view.getFullYear(), m = view.getMonth();
    $('calYear').textContent = sel.getFullYear();
    $('calBig').textContent = DN[sel.getDay()] + ', ' + MN[sel.getMonth()].slice(0, 3) + ' ' + sel.getDate();
    $('calMonth').textContent = MN[m] + ' ' + y;
    $('calPrev').disabled = years || iso(new Date(y, m, 0)) < lo;
    $('calNext').disabled = years || iso(new Date(y, m + 1, 1)) > hi;
    grid.classList.toggle('years', years);
    let out = '';
    if (years) {
      for (let v = +hi.slice(0, 4); v >= +lo.slice(0, 4); v--) out += '<button type="button" data-y="' + v + '"' + (v === y ? ' class="on"' : '') + '>' + v + '</button>';
    } else {
      out = 'SMTWTFS'.split('').map(c => '<i>' + c + '</i>').join('') + '<span></span>'.repeat(new Date(y, m, 1).getDay());
      for (let d = 1, n = new Date(y, m + 1, 0).getDate(); d <= n; d++) {
        const v = iso(new Date(y, m, d));
        out += '<button type="button" data-d="' + v + '"' + (v === iso(sel) ? ' class="on"' : '') + (v < lo || v > hi ? ' disabled' : '') + '>' + d + '</button>';
      }
    }
    grid.innerHTML = out;
  }
  const clamp = d => { const [lo, hi] = limits(); return iso(d) < lo ? parse(lo) : iso(d) > hi ? parse(hi) : d; };
  const hideCal = () => { layer.hidden = true; ext = null; };
  // Used by Transaction History: window.nxPickDate({ value, lo, hi, cb })
  window.nxPickDate = o => { ext = o; field = null; sel = clamp(o.value ? parse(o.value) : new Date()); view = new Date(sel.getFullYear(), sel.getMonth(), 1); years = false; layer.hidden = false; draw(); };
  page.querySelectorAll('[data-cal]').forEach(box => {
    const openCal = e => { e.preventDefault(); ext = null; field = $(box.dataset.cal); sel = clamp(field.value ? parse(field.value) : new Date()); view = new Date(sel.getFullYear(), sel.getMonth(), 1); years = false; layer.hidden = false; draw(); };
    box.addEventListener('click', openCal);
    box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') openCal(e); });
  });
  grid.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.y) { sel = clamp(new Date(+b.dataset.y, sel.getMonth(), Math.min(sel.getDate(), new Date(+b.dataset.y, sel.getMonth() + 1, 0).getDate()))); view = new Date(sel.getFullYear(), sel.getMonth(), 1); years = false; }
    else sel = parse(b.dataset.d);
    draw();
  });
  $('calPrev').addEventListener('click', () => { view.setMonth(view.getMonth() - 1); draw(); });
  $('calNext').addEventListener('click', () => { view.setMonth(view.getMonth() + 1); draw(); });
  $('calYear').addEventListener('click', () => { years = !years; draw(); });
  $('calCancel').addEventListener('click', hideCal);
  layer.addEventListener('click', e => { if (e.target === layer) hideCal(); });
  $('calOk').addEventListener('click', () => {
    if (ext) { const cb = ext.cb, v = iso(sel); hideCal(); cb(v); return; }
    field.value = iso(sel); hideCal(); mark(null);
    if (from.value && to.value && from.value > to.value) to.value = '';
    sync();
  });
  $('asBack').addEventListener('click', hideCal); $('asHome').addEventListener('click', hideCal);
  $('asBack').addEventListener('click', () => show(false));
  $('asHome').addEventListener('click', () => { show(false); $('ssBack').click(); const x = document.querySelector('#myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  window.openAccountStatement = () => { from.value = to.value = ''; from.max = to.max = iso(new Date()); mark(null); sync(); show(true); };
})();


/* ---- Test Balance page: change / empty / increase the balance to see how it looks ---- */
(function () {
  const page = document.getElementById('tbPage'), dot = document.getElementById('maTestDot');
  if (!page || !dot) return;
  const $ = id => document.getElementById(id);
  const fmt = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const show = () => {
    const v = window.getTestBalance();
    $('tbNow').textContent = fmt(v);
    $('tbLow').hidden = !(v <= window.getLowLimit());
  };
  const apply = v => { if (isNaN(v)) return; window.setTestBalance(v); show(); };
  const open = () => { show(); $('tbInput').value = ''; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); $('tbInput').blur(); };
  // hidden: needs 10 quick taps in a row (each within 0.7s of the last) - slow / spaced taps never open it
  let taps = 0, lastTap = 0;
  dot.addEventListener('click', () => {
    const n = Date.now(); taps = (n - lastTap < 700) ? taps + 1 : 1; lastTap = n;
    if (taps >= 10) { taps = 0; open(); }
  });
  $('tbBack').addEventListener('click', close);
  $('tbSet').addEventListener('click', () => { const t = $('tbInput').value.replace(/,/g, '').trim(); if (t !== '') { apply(parseFloat(t)); $('tbInput').value = ''; } });
  $('tbInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('tbSet').click(); });
  $('tbInput').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^0-9.,]/g, ''); });
  page.querySelectorAll('.tb-chip').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.set !== undefined) apply(parseFloat(b.dataset.set));
    else apply(window.getTestBalance() + parseFloat(b.dataset.add));
  }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && page.classList.contains('open')) close(); });
})();


/* ---- Admin panel: collapsible sections + PDF settings ---- */
(function () {
  const page = document.getElementById('tbPage'); if (!page) return;
  const $ = id => document.getElementById(id), P = window.nxPdf;
  page.querySelectorAll('.tb-sh').forEach(h => h.addEventListener('click', () => h.parentNode.classList.toggle('open')));
  const text = { pfBrand: 'brand', pfSub: 'sub', pfWmText: 'wmText', pfFtText: 'ftText' };
  const color = { pfHead: 'head', pfBrandCol: 'brandCol', pfTable: 'table' };
  const sw = { pfWmOn: 'wmOn', pfFtOn: 'ftOn', pfPgOn: 'pgOn' };
  const rng = { pfWmSize: ['wmSize', ''], pfWmOp: ['wmOp', '%'], pfWmAngle: ['wmAngle', '\u00b0'] };
  const PRESETS = [['#262626', '#f5b800', '#fce091'], ['#7a1020', '#ffd166', '#f8d3d8'], ['#0f5132', '#ffd54a', '#cdeedd'], ['#12356b', '#ffd54a', '#cfe0fb'], ['#4a1d7a', '#ffd54a', '#e3d3f6']];
  function fill() {
    const c = P.get();
    Object.keys(text).forEach(i => { $(i).value = c[text[i]]; });
    Object.keys(color).forEach(i => { $(i).value = c[color[i]]; $(i + 'V').textContent = c[color[i]]; });
    Object.keys(sw).forEach(i => $(i).setAttribute('aria-checked', String(!!c[sw[i]])));
    Object.keys(rng).forEach(i => { $(i).value = c[rng[i][0]]; $(i + 'V').textContent = c[rng[i][0]] + rng[i][1]; });
  }
  Object.keys(text).forEach(i => $(i).addEventListener('input', e => P.set(text[i], e.target.value)));
  Object.keys(color).forEach(i => $(i).addEventListener('input', e => { P.set(color[i], e.target.value); $(i + 'V').textContent = e.target.value; }));
  Object.keys(sw).forEach(i => $(i).addEventListener('click', () => { const on = $(i).getAttribute('aria-checked') !== 'true'; $(i).setAttribute('aria-checked', String(on)); P.set(sw[i], on); }));
  Object.keys(rng).forEach(i => $(i).addEventListener('input', e => { P.set(rng[i][0], +e.target.value); $(i + 'V').textContent = e.target.value + rng[i][1]; }));
  $('pfPre').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const t = PRESETS[+b.dataset.p]; P.setMany({ head: t[0], brandCol: t[1], table: t[2] }); fill(); }));
  $('pfReset').addEventListener('click', () => { P.reset(); fill(); });
  $('pfPreview').addEventListener('click', () => { if (!window.nxMakePdf) return; window.open(URL.createObjectURL(window.nxMakePdf()), '_blank'); });
  $('maTestDot').addEventListener('click', fill);
  fill();
})();


/* ---- Splash screen: shows on app open, editable from the Admin Panel ---- */
window.nxSplash = (function () {
  const KEY = 'nxSplash_v1', IMG = 'nxSplashImg', el = document.getElementById('splash');
  const DEF = { on: true, sec: 2.5 };
  let cfg = Object.assign({}, DEF), timer;
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  const getImg = () => { try { return localStorage.getItem(IMG) || ''; } catch (e) { return ''; } };
  function play(force) {
    if (!el) return;
    clearTimeout(timer);
    if (!cfg.on && !force) { el.style.display = 'none'; return; }
    const im = getImg(); el.style.backgroundImage = im ? 'url("' + im + '")' : ''; el.classList.toggle('custom', !!im);
    el.style.display = ''; el.classList.remove('hide');
    timer = setTimeout(() => { el.classList.add('hide'); timer = setTimeout(() => { el.style.display = 'none'; }, 500); }, Math.max(0.5, +cfg.sec || 2.5) * 1000);
  }
  play();
  return {
    get: () => cfg, getImg, play,
    set(k, v) { cfg[k] = v; save(); },
    setImg(d) { try { if (d) localStorage.setItem(IMG, d); else localStorage.removeItem(IMG); return true; } catch (e) { return false; } }
  };
})();

/* ---- Admin panel: splash section (upload + crop) ---- */
(function () {
  const page = document.getElementById('tbPage'); if (!page) return;
  const $ = id => document.getElementById(id), S = window.nxSplash;
  let tt; const toast = m => { const e = $('tbToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); };
  const thumb = () => { const im = S.getImg(), t = $('spThumb'); t.style.backgroundImage = im ? 'url("' + im + '")' : ''; t.classList.toggle('custom', !!im); };
  function fill() {
    const c = S.get();
    $('spOn').setAttribute('aria-checked', String(!!c.on));
    $('spSec').value = c.sec; $('spSecV').textContent = c.sec + ' s';
    thumb();
  }
  $('spOn').addEventListener('click', () => { const on = $('spOn').getAttribute('aria-checked') !== 'true'; $('spOn').setAttribute('aria-checked', String(on)); S.set('on', on); });
  $('spSec').addEventListener('input', e => { S.set('sec', +e.target.value); $('spSecV').textContent = e.target.value + ' s'; });
  $('spPreview').addEventListener('click', () => S.play(true));
  $('spDefault').addEventListener('click', () => { S.setImg(''); thumb(); toast('Default splash image restored'); });
  $('maTestDot').addEventListener('click', fill);
  fill();

  // ----- cropper: the frame has the same shape as the app screen -----
  const box = $('spBox'), img = $('spImg'), zoom = $('spZoom'), crop = $('spCrop'), bg = $('spBg');
  let W, H, iw, ih, s, tx, ty, smin, smax;
  const ptr = new Map(); let pinch0 = 0, s0 = 1;
  const clamp = () => {
    const mx = (W + iw * s) / 2 - 40, my = (H + ih * s) / 2 - 40;
    tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty));
  };
  const draw = () => { clamp(); img.style.transform = 'translate(-50%,-50%) translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')'; };
  const setS = v => { s = Math.max(smin, Math.min(smax, v)); zoom.value = Math.round(1000 * Math.log(s / smin) / Math.log(smax / smin)); draw(); };
  function openCrop(url) {
    img.onload = () => {
      crop.hidden = false;
      W = box.clientWidth; H = box.clientHeight; iw = img.naturalWidth; ih = img.naturalHeight;
      const contain = Math.min(W / iw, H / ih), cover = Math.max(W / iw, H / ih);
      smin = contain * 0.5; smax = cover * 4; tx = ty = 0;
      img.style.width = iw + 'px'; img.style.height = ih + 'px';
      setS(cover);
    };
    bg.value = '#ffffff'; $('spBgV').textContent = '#FFFFFF'; box.style.background = '#ffffff';
    img.src = url;
  }
  $('spUpload').addEventListener('click', () => $('spFile').click());
  $('spFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => openCrop(r.result); r.readAsDataURL(f); e.target.value = '';
  });
  zoom.addEventListener('input', () => setS(smin * Math.pow(smax / smin, zoom.value / 1000)));
  bg.addEventListener('input', () => { box.style.background = bg.value; $('spBgV').textContent = bg.value.toUpperCase(); });
  box.addEventListener('wheel', e => { e.preventDefault(); setS(s * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); s0 = s; } });
  box.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return;
    if (ptr.size === 1) { tx += e.clientX - p.x; ty += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; draw(); }
    else { p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptr.values()]; if (pinch0) setS(s0 * Math.hypot(a.x - b.x, a.y - b.y) / pinch0); }
  });
  ['pointerup', 'pointercancel'].forEach(t => box.addEventListener(t, e => { ptr.delete(e.pointerId); pinch0 = 0; }));
  $('spCancel').addEventListener('click', () => { crop.hidden = true; });
  $('spApply').addEventListener('click', () => {
    const OW = 780, OH = Math.round(OW * H / W), k = OW / W, cv = document.createElement('canvas');
    cv.width = OW; cv.height = OH; const x = cv.getContext('2d');
    x.fillStyle = bg.value; x.fillRect(0, 0, OW, OH);
    x.imageSmoothingQuality = 'high';
    x.translate(OW / 2 + tx * k, OH / 2 + ty * k); x.scale(s * k, s * k); x.drawImage(img, -iw / 2, -ih / 2);
    if (!S.setImg(cv.toDataURL('image/jpeg', 0.92))) { toast('Image too big - try a smaller photo'); return; }
    crop.hidden = true; thumb(); toast('Splash image updated');
  });
})();


/* ---- Money Transfer > Nexora: "Via Nexora Wallet" page ---- */
(function () {
  const page = document.getElementById('mtfPage'), tile = document.querySelector('#mtLayer .mt-item[data-k="nexora"]');
  if (!page || !tile) return;
  const $ = id => document.getElementById(id), LIMIT = 100000;
  let tt; const toast = m => { const e = $('mtfToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); };
  const fmt = v => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const amount = () => parseFloat($('mtfAmt').value) || 0;
  function check() {
    const a = amount(), rc = $('mtfRcp').value.trim(), bal = window.getTestBalance ? window.getTestBalance() : Infinity;
    $('mtfOk').hidden = !rc; $('mtfBook').hidden = !!rc;
    $('mtfCnt').textContent = $('mtfCmt').value.length + '/24';
    $('mtfSendT').textContent = 'Send Rs.' + (a > 0 ? ' ' + fmt(a) : '');
    let err = '';
    if (a > LIMIT) err = 'Amount exceeds your remaining debit limit';
    else if (a > bal) err = 'Insufficient balance';
    $('mtfErr').hidden = !err; $('mtfErr').textContent = err; $('mtfLim').hidden = !!err;
    $('mtfSend').disabled = !(rc && a > 0 && !err);
  }
  function tab(rec) {
    $('mtfTabRec').classList.toggle('on', rec); $('mtfTabFav').classList.toggle('on', !rec);
    $('mtfRec').hidden = !rec; $('mtfFav').hidden = rec;
  }
  function open() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // closes the Money Transfer popup
    $('mtfRcp').value = ''; $('mtfRcp').dataset.num = ''; $('mtfRcp').dataset.nm = ''; $('mtfAmt').value = ''; $('mtfCmt').value = '';
    tab(false); check(); $('mtfScroll').scrollTop = 0; closeCp(); $('rvLoy').hidden = true;
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
  }
  const close = () => { $('rvPage') && $('rvPage').classList.remove('open'); page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); document.activeElement && document.activeElement.blur(); document.dispatchEvent(new Event('nxmtfclose')); };
  tile.addEventListener('click', open);
  $('mtfBack').addEventListener('click', close); $('mtfHome').addEventListener('click', close);
  $('mtfTabFav').addEventListener('click', () => tab(false)); $('mtfTabRec').addEventListener('click', () => tab(true));
  $('mtfRec').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { $('mtfRcp').value = b.dataset.n; $('mtfRcp').dataset.nm = b.dataset.n; $('mtfRcp').dataset.num = b.dataset.p || ''; check(); toast('Recipient selected'); }));
  /* ---- Contact picker (All / Nexora Users / Non-Nexora Users) ---- */
  const LOGO = NX_BRAND.logo(), LOGO_OFF = NX_BRAND.logo(), CKEY = 'nxContacts';
  const DEMO = [['','+92 322 67','032267'],['','+923034476505','03034476505'],['','0319 7917436','03197917436'],['','0319 7917436','03197917436'],['10','10','03475019397'],['11','11','03192197378'],['12','12','03145676421'],['14','14','03455830531'],['15','15','03315347148'],['4','4','03423884619'],['5','5','03225066011'],['8','8','03264109488'],['Abdul Rehman','Abdul Rehman','03224051729']].map(a => ({ name: a[1], num: a[2] }));
  const REG = ['03034476505','03145676421','03455830531','03315347148','03423884619','03225066011','03264109488','03224051729'];
  /* DEMO: account names Nexora would return for a registered number (edit freely) */
  const ACCT = { '03034476505': 'MUHAMMAD ALI', '03224051729': 'ABDUL REHMAN', '03256362348': 'SADIA DILAWAR', '03246135807': 'MUHAMMAD MUZAMMIL HASSAN' };
  const isPhone = s => /^[+\d\s()-]+$/.test(s) && s.replace(/\D/g, '').length >= 7;
  const norm = s => { let d = String(s || '').replace(/[^\d+]/g, ''); if (d.startsWith('+92')) d = '0' + d.slice(3); else if (d.startsWith('0092')) d = '0' + d.slice(4); else if (/^3\d{9}$/.test(d)) d = '0' + d; return d.replace(/\D/g, ''); };
  /* DEMO detection: a Nexora design would ask the Nexora server. Here: known list + stable pseudo-rule for new numbers. */
  const isMember = n => /^03\d{9}$/.test(n) && (REG.includes(n) || (!DEMO.some(d => d.num === n) && [...n].reduce((s, x) => s + +x, 0) % 3 === 0));
  const PAL = [['#dfe4f5','#4a5bd0'],['#f2f0c0','#a89a00'],['#cfe6f5','#1a7fb5'],['#fbd3de','#e6195a'],['#f7d4d0','#d6452f'],['#cdeee4','#139b76'],['#dbe3f7','#2c6bd1'],['#e6dff5','#7b4fc9']];
  let contacts = [], filter = 'all';
  try { contacts = JSON.parse(localStorage.getItem(CKEY) || '[]'); } catch (e) {}
  if (!contacts.length) contacts = DEMO.slice();
  const esc = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function matcher(q) {   // phone-like query ignores spaces / dashes inside the number
    q = q.trim(); if (!q) return null;
    const ph = /^[+\d\s()-]+$/.test(q), src = ph ? q.replace(/[\s()-]/g, '').split('').map(reEsc).join('[\\s()-]*') : reEsc(q);
    try { return new RegExp(src, 'i'); } catch (x) { return null; }
  }
  const hl = (t, re) => { const m = re && re.exec(t); return m && m[0] ? esc(t.slice(0, m.index)) + '<mark>' + esc(m[0]) + '</mark>' + esc(t.slice(m.index + m[0].length)) : esc(t); };
  function render() {
    const re = matcher($('cpSearch').value);
    let rows = contacts.filter(c => { const jc = isMember(norm(c.num)); return !(filter === 'jc' && !jc) && !(filter === 'non' && jc); });
    if (re) {
      rows = rows.map((c, k) => { const a = re.exec(c.name), b = re.exec(norm(c.num) || c.num); return a || b ? { c, k, r: Math.min(a ? a.index : 1e9, b ? b.index : 1e9) } : null; }).filter(Boolean)
        .sort((x, y) => x.r - y.r || x.k - y.k).map(x => x.c);
    }
    $('cpList').innerHTML = rows.length ? rows.map(c => {
      const n = norm(c.num), jc = isMember(n), ch = (c.name.replace(/[^A-Za-z0-9+]/g, '')[0] || '#').toUpperCase(), p = PAL[(parseInt(n.slice(-2), 10) || ch.charCodeAt(0)) % PAL.length];
      return '<button type="button" class="cp-row" data-i="' + contacts.indexOf(c) + '"><span class="cp-av" style="background:' + p[0] + ';color:' + p[1] + '">' + esc(ch) + '</span><span class="cp-tx"><b>' + hl(c.name, re) + '</b><em>' + hl(n || c.num, re) + '</em></span><img class="cp-logo' + (jc ? '' : ' off') + '" src="' + (jc ? LOGO : LOGO_OFF) + '" alt="' + (jc ? nxName() + ' user' : 'Not on ' + nxName()) + '"></button>';
    }).join('') : '<div class="cp-none">No contacts found</div>';
  }
  function openCp() { $('cpSearch').value = ''; filter = 'all'; document.querySelectorAll('#cpSheet .cp-tabs button').forEach(b => b.classList.toggle('on', b.dataset.f === 'all')); render(); $('cpBack').hidden = false; $('cpSheet').classList.add('open'); $('cpSheet').setAttribute('aria-hidden', 'false'); $('cpList').scrollTop = 0; }
  function closeCp() { $('cpBack').hidden = true; $('cpSheet').classList.remove('open'); $('cpSheet').setAttribute('aria-hidden', 'true'); }
  $('cpBack').addEventListener('click', closeCp);
  /* drag the top bar down with finger / mouse to close the sheet */
  (function () {
    const sh = $('cpSheet'), g = $('cpGrip'), bk = $('cpBack'); let y0 = 0, dy = 0, t0 = 0, on = false;
    g.addEventListener('pointerdown', e => { on = true; y0 = e.clientY; dy = 0; t0 = Date.now(); sh.classList.add('drag'); g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => { if (!on) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = 'translateY(' + dy + 'px)'; bk.style.opacity = Math.max(0, 1 - dy / sh.offsetHeight); });
    const end = () => {
      if (!on) return; on = false; sh.classList.remove('drag');
      const fast = dy / Math.max(1, Date.now() - t0) > 0.5;
      sh.style.transform = ''; bk.style.opacity = '';
      if (dy < 5 || dy > sh.offsetHeight * 0.25 || (fast && dy > 30)) closeCp();
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  })();
  $('cpSearch').addEventListener('input', render);
  document.querySelectorAll('#cpSheet .cp-tabs button').forEach(b => b.addEventListener('click', () => { filter = b.dataset.f; document.querySelectorAll('#cpSheet .cp-tabs button').forEach(x => x.classList.toggle('on', x === b)); render(); }));
  const setRcp = (nm, num) => { const r = $('mtfRcp'); nm = (nm || '').toUpperCase(); r.dataset.nm = nm; r.dataset.num = num || ''; r.value = nm || num || ''; };
  $('cpList').addEventListener('click', e => { const r = e.target.closest('.cp-row'); if (!r) return; const c = contacts[+r.dataset.i], n = norm(c.num); setRcp(isPhone(c.name) ? (isMember(n) && ACCT[n]) || '' : c.name, n); closeCp(); check(); toast('Recipient selected'); });
  $('cpRefresh').addEventListener('click', async e => {
    const btn = e.currentTarget; btn.classList.add('spin');
    try {
      if (navigator.contacts && navigator.contacts.select) {   // real phone contacts (Android Chrome, https)
        const res = await navigator.contacts.select(['name', 'tel'], { multiple: true }), list = [];
        res.forEach(r => (r.tel || []).forEach(t => list.push({ name: (r.name && r.name[0]) || t, num: t })));
        if (list.length) { contacts = list; try { localStorage.setItem(CKEY, JSON.stringify(list)); } catch (x) {} toast(list.length + ' contacts loaded'); }
      } else toast('Phone contacts need Chrome on Android (https)');
    } catch (x) {}
    btn.classList.remove('spin'); render();
  });
  const rcpBox = document.querySelector('#mtfPage .mtf-rcp');
  /* 1 tap = contact list (after a short wait); 5 quick taps = type name + number by hand */
  let taps = 0, tapT;
  const mr = $('mrLayer');
  const openMr = () => { $('mrName').value = ''; $('mrNum').value = ''; $('mrErr').hidden = true; mr.hidden = false; setTimeout(() => $('mrName').focus(), 80); };
  rcpBox.addEventListener('click', () => {
    taps++; clearTimeout(tapT);
    if (taps >= 5) { taps = 0; openMr(); return; }
    tapT = setTimeout(() => { taps = 0; openCp(); }, 330);
  });
  rcpBox.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCp(); } });
  $('mrNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); $('mrErr').hidden = true; });
  $('mrCancel').addEventListener('click', () => { mr.hidden = true; });
  mr.addEventListener('click', e => { if (e.target === mr) mr.hidden = true; });
  $('mrOk').addEventListener('click', () => {
    const n = norm($('mrNum').value);
    if (!/^03\d{9}$/.test(n)) { $('mrErr').hidden = false; return; }
    const nm = $('mrName').value.trim().replace(/\s+/g, ' ') || (isMember(n) && ACCT[n]) || '';
    mr.hidden = true; setRcp(nm, n); check(); toast('Recipient selected');
  });
  $('mtfAmt').addEventListener('input', e => { let v = e.target.value.replace(/[^0-9.]/g, ''); const d = v.indexOf('.'); if (d > -1) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, '').slice(0, 2); e.target.value = v; check(); });
  ['mtfRcp', 'mtfCmt'].forEach(i => $(i).addEventListener('input', check));
  $('mtfPlus').addEventListener('click', () => toast('Favorites are not available in this demo'));
  $('mtfGift').addEventListener('click', () => toast('Gift option is not available in this demo'));
  /* ---- Send -> Review & Confirm -> Confirm ---- */
  const rv = $('rvPage'); let rvTt; const rvToast = m => { const e = $('rvToast'); e.textContent = m; e.classList.add('show'); clearTimeout(rvTt); rvTt = setTimeout(() => e.classList.remove('show'), 2000); };
  const money = (v, d) => 'Rs. ' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: 2 });
  const openRv = () => {
    const a = amount(), who = $('mtfRcp').value.trim(), nm = $('mtfRcp').dataset.nm || '', num = $('mtfRcp').dataset.num || (isPhone(who) ? who.replace(/\D/g, '') : '');
    const fee = window.nxFee || 0, tot = Math.round((a + fee) * 100) / 100;
    $('rvAmt').textContent = money(tot, Number.isInteger(tot) ? 0 : 2); $('rvTot').textContent = money(tot, 2); $('rvMoreA').textContent = money(a, 2);
    { const fe = $('rvFee'); fe.textContent = fee > 0 ? money(fee, 2) : 'Free'; fe.classList.toggle('rv-free', !(fee > 0)); }
    $('rvName').textContent = nm; $('rvName').hidden = !nm; $('rvNum').textContent = num.length > 4 ? '*'.repeat(num.length - 4) + num.slice(-4) : num;   // number hidden with stars, last 4 digits visible
    $('rvMore').hidden = true; $('rvChev1').classList.remove('up'); $('rvFav').classList.remove('on'); $('rvFavT').textContent = 'Favorite'; $('rvNL').hidden = true;
    setPm(false); $('rvSw').setAttribute('aria-checked', 'false');
    rv.classList.add('open'); rv.setAttribute('aria-hidden', 'false');
  };
  const cf = $('cfLayer'); let cfGoHome = false;
  const closeRv = () => { if (window.nxClosePurpose) window.nxClosePurpose(); rv.classList.remove('open'); rv.setAttribute('aria-hidden', 'true'); if (cf) cf.hidden = true; };
  $('mtfSend').addEventListener('click', () => { window.nxFee = 0; openRv(); });
  /* QR scanner -> open this page with the scanned name + number filled in */
  window.nxSendTo = (nm, num) => {
    num = String(num || ''); const d = /^[+\d\s()-]+$/.test(num) ? norm(num) : num;
    open(); setRcp(nm || (isPhone(d) && ACCT[d]) || '', d); check(); $('mtfScroll').scrollTop = 0;
    setTimeout(() => { try { $('mtfAmt').focus(); } catch (e) {} }, 450);
  };
  /* Repeat from history: same page, same recipient + amount filled in */
  window.nxRepeatNx = (nm, num, amt) => { open(); setRcp(nm || '', num || ''); $('mtfAmt').value = String(amt); check(); $('mtfScroll').scrollTop = 0; };
  /* QR flow: amount page (js/qrpay.js) -> Review & Confirm directly, same PIN + receipt steps afterwards */
  window.nxQrConfirm = (nm, num, amt) => {
    window.nxBankCtx = null; window.nxFee = window.nxFeeNext || 0; window.nxFeeNext = 0;   // fee set by the Bank / Other Wallet page (Admin 16)
    num = String(num || ''); const d = /^[+\d\s()-]+$/.test(num) ? norm(num) : num;
    setRcp(nm || (isPhone(d) && ACCT[d]) || '', d); $('mtfAmt').value = String(amt); $('mtfCmt').value = ''; check();
    $('rvLoy').hidden = false; openRv();
  };
  $('rvLoySw').addEventListener('click', () => rvToast('Minimum 10000 points required to redeem'));
  /* Other Details -> "Purpose of your transfer" sheet (shared by Bank Transfer and Other Wallet) */
  window.NX_PURPOSES = ['Others', 'Bill Payment', 'Donations/Charity/Zakat', 'Educational Payment', 'Transfer to Own Accounts', 'Transfer to Family and Friends', 'Insurance/Takaful', 'Investments', 'Loan/Credit Card Payments', 'Medical Expenses'];
  let rvPurpose = 'Others';
  const rvTick = '<svg viewBox="0 0 24 24"><path d="m6.500 12.500 3.800 3.800 7.200-7.600"/></svg>';
  const drawP = () => { $('rvPL').innerHTML = window.NX_PURPOSES.map(p => '<button type="button" data-v="' + p + '"><span>' + p + '</span><em class="rv-pr' + (p === rvPurpose ? ' on' : '') + '">' + (p === rvPurpose ? rvTick : '') + '</em></button>').join(''); };
  const closeP = () => { $('rvPB').classList.remove('on'); $('rvPS').classList.remove('on'); $('rvPS').setAttribute('aria-hidden', 'true'); };
  const openP = () => { drawP(); $('rvPL').scrollTop = 0; $('rvPB').classList.add('on'); $('rvPS').classList.add('on'); $('rvPS').setAttribute('aria-hidden', 'false'); };
  window.nxSetPurpose = p => { rvPurpose = p || 'Others'; $('rvPurp').textContent = rvPurpose; };
  $('rvOther').addEventListener('click', openP);
  $('rvOther').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openP(); } });
  $('rvPB').addEventListener('click', closeP);
  $('rvPL').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; window.nxSetPurpose(b.dataset.v); closeP(); });
  document.addEventListener('nxmtfclose', closeP);
  window.nxClosePurpose = closeP;
  /* leaving Review & Confirm (back or home) first asks "Are you sure?" */
  $('rvBack').addEventListener('click', () => { cfGoHome = false; cf.hidden = false; });
  $('rvHome').addEventListener('click', () => { cfGoHome = true; cf.hidden = false; });
  $('cfNo').addEventListener('click', () => { cf.hidden = true; });
  $('cfYes').addEventListener('click', () => { closeRv(); if (cfGoHome) close(); });
  $('rvTotRow').addEventListener('click', () => { $('rvMore').hidden = !$('rvMore').hidden; $('rvChev1').classList.toggle('up', !$('rvMore').hidden); });
  const setPm = o => { $('rvLoan').hidden = !o; $('rvChev2').classList.toggle('up', o); $('rvPm').setAttribute('aria-expanded', String(o)); };
  $('rvPm').addEventListener('click', () => setPm($('rvLoan').hidden));
  $('rvPm').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPm($('rvLoan').hidden); } });
  $('rvSw').addEventListener('click', () => $('rvSw').setAttribute('aria-checked', String($('rvSw').getAttribute('aria-checked') !== 'true')));
  /* Favorite -> Add Nickname sheet (with on-screen keyboard) */
  const nl = $('rvNL'), nIn = $('rvNkIn');
  const nkUpd = () => { $('rvNkCnt').textContent = nIn.value.length + '/24'; $('rvNkSave').disabled = !nIn.value.trim(); $('rvChips').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === nIn.value.trim())); };
  const nkKb = window.pfMakeKb(nl, $('rvKb'), nIn, { max: 24, autoCap: true, onChange: nkUpd });
  const openNk = () => { nIn.value = ''; nkKb.reset(); nkUpd(); nl.classList.remove('kb'); nl.hidden = false; nIn.focus(); nkKb.show(); };
  const closeNk = () => { nl.hidden = true; nl.classList.remove('kb'); nIn.blur(); };
  const setFav = (on, nick) => { $('rvFav').classList.toggle('on', on); $('rvFavT').textContent = on ? (nick || 'Favorited') : 'Favorite'; };
  $('rvFav').addEventListener('click', () => { if ($('rvFav').classList.contains('on')) { setFav(false); rvToast('Removed from favorites'); } else openNk(); });
  nl.addEventListener('click', e => {
    if (e.target === nl) { nkKb.isOpen() ? nkKb.hide() : closeNk(); return; }
    if (e.target.closest('.rv-nkf')) { nIn.focus(); nkKb.show(); return; }
    if (!e.target.closest('.pf-kb,.rv-nks,.rv-nkk,.rv-chips') && nkKb.isOpen()) nkKb.hide();
  });
  $('rvChips').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { nIn.value = b.textContent; nkUpd(); }));
  $('rvNkSave').addEventListener('click', () => { const nk = nIn.value.trim().replace(/\s+/g, ' '); closeNk(); setFav(true, nk); rvToast('Added to favorites'); });
  $('rvNkSkip').addEventListener('click', () => { closeNk(); setFav(true); rvToast('Added to favorites'); });
  /* Confirm -> loading -> MPIN / fingerprint page -> loading -> Transaction Successful */
  const ll = $('loginLoader');
  const loader = (label, ms, fn) => {
    ll.innerHTML = logoLoader(label); ll.hidden = false;
    setTimeout(() => { ll.hidden = true; fn(); }, ms);
  };
  const tp = $('tpPin'), tpDots = $('tpDots'), tpDot = [...tpDots.children];
  const bl = $('tpBioLayer'), bfp = $('tpBioFp'), bh = $('tpBioHint');
  const PIN_OK = new URLSearchParams(location.search).get('pin') || '1234';
  let tpin = '', busy = false;
  const tpPaint = () => tpDot.forEach((d, i) => d.classList.toggle('on', i < tpin.length));
  const tpReset = () => { tpin = ''; tpPaint(); };
  const ts = $('tsPage');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let rcpt = null;
  /* confetti around the logo: wavy lines + dots fly out of the ring, fade, and repeat */
  (function () {
    const g = $('tsConf'), NS = 'http://www.w3.org/2000/svg', COL = ['#8b2a35', '#18a3a6', '#d6a21c', '#a8404b'];
    const SHAPES = ['M0 0c1.500-3 3-3 4.500 0s3 3 4.500 0 3-3 4.500 0 3 3 4.500 0', 'M0 0c4-5 8 2 4 4-3 1-3-4 1-4', 'M0 0c2-2.500 4-2.500 6 0s4 2.500 6 0'];
    const ang = [-168, -150, -132, -118, -104, -90, -76, -62, -48, -30, -12, 6, 190, 172, -140, -66, -98, -40];
    ang.forEach((a, i) => {
      const dot = i % 4 === 3, el = document.createElementNS(NS, dot ? 'circle' : 'path');
      if (dot) { el.setAttribute('r', '1.6'); el.setAttribute('class', 'dt'); el.setAttribute('fill', COL[i % 4]); }
      else { el.setAttribute('d', SHAPES[i % 3]); el.setAttribute('class', 'pt'); el.setAttribute('stroke', COL[i % 4]); }
      el.style.setProperty('--a', a + 'deg'); el.style.setProperty('--d', (47 + (i * 7) % 12) + 'px'); el.style.setProperty('--dl', ((i % 3) * 0.07) + 's');
      g.appendChild(el);
    });
  })();
  const fillReceipt = r => {
    rcpt = r;
    const rv = !!r.recv, q = s => ts.querySelector(s), sub = q('.ts-sub');
    { const fe = $('tsFee'), f = r.fee || 0; if (fe) { fe.textContent = f > 0 ? 'Rs. ' + f.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'Free'; fe.classList.toggle('ts-free', !(f > 0)); fe.classList.toggle('ts-fee', f > 0); } }
    if (!ts.dataset.sub0) { ts.dataset.sub0 = sub.textContent; ts.dataset.lab0 = q('.ts-card .ts-t').textContent; }
    ts.classList.toggle('recv', rv);
    q('h1').textContent = rv ? 'Money Received' : 'Transaction Successful';
    sub.textContent = rv ? 'Received via RAAST' : ts.dataset.sub0;
    q('.ts-card .ts-t').textContent = rv ? 'received from' : ts.dataset.lab0;
    q('.ts-more-in.ts-fix .ts-row:last-child > span').textContent = rv ? 'To' : 'From';
    q('#tsMore .ts-v').textContent = rv ? '-' : (r.pu || 'Others');
    const bl = q('.ts-card .ts-bank:not(#tsAcc)'); if (bl) { if (!ts.dataset.bank0) ts.dataset.bank0 = bl.textContent; bl.hidden = rv && !r.bankLine; bl.textContent = rv ? (r.bankLine || '') : ts.dataset.bank0; }
    $('tsDate').textContent = r.when;
    $('tsAmt').innerHTML = r.main + '<sup>' + r.dec + '</sup>';
    $('tsName').textContent = r.name; $('tsAcc').textContent = r.acc; $('tsTid').textContent = r.tid;
    $('tsFromN').textContent = r.fromName; $('tsFromA').textContent = 'Account # ' + r.fromAcc;
    $('tsMore').classList.remove('open'); $('tsVd').textContent = 'View Details'; $('tsVd').setAttribute('aria-expanded', 'false');
    $('tsCard').classList.remove('ts-locked');
    $('tsScroll').scrollTop = 0;
    ts.dataset.from = ts.dataset.from || 'send';
    ts.classList.remove('open'); void ts.offsetWidth;
    ts.classList.add('open'); ts.setAttribute('aria-hidden', 'false');
  };
  window.nxReceipt = { open: (r, from) => { ts.dataset.from = from || 'hist'; fillReceipt(r); } };
  const showSuccess = () => {
    const a = amount(), d = new Date(), p2 = n => String(n).padStart(2, '0');
    const parts = a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
    const num = ($('mtfRcp').dataset.num || $('rvNum').textContent || '').replace(/\D/g, '');
    const masked = num.length > 7 ? num.slice(0, 4) + '*'.repeat(num.length - 7) + num.slice(-3) : num;
    const tid = '46' + String(Math.floor(Math.random() * 1e10)).padStart(10, '0');
    const when = MONTHS[d.getMonth()] + ' ' + d.getDate() + ',' + d.getFullYear() + ' at ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
    const bc = window.nxBankCtx; window.nxBankCtx = null;
    const fee = window.nxFee || 0; window.nxFee = 0;
    const r = { fee, when, main: 'Rs. ' + parts[0], dec: '.' + parts[1], name: $('rvName').textContent.trim().toUpperCase(), acc: 'Account # ' + masked, tid, fromName: (($('pfName').textContent || '').trim() || 'WAQAS AWAN').toUpperCase(), fromAcc: ($('pfAcc').textContent || '').trim() || '03001234567' };
    ts.dataset.from = 'send';
    fillReceipt(r);
    window.nxSound.play('send');
    // the same receipt is kept in Transaction History
    if (window.nxAddTx) window.nxAddTx({ id: tid, dir: 'out', amt: a, sub: bc ? (/^PK\d{2}/.test(bc.acc) ? 'RAAST - PK' + '*'.repeat(Math.max(bc.acc.length - 6, 0)) + bc.acc.slice(-4) : (bc.nm ? bc.nm.toUpperCase() + ' - ' : '') + bc.bank + ' - ' + bc.acc) : nxName() + ' - ' + masked, bank: bc ? bc.bank : undefined, name: bc && bc.nm ? bc.nm.toUpperCase() : undefined, dt: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()), ttl: 'Money Transfer', cat: 'Money Transfer', rec: r, fee, rp: bc ? { t: bc.kind || 'bk', bank: bc.bank, acc: bc.acc, nm: bc.nm || '', pu: rvPurpose } : { t: 'nx', nm: $('mtfRcp').dataset.nm || '', num: $('mtfRcp').dataset.num || '' } });
    if (window.nxDeductBalance) window.nxDeductBalance(a + fee);
    $('mtfAmt').value = ''; $('mtfCmt').value = ''; check();
  };
  const NX_RAAST_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIwAAACWCAYAAAAMjWDDAABlcUlEQVR42u19d3wcxfn+887sXlOXJdmWC+5FMsWYEoqRTO8EyCmUEEhIIIEUQkKAb0ikCwklkIQSQkiAEBIg0ZEQwAESinUUg8EGXCT3bsuyunS6ujvz/v7YO+nU3LAp+WU/LPLt7e3s7jzzzvs+bxng/4OtmqsFAfjqb/7visk3nW9P/+H5a/7z5n9KAaC6ulrgf9v/tvTm9/slAFz7aOC0ku+eyvjK0UpefRx/ruaypczsQzUEmOl/b2rPNvlf/XTM1FBVxcxs3vC3e+dvCneM8EhTQ7PemQiPfnPpO3LDT5a8goYGiYYG/h8cdr/9V4tjf7BKAODLfv/js7bGuqYaGkozS0FCJqMJVd+y7XvBN+ZPQjCo/jc1HWDAMDPV1tZK/hSL82B9MzEzrWvaeEFCKRZEDAAMJoMEt8TD7offePYrAFCHuk81YFLv+RN/18a+/pCcl69SioJEMKg+Ze+YEAjZqAE1dXYeqWybDJDg3vsXIpmweVNnm5+Za4hIpTrkUzc1+Wv9MnV/nz0Jk5Yov3zlsTH3vhM8j5lzEQwqf63/U6UPVVdXEwAE656bHGNrPCvmASNUQGl0xiNT7nnm4WkA2O/3fxqljAhWBVV4x46SOx9+OOczBxiqqZQA8NqmFWfe9s7f/nnIPVcsvy74i/OCVZ8u0DSUNxAAPLfsrRJNwke6P2AYDCmEDttJuWjrqnIAaC5rpk8Z6IUhpL7hwTsvPjrwzfrH3nthbq9E/8wpvUTU3tmpl+/cML523VvP3PCPu8/+tIEGAGJkTeqx4hBCMA+WliykgM/jO8Q5UvmpmoYCgYC+5r7qM596d8GTDds3F7V2dtifWR0GAKSQQghXvDHS5Xlhw5L7mPk1AsXATEgpmJ/U1lxfRgDgZfch0pCwkGQaQmdkMCKxmPWpU9irgszMrilXnP7rbS1N2uPxkiEkfaYBkxqlhrRZNSV7Jv7gmbsrcAFe9NdWyWBaIf6YLIga1BBqnKmorLiM6uo2GaiuwOKtayylGWIXBgYBAn7IUPsiWVFdgUpUoqG8gcvqy7impobpYwZ/RXWFEQqE7G/86kcXtcSj0yQZSc3s+jQA+aMDBkySJEdUkpc3b6sE8GJ6dO9j7xPg/FddXU3l5eUURDBDatQhVBcCQtBpiybVoQM71TYAFN9+5dQ1W5ph7qLXs1zuhAxCEf6jQtAIIdT7XSAQQK/uU1EhKyorAdShpLyE/fCjqqpKw9GO9huoQg0lbEiJFVu3XBJJxFmKT49qZeyPiwgikUgkiInneoULoUBADWVZEQDU1FB1JURdncN+hPppqiFGhvkYCAR4OMXLLUwwAUprJLU9YtnGZUX/WvQ6Rwyj1OcyZq7cvFZ2x6LmxnDribAUQIYYiClBQiZiSbzU8P7XjvnJVypHFxaF2zs7Fx4/9WBLMz44YdZhLScfOrfLLYydhpSIhUJ2KNR3x2kgp+BEqKjo1d8qKitxbXk5V/mrNKfa3SNJxSBQUFnM2dOuPHu2smySQor/KsAwM4gIreHO7OirCYOeOoLQsUSn1DcM4BA4EIAeDgiK2QAg6uuDWBPPHtcRi4/+9wcLmbzusUVu72Ebm7dxUyJekOt2TbNsq7Cpq4sm3XJ+qYtEcU8igbhSgCDYyoalNeLRKAwhMSTBSCAoxo5Y9+Smxu7J3LgGXpf7Cx+0bQZZGk++9zKE+HXH5O+es7m0oCjZE0+8WzZ6bNhmvS5HetacPOOIpO2LLfcf41dZLk8yGgr1KqWhUJ+c6tWd/JAIAqioIEdSASFAV9cANXCmvtpgrahClfrLS0/PjttWMZg1GPSZB4zSCQco6ZciCBHbShjzyCY4TiqH2QuCmSWAwkdffBSPr33b/YXyE49c17rZeHn9+1zizZ9UWlBUvrJxi97YudNz9F1XHBVPJlw7wh2A5iKv1+uJJhKIawUIhmbAVhqWZQHMEEJC2zZYaZAQEDYzNCsCgQgwSUrGrhUYg6GhmEGEeCTKMccCl23hbgKhQBiyYGVbI1wu91Er2raAbY0sw4PnVyxCVyTSeFvwaT3uaydttEhsPGridCzdvPL1ww+a1TXnoMmx4KKX3lt49z8YQJcgSkoI2KEQMiVVIAAE4Ex9VVVVhOoK45nXXzOiVpIECc2fBor3owJGK6tPbSAQbAZYjT7ml1d+Z31PY/aRY8qOa490mytat/DEWz8/Nt+Te1BztJM7Yj1yTVez19YaUdvCup42UMsGgAjaYLzbtAEAwSCCTijonh4thYAgYnbMLxADLkEEJqddkgTDIIDBgglgo0/C74ke1kcvCBK9vWMICWgwNDPIYE5anGAGNFHMjhMzkzSN0g8bN4KkGGuY5txty98Ga/5yU2IJXl65GD2RaM/B37kQ0WhP44QrT9t08LhJ9N7aFa9VHHxUdHxBcfNrHyz54NEbb6WDJ0zf6jHMiGmadk8ghOm/P3fKyxtXpKYxpv+uKQkgqQmbI21jtuuee5Ow8a/NHwAgSCHQHe/GpnA7hJSQQqKpvV0RiCURiCSYda8q4CFDMADWGpIEwZDCMX4zRDuAXlKF9gYaez/VplogpHg/IkchN6VM34eWwnDOTlrOLzTQZXWDbSYpZfaKbZsAQ04zpDFt88olkEKe8sLKJYDS4KQN/x0/RHu4a8vUq87uKM0bYW1v2fnq6ys/OCUej0MQifSN/NcAJt1xrJmT4ZgiEAznCBg2TCYi6SIGg5nhkobsewX9Jwyd0fF8gICwnwZJr1BicNpe6/1WCgmSDGawy3Q5LKGl2ZAEtjRHEpH0D+TqbZshTHN8aywyfkXjFrg9niOs1iZIDcABjPrvA0ya/xVkgDMkAAhMaRmBTzEEDhioqFdSUd97EUL0ikrpciOl3AJksIonWYIE6NMXfrLvgGHNAGwAqh8a0m+Kd/Mmd4ca7oe6YYf3Hv+OhzpvwOf0X9qTRnkP5M+eaVD9ZxwGEZCap9NztXI0fOLPJGDIUQ49wucyNMjAQGJpd4Cw9J4Bxh7mJL2L39kM6D0AjB4AmLQtktl5mc+ReVxj6DYyr0U0uI20ucMDwK1414NKa4NcJojJRQBOKCuj0GcGMA0hZkB0W4m37UjiPisS1cAeEEv9Okc7L10MAwCdepmaMKx/NPO3It2Je2Lepc5PWP3P1zo9V6SODwFqnXGeHu7hKKOjeei2bT0MiIcdPBrKFo3cswGACAUCn5gTkvbiPK5+7iHfX+tf+XOPtrOhOS6II5knuWGm+k4jAQUJASPVhCABHbd6O1ro9PthSMNxkyg7xa0QgWDuQvgoWEk1BMj6gMjKhlaq7xEJu+wkIRyrR1u2A4q0jqGRIRao9/5ZqdRlBVirXqAQmQ7mlAZrGwTZ348l4NyX7gOn2N0gSzWvwDlaWa7DDprWOP/2319FRHaKNOVPm4ThFFMab012d9pSj7ESVp7S3K9XZcarVanBRNz3zAThiGpmsFKOFihEhlqkQEIOAAEGxcExa2il+6OdhzSJd9EBOiXFUgeEgNYq1bnC+X7gkGJAW8MYLDzgRIbzrIp3pwvusbojSCTdbjcVun1PAVB+v1983JF4ezwlUU2lFIGQXfHba603OtYeraOWw0kMoTciDZS0dE4pmKQGKJeDBFyGHmHvWuHtazvFa/XqAxkdNsTv0q1qNcR0QTz8NNHvvuEAgXel1DMgyXmO3ekxad1rN/qatm0U5ufh4sNP+DERaX+tX6bdWZ+2KQn+2loZrKpSD9T99cifLXzq7Z3dXWwKQf38HLvRIThDIR0qeLb3mObhR+auRqLePdB6Pw4CDPdKv343MwAwlB4EAwBDmQMmFWoOSSCbwUMAZhA2bT30e9Fp6UwqqS05a9T49cv+8M9DiCjxSTAUe2znB6uqFAC6puKL7490FyxngwwwiAmidxcZ/x7iODJ2JgiIIY4Ncbz32MDjGObc4a6BYa4x1Pk89HWZU78ZsDMPcV0Mcz7v3XEGhGJFHo9HTC4d+yciildkeMY/lYABgIrqCklEanrRmGd9Xg90mtMXBPQocFuyv8wiAN02uD2JXtOb4YjqiA2OKvQzyQWBwzYQ185Q7lWOBDiiACuDIyEARup8zX1DUxDgFuC47k+HSALcBI7p/qPdRSBT9L82M+ARTkSEnXFcMyhLOuer/uY35RqASX33kj4+wgW4xKB7oSKzz0ObbtMlQCPdgEEDpBfBVsoo8Wbj8rknPwcAlXV1+lMPGKRc8iVZ+QlDCGSw+0yaNSnWxOjbAe0cxxDHMfh8Tl1DsyZkfIchrp15nczPyGgXA46l28j8DNJEGdcBNDEN/l3q3wANOkaAJkHOtXqPU8ZxDN7T5yPjfIImSZpAg1R4EIFZdX3+5FNaAaDmEyLM94m4c/quH1dJqsAkFJiDH2OEy4ElwxmBaYjmm30qg6R+I5LTSm/mCCwwB+tJzECB0V+ZtNjZs+UAEo4dXjpL9rGrggCVuqCX+s4TANJmuyvzOIFjKWXfHKDvdCeB9HHNjpIiCNwW7z80ReparQkgk2YSDEoqcFMMYIZBYqDTBZZt2YD+RAPBP5ovicCagCxhhkeY3o1KawIRE0TKe8Qs0w/ORJAMrTULosEWQ5rUotS/7WGsnQw71jTd6WuR44npO5+VDbAGMxENCJ9kBjGYBQRIy16SjllDazuDVBQp8jDzZgcowQP0VyInWJO1ZkBAKD2cDu7ceNrbygzNIEMQR5PJ4sbujtF9TnoiKA2fJztv1cbthQBaaj6hpLuP6nxUZErTJ9xvbfvJc2cwpfuYoZAaJamDKiUaJIm+V89DEGpDmk/U3y6G49VOg1GnyD7QYMNPs3a4lRRIGYDWClLKPmtmKGORBgCaBhO6ab4nk16wlA0Bcq6fcaG+yxCYGRlhm84xMIQQ0Frjx4/+8vpf/ufpX3aHo0qS6BWhQkqjIxxxfXYljCPckWO4aQc04QRIhGCT04k5RBTOINIkAElESZE5s+zap0fAINcmAMAUEkntTBuGEM6/hzvvQiURdGjA1L2ZRGTtzrrfFes93MnMnA+gazfsKwmABQlYuo93m3PYHHPJkiW2ZoiBHFdaChms+TMNGADwShckwKrEz8uWfafg20/87v6Dv3PW3MO/ff7jJdk+698r3jq55NLPjZhYPHrLlb+68bd/e/flm3596Q0/+tMbz33nzRXvFbmyc2SOy/iLKbPLmmKdB+ewYZ0y/Zhr/vGz+9b+8OG7LvrdK099w4pH7c/NPHr9a7c99t15P7j4pK2JjsB3T7nQ/7myY+wv33/zM1NHTb1le/Om5Nrm5tlnzPrc661dO6+7+ZLr7vjhH3/+9LGTp1/xQPCOt99c+WbO1ffe8dup3zzl+GnfPOffWx7+9zfiZ0y9g4Q6xiDislETA0sffGHBUdd9ce7y7atuI6XFlFGTXlr6wD9vG3v5CU+PyBvRufKB579ScskJ3ztqxqxwIhbd1ti18+ZJI0qe/XDDatdxc07YctT3v3BbJG6Fb/pd4I/3vfDEuTFLkcdjigev/tlPbn7i3h+W5heuXn7/89cVXHLEPSX5RTOWPfCvsytuuHT+V8/0/+jyeZ9/f3igOXHKOzs6Up9rPhHA7Jd4C5VOQQoG1R9frzt6px27dNyI8Y9NLRk346SjT3x69sTDNpYWjsntam2+rn7rRv/0yWXH/uPd1750BEb++PAphx6Tl1X4XpTjz7uF/PxR46a//rXKM9845rBDkgAQTkTLRuaNLju+/Phnolb8KgA5SaDKNL1zXnp30WUHjx3n7rHVnDWb19yQ586Zbilrutug0rBlnXxH7YNPegzv67/51u1LAODHj/3+RilE5cEFk6+y2L76mO9fdLFLiDnHzTgmPHLs9Ori7FGrAaA93H7Q1JKJh3zn7K/eZxnip/f/47FrxxSVnsFKXZZUtjeRSJRIw/hya6TrwRmjpz9gkchzeXOOeH3pezd7PLkrj5o4Y7VhZHVeWHFe7dixU04wzezrV+/YOLK0pPRkG+KyBCszpsTYVqjT/u/BO79guj1HWbYaOSxYUlOiVhodPR2fJF72D2DcIjWtVleLX117S6jUk//4xtZt39gZ7Y7e+PkrG/J8eetGZGVv2/H3pasjifjxo2TWwxuaGyv/fN+j9SOysra5E9a78SeWb0soK9IZ7j5/XevOS+fNOswLAG7D7IaAa2vr9svi0fgaANTe01U+Mavoz9s7Ws6Y/+6bJePdeQ353iwZtZIXKeYdU0rGda9u3V6ybue2WQvveuIWIkqaJBC1ksd63Z57nrn9oZdHerIWul2eyySJ7T3RzrlHF4/880UnnnQQAOR4s6JtsR79ZsPiG3MN14fvrK0vL8jOme91e5af8IOLT/S5s9Yt3LZqbncyqZ//0X214ViUEnYycskJZ/24NdxRvrJl+4RtXZ3vfXue/0NTULi7dvF7i9evPHVS4cjXldZNl9x18xEeiebZxePrl2xb+39ZHq+d1Ijt2sAgKK3QHmn/JGek/QOYLJfb0QEDAb72np8cUuLNMs6bc/I1myOtX659/dnj1m3ZYsfiCfGDR+6a02HHJm7Zuf2wjkRs8oP/+WtFLJnQSdi5mkEGEY4vO+zBwyeV3/B8qK4VAMLRiC/P7Wv95in+n8eUNenyu3/4nY5obPbmtp0zt3a1z/5w/ZrKrni07YjJZX/cmOg4wUrEee3OzXkH5RU1TR41btGh37ng78xsaABSiE0xZX3lz8E/z22JRY8yBf09Fo8VTSwe+9pFJ5596ZKNW1YBQJY3R7qFy5vrzvq/d37511NX7th0SMO2TUdv6Wob1xGPnadVYszhxROfc0tJ5df7q/Oycru8pru0vavl5B+cetEtiWR8xL+Xvnldbp5PRBMJ10Zmz/aO1pOXbtkwujMRG7O2ccN5+Vm5oyaVjP1wU1tTT31nU/HRE2fu1lzWzIgkk599wChm+hEgUAHpHZG78cNt66fVLvzXrSON7NcPcc1cPmvCRM/U0vFb36x/7/OF0vP0st89/7mZxaMXhZa9e+bkkWO2Thk5XhGBfG5fdNGa5b/49/tvPtmlEjMBiDEFI7oswaOfeH3+30YXlvwtYSXGlZWO+0f9b5+be9j4SR+2RDoPzXP5Er/5VvXfRomsTZOKR7u6kvF4oS+r5UcXfO1qW6vDrr7vJ2co1uLy0z5fk+fNUg++/dxrY/JHvPZc9e8enz52otctxBL/8ee88eBzj0QBiNK8/PisseN3vPDz37/0nftqEnke39TrzrnizGkFI7+S5XLNnj5uYqHbNBYfPeOQbxRm+b6bl5U10W2Yaxq7Ojvv+vcT97qEqeZOn/2XRRsaUJKdu7Xmvp+Uj8sb4f3HTx85as6YCT8Y4fOeWDH9ULYT8RVjC4urD8ot7OxMdHelXQGK9aCItJSyjmTPpy4NfBeugQXVBgBcE7zz/3JvP4uNm+fFjJqT+cT7v/kvHyTckDBByCYXNr+xrCDX8MJwzEhRlJUHZna7IXuPpfd8TzZckGBmNzNnMXOWT7rggkSeJxvM7GNmXxa5kOP2IcflgwFCcXY+mJmY2TQhUODLATNLjzDBzKZ0rBaTmWW63XxXFpjZm0UumBBgZle22wuPNOEmA26SyDLcYGa3RxjwSBPMbBgAXM75kplFjicLbueePal7IB+ZYOZs534IXsMFZjZ9Lg+Y2WVCIHVv7uLcAuR6fPCQAWZ2myScexAG7nziwe/mf+kEFufOsczzjmTXuUcynXU4F1WdwNf+9MaDndn/kymxRnsLmNC8gP3N2jt+9MT6N34a645aDJilWQWds0YeVG/ZNpEQYK2ZhEhqrV2CQZrZZs0kiDQxmakgIpuEhNIKkoiIpNCsbRAxlAJpmA4TrLUGqdSNuglkMzMJEkIppUiQU8uLhaFZ29CAFEJoW2sBMjV00klpIwlAaK00AxaB3EIQK60tAkmhiSDT8SvMlraVKUzDiczQtgC5QGCtHabVKU9Bhq1VwhRSwFZgsAmmBMBCkDABVlqzEkRSaa2klCYzoLWyGBCCiARJYWllmSRNBuB1uXlHa/OYpVvXTwCTQ/MwoLTiPF8WnX/48cc8ctNt71ZXV4tAIPCx+5P2yayWhqFYQijSbiEFtibaC7dsb5/by4pmOvEy9f7MeNuhCDEaJkyhN6ZgiNiSTEIv7VIYSLhhCOakX3hC6nO/8AbqC7Ai6gvNTF9QZQRJDQzW4tQzSDjxOZmhE4PiYdIuDd3vnQnKiPgjQLOCDYWcnNxioK9g0qcaMJV10K8DmJBd/MFZow9+LJkfs5mEEEQsidKRsM5ELKQlbA3NOhVVMGCzB7Q+VFxvr5qlh1a3tA1khmHugl50LkFOo9rqu6zay0GqBbRGb/Ldrg0bgXRRPaU1pBAw5YDQUz04dpg1C82KMlsgZs72ZYuTD5mz8h4AZfVl/KmZkpiZqKaGgACAagCAv7yBgvVl/PiphxT9LPS3pY09naZLSM3MpFmD0lmBqYuaZDBshmYLRAZIUH8wpEdWGgcWDx2hPzwL3Cd50iNXD9OJeoBEIkIfYUr9pWE/6pYHt5sGgK36pOEwt5v2mZEmKNIQRDD7eVQzpSANfn7dL8bBFi7DOLp06pNP3zri+jO+3W7GCgtVZUZ75eXlXOXELX28EqZ/vZWAw8mlvms7obag3YqO6tFJR2kcpkNZJVJilgAkdn8n9j7mIfWZansVpcf24AiCXU4xAzuTMu97D+5NOL4utvSQpNyQ92nrDLwQNNsoMLyneehBnbhfJQDg4043GRIwt738pxF3Lv5HTldrMx+UXUKfGzUBEKaEttTWcOPpMCXLCJQA5HDvipgyAqP3YLrdVS7THmbU783v+aPaAbyPwpzEnjdJ/QYxLJsQs5JTbv3zb37QGu7qcDzxzMTEwhCUm5XVedMl3/zHgcwi6HerFdXVRigQsL/1zC9/88eGV65O9iRsUwjD65iWICIktS0SShHxbnx0nJpm9vRN29gHCZMWCalRrPdCwqiPKGEypcdeSJhBMcd7KGH69BuN7CwfJMl+ZJplWzi09KD4gl/9pYiIIpxC08ciYeKW5U1AGQrKsOGU5ejP9u1ZfS7ql1r/UUTE8GjX6WyBoRTYXWWsqiHc5Jz2I+vBv/+UAAYAOjq7eMD9M6wEdRaUdH2sU1JJubNAg8/l2jIua8QOi5KWc06Gjcp78MD9Mv8GBB1lSgFBfZ95iM7Qu6XK2QXtMZncmplJMSBk3w/JGKIjGNAK3FtCJp3mkRwsYYTs08oZACtnB/qmW43dB0MMBAxhz5TeYTIgaMAzCSK27aQYlZMTxQEOquoHmDK/Y6pNyCpad+q4Q1+NR2IK4L2LTneYKScQP0XM9eWUm8hcQIXZApFMZQDqPZ+K7JRVzKxdJLJMIbzMGSE2WqWS6mn4e0xbMCKVfqe1E6GXMof7zdhpi2hfy7RkpvM6Nwi21WDg7OFAyXTqOMQeq+zsbPOoyeWPEVG0trb2gJWa7weYuhrnsT5s2XB47bZ3v2R1RkFDpU0PN3ukk3PYSS4jleIr+gr894tOY9apbMi0Wb27LMGhHXKsuV+Cv8OR8DC/S2VepvOj+hFk7NQkHCCRei0q5sHan70H96xTSW3p6Wsg4UgD3imlfrMrnSyT/7RtjC0swTHjZ1wHAPX19R+P0psqyIxHXn+h6Gdv//HdTd2tY10swMz91RbeAzGsM9jLYXs9Yy6z0ac77BYolKo2yQwnZtcxV/tZvDTM7x0wpwHTG86nU2U2UiGU/e5Q74If2hfA9ON/hmG71Z4BhpmVMKVZOWXWr//zi4ev5wO8UIgYQMCwv9YvrjzhzJZ5Bx12c15WlmFrlUqKhhx2p9QuyPnMuzgXlLFnHhv43a52SCdhjCTISfTCgMQvBg+z9/9u8O+GuBb3fbf/9mHuT2nBOuWYxa53AGRrZYxw+zpvOuPS2xgg1NYeUP/SoPkmWBVUFdUVxl8u/slfD8kZ8x94pLHbklkWOwlrHcn+iVwHUi4mNTh2gPPQ02mtXtGXKnOg28sxQDmppLjdqUasldvrppmlY347b968Vr/fLw50yf4hXeSVqNRJVnTHvKuuHectjCShMDi5KhMwGkhqoCMJ3pnAAUMMw8kiFOQ49cI2uNsGDlSlbAIozwQ8qTYtPdjK2V+bZlCBASpyOblQptjlcxHAirUY7cttf/DqH98DQJSVHXj/0pCACQQC2l/rF8fOmrPu6NHTb83OzpZKazXsaE/vhgAitsMf0AGSLGbK/KSUpRNTu64G9VHAKZ20295VE3g4vWx/PBsBuabTFu9eV9TMyu11i7JR434zbdq0loqKio8l3GHYIJygv1bD75d/vezWX090Fy7TJhm0uwUnFDugkXTgxLfO5C3YyUM+UODU6Ct0kz52oKq4MwMJ3X/Z1mEW7SOQtrWWY7Ly23//1R/cD4Dq6uo+ljoxYheIZ78fIKLkqeMP/V6BxwfbMR8GF0BMi06XAI1yH7gpAnBeavoOXBKUbx64tjQD3VYfqSjImS4OxGAQBG5NApHde8E1a+31eeiQgybdP2bGjNZUYaGPJdxhtz3r9/vl08GgOuzuLz+wIrrjGorbCkxyyCKDaTaT90F87623mjNGYLqtPXU+MjAoH6xXWd/Dwogf2azG8DyMGN6sJiJOWhamjxrTvuoPz08joo6Ps2zZbuVrsLZWczXE+9//043j3AVbbTAJCHtQJYV0lQKNoasV7O+d8PG0R/vzWsRiV7tI7Rj+HGa2s7KzaPakGfcTUbu/9uOTLnskYYA+L/Zlf66+Kbj9vdvjnT39atMNSywdSAkzlKU2MOxxFxIGu5IwetdVqIaXMEPkaWdKmIQ1hH8NQwdtDcX0EgHKxoSR41s23vvXmZSX18GOW/rTVRSxsgY6VAM6//3jnt0ebb+wlTrIFJL0cMrbrl7wcBgdQvwKOFWj7T0AnmFz71oEFjlMm0x91koPJpiHnWZocE3e3o7NdHOkXQqpWqBKp4oCCJCg/lNearr2ujzFLmGYvKu1AzKBM+Cek5Zta8NwzyoZ+wTl5bVVVFQbRPSxlv/YI8AEKMDMjBp+fjNpVoW5OSOYiSmzdOTA6gsEgEVfOdTe0TaEMk/p6pqq77zM09xDS4t+dTx6wzQHWRRIJBO7L+Rt89BhBgP7Nl2hIt2enfJbGZlfAioDMJSqA5hluryChNH/oqkKF71FQwZKmL5X7HGbSpiSppSMMgAQKus+9pC7PQJMWql66OXaopL8EUgk421Kq2iKqu8twAESEDpV4INTI54GlOsa5LodSto4MSkCAk5S1xBB4KwBpUGCIEDOgB4mrldk5/QBs9fQc6YeTgfUZHq3GcSsRT8pk7plTgUEa6WVIQSlv+IBrnHBBE2atK1t27YsApGttU0DEEgg53lTDdm2JXrFq0hnD6SASGS5DVfplrbmrYaQXNJQ8umrD1NdXS2IiO9Z8Pisuxc//a/maHi8UGxp1kzUv4Km0posZRs0nI6xhzwLK07XTGFTGrYUAoMNegZphmINS9kmEYHSv0v1iROETb01a7jXU62hU8CSQkIIctxg5ABO2xoCZBFl+EN7y64SiMDKVka6JjMzO0HhBKQX9mLl1HthgNnWqTUMM0Ri77ToSBJmgJhhStPqLzhTJWudIkhaMLm8vqxZ1/4y8PK937vlw487P2m3gKlLFTvf2LZjSosVGd8VjShDSLNfvCkISmkUuH1qUkFpqxaperlD6QJ7wn2kqmxLEmJjR0thdyIGKUR/vYAImjVyXB6eNqK0LWklOZmwoFVfHVhLKyfmjxmCJEwSEJLgNl3wenyAbUfboz2NSlGP1CqcZXrYa7i4Kd518PZwxzRSQ+s6DCDf9LQWeb0bmGGYhunN82UXMzPiSQsqlToSV3ZqSmJSSqdCPTJyt7QDKhKO48W2FW9tbxmh+5dQ6osHY4Zt28rly/I0dbbkA0BDw8ebn0R7eA4zs3vMredt2pkIjzI0ac5YmoVAOsmKThgzY1ndtQ8eh49eTiv9+9xDfnrR+8ubt47yCFNr5oyV00gntC0OHz1p7eIfPX40gOSgdpcuxVLsBAAcipHAoYcOsnGyXd6EZVmwMpSm/K8cdkaP9M2HDYaGHAAYpQ2SR46a/NzKXz19Xmc8mmaDvB+R3tCvvPn8iLN/desHClRImvu0eN2n7SSsJA6bOL39gwf+NoOIWg9U7O4+Sxh/rV8Eq4Lq8id+cmIPrGLS6AeWXoVegBgwTRIRez9Rocwc7UlEO4VhjHR0jf4zErNmzcgG0JOqKLWv4CT4/YRRHxhomm37zJ3euCRhWUk1cHH0tH4mAU9XIkbkRGApAJGP+rwLFy7U+b5sau7pYpOMQaW3tJMirLa2NxVecdsPDwXwalVVlcDHuEb4bom79BrUbtM9mlPLsw40Qm1WKHJn2zNyR99ksSZ/ba1MJ6jv615RXW0IIp4+csIjbpdJWvdf99BmrbOzs2lcXvHjUgirorraAIPAnLFnuEYzvstsp5dpCQYV37c2iWBQ//bC739QbPjW2WBBgwp2KxT6cvC5yYf8kUBcXV29y+dAxt/h9vTzHnPMMfETZh72uM/nI60Hp2T2qkBCkNvtSY3oj1fp3f2UlBKMC1csLPjiP+/8YHuse7zJxH00F9naBWNu8bTaumsf/KLevxFfxMxi/P+ds7Yx0j3R0L22jLaJRak3b+uWrz02i6YVhfcXPZ4mKS+/70df/+fqRb8Pd/XYUggjVSpXWWA5q2Tcm+vueXZuzE7uv0qWqWhHZvZNuOL0D7d2tU4xIJxSnL06DNjSNk0pLt225o/zDyGizo97NROxB5DiiupqeeysY9uPHX/ws26vGzojoIqZIaTECF/ueg0AZc37VQlzkVQ+aYbZsV17VVCSAvmurA1iWlE3qrHf53FTmpoGc5IspAC0tS1hJ/fs/e3x0CAGAx7TFQEQBdEQ1BErw23Cbco3iKgDFRXy4wTL3j4wFeYUGAOFEhGEFbf4w5YtFy9atGgUAiGF/VC7xO/3SwD8xUd/fGJjvKdM2JozdCehk7bu5MTRj4dePBwB6NT5H1VnolAgoJg5/60NS7/b2ROGIfr5QKROKm5LJM7+zd8fnwVA7bc6LRUVBghc9dPrLuuy44eQYjVc/2Qq/586HibzfSo1OHmZAWFoqE2xtgm3LX/6XpPkF62GBsHMVFNTI1G5S5tdB2oC/a7pD9aKsvp6DgQCzMzG7J9ecnfUThgGCeXomg4tYQqpG3vaPQ8veuZBZj6eamhPyjgM75sioCroKJCX33PjMc1W5GChoUD9I1QMQXZzvDv770tDPxbAFwN1gTQLue9tCzBCIcXMxuHfqrqpsycMlzCGrjf7CW/7peyqIEHxeIK7kj3lLjJgBYM6JSrtVC7/LvwO/T8G0a/6QDELzFSJJEzTLfpH85NQiQQsKz4FgAsB7Hl66DBdGww6JQdeXrUwv1tpllIOkchAxEpzRyyaCwAo2asVQYduO81TAu7OSE9xaq2pT92KsvsNMJxS4Ykpyan++kPtHwqF13MiS9PoLcsqe/+H7NwsvLdy8Zp7XvxtIwpShf4TxL/4cuCQcTmjVl581OlbAZAkoXYx70MwJ9O3UFVVJTALRfD6CL6s1EkRIP3PrCzH+M0C4PNlwDILc6Ye372kcXUSCOGM8mPKn1jxNunhiigTkRCUqcfRqGNHFe/s2ilQXNy/3Uiq3fS/izPbBU4dfVTyPxTsAIDnn3+eI4mIIvFxRJx/goBJF2XPcnlISgko8I5Y7Mo/LXj2Fz2xKITbcGZjKZyQSikgXALhcBeMEZNiZEqHuc1hdd/S57OPy5/yeQBb4aRk7FrUC9FbZeZFY0OBMf7g5ZAiG4ZwVjAyyHlKAcCQQD5SkXNGegkd28z1GK5I4joEQr8HgFVNm7bx7pPqKCUSVVtbW27WhBnvo2tEoelxM8sU5WYQUAgnbNUgoJCce5AEMoVSHpIyZ9RrJuhsC4xz5pwDz9P3E0cjw2dt/jcAZqhNaS2b2jtVJNpjwSUNSHJiQgwCBIEkQXpdhnB7vZDpY0BnT0SHXeHEHjeUKQQ8XqKozIYpeq/pAMZZRYWkcEIsRd99sACT4SbAWZWUACxc9sZmc9Qk9E4Uu9lGABBurw9un5dMlyNERQooMtVuxn3AECBJ0AaByOhjiEsBjyu1mgvRp1LKHDDAEBG7pJRxKVlKow8waXAYqb5Q6ZRDAgQpQ0hDmOZHGF5sQ+tUKcGMeLle/02qbo3obdOG1ga4T/eR3qy9DhRmZgWt2Wk7g9KnjHZVRgK/EAqapbOIecZ19KdzKjrggEnrNrst4tGPe2faD41mxtrTbhVPHhybr5TeF7t179p1gmCIGYTP0LaHgKkDAMST0T22IFPrFmuC0ATS/ROYKIWT/mKXSGjnLQred8mWWvKcBsdL0hBI5r4V0j7S0Ba9q6pRRruUMSYG8lekndIEpP8LAZOSpFrvjXRxJ6GFYtul+oX4U2+EHVE6kzmlT0CLhNCwdXKfJB9biixbZUOmkocyMSoAEuwUZ5QAG46+zBIu2yAoldz3dYiEoKRtZzOUSLLK4E9ScoqkU7WCqPd5CUpoQbC15fuvBczeEFOFWdlrjxo3eVlPLKpMtymlNBwlkLhXj1GkYcECSaeWjPSa2peTJSbkjGrfY24jIwdq9tiJVocv8q40hI9BrCU7xZrTWZmkYZMGuVwQJqHHiiNJtirwFciZ+ZMaF+1bWAY1FRTYhxw0eXFxd2Gey+thKQT1JtilrENNGklYICHAUsDlMrTMdosZhQc1vPr/M2BSUoiuq/raXz2G66+EjEXJh1y9nvstXs4AXu1b1nD3Ik33xn3ijduf6HQb5jE0MDh3YKmY1CLrmh3Z1w6B1dCAH5KDexkq4IcYTRRxSfMEKai/Utav3YysiFSlKwJhobKgmPfQHvvvVnopbu/byhsfxQObVPZeK5EpYvEjdVhSWbSPUSmM/58lzH56EfQJtYvPYLsf6yY+6w/A9P9HR2WOpXjsk1sz6YBImOrqaqqpqRlEs1SjmspRTr1lxVPbgI+oqasjf20to38tgwHDmZkMg7q12gEgDid6DqkoOnzccSIf6yDR+r8LMIFAQAcCg93UAQT2rhOZWwUJG8x2GiMZRIYGs2CmRJbh0VCJQfNYOlYlAAANDeT3OyGnlekTKoHylnKuqq/nagDzd8wXi3mxpgsn4X/bfgCMQ3KRQ8gxtLMMEZhAqWVLyO6x42L5huXFwpPlXrKhHm/taMBbW1axEEnz7KnHjxmZXTjGUgpxO8GRnh6QQdQW6+RYzEJ6qWdBRCrZg7tf+G1+kqxc8hog0wBpjcySh0SMpJ0c9e9Fr4yfv+EtTCicpEYX5HNxXol97ORDW4j6k2Kp6IW+ZMFAJpgdm4t+T8D547UgSsus/9/mvP0HGCL44toiFuwigdTSNoAUUsJlojMWHt3V1nZiq04elWUb+aMKimkOpna7TPfWrli3py3e6Uqyla9JiM5IRzgajdm53qzs7eGO7vaerpghpQA5Cw2N83mLVzWvM0q8Wd89Y+rs3NF5xZOVZSNiWbCUhWg0AgUFtzCs3y1+7tswpOy21uWt73Bn5bi9I2uXhhq//NAtzT5hks/jJW9eXq6LoDa2taw1E4lwfnY+RhaPMmPJWPtbyxevmDRqJI8pHKsPnVLWdd6tl3sTVpKcesASzNoWIAiiNBsNIuE8/QaIiuoKAoCS8hIG/Aj6q3QqU5H/vwSM8yIAl2G+Uz7ioC9Eu8Nb8l0+a0R2HkxhJGJatyZht40xsxcXFhW/osGvfHIqobOQ+fItW7Lf27zI+HDtWmztapZjcn0jcjxZOVNKSou72lu4ratDeHKyp7lJzp5cMmZye3c3CrITsxevWeo7buZxba3xaKey7fy2njDgNo2klUQ8acG2LGgBRBIxg5mlScIKLQkNoZER4IdEcwVVVFaiEtA1NTX8Wdet9tp8ZebRAHZ6yNRSilTiubNamOo7RwCgIIJw/nNeYnN9GfUL2azbkxadk3p2TKfs0at5qNxzfwrQQX9Qf1QCTICgnLzq4ob1Dbn31/1dTBw59rilmxq8EYVprJNT1+1sLByVWzjeBDdDUCIZt9aOyM3v7Ir3vDmtsLQpJ9ez9PZLbupy/EWD7G2BCoiKygpUotIBkZNjy8zsm3blWRvWtjaNdAmDOe2M7UvXtWFKY6w7928bn3r5IlRUGAiF7E8lYFIxuhQIBDT8kCirINSFgOkgjC4jtI+nisKRBGyyQ4GQxp4nx+5df1ZUiEzQVWR8GUp9rkQlnHMq0dDSwmX19dxQXk5+APXFxdTQ0sJA0FGAK4G6FHBDTo6y3tXLEgA8pgc9yVjJabdfm1s2+qBjVmxbNzLP6zt2e1fbCJ9hTmmPRW0PkdZEm5i5YUJO0Urt87z+8OU/2lJUUNA5qMhE6n1yTZ132pVnrf2vAMzezXMEj+mBhgazEyKS1ndUqqz7wHItafNbCif6TpIAUVpvcL5NJhKI758kPwG/n3qnj+YKqqgEKisr0wJNl9c45n99fT2jEqKuDgg1pKy8YdwHBggWa3nXi3+a8Nrydyf4NE7Z0Nk60UviiHAsmg8CG2S2QIh3inxZS8bmjlr0xx/cvswjjESCFTzShXGXn7RjbevOUZ9pwDAzrVi3Yuxjq0OiIxYuLB81YebCNUt5RetmcfKUORUCKmtnx05sDXeiKdIuxuWOnFDgyZmUtOIkScJKWojbcWgAUVZOsn264hM7/ifbtkEMZJkmWDPchgum4QYJARICQprc2N2+YcPOrVvdmtS4wpFU4PWiwJfLeTm5lLS4I7R22XuG0pFpo8ba5SWTdOm4Utra2LpuwaKXt37t2IvUd770JQbAkqinX2zTnpCbflBFWXVKuS1nPzLBVOdYXkNIVqdqh8BLb/9n5COLXp66tWX7sYlE8uRwPFZmGsYYpVWXx+1t8LmzQqeXzXnzz6+9+Oiapu0jXIZJqcrlnx3ApKPw16xZkxtz87feb1zT8k7jGuESIn9V08bWmLa0CQEfCSr0+FIVPTSSSctKJC3L6/KgqLAYUgASEhICQmZwcdJh5uLxOFraWxwJpDTiySRi8Rh6kkl0xyLQxEaHHaOReaNG5bpkdpHLV5yVlT+qK9qFaCyKWDyJcDyKqNaeAq+3pNiXO9a2LFdC29wdTYSVVsh3eQqyPB5TM+ltrTtXuAyZLC0YSVneLLVq+8aQh0TbMeWzbYNcW9avWbvigR/+WI0pHNNlkug2pYGksoaXbRUVRgUAVFaisga6PFhOQQTRXN9MoYYQI9h/kRwBwOfx4RfPPDb9taVvH9vU3nxGeyx6AgSNbI50o727G9pWIIu1IYUmTU4Z+zRgPLm1G574z0VUWSn/K6akT9LP4SIDhsuFcDxChpD8ymuvZrd4k8Vtna3Fb65Z4V62qp4OnzHrMANiyprGLYgru3hkXsFRO1qaIQxZ6nK7PDubW5NFIwpdiXhCdYXDayeNKkVnT3TJiNzc9WVjJrTEItG3bvrClzrLph260RAS4Xh0KE1bogJUUVmNSkCjpgYNwSrKAJHK7ASf6cb/PXbfjA1t289Ys3PL3J1dHcd0RiOjumIRJOMWYDNLpoRwGa5SM/upTX975UuoqPBUV1YmP876MHsMmNraWpk2GMuK66kuw8KZXlpKowsKCKjvPdawFzdRljq/bMDxBgAbOnZwduPqQf0xpNU0xGjeE5B5pAtJZcFi7Wtqahp57R9uNyaNGnvMB5vX5EmSR/bEesbv7Owozfa4p3bEovB5vYhFYjBBnT6Xe4fP9CwZM6J4Q2neiLePmFre8OVz/C0mUWwIDVpUVFSIkpISLqt1yrzX1dSJUF0ICKFXUpgQSLIqvPXJ356weH3Dqeubt1e09ITLuhIxJJIWpueOfHnVo8+flVGxQvj9fqqtrdUH2mynXQEEAKqCQfgzKgQEq/on2n/Cse0C1RWiv8VUmTLFK1OGUupzpgnfaxnVIdVZmcXhMVgHATxuL8LxaM79f39yzMqdG6du3rH9kMauthl2LHFkRzRcKk0jRxHDTtrIAkWEx/v2iOzslVNLShfPmVa+6Dr/lZs80kwktN3/9VVUSP+113JZfT2jxlmzaqC1xszmTx6/54glm1afs6Zx+zkRKzYrS5htI3Lz/+yfc+JfbvnyNUviyuqdHrmuTh0o4OwLDyMAGMH6elQFqoBgA2596y+j89lX2tS5gwwL2NzRjOZYM8LhMNrDYcAYmh80YcAwgMmFY2AaBg4qHIMcwwMhPTxhTCnctuju7O5quvzNpWEEApYEsWmYqTJjArF4FPtci8bvl2krqaKsgoBKXFJaSo3TGhl1QGlpKT3Z2MihuoCT3TiMZZTrzUJXtEf++d//mPXvJQunb+5oPjjc2Tm3JdpTZkMXS0MgaTMMpdtG5xasysvJ/vfUsePr/vC929ZkuT07o8lEfwlUXSHS/ExVMCiCwSAyq2Ews7zud3fMXbR66dU7OlvPYyG8OaZ70fii0b9+4WcPPUtE8QMJnKEAQ7W1tWLK0YfOe2dbvefp+jrzyNEzjt3cug2r2rfpmUXjj8pxmbkdPZ28I9JNHfEeFHizi3wub7GRipe0khZsraC0hkqtRjto04xkMgFoDZcQ0KzhIhdsIijWrKFlVzzes7O7sy0WDfdMKBw9coQ3x+01TTalSVIaekPbzvqdXe3NY7Pzxei8ETyyqJjilmoLffje2yW5BYnDxk21D505k9o6ujb+Zf7f1j9y/T365DlzAKcAkUpLD3vX74dQUSGuumQ6jW4czTtKSwkAVjc+yaE6YCil0yNMxFRSPvivJw8KvfvWcZva245tDnceEYvH5miXJFtrmJqShdl5748pHPH6EZNmvHz7VTcs9hquzl5JAVBFRYWsrEyBp6pKBJubKd2eBGAzZ58TuPb8jY1bburRdpmbZPuUUeN+/a+fPvgAEXX0Doz9uODWkBJmMS82fY0FlZs7d8R/8tpTO4EECr0F5FVsr+zcFjskq1CXlUzABF8xiouL0bWzyy7xmtbJJ+9ldZsO538dHcAGdKBjwwYs6diADR0dWNa4RG6EbbjgNrhpJV1z1jXlJFx5a7au57ZwJzW1tyBsRTzZWSNKJo0YMUWQWdTc3oLOSIRtILfA55vgkWZRJBnn7mhUwbbNnOxcr1uaFEkmezq7OtaMzB+B/Nz8yLptm18/qGh012GTZsQ2b9+y8BunXdxz/Jw5URfJVkMaiKvk0HKsAkaKse0/zQ0wrwUAt+HC+i2bin9e+9DRq7dvPmV7e9uJbZHuWZZLgpRCNhvR0sLiN2aOnfjslWec/9ppR56wOpKM94GnukLW1dQpIoLf7xcpFl0BQLbbi5v/dN9xz7/1yg/arejndTwZnzJq3B0v3v6He4mo839W0m42CcBtOItkJKwkFm9Yn79u68rxb69blv3vRW/RnOllR8WTyXEbWxrzinILjm1saZEgPdqT5ctubuvAiLxcJOIWIuHwmomjx6i2zq5Xjp5R1mUn8PZ5c45rOuek09fk+bJ7emKRoTgciYoKqq6s7FWbQnWBtJ7Ui7sstwevLqqb+Pd3QqcsXF1/fHNHy2ntVrTEBuDRAqPzi96dPXn6c+cfc9Lfv1h52qqYlexlhf3wIxgMamZGVbBKpPVKFyReff+tQ2954nfXN3bs/LIhjfDM0knf+XvNPX8mQO8PZ+gulV6/389Oya7+qu2BVHJpqCME1NbWiv7uvdT/65upIsM1AIdAG1gaeti2vH0WkmfFunXFT7w+v9Rm65A3G5YWl+Tmn7Rs41pvni/7mPZoGG6PxynZmrDtbJd7u9vjXTQiK3fl1DFj3zux/OBV5594fqNBNNQ6cbKiuprSHo1AXV2/qSzFEOfd9eTvj3xr9Ypz6rdtPKUtFp5pCcCrgHEFxa8fctCkJ+/+2g/njywq2q4y9bBgUANgv98vU9UnlATw/DuvlN39zJPVm9t3VpWVjH/6uZ/99iKqqsJHnZ7+KyXMwOdjZtSghhqC5YRgEM1lTt2+kNNxaSGhh5JUBknEtZ311Msv561srD/09RXLJljKOqKzq/PIzlhkgjRljhIEbStkMbqk4X6nICdn0VGTZtaXTZzw7g0XX7MpEU/A6n/5/gAKBPoBnJnlA8/++Yjn3n3r3DVbN/nbkz1TIQWy2eyeNmbc3w8eN+HhR2+4c2F6yqqoqDDqUgpudXW1CNQFBEKwTQj83x9//bmW9vbCB78feOEn+6Gm7387YPbG+qOampr0+xCBujqgJMQIDlWQ3tEbwvGo+UDwsfLQqg9mrd+xbVYsGjkpnEwemjDIFGCQpWBIuXZ0YfH7YwtHvX7M1GkLb7j02hUGka0GMMW1117L9fX1NFD6MLPnu7/56dzQ0iWfbw53fakTVq5UjEkjRi6cNGrcvc/U3PdMmo/x1/plenpKFXwm7OcKm/8DzF6Aqby8nKoeeMB5Z6GQGjg7u4WBuLLyb//b76cuanj/8K07mk5ui0UqI2wXWcQwbUa2NBtHjyhecMTUWXWXzj351dOOPXljV7SnnyJde20tBwEEH3ig1yoSADobG4u/8uDPL1y5Y8vXtna3z0lqhRJPzvKTDzvqwUe//7PHiSgCgKqrqyktSfx+vywrK+P9xQb/DzAfCUkgf5VfNJc1U8rE7mcdpUxf9x+f/1v5y8vfPXpba/M529tajg2rZJ4NDbcNlI4o+WDaqHHPn3XEUfO/dMYXlwmiRBqFFdUVRmVNpW4INpDDx6QSqJjpxgfvPPWdtSuuX928/dQuK4GxvryVpx5+9K1/uuHOpyKJ2AHjVNO1aj/iVQiE/4W+pjuzqqrKAdEA5dtjuBCzEgW/fOrhI95Y+eEpG5u2ndsU7pyeFAwXE0b68tbPOGjSsxd+bl7w6+dd/E44Fu3Fnt/vR1lZGQcaGiituPpMN379zJ9O/sfC17734ea1ZyahMT5nxKvHTzv4h0Vd+DClH+lP7Yvi1FqvAKgaEAsqKowFFRUG769Kk59NBFF1dbWoqKhI18HKfGdG7YL5h33pZ9+/+bBvXrCouGouZ198PJdcUslzvnnh4ivu/tEP3lj8xvgM/z75/X7JzJSqGioAwOdy448vPHPSUd++6IVRl5/Ml/zs+98h9FYi3ae+HHb2YeY8Zi5m5qJ93EuYua8Aj5SA2w24XAOkN6h2P5RG/W+QQP5av4QDoN4ty+PFX/5Ve/AZN3/9hxOuOP29vKrjOeeSuTzCf1z4+O9e/Ni3fvXj43wuT4ZnIwWc2j7guISB6sfvmfWR7m83fUTLLr10e2TVKo9wuzX2MkGKAZAQ0u7sbFXxeI/Iy4OrqIi9xcVkd3c36507l3gPP3xHblnZW2N/8IMPYFmoBkTgwIRvfmaV6bq6OhHqbxnRTx+974QXPnjzwh0drV9qsRIFpDRmjBz91rxZR//m7m/eGCRyijKm+Bflr62VwaqqvfLU9+Pd/H5ZleJ0GhYtGpH34YexMVdfHR0EmOUXXshdH3wA4fVibwGT1qoMw0gtT6MBrcFaO7Epbjc0ANvng8jKejXr4IPvnHb//S9XW5ao+ZjXKvwsbA6HUifSlhEB0N3dRefdedP5Wzp2fmdD285ZTITRWbnvV5bN/uVD19/611TuVe+KZXu7fhIzU5BIVAGKvF6s/vrXr8SWLT/PvuCCK0q//OWXuLZWUlVfKVz64MILVffy5SQ8nr0GTAZwOF3IjwAnTg9gaO2sG6W18BGRJzcXPHHi7w4OBr/Jti3g1O36H2iGeKV+v18Em4OUjpNhZvN7v73z1NeWvfudrd1tpyowJhWUvHPhUSffGPjKNa/brPfaKlpQUWHMC4VsSIkNt956dM/bb/9cbd16UlZeHnK/973zRn3+888NBIxTD4k5XR9pn3Y4yYoiVV9JErMAswSRQURSSElxIVRHV5ei+vpvLD7llIfBzMH/gmIAB2q2CgaDCiHYzEzw+yURWfdce9O/1j46/7TrTjrn5Mn5JS+ub2n83K9fejJ0YfW3H3AZJu9tGft5oZDdunr1mIaLLnqwY/78d5Lr158UjkatHiLbcLmaU8pSPxDuSQM6ZRo6u7MwhfM3c+9zbg2HckmGITuUSmbv3Hnlsq9//UdVgOL/KcK7YSyIU2Y0+f1+GbOSovprP3h15R+ePfOKyrNPm1g8amVbd8dGW6k9Xp0ttTSP2fCtb9207ZprViSXLv1GpKOD41IqEElJJCxmp5RaMNjvmsZuLgwXszDTgduZcS0DYlws20YymYQwDGgiBSEEDeR4mAEhzPZIRLnWrLlp6wsvPEZnnrmNq6sFfVr5gk+b1OlTdPX91/7ff5j5YENIpVkjuAeOxQUVFQYR2UuvvPJb2cuW3d7W3Q2YphKGIQFIMCvTNCWZZvZQvzd2ARY2pSQUFq6LJxI7AJCKxRiWBUgJDoeBZLJ3wXN3ScmorIMOGp9ob6fseNwVicdhGwaLgZUsmUkZBru6u7O6nnvuuyC6AR/zuoWf9S0TOGlraU+3ytRfFY2OilmWYtPUAjAzV9XVWkMIYe0VYKC1ys3ONrIvueSO8Vdd9QiE2KVSzJs3uwEUb3zkERl9//1zPKtXV6umpqIY0WDQCCFiiQSLTZvOZa1v3tfFujm1KFWmBPs4LK/edlM16w5km4Oesf+zKuyrC4DIApEkpz5cr5AwTFOG29vD5tKlywAAjqm+Z1MShAAsy82AwIUXGggG7QwbcOBcmwCwLfXxN+0LF4Y2/+hHL5tNTcW2lKmolt6HFUlmuLq7p2z74x8nAli7J9MSV1eLOsfsRB2gB5bzSD04LaiokABQWVLC+IiR9MxMdZWVMkNR7IuTTb3oWkAWp5+vogKVHyGWtre9UAiVwPDXcQpIirqKClFZUsIIBvXuLE6urZWb/vUvY0FlJXjtWjmMzgTbtjmxebO9oLraWDJ/Pi04+2wGgMqaGmXs4s4BIcAeDxOguawsveK4sw0oGJQmoWpqanjtGWe4Co89dvmSiy+uzurs/F13MmmDyBhwZ8qrlFSdnZ8DsBbl5bQroAQDAaJAQKX5BpgmOJl0D3pgrzcxLzPOlggLKiqMylBI7Y0JnxrZIjWK+67n8YBjscx2bRJC9VbIDIXSnSnBvMdgTQMlJW2d9lwucCLh3rp1q/Bu2WKQYVDCMOzSOXMUAJBhJDLiecB+v6QU+TYkGBzzWAHA+xdfHKVhFsAQRHzwVVd10KxZzn0sWdLb5/utAlXqxXAgEADX1tp89NGiZfbslU333APesYPI5eq/jjURG8zQSo0CANTXD3n3tYCkQEBBSmx+/PFJ0VDo5Fh7+1zV1jZ66bnnzkxGo8zMJIRgV04OvXv00RsNw9holJS0uHJzQ9N/97vX0wHRe6pcs0MTaAAq3NQ0cseddx6faGk5Rnd2jkzEYhOXXnDBRDuRYMPlIm1Z4YWzZ9d7R4+Om0VFXTI397UZP/95HeXmtoIozaCq3RF2qfZsZi5cd/31Z0d37Ki0du6c8OGZZ06Pd3YCShkpIOqtHo82PR7+4IQT3nePHbs6a9Kkl8fX1NQRUTLthhlqcGx/+OFTZVdXUcLtttsWLjw8blmgDNQQQNoRFL5Vf/zjN1b96Ec7dTRKTMTZY8eyOXbsggNTRbOqShPAHS++uCUSj0eElFmpJb5poGtB7GIE1vr9surpp9XKW289IvHmm9c333ff+e5k0iNtG6w1Yo2NoJTSrQBEtYYpZak0jOO4uRkJl+t7H86bt7P+0ksfE3/5y8+JKLw70CyoqDAoFLI3zp8/Kvbkkz9Ze9FFFxmRSAHH4876TLaN2NatICFgMTtpry7XdNq6FWrLFmi3+5sfnn12S/2ll/5Nfu1rgRnz5rXuCjTp+9nC7O08//zrPpg791uueLyUEwmQ1ogrBcpILyYACIeR1BoewxhjtbWd07Fq1Q/a6upWrrryyl9Nf/jhx4jIzlxsLA2grQ899ECxaU6JMEPF44hrDSLqNzUxEciyTOv11+8VQoCZoZQC5+cjcvzx3z4wgKmtFdX19Zy0rLFej8fX3dGhRbqce4YekwBgxmKOctXQwINYyGDQfve88y6Lv/jin9DZSQlmJIjsFGVI7HKJlOqZVkFJMeu4UgwicCxGMhIZabS332jNm/f5pbfc4qdAYPlwoEmJdHvxN75xYtcdd/xZdHWVxiwLWghFQnBqmiZ2u/u1azHrtPTU0SjJSKRYdnR8y77llrPqr7/+6+W/+tWrQ4GmOnUfqx98cEzHmWfOl42NhyUsCxFnmnOe0TQFBqzdRETMUlKEWUNr1pGIcPf0zORI5A9Lzz33/BXM5xORNVDSJLu6OttN045prUkII7Xm9pA+wq5IRKXd1lprRYD0pFw++0+jT8XXrH3jDSMQCOhtf//7RNndTUJKPWA6AjELyzRV7syZ6wAAZWWcKVnmhUL2onPOucLYtOnxaHs7R4hsCMEpXchIMcrUq3oyp6vSyfQ5JIRUpskdSllq587p+vXXX9366KNTEQgMYkW5ulpQMKiWf+9782jx4vnJ9vbSLq0tNk0mIWSqTafd3kmVgVRiX3oXQkhtGNzFbCXa2ydaixb9a/2vfjW3KhhUmd56rq4WNYEAWhcsGBsNBl/Rmzcf1m7bli0lkxC9baWkiiYinSpQpFPvj1LfG0IIYRmGbolGLbFhw5nx00//JzO7gn6/s0BZ2pqzLCkMw9gVWDIsWUlSGpDSICEMSGns3koCQEqJBYCxqa7OWDDwywonXr8lFOLUg6lU9yW2vvDC2Jbbb6+OxOOM/iuzgpm1m4goK2vVyAsv3AwA6RGfHolrbr99dvj55/8YSyY1GwbAbPTDJrNiraVIvRB25ncbUhJllGslRzSbUcNI5nd0FDfPn3/bOCH8HAiIQMZIRyDALW++WbolEHjG7unxJk1TEbOZCXQGFJQiAQhnTWIBZrZTU4ZMzxipzjQTUtpGR4e785VX7mHmo2sGWHUkhF78m9/81tvaOqONyBJEve1xyhdnaC3chiGhVK/lmrRtJAFNzrOmbWIhhBBdzMni1tYzln/1q9+rCgbvWFBRYVSmFF22bRtEnNKXho95caamzGVmUsOR2NiNIgtj9OieeYA9ZFmJUGiwZQHkrAkEzmq7++6fckfHZEsITQNdEMza63YbPH78P0kI1esEA+APBpmZ5eIzzrhHdHZCGwYTs8zoNIZSlO/xGDG3G2yaMRBBJRLuPCIjGYkgovUgJpoAs9uytLut7az2N944iI47bnN6aqppaCAC9Pv33VdtNjXlRaW0qT9AwVpzrmFInZWFhGHESAinTSEMKxpFRCnw4DaNHmad1dp6+Nb77z88ALzL1dUCDQ1EgYBafdttR4efeebs9mRSCdPMBAtcALmys8nKzd2h3e5VroICMDMSbW2Qtj01r6dnbKy7G5YQ/XVDIcyOaFQZ69df39HR8buCgoIuEDEz5yycNWscx+MkiAwQQYvhhYxh24TUYk62UobLtgGtXcMDRkoZjkSQDAa/9cGll54utCadRp3WULGY8zeRAGzb1N3dYsnJJ08k0ywVbW0lyUgEySHAwkRsWBYlioq6xl922QP88MOEykqNUCitQ6gNd9xxguzoOKGH2XIWwXNCbxhgyUxGbq5lTJ/+y+Ijj3wua8qUTezxcGzDhkLR1HRI81tvnWQ0Nn7Ntqz+ObrMpIm0GY97m+fPnw1gMxoaKKUcqvBbb5WsvOmmi+O2bZNhiNTKGc4aPbbNnqwsQePG/T5n9uxnCyZO/MBbUMDxxsYRuqPjkM7Fi+eKtWuvZNs2U0waZQw67bJt6lq+/AgA79bV1Tm8iRBIrFt3uSuZpLiUnClZDGbA692aNXfut6befffrJERXmlFPhY/kbLjzztPsf//719i5c6wlpSLn90xawwKQ19FRvOmqq34MIb7PWgsAtmfChM0iFmNJxCoczqVIJJuHM61HjWqRbretlYIb0NrnI1dW1iZjF9KFEskk6L33jnAZxhEDPZUipYuYKZ8TiJBsbIRihiWEFkJgKLDAsqyCvDyXVVb2/ZKKih3s98sUv4JgMAhmFu9fcEEgLxKBEsJkrWExgwGbmLXL50PWCSf4Z95113N4/PHMyzfBqRDy1yXnnpv0bNp0TVgplWkFkBBM8TiEUscD+GddczPBIeXsrc88883iSCSnVQhYlgWWElprxUR2ntfrpsMOu+mQhx++E888M7DNegBPvXvuufXGpk33R5XS6N8mlGURxWIHgygtlR3A7Nx5qLCs9EKnvQx7ns9nqGOOuWPaL3/5/EO//KW5oKLCaAmF2N+3gG8YwNNbH3tsTfMDD7wrwmG3NAwYRCDTREJK2G73NpmTU8RKEWpqQEQxZj4egAeAveSCCwKujRt/2G1ZfRwZEXQyqfPHjBGjamq+Wjx37iupqVal2o2L3U1JccPQYWZ7yF1rO6y13cNs92htJw1D26bJwtFZRL85ELDJsqgoO9uVmDTpjoP/8IdH0hIlfZo/tdybu7j4zuT06fd7Zs58ReXk1Js+X8zr8xmlHo+LR47808y77nruhSlT3FxdLVKeV+LqarHg8ss9i+fMMQtPOulpys4Gaz3k8Ilu2dLrWKurrNTMTK7CwvfsadMeEcXFr8iSknbhdidz8/LkSMNw2+PGNRz2xBN3PgSYC6qrjcw2V1RXuxZUVBhjr7pqvpWXR1BKov/8T1opCCmngAgtaatFayS2b7fJMAYN1HgiAWFZJzKz62rAmhcK2fUA11VUCNTWUm1trXzh9NPd4664YpmcPPkxd27uGjFhwiv2mDH3Gkcd9e0xZ5xxxMFvvll2yGOPXQ6iXv2QiGwiihJRXNu2RUO7HNgwDCAe10QUT5+fqgpBu1d6HStgz6ypjAUMmYjhmH0QWstcl8uwi4vDOPTQWw598MH7qpUSFBxUa4bhMKsvAXgJQoCVkm0///mo1kjkyMTy5QV5xx//Mh95pKgBrDNqahg1NYSGBqoLBqkSSBKgefHiLR88/7yi1lYBw+hfch5AvLVV9xHWvWXuXwDwAojAWhduufnmfFVYOAf19RNGHHpog372WRT4/XpeIKC4poaQCq1sCYVUFaCwcOHmRXPnrnALMSvJ7FSnznTNWdYgN4b0+STC4YGjVPYoxXjvvS98eNZZk+qvvfbx4i996YWSysq1gVBIZ+iNuraszHXoU099FwCTEMl+luittw4i8BigJXPmyDlLlvBiGn6d49SM4QT0V1dLpGYAchay2w0GiPqi4jhtDO2mNh4A07YpyzQl+3yws7NbXZMmPV9UVXVX6amnrqwFZNUuMvJq/X7pDwYRdIglBWB7agfmz8eCigqjPBTi1MjhTKW75dlnp6+vqfkix2ICQvBQYBe7aDNV2K8dQDuADb28UHW1URkIcAYL7GRESgm27dxtd999eOOzz3q1I01pgJMQyrIGMt1wl5b2YOVKhhD9vhNCUCQW056NGw83du48fMPy5b/48KyzFueMGvWGOXnyoqLTT3/fN2fO5qqGhmRauV8BuLZMmUIlJ56o54werTBEEWkCeEF2NhPA7+0Jew8wl5f3i4rcLWCMZDJVKV2ApISlFBhQGabkQLCwAcA9YcJ6Y/To+Vnjxr037pvffJVGjdqJhx/GwGloSKK4fwEdWnL11YbnzTdpVkNDMh0plvrO3fbss5N7Fi8+PLZ589wlZ555vN3dPcMVjYpYIgEyTQLvmftoYJsph6PREgpZVYCaFwjYabOWlcre9uijk9WqVUfGmppO+eC0044V4fBYDodhEWEgow0hYHV09BJwdRUVAqGQFoWF/zQ8ntMi8TgPHPAkhIgT6UQsphGJuOzW1mMjGzYcy0uWoOm556JLTj55pbuw8I2sKVNenvDjH79ORD1Ytw5Yt86hJujALD66W2+1u7x8J7S2ra4usru72XC7i31KuayeHkQAFkOINgIA2yaMGfPS+EDg3wgEsKCiwqirrNRpBXePCOO+eA8LRODOzsJtDz54SGzNmtnR9vbPLT7ttCN1T894bzIpOZGAtm1YzLCk1OTw2vvkLU4FRdsp3w7F/vrXCRtef/1oHQ4fpVtbp7138slH2uFwSY5SZMfjSCgFm0gjkxcZIOLZskwIgXqtGQ5vRWMfeujJDZWVt5g9PaNtl0shgz7oVQeEEJCS44COWxbrRELIri4fNTfP4a1b53StXHndkpde2rL8859/Ke+II/4x/tZb/10VDKrdSfHdqRaw7b0EjNaQbjdKLr74jDFf+EIDALH2xRd1gds9IfLyy1PbP/zw6uwdO86OWpaGlL2dQ4CTGb5162Szvf2l+ksv/WvZX/5yBREluK6OhloWZ1g/UjComFk2XH31F/T27RcsOffcSorFSkzLAmwbSinYAJJEDnVvGIL6iL29f099TkC17uabZ0VWrbrkg1NPPcsKh2e4k0kX2Ta01lC2DS0EOgFFQgCmSdS78vLQxoMwzSS0RjlA6dBUIupeed1138Tixc+1tbSATdOmofqkj8GGkBJMxHGAE7attWUJFzDeDIev6mhsvGpZZeXCrKOOqpl8660v71NKDxHYsqAG6la7AQwDIA1w0xNPdI/1+zMLsa0GsBpSzl9x2WU3ymXL7gjH4zakNDJAA8s0uSMaVSOWL7/og9NOy2HmC4JEKrVONO8ujHBeMGiv+tGPTq8/6aSf2R0dc9i2kbRt2EQsiBxG2TBEr0TTGqwUXERCAoilTNq9AksgoLe9++641ltu+WnHiy9e7GF2J5JJWJmgBAimSQCYmJm1JgEINwCLCDbRYBGjNYz8fO4XdJVyFcy8//7nV/7wh9/Jeu212ygSye5WioUQCo6EFMNIAEeSEQlBBAtgm1lxOEzenp5jVVvbf1Zec82vyh9++Pu1yeS+S5qhJp3doU2MH++Yrn6/ZIC4ulqw3y8fUsqc9ac/3akmT/5FnmkarJQ9MBSTpDRabdtyNzWdteyyy56qMgxVlwpu2lXHzQuF7EV+//nR//xnfmLnzjnhRMLuYVZKShZCUOplQts2yLKERymZZ5pGdm6uQFHRBlFe/pqZkwNWaq/Asv7Pfz6yPRBYIhobr4hblrvLtu2kYWg4/h2RSpkBbFu4bVvmEBl5Xq80c3IiNGnSO1RY2Gg6nBH3G7HMMLKyBrHPVcGgYqXEzNtvv9/9hS8cI8eOrfXl5OhcwzAM2xZaKQazDWeA8C6UUwJgkJQyLqXq6elRcsmS61dcc8339negvRj+HgDBTG4hXETEKCtjApgCAU3BoLqK2V7AbMyurb3FGjPmbR+RwUMgWQhhtltWUq5adcHSr3712nmhkL2gutoYVmcJBPSGe++tcDc2BmPhsIg6I9sgx+lHDGhp2yLXMIzc3FzhHj26S06btlDMmRPIu+CCyqNCoRmza2uvz8rLAzsk2m51lppAAJ2bNxd0PfXUP5Lr1hV3MltE5Dg6OVW+XSnKAWSuzyeNwkKbJk5cbh5yyIO5p5562dTrrps1Z8GCY8yiorWulLNwUDvDgJcAzX6/LLvhhhUH//vfXyz9+tePNo888jfmuHHrc/LzKdc0Da9SkiyLWCmVWp1O8XAAYpZkmtTS0aEiS5bctmPBggkUDKr9ld++z+ENRMRcXa2JSG/717+uaL7rrveNpiaPbZo8KFtASrM7ElHeZcvuXPerXy2acv31i4eMEXGYXvnemWf+wujslGwY/eZ0DbAPEGLMmK3uSZOe9k2e/ErhV7/6YdaYMY1IpmrA3Xgj2uvqdCKZtEgIMz29DhtQXVUlAlKqL/zsZ/fJLVvGRgzDcQJmWn1ak8zNtY2JE582xox5oeDoo98+6PLL13Es1u+V6ETCLYaOvYWKxzGcXpWeniZt2CBKv/71JQCWMLO36Q9/OCZSX39SdNu241V7+2xXLJYjYjHYto14StGmIRh1MAttmrY3EvG0Pfnk+QB+jbq63uzITwQwaQ/zgooKY+xZZ61Z9u1vf8fo6XmkOxKx067wTJFpS0k6HM7qfOGFx5j5iGBVlZUZ5FNbWyurqqrU2nvuOcbo7DyqR2st+l9HZQGCi4sXzH766QspP78jDRAGqK6iQhZXVoryQMDqNs0c0zSNqNaDHZ8ZW3FJiZgXDCa3L15ctP3668+zldJkGL26GIhY2Da7Cgoieeeff96UG298LTMQfgFgVPr9XNPcTIFQyLY6O23PAE5lOAlT6/fLYqeMKuYBdmrwqIwBGQPwGoDX4HIh3NY2csdvf3tkcvXqObKl5Rh3OHykLxottKJRxIcYEUREyUSCzXh8LqT8dTAVUXBgdZg92OaFQvaCigrjkAcffNSaMOGfOYZhaCexbWBDIgrY7ubm8iV+f01VMKgyg6uLU5WdEuvWVRrxOAsh9MAXLnw+yjn11NsoP79jzemnuzlVwYAAnhcK2Q3l5QoAut99V3E0SrtTeluamwUAhP/5zxNdsViOctjpTNJNZRuGkDNm/HXKDTe8Vqu1K7N8yTzARm2tDoRCNjMXGF7vtIRlYVBhYiLHTM0AUlUwqOaFQvY8wCafD8zsbf7nP2cvPeWUE9ZWV38NQoBra+WCigqjOpkUOTk5O6fdeOP8WY8+Gjj0pZdOP/yxx2blnHbauaKk5B23ozcNYpJZKRKmORJSon5vMgsc5zIdEMAAQGVdnaq2bTHtjjuu1sXFO9xaE4YgjkgI2W3btty8+ftrb7312HmhkN0bVJSivKWUh7Jl0aCkOa2F7fEga+zYrdXV1WLq0UdbFAz2i6qf9MorggBuXbbsUIpEgAwv8FCbO5FwGonHDzacKD0eENJAME24c3LeXlBRYRRXVOh5oZCdGa0XrKoSDIgNjz9eTPF4sT0QdKn7V6kp0++Y33L5FVecVn/11Xe/d/zxDy0+5ZQV78yZs3rbr3/9fmLHjlDy1Vf/sPl3vyuvqarilpISDgCamakXQJYlaMKEHZNvvfX50htvvIQKCpKk1EevOMUMEgLathHZsEFzxtLO6cEp2BkR2BfeIlOfKff7KWfKlGZRVnal6fUKKMVDmYNaCGFHIkb3O+/8gZldfkdvoXQwlt3TowYpqk5oJBuxGHpWrZpYEwgwduyQmYorV1cbR/z+9xYzG6qp6QeJZLJfgPMuB5STIUBDPRcpBSsaPXxeKGQXl5SIftGFtbUSwaAkQHe/+OJXzHCYSAg1aIZg7l32Z4nDjutEU9NP3G+//X0jHL5KrV5dLpLJcT1NTZxgthIdHbpz4cKbA4CeFAyKBdXVRk1NDaGqSleGQqqmuhorqqtdDwHmqFNP7WYn2GtQ/hIJwcqyuqA1GlL3VJmWFKn6PTwUD5NMomfdOoOIuK6qioiI04NTsL1/ltupCgbV4jlzzEN/85sX7dGjf5crpeQhqrITIOKA7WpsLFt29dU/JEChqkr0Spjs7OSQzyElcyyG6LJl/0dSMv3+9xZSla6IiCkQsJnZt/T00++V27ZNjfeVwRiaSQOQcLsZAMycnB3aGTT9g9SFkJFkUqs1a6q2LV06fVYwmARAtY7FxlRVpaqkTK4LBL5DW7bcFE4mNZzwysGdwM6SdM1Tpggi4uzDDrsv4nLpHsuKJ01TW4AWLheREGZEa6hVqy5d+7OffesIw7DmBQJ2IBDQlKp2QYGAnhUIJK82TWu533+D2dHh1VKqzPvXWsNwuUgr9RJsG9dUVPR7Nldh4ZCjiYSAnUjABXyDmb0nZmXZzOzd8atfnbj1iSemCtD+y1Kds3ixXQvIiXff/cNEfv4Gt9aSh9DMSUrZHYtptXLlzdueemoaBYOqOKUXaKIQuVw0xOrvsoeZ7Q0b5i4966xnwn//+yzh9XLANDV3dxevuPbaSz48/fS3aefOa3qUUmIXMatsWTYAjPF6naij7OyFSdMcNJUQM9lSwm5tLW6++eZX1/385ycxs1EFKGY2d/7pT8cv8/v/2vX88/f2dHTwcL4rrTV0MpnDzOKMSy+1GBDTb7/9Wau0dJ1LKXdqgDhsOTPIMES0s1P3PP/8/UvOOuvJjT/+8fmbH3lk0vra2rz1Dz2Ut+1Pf5q98Xvfu+j9009/Jblu3Y09lsX9ov+JWCpF8dzc+NivfvXv6TAOR39wZIy7uDg+zJwio8yI19ef8cG55y7/4Jxz3l586qkre5577tXOd945a79mDRAR1/r9KJ45M1x/ww1XJevqXklGIhpS9p/ymEkbhqb2dl/TU0/9VrhcJ8fnz2cAKLr00te3LV9uiZ4ewY4O0tuJgojizGxu3Pj5Vb/85TkLDztsKSeTXYs///nZRldXvhWLIUGkIKVgrfWgQGcisiwL7qKicnK7MfWllywGCN//fsOSBQu2uDo6xllEOpNhJUDEiNjcsGFMd2vrK4tffXX1wuOOW/XeSSdNN+LxGaK7G1GtNQyD4LQpB7QpErYNU4iZALIpEOheUF1tzCOKb7zrrqsjnZ0LOpubwZl0BDNgmiLc3c05kcjF4cbGi3uUipPbHYVTtKkwmxkcjSLmxOjSAIDaRV6vaU2Z8ouiU07ZXuv3y6p0kFoqO8OOxd63DQOcSIjBOjohZlnsWrt2sgQmJwF0m6bW69aJ/V6fpSoYVAsqKozyu+9+lSdOfCDXMCRrPdTUJHuYbfeOHSd98PWvX3LEkiXWirIy16ijjtpgTpx4f77HI/UQvxNE1MOs4h0dUnZ3H+5OJOZZjY35PbGYSkqpQQRDKfKaphhifiaLGcmOjuk6HjcI0KiulkSU8JWX35eXkyO0bQ9l4ZFtmtwTDrPesWO6Lxw+Dzt2zOjp6OAeQEFKkG1TjsslabD+RZqIORzOWXvffWNTeoSu9fvlxB/+sE5Nn35drtcrybaZMxPrHb2HIoDqikQUJxIedHUVoqenUEUi6IxGVUwI1Q8sTmhFMo/ZjIwc+cYhjzzy81pm6a+t7RXX/lR2RvEpp6xVbrciJ/6Zh3rPtmnqhGkqNk2bmUXW1KmnCjiM5vD7PlpNzCxm/+1vNyaLi9e7tJZI+38yrk1Sikgkoq1ly+5saWnJCTY02LV+vzzk4YdvSYwf/2Gu1qZmtnhwXIckKTlOpKOAUqbJkJJYKZ3LLGVh4TbPCSfUGKbJ7CSbp5+FLCJtRCKj1v/61ycAzrpbDIiZd955f09x8QsFQphaKWuglUfMJKQkyzB0OrpQGAYzM3uVEtLrVa6jj/6JzM/vFFoz9z0nWAjba9umvWXLiQBQV1cnqoJBtYDZOPQPf7gXhx32XV9uLnlsW7LWagCTK0kIqYnYFoJtIoYQ6dQXmQKKBmBry8IIw3Dp0tLXvV/96pkgsvwD0nUpENC1fr8sOffc1VRU9Equ4/Kwhkn4F2CWzCxAxNFNm0iQbROSyWF3a5gwx91NTUG/n4gokn388Vd58vII8biEZQGWRemdLEsktCZXS8vYrV/96i8CUurisjIiotjI668/RU6b9m6Ry2Uatk2stQazYmc9Wp3217DjiievUqLA6zVw0EEvl1577bHl9957u1FQkBDxOMG2e9tkrWF0d4vO1167HESodEQ0g8ie869/na8mT35hZHa2aViW0ErpjPacPRVEpm0bwrJEoWkasqSkoeDEEyvKHnroViM/v8HjtJd+VkBrI9HdjciqVVfANFHpVBHHPMDhsB577D5XZeUJrrFj38v3eqWPWUrHFQDW2inYlC7W5PzVzKxYKcVKwbAskUtkZBcUKC4ru6f05ZfPmlVV1YPqahoqt9tfVsbasmjMOedco0pK2rIty6Vtmwe8X83pYlLMbMXjxInE52jZZZf1xDZtMgflPmsN4fHAfcghhx38i1+s3JeiP+lgqaVXXXU7rVt3Xdy2WQ8IuiKASSk2cnMp97TTDp5y3XVr03XVmNm7+sorvxPdsuUadHePRyIBZVl9XmhmSJcLCcNg36hR73kPPviBqXff/TiSSTCzufzLX36Stm49N6q1SodMEhEjmSRz3Ljo7L/9bSYRNaX5BnLSMcy111xzZc+aNddRT890HY32Brn3ThVEIK8XyM9v9Iwd+8iMRx65i4jCDMiG7373ellf/7PORKJfAQJSSvvy8jj73HNPmviNb7yd6RpJx64ws7HmmmvOtdravppoaTnSjkZLPKnMDG3bffSHEJAuF4RhIC6EduXlbXSPHv2fwpNPfnDUZZctBzMyWfRhwhGIAF79wAMzk6HQ7xNbtx4volEo2+57v1o7S0B7PEgIEfFNm/YOdWzcOMFj20YikRjywnnx+GY64ghrn7kggEhKbnr77Um0Y4dIABhYciF9zG5qakyX+uyXG8xcsOWOO06Ob9x4hFbqiPC2bRCGQe7Ro7VpGK94pk1746DvfW9h6nzi6mqiQEAzcxbefnt0c1MTQ0rKbM/j9VJxaelmmjUrOfAlptrM3n7XXWdENm8+PdncPKFnxw4DzJxbWqpkQcHanAkTQqU33/wyEbUCTimNFMjd8bffHteybRvc7ownNU3OFYLaotGOsRdc0AaHN+GBHnPHYWOAOztHNT3xxExr27byzu3bJ/sKCg6NNjdrd06OUKbZHd2y5bWiI4/U2WPHvjfissvqiagnDT7/HlaNSLcpsrPR+uCDc9sXLz490dLyue7GRgIz54weTcjJ2eAuLn4n9/jjF4w8++z1/w/O4pYICXnz9AAAAABJRU5ErkJggg==';
  /* the saved / shared receipt: drawn on a canvas, same layout as the Nexora design's receipt */
  const buildReceipt = async () => {
    const r = rcpt; if (!r) return null;
    const dy = r.recv && !r.bankLine ? -34 : 0;   // received receipt has no bank line under the name
    await Promise.all(['400 30px', '500 30px', '600 30px'].map(f => document.fonts.load(f + ' "Work Sans"')));
    const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = NX_BRAND.logo(); });
    const W = 720, H = 1340, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), F = (w, s) => w + ' ' + s + 'px "Work Sans", Arial, sans-serif';
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    const T = (s, px, py, font, col, al) => { x.font = font; x.fillStyle = col; x.textAlign = al || 'center'; x.textBaseline = 'middle'; x.fillText(s, px, py); };
    // badge
    [[75, 'rgba(139,30,36,.13)'], [64, 'rgba(139,30,36,.17)']].forEach(([rd, col]) => { x.beginPath(); x.arc(360, 140, rd, 0, 7); x.fillStyle = col; x.fill(); });
    x.save(); x.beginPath(); x.arc(360, 140, 56, 0, 7); x.clip();   // same dark red gradient core as the receipt page
    { const L = 129.8, dx = 0.985 * L / 2, dy2 = 0.174 * L / 2, g = x.createLinearGradient(360 - dx, 140 - dy2, 360 + dx, 140 + dy2);
      g.addColorStop(0, '#150608'); g.addColorStop(.28, '#2c0c0f'); g.addColorStop(.6, '#561217'); g.addColorStop(1, '#85181d'); x.fillStyle = g; x.fillRect(300, 80, 120, 120);
      x.save(); x.translate(402.6, 201.6); x.scale(95.2 * .7, 84 * .7); const rg = x.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, 'rgba(168,29,35,1)'); rg.addColorStop(1, 'rgba(168,29,35,0)'); x.fillStyle = rg; x.fillRect(-3, -3, 6, 6); x.restore(); }
    x.restore();
    x.beginPath(); x.arc(360, 140, 55, 0, 7); x.lineWidth = 3; x.strokeStyle = 'rgba(139,30,36,.28)'; x.stroke();
    { const ar = (img.naturalWidth / img.naturalHeight) || 1.5; let lw = 73, lh = lw / ar; if (lh > 56) { lh = 56; lw = lh * ar; } x.drawImage(img, 360 - lw / 2, 140 - lh / 2, lw, lh); }
    T(r.when, 360, 259, F(400, 24), '#77777c');
    T(r.recv ? 'Money Received' : 'Transaction Successful', 360, 315, F(600, 41), '#7a1717');
    T(r.recv ? 'Received via RAAST' : 'Transferred to ' + nxName(), 360, 386, F(400, 32), '#86868b');
    // card
    const cx = 31, cw = 658, ct = 437, rows = 3; const cb = 1192 + dy;
    const rr = (px, py, w, h, rad) => { x.beginPath(); x.moveTo(px + rad, py); x.arcTo(px + w, py, px + w, py + h, rad); x.arcTo(px + w, py + h, px, py + h, rad); x.arcTo(px, py + h, px, py, rad); x.arcTo(px, py, px + w, py, rad); x.closePath(); };
    x.save(); x.shadowColor = 'rgba(0,0,0,.17)'; x.shadowBlur = 38; x.shadowOffsetY = 14; rr(cx, ct, cw, cb - ct, 28); x.fillStyle = '#fff'; x.fill(); x.restore();
    x.save(); rr(cx, ct, cw, cb - ct, 28); x.clip();
    x.font = F(600, 56); const mw = x.measureText(r.main).width; x.font = F(600, 30); const dw = x.measureText(r.dec).width, sx = 360 - (mw + dw) / 2;
    T(r.main, sx, 505, F(600, 56), '#262626', 'left'); T(r.dec, sx + mw + 1, 490, F(600, 30), '#262626', 'left');
    T(r.recv ? 'received from' : 'transferred to', 360, 571, F(400, 30), '#86868b');
    T(r.name, 360, 626, F(600, 34), '#262626');
    if (r.recv && !r.bankLine) T(r.acc, 360, 681, F(400, 30), '#86868b'); else { T(r.recv ? r.bankLine : nxName(), 360, 681, F(400, 30), '#86868b'); T(r.acc, 360, 716, F(400, 30), '#86868b'); }
    const sep = yy => { x.setLineDash([7, 6]); x.strokeStyle = '#dcdcdf'; x.lineWidth = 3; x.beginPath(); x.moveTo(80, yy); x.lineTo(640, yy); x.stroke(); x.setLineDash([]); [cx, cx + cw].forEach(ex => { x.beginPath(); x.arc(ex, yy, 15, 0, 7); x.fillStyle = '#e6e6e8'; x.fill(); }); };
    sep(763 + dy); T('Transaction Fee', 56, 806 + dy, F(400, 30), '#6e6e73', 'left');
    if (r.fee > 0) T('Rs. ' + r.fee.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), 665, 807 + dy, F(600, 30), '#262626', 'right');
    else { rr(580, 784 + dy, 85, 44, 22); x.fillStyle = '#e6f5e9'; x.fill(); T('Free', 622, 807 + dy, F(600, 27), '#58b676'); }
    sep(849 + dy); T(r.recv ? 'To' : 'From', 56, 892 + dy, F(400, 30), '#6e6e73', 'left');
    T(r.fromName, 665, 892 + dy, F(500, 30), '#38383c', 'right'); T('Account #', 665, 932 + dy, F(400, 30), '#7a7a80', 'right'); T(r.fromAcc, 665, 964 + dy, F(400, 30), '#7a7a80', 'right');
    sep(1037 + dy); T('Purpose', 56, 1080 + dy, F(400, 30), '#6e6e73', 'left'); T(r.recv ? '-' : (r.pu || 'Others'), 665, 1080 + dy, F(500, 30), '#38383c', 'right');
    T('TID', 56, 1136 + dy, F(400, 30), '#6e6e73', 'left'); T(r.tid, 665, 1136 + dy, F(500, 30), '#38383c', 'right');
    x.restore();
    { /* Securely sent via [logo] | [Raast] - one centred row, both logos the same height */
      const ra = !r.recv ? null : await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = NX_RAAST_PNG; });   // Raast logo + line only on money RECEIVED
      x.font = F(400, 23); const tw = x.measureText('Securely sent via').width, g = 12;
      const lh = 30, lw = lh * ((img.naturalWidth / img.naturalHeight) || 2), rw = ra ? lh * ra.width / ra.height : 0;
      const tot = tw + g + lw + (ra ? g + 2 + g + rw : 0); let px = 360 - tot / 2;
      T('Securely sent via', px, 1241 + dy, F(400, 23), '#262626', 'left'); px += tw + g;
      x.drawImage(img, px, 1241 + dy - lh / 2, lw, lh); px += lw;
      if (ra) { px += g; x.fillStyle = '#c9c9cd'; x.fillRect(px, 1241 + dy - lh / 2 + 3, 2, lh - 6); px += 2 + g; x.drawImage(ra, px, 1241 + dy - lh / 2, rw, lh); }
    }
    return new Promise(res => cv.toBlob(res, 'image/png'));
  };
  const saveBlob = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const submit = () => {
    if (busy) return; busy = true;
    bl.hidden = true;
    loader('Sending', 2000, () => { busy = false; tp.hidden = true; tpReset(); showSuccess(); });
  };
  $('rvGo').addEventListener('click', () => { if (busy) return; loader('Loading', 1100, () => { tpReset(); bl.hidden = true; tp.hidden = false; }); });
  $('tpPad').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || busy) return;
    if (b.dataset.k !== undefined && tpin.length < 4) {
      tpin += b.dataset.k; tpPaint();
      if (tpin.length === 4) setTimeout(() => {
        if (tpin === PIN_OK) submit();
        else { tpDots.classList.remove('shake'); void tpDots.offsetWidth; tpDots.classList.add('shake'); setTimeout(tpReset, 350); if (window.nxLoginFailed) window.nxLoginFailed(tpReset); }
      }, 250);
    } else if (b.id === 'tpDel') { tpin = tpin.slice(0, -1); tpPaint(); }
  });
  $('tpBio').addEventListener('click', () => {
    if (window.nxBio && window.nxBio.native) {   // APK: real phone fingerprint
      window.nxBio.auth('Nexora', 'Confirm transfer').then(r => { if (r === 'ok') submit(); else if (r === 'fail') window.nxLoginFailed(); });
      return;
    }
    bfp.classList.remove('ok'); bh.textContent = 'Touch the fingerprint sensor'; bl.hidden = false;
  });
  $('tpBioUse').addEventListener('click', () => { bl.hidden = true; });
  bl.addEventListener('click', e => { if (e.target === bl) bl.hidden = true; });
  bfp.addEventListener('click', () => {
    if (bfp.classList.contains('ok')) return;
    if (window.nxFpMatch && !window.nxFpMatch()) {   // wrong finger -> Login Failed
      bh.textContent = 'Fingerprint not recognised';
      setTimeout(() => { bh.textContent = 'Touch the fingerprint sensor'; bl.hidden = true; window.nxLoginFailed(); }, 650);
      return;
    }
    bfp.classList.add('ok'); bh.textContent = 'Fingerprint recognised';
    setTimeout(submit, 650);
  });
  const tpBack = () => { if (busy) return; bl.hidden = true; tp.hidden = true; tpReset(); };
  $('tpBack').addEventListener('click', tpBack);
  $('tpHome').addEventListener('click', tpBack);
  let tsT; const tsToast = t => { const el = $('tsToast'); el.textContent = t; el.classList.add('show'); clearTimeout(tsT); tsT = setTimeout(() => el.classList.remove('show'), 1800); };
  const hideTs = () => { ts.classList.remove('open'); ts.setAttribute('aria-hidden', 'true'); delete ts.dataset.from; };
  // X: from the send flow it goes home, from Transaction History it just comes back to the list
  $('tsX').addEventListener('click', () => { if (ts.dataset.from === 'hist') { hideTs(); return; } hideTs(); closeRv(); close(); });
  $('tsHome').addEventListener('click', () => {
    const hist = ts.dataset.from === 'hist'; hideTs(); closeRv(); close();
    if (hist) { const b = $('txBack'); if (b) b.click(); const m = $('myAcct'); if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); } }
  });
  $('tsVd').addEventListener('click', () => {
    const m = $('tsMore'), open = !m.classList.contains('open'); m.classList.toggle('open', open);
    $('tsVd').textContent = open ? 'Hide Details' : 'View Details'; $('tsVd').setAttribute('aria-expanded', String(open));
    $('tsCard').classList.toggle('ts-locked', open && !(window.nxRcHide ? window.nxRcHide() : true));
    if (open) setTimeout(() => $('tsVd').scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 470);
  });
  $('tsSave').addEventListener('click', async () => { const b = await buildReceipt(); if (!b) return; saveBlob(b, NX_BRAND.fileName() + '-Receipt-' + rcpt.tid + '.png'); tsToast('Receipt saved'); });
  $('tsShare').addEventListener('click', async () => {
    const b = await buildReceipt(); if (!b) return;
    const f = new File([b], NX_BRAND.fileName() + '-Receipt-' + rcpt.tid + '.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nxName() + ' Transaction Receipt' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    saveBlob(b, f.name); tsToast('Receipt saved');
  });
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#maTestDot,#tbPage')) check(); });
})();


/* ---- Swipe down on the top part (grab bar / title) of any bottom sheet to close it ---- */
(function () {
  const SEL = '.pf-layer > *, .pf-layer > * > *, .tx-layer > *', ZONE = 64;
  const seen = new WeakSet(); let sh = null, layer = null, y0 = 0, dy = 0, t0 = 0, moved = false, pid = null;
  const sheetOf = t => { for (let e = t; e && e !== document.body; e = e.parentElement) { const l = e.parentElement; if (l && /(^|\s)(pf|tx)-layer(\s|$)/.test(l.className) && e.matches('.pf-sheetwrap,.pf-nm-wrap,.tx-sheet')) return e; } return null; };
  document.addEventListener('pointerdown', e => {
    const s = sheetOf(e.target); if (!s || e.target.closest('input,textarea')) return;
    const r = s.getBoundingClientRect(); if (e.clientY - r.top > ZONE) return;
    if (e.pointerType === 'mouse') e.preventDefault();   // no text-selection / native drag while swiping
    sh = s; layer = s.parentElement; y0 = e.clientY; dy = 0; t0 = Date.now(); moved = false; pid = e.pointerId;
  }, true);
  document.addEventListener('pointermove', e => {
    if (!sh || e.pointerId !== pid) return;
    dy = Math.max(0, e.clientY - y0);
    if (!moved && dy > 6) { moved = true; sh.style.transition = 'none'; sh.style.animation = 'none'; try { sh.setPointerCapture(pid); } catch (x) {} }
    if (moved) sh.style.transform = 'translateY(' + dy + 'px)';
  });
  const end = e => {
    if (!sh || (e && e.pointerId !== pid)) return;
    const s = sh, l = layer, d = dy, fast = d / Math.max(1, Date.now() - t0) > 0.5; sh = null;
    if (!moved) return;
    const stop = ev => ev.stopPropagation(); document.addEventListener('click', stop, true); setTimeout(() => document.removeEventListener('click', stop, true), 40);   // a drag is not a tap
    s.style.transition = 'transform .2s ease';
    if (!seen.has(l)) { seen.add(l); new MutationObserver(() => { if (l.hidden) l.querySelectorAll('[style]').forEach(n => { if (n.style.animation === 'none') { n.style.animation = ''; n.style.transform = ''; n.style.transition = ''; } }); }).observe(l, { attributes: true, attributeFilter: ['hidden'] }); }
    if (d > s.offsetHeight * 0.25 || (fast && d > 30)) {
      s.style.transform = 'translateY(100%)';
      setTimeout(() => l.dispatchEvent(new MouseEvent('click', { bubbles: true })), 190);
    } else { s.style.transform = 'translateY(0)'; setTimeout(() => { s.style.transition = ''; }, 210); }
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();

/* ---- M-Tag page: opens from the home tile and the Travel popup ---- */
(function () {
  const page = document.getElementById('mtagPage');
  if (!page) return;
  const id = document.getElementById('mgId'), amt = document.getElementById('mgAmt'), go = document.getElementById('mgGo');
  const check = () => { const a = Number(amt.value); go.disabled = !(id.value && a >= 10 && a <= 5000); };
  const open = (e) => { e.stopPropagation(); id.value = ''; amt.value = ''; check(); page.scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  const tile = document.getElementById('svcMtag');
  tile.addEventListener('click', open);
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
  document.querySelectorAll('.mt-item[data-k="mtag"]').forEach(b => b.addEventListener('click', open));
  id.addEventListener('input', () => { id.value = id.value.replace(/\D/g, ''); check(); });
  amt.addEventListener('input', () => { amt.value = amt.value.replace(/[^\d.]/g, ''); check(); });
  document.getElementById('mgBack').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  document.getElementById('mgHome').addEventListener('click', (e) => { e.stopPropagation(); close(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Corporate Payments: opens from "Other Payments & Services" ---- */
(function () {
  const page = document.getElementById('opPage'), tile = document.getElementById('svcOther');
  if (!page || !tile) return;
  const co = document.getElementById('opCo'), no = document.getElementById('opNo');
  const open = (e) => { e.stopPropagation(); co.selectedIndex = 0; no.value = ''; page.scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  tile.addEventListener('click', open);
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
  no.addEventListener('input', () => { no.value = no.value.replace(/\D/g, ''); });
  document.getElementById('opBack').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  document.getElementById('opHome').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Government Payments (Nadra): opens from the home NADRA tile ---- */
(function () {
  const page = document.getElementById('ndPage'), tile = document.getElementById('svcNadra');
  if (!page || !tile) return;
  const org = document.getElementById('ndOrg'), no = document.getElementById('ndNo'), go = document.getElementById('ndGo');
  let picked = '';
  const check = () => { go.disabled = !(picked && no.value); };
  const layer = document.getElementById('ndLayer'), sheet = document.getElementById('ndSheet'), grip = document.getElementById('ndGrip'), q = document.getElementById('ndQ'), label = document.getElementById('ndOrgT');
  const rows = Array.from(layer.querySelectorAll('.nd-row'));
  const filter = () => { const t = q.value.trim().toLowerCase(); let n = 0; rows.forEach(r => { r.hidden = !r.dataset.n.toLowerCase().includes(t); if (!r.hidden) n++; }); document.getElementById('ndNone').hidden = n > 0; };
  const shut = () => { layer.hidden = true; sheet.style.transform = ''; q.blur(); };
  org.addEventListener('click', (e) => { e.stopPropagation(); q.value = ''; filter(); page.scrollTop = 0; layer.hidden = false; });
  q.addEventListener('input', filter);
  rows.forEach(r => r.addEventListener('click', () => { picked = r.dataset.n; label.textContent = picked; shut(); check(); }));
  layer.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === layer) shut(); });
  let y0 = null, dy = 0;
  grip.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = 'translateY(' + dy + 'px)'; });
  const up = () => { if (y0 === null) return; y0 = null; if (dy > 70) shut(); else sheet.style.transform = ''; };
  grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  const open = (e) => { e.stopPropagation(); picked = ''; label.textContent = 'Select Organization'; shut(); no.value = ''; check(); page.scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  tile.addEventListener('click', open);
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
  no.addEventListener('input', () => { no.value = no.value.replace(/\D/g, ''); check(); });
  document.getElementById('ndBack').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  document.getElementById('ndHome').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Payoneer page: opens from the home Payoneer tile and the Send Money popup ---- */
(function () {
  const page = document.getElementById('pyPage'), tile = document.getElementById('svcPayoneer');
  if (!page || !tile) return;
  const open = (e) => { e.stopPropagation(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); page.scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); document.activeElement && document.activeElement.blur(); };
  tile.addEventListener('click', open);
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(e); } });
  document.querySelectorAll('.mt-item[data-k="payoneer"]').forEach(b => b.addEventListener('click', open));
  document.getElementById('pyBack').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  document.getElementById('pyHome').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Change MPIN: Self Service > Change MPIN (current -> new -> confirm -> loading -> cooldown popup) ---- */
(function () {
  const page = document.getElementById('cmPage');
  if (!page) return;
  const $ = id => document.getElementById(id);
  const dots = Array.from(page.querySelectorAll('#cmDots i')), steps = Array.from(page.querySelectorAll('#cmSteps i'));
  const sub = $('cmSub'), err = $('cmErr'), go = $('cmGo'), cool = $('cmCool');
  const CURRENT = new URLSearchParams(location.search).get('pin') || '1234';   // same mockup MPIN as the login
  const TEXT = ['Enter your current MPIN', 'Enter your new MPIN', 'Confirm your new MPIN'];
  let step = 0, pin = '', newPin = '';
  function paint() {
    dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    steps.forEach((s, i) => { s.classList.toggle('on', i === step); s.classList.toggle('done', i < step); });
    sub.textContent = TEXT[step]; go.disabled = pin.length < 4;
  }
  function reject(msg) {
    err.textContent = msg; const d = $('cmDots'); [err, d].forEach(e => { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); });
    pin = ''; paint();
  }
  function open() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    step = 0; pin = ''; newPin = ''; err.textContent = ''; cool.hidden = true; paint();
    page.hidden = false;
  }
  const close = () => { page.hidden = true; cool.hidden = true; };
  window.openChangeMpin = open;
  $('cmPad').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k !== undefined && pin.length < 4) { pin += b.dataset.k; err.textContent = ''; paint(); }
    else if (b.id === 'cmDel') { pin = pin.slice(0, -1); paint(); }
  });
  go.addEventListener('click', () => {
    if (pin.length < 4) return;
    if (step === 0) {
      if (pin !== CURRENT) { pin = ''; paint(); if (window.nxLoginFailed) window.nxLoginFailed(); else reject('Incorrect MPIN. Please try again'); return; }
      step = 1; pin = ''; paint();
    } else if (step === 1) {
      if (pin === CURRENT) return reject('New MPIN cannot be the same as your current MPIN');
      newPin = pin; step = 2; pin = ''; paint();
    } else {
      if (pin !== newPin) return reject('MPINs do not match. Please try again');
      const ll = $('loginLoader');
      ll.innerHTML = logoLoader('Updating MPIN');
      if (!ll.hidden) return;
      ll.hidden = false;
      setTimeout(() => { ll.hidden = true; cool.hidden = false; }, 2400);
    }
  });
  // top-left corner of the dark status area = phone back: previous step, or leave
  $('cmBack').addEventListener('click', () => {
    if (!cool.hidden) return;
    if (step === 0) { close(); return; }
    step -= 1; pin = ''; newPin = ''; err.textContent = ''; paint();
  });
  $('cmOk').addEventListener('click', close);   // the MPIN only changes after the cooldown, so the login MPIN stays the same
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !page.hidden && cool.hidden && e.isTrusted) $('cmBack').click(); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Manage Devices: Self Service > Manage Devices ---- */
(function () {
  const page = document.getElementById('mdPage'); if (!page) return;
  const ss = document.getElementById('ssPage');
  const open = () => { page.querySelector('.md-body').scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  window.openManageDevices = open;
  document.getElementById('mdBack').addEventListener('click', close);
  document.getElementById('mdHome').addEventListener('click', () => { close(); if (ss) { ss.classList.remove('open'); ss.setAttribute('aria-hidden', 'true'); } });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Subscription Management: My Account > Subscription Management ---- */
(function () {
  const page = document.getElementById('smPage'), row = document.getElementById('maSubRow'); if (!page || !row) return;
  const open = () => { page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  document.getElementById('smBack').addEventListener('click', close);
  document.getElementById('smHome').addEventListener('click', () => { close(); const x = document.getElementById('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Payment Requests: My Account > Payment Requests ---- */
(function () {
  const page = document.getElementById('prPage'), row = document.getElementById('maPrRow'); if (!page || !row) return;
  const tabs = page.querySelectorAll('.pr-tabs button');
  const setTab = t => tabs.forEach(b => { const on = b.dataset.t === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  const open = () => { setTab('pending'); page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  tabs.forEach(b => b.addEventListener('click', () => setTab(b.dataset.t)));
  document.getElementById('prBack').addEventListener('click', close);
  document.getElementById('prHome').addEventListener('click', () => { close(); const x = document.getElementById('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Account Restriction popup: My Account > Money Management ---- */
(function () {
  const layer = document.getElementById('arLayer'), row = document.getElementById('maMmRow'); if (!layer || !row) return;
  const open = () => { layer.hidden = false; };
  const close = () => { layer.hidden = true; };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  document.getElementById('arOk').addEventListener('click', close);
  layer.addEventListener('click', e => { if (e.target === layer) close(); });
})();

/* ---- Minor Details: My Account > Create NextGen Account ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('nxPage'), row = $('maNxRow'); if (!page || !row) return;
  const mob = $('nxMob'), cnic = $('nxCnic'), doi = $('nxDoi'), doiV = $('nxDoiV'), box = $('nxDoiBox'), chk = $('nxChk'), go = $('nxGo');
  const digits = s => s.replace(/\D/g, '');
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const fmt = {
    mob: d => d.slice(0, 11).replace(/^(\d{4})(\d+)/, '$1-$2'),
    cnic: d => d.slice(0, 13).replace(/^(\d{5})(\d{1,7})(\d?)$/, (m, a, b, c) => a + '-' + b + (c ? '-' + c : ''))
  };
  const showDoi = () => { doiV.textContent = doi.value ? doi.value.split('-').reverse().join('/') : 'DD/MM/YYYY'; doiV.classList.toggle('set', !!doi.value); };
  const sync = () => { go.disabled = !(digits(mob.value).length === 11 && digits(cnic.value).length === 13 && doi.value && chk.checked); };
  [[mob, fmt.mob], [cnic, fmt.cnic]].forEach(([el, f]) => el.addEventListener('input', () => { el.value = f(digits(el.value)); sync(); }));
  chk.addEventListener('change', sync);
  const pick = e => { e.preventDefault(); if (window.nxPickDate) window.nxPickDate({ value: doi.value, lo: '2000-01-01', hi: iso(new Date()), cb: v => { doi.value = v; showDoi(); sync(); } }); };
  box.addEventListener('click', pick);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') pick(e); });
  const open = () => { mob.value = cnic.value = doi.value = ''; showDoi(); chk.checked = false; sync(); page.querySelector('.nx-scroll').scrollTop = 0; page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); const cl = $('calLayer'); if (cl) cl.hidden = true; };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  $('nxBack').addEventListener('click', close);
  $('nxHome').addEventListener('click', () => { close(); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Nexora Debit Cards: opens with loading, then the Order a New Card page ---- */
(function () {
  const $ = id => document.getElementById(id);
  const p1 = $('jcPage'), p2 = $('jcOrderPage'), row = $('maJcRow'); if (!p1 || !p2 || !row) return;
  const sheet = p1.querySelector('.jc-s1'); let timer;
  const set = (p, on) => { p.classList.toggle('open', on); p.setAttribute('aria-hidden', String(!on)); };
  const stop = () => { clearTimeout(timer); sheet.classList.remove('loading'); };
  const open = () => { stop(); set(p2, false); set(p1, true); sheet.classList.add('loading'); timer = setTimeout(() => { sheet.classList.remove('loading'); set(p2, true); }, 2200); };
  const closeAll = () => { stop(); set(p2, false); set(p1, false); };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  const hdc = $('hdCard'); if (hdc) hdc.addEventListener('click', open);
  $('jcOrderBtn').addEventListener('click', () => { stop(); set(p2, true); });
  $('jcBack').addEventListener('click', closeAll);
  /* going back shows the same logo loader, but only for a third of the normal time (2200 ms -> ~733 ms), then leaves to My Account */
  $('joBack').addEventListener('click', () => { stop(); set(p2, false); sheet.classList.add('loading'); timer = setTimeout(closeAll, Math.round(2200 / 3)); });
  const home = () => { closeAll(); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } };
  $('jcHome').addEventListener('click', home); $('joHome').addEventListener('click', home);
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) closeAll(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Linked Cards & Other Accounts: page + "Service Unavailable" popup ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('lcPage'), row = $('maLcRow'), layer = $('lcLayer'); if (!page || !row || !layer) return;
  const set = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); if (!on) layer.hidden = true; };
  const open = () => set(true);
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  page.querySelectorAll('.lc-add').forEach(b => b.addEventListener('click', () => { layer.hidden = false; if (window.nxSound) window.nxSound.play('error'); }));
  $('lcOk').addEventListener('click', () => { layer.hidden = true; });
  $('lcBack').addEventListener('click', () => set(false));
  $('lcHome').addEventListener('click', () => { set(false); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) set(false); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Order a New Card: selected card details (Mastercard Debit / Virtual) ---- */
(function () {
  const $ = id => document.getElementById(id);
  const pg = $('jcDetailPage'); if (!pg) return;
  const CHK = '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="14" fill="#3cb54a"/><path d="M7.600 14.600l4.200 4.200 8.600-9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const B = {
    shop: ['Online Shopping', 'Shop securely at any online store nationwide'],
    tap: ['Card Swipe &amp; Tap', 'Pay easily at restaurants, shops, fuel pumps, and supermarkets.'],
    disc: ['Exclusive Discounts', 'Unlock upto 50% instant discounts and exclusive deals at your <u>favorite places</u>'],
    cash: ['Cash Withdrawal', 'Easy access to cash anytime, anywhere from your nearest ATM nationwide'],
    gw: ['Google Wallet', 'Link with Google Wallet and turn your mobile phone into debit card'],
    ctl: ['Card Controls', 'Freeze, unfreeze and manage your card limits anytime from the ' + nxName() + ' app'],
    gww: ['Google Wallet', 'Link with Google Wallet and turn your mobile phone into a debit card.']
  };
  const LOGO = '<span class="jv-logo">' + NX_BRAND.imgTag('', '') + '<b>' + nxName() + '</b></span>';
  const T = {
    debit: { sub: 'Mastercard Debit Card selected', card: '<div class="jv-card"><img class="jd-img" src="assets/img/nexora-card-virtual.png" alt="' + nxName() + ' Mastercard Merchant">' + LOGO + '<span class="jv-num">5465 24** **** ****</span><span class="jv-pills"><i>Merchant</i><i>Rs. 999</i></span></div>', list: ['disc', 'shop', 'tap', 'cash', 'gw', 'ctl'] },
    virtual: { sub: 'Mastercard Virtual Card selected', card: '<div class="jv-card"><img class="jd-img" src="assets/img/nexora-card-virtual.png" alt="' + nxName() + ' Mastercard Virtual">' + LOGO + '<span class="jv-num">5465 24** **** ****</span><span class="jv-pills"><i>Virtual</i><i>Rs. 300</i></span></div>', list: ['disc', 'shop', 'gw'] },
    paypak: { sub: 'PayPak Debit Card selected', card: '<div class="jv-card"><img class="jd-img" src="assets/img/paypak-card.png" alt="PayPak Debit">' + LOGO + '<span class="jv-num">2205 88** **** ****</span><span class="jv-pills"><i>PayPak Debit</i><i>Rs. 999</i></span></div>', list: ['shop', 'cash', 'tap'] },
    women: { sub: 'Only Women can order this card', red: true, two: true, card: '<span class="jd-wrap"><img class="jd-women" src="assets/img/nexora-women.png" alt="' + nxName() + ' Women Card">' + LOGO + '</span>', list: ['gww', 'shop', 'disc', 'cash', 'tap'] }
  };
  const set = on => { pg.classList.toggle('open', on); pg.setAttribute('aria-hidden', String(!on)); };
  document.querySelectorAll('#jcOrderPage .jc-card[data-card]').forEach(c => c.addEventListener('click', () => {
    const t = T[c.dataset.card];
    $('jdSub').textContent = t.sub; $('jdSub').classList.toggle('jd-red', !!t.red); pg.classList.toggle('jd-women-pg', !!t.two); $('jdCard').innerHTML = t.card;
    $('jdList').innerHTML = t.list.map(k => '<li>' + CHK + '<div><h4>' + B[k][0] + '</h4><p>' + B[k][1] + '</p></div></li>').join('');
    $('jdScroll').scrollTop = 0; pg.dataset.card = c.dataset.card; set(true);
  }));
  $('jdList').addEventListener('click', e => { if (e.target.closest('u')) window.open(window.nxLinks.get('deals'), '_blank', 'noopener'); });
  $('jdBack').addEventListener('click', () => set(false));
  $('jdOk').addEventListener('click', () => set(false));
  $('jdShare').addEventListener('click', () => { const d = { title: nxName() + ' Women Card', text: nxName() + ' Women Card - only women can order this card.' }; if (navigator.share) navigator.share(d).catch(() => {}); });
  ['jdHome', 'jcHome', 'joHome', 'jcBack', 'joBack'].forEach(id => { const el = $(id); if (el && id !== 'joBack') el.addEventListener('click', () => set(false)); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) set(false); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
  $('jdHome').addEventListener('click', () => { const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } ['jcPage', 'jcOrderPage'].forEach(i => { const p = $(i); p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); }); });
})();

/* ---- Order a new card: choose the name that is printed on the card ---- */
(function () {
  const $ = id => document.getElementById(id);
  const pn = $('jnPage'), det = $('jcDetailPage'); if (!pn || !det) return;
  const LOGO = '<span class="jv-logo">' + NX_BRAND.imgTag('', '') + '<b>' + nxName() + '</b></span>';
  const CARDS = {
    paypak: { img: 'assets/img/paypak-card.png', logo: LOGO, btn: 'Select delivery option', max: 322, size: 29, top: '51%' },
    debit: { img: 'assets/img/nexora-card-noname.png', logo: LOGO, btn: 'Select delivery option', max: 250, size: 21, top: '73%', sp: '2px' },
    virtual: { img: 'assets/img/nexora-card-virtual.png', logo: LOGO, btn: 'Set Spending Preference', max: 334, size: 29, top: '51%' }
  };
  const rows = [...pn.querySelectorAll('.jn-row')]; let cur = 1, kind = 'virtual', nm;
  const fit = () => { const c = CARDS[kind]; nm.style.fontSize = c.size + 'px'; const w = nm.scrollWidth; if (w > c.max) nm.style.fontSize = (c.size * c.max / w).toFixed(1) + 'px'; };
  const refresh = () => { const v = rows[cur].querySelector('input').value.trim(); nm.textContent = v; $('jnN').textContent = v.length; fit(); };
  const select = i => { cur = i; rows.forEach((r, k) => r.classList.toggle('on', k === i)); refresh(); };
  function openFor(type) {
    kind = CARDS[type] ? type : 'virtual'; const c = CARDS[kind];
    $('jnCard').innerHTML = '<div class="jv-card"><img class="jd-img" src="' + c.img + '" alt="">' + c.logo + '<span class="jn-name" id="jnName"></span></div>';
    nm = $('jnName'); nm.style.top = c.top; if (c.sp) nm.style.letterSpacing = c.sp; $('jnGoT').textContent = c.btn;
    rows[0].querySelector('input').value = 'MUHAMMAD'; rows[1].querySelector('input').value = 'MUHAMMAD AHMAD';
    select(1); pn.classList.add('open'); pn.setAttribute('aria-hidden', 'false');
  }
  rows.forEach((r, i) => {
    const inp = r.querySelector('input');
    inp.addEventListener('focus', () => select(i));
    inp.addEventListener('input', () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z ]/g, '').replace(/ {2,}/g, ' '); select(i); });
    r.addEventListener('click', () => { if (cur !== i) select(i); });
  });
  $('jdGo').addEventListener('click', () => openFor(det.dataset.card));
  const close = () => { pn.classList.remove('open'); pn.setAttribute('aria-hidden', 'true'); };
  $('jnBack').addEventListener('click', close);
  const homeAll = () => { close(); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } ['jcPage', 'jcOrderPage', 'jcDetailPage'].forEach(i => { const p = $(i); if (p) { p.classList.remove('open'); p.setAttribute('aria-hidden', 'true'); } }); };
  $('jnHome').addEventListener('click', homeAll);
  ['jdHome', 'jcHome', 'joHome', 'jcBack'].forEach(id => { const el = $(id); if (el) el.addEventListener('click', close); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Order a new card (Virtual): Set preference page + Set expiry popup ---- */
(function () {
  const $ = id => document.getElementById(id);
  const pg = $('jpPage'), det = $('jcDetailPage'), goName = $('jnGo'); if (!pg || !det || !goName) return;
  const layer = $('jpLayer'), opts = [...document.querySelectorAll('#jpOpts .jp-opt')];
  const lim = $('jpLimit'), go = $('jpGo'), expV = $('jpExpV'), expBtn = $('jpExp');
  let chosen = '', draft = '';
  const set = (el, on) => { el.classList.toggle('open', on); el.setAttribute('aria-hidden', String(!on)); };
  const check = () => { go.disabled = !(chosen && +lim.value > 0); };
  const mark = v => { draft = v; opts.forEach(o => o.setAttribute('aria-checked', String(o.dataset.v === v))); };
  const openPop = () => { mark(chosen); layer.hidden = false; };
  const closePop = () => { layer.hidden = true; };
  const reset = () => { chosen = ''; draft = ''; lim.value = '25000'; $('jpMail').value = ''; expV.textContent = 'Set expiry'; expBtn.classList.remove('has'); mark(''); closePop(); check(); };
  goName.addEventListener('click', () => { if (det.dataset.card === 'virtual') { reset(); set(pg, true); } });
  lim.addEventListener('input', () => { let v = lim.value.replace(/\D/g, '').replace(/^0+/, ''); if (+v > 25000) v = '25000'; lim.value = v; check(); });
  expBtn.addEventListener('click', openPop);
  opts.forEach(o => o.addEventListener('click', () => mark(o.dataset.v)));
  layer.addEventListener('click', e => { if (e.target === layer) closePop(); });
  $('jpConfirm').addEventListener('click', () => { if (!draft) return; chosen = draft; expV.textContent = chosen; expBtn.classList.add('has'); closePop(); check(); });
  $('jpBack').addEventListener('click', () => { closePop(); set(pg, false); });
  const homeAll = () => { closePop(); ['jpPage', 'jnPage', 'jcDetailPage', 'jcOrderPage', 'jcPage'].forEach(i => { const p = $(i); if (p) set(p, false); }); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } };
  $('jpHome').addEventListener('click', homeAll);
  ['jnHome', 'jdHome', 'jcHome', 'joHome', 'jcBack'].forEach(id => { const el = $(id); if (el) el.addEventListener('click', () => { closePop(); set(pg, false); }); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) homeAll(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Order a New Card (Debit / PayPak): how do you want to receive card ---- */
(function () {
  const $ = id => document.getElementById(id);
  const pg = $('jlPage'), det = $('jcDetailPage'), goName = $('jnGo'); if (!pg || !det || !goName) return;
  const LOGO = '<span class="jv-logo">' + NX_BRAND.imgTag('', '') + '<b>' + nxName() + '</b></span>';
  const CARDS = {
    debit: { img: 'assets/img/nexora-card-virtual.png', logo: LOGO, num: '5465 24** **** ****' },
    paypak: { img: 'assets/img/paypak-card.png', logo: LOGO, num: '2205 88** **** ****' }
  };
  const set = (el, on) => { el.classList.toggle('open', on); el.setAttribute('aria-hidden', String(!on)); };
  goName.addEventListener('click', () => {
    const k = det.dataset.card, c = CARDS[k]; if (!c) return;
    const nm = ($('jnName') && $('jnName').textContent.trim()) || 'MUHAMMAD AHMAD';
    $('jlCard').innerHTML = '<div class="jv-card"><img class="jd-img" src="' + c.img + '" alt="">' + c.logo + '<span class="jv-num">' + c.num + '</span><span class="jl-name"></span></div>';
    pg.querySelector('.jl-name').textContent = nm;
    set(pg, true);
  });
  $('jlBack').addEventListener('click', () => set(pg, false));
  const homeAll = () => { ['jlPage', 'jnPage', 'jcDetailPage', 'jcOrderPage', 'jcPage'].forEach(i => { const p = $(i); if (p) set(p, false); }); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } };
  $('jlHome').addEventListener('click', homeAll);
  ['jnHome', 'jdHome', 'jcHome', 'joHome', 'jcBack'].forEach(id => { const el = $(id); if (el) el.addEventListener('click', () => set(pg, false)); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) homeAll(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();


/* ---------- Account > Tap -> "Device not compatible" popup ---------- */
(function () {
  const row = document.getElementById('maTapRow'), layer = document.getElementById('tapLayer'), ok = document.getElementById('tapOk');
  if (!row || !layer || !ok) return;
  const open = () => { layer.hidden = false; try { window.nxSound && window.nxSound.play('error'); } catch (e) {} };
  row.addEventListener('click', open);
  row.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  ok.addEventListener('click', () => { layer.hidden = true; });
})();

/* ---------- QR scanner (bottom nav QR tab): camera / gallery -> read name + number -> loader -> Money Transfer ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('qrPage'), nav = document.querySelector('.app > .bottom-nav'), qrTab = nav && nav.querySelector('.tab.qr');
  if (!page || !qrTab) return;
  const video = $('qrVideo'), cv = $('qrCanvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const sheet = $('qrSheet'), rec = $('qrRec'), badL = $('qrBadLayer');
  let stream = null, timer = 0, isOpen = false, torch = false, tt, fromQr = false, backed = false, busy = false, paused = false;
  const toast = m => { const e = $('qrToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); };

  /* ---- bottom nav copy inside the Recent Scans sheet (home closes the scanner) ---- */
  const clone = nav.cloneNode(true);
  clone.removeAttribute('id'); clone.classList.add('qr-nav');
  clone.querySelectorAll('.tab').forEach((t, i) => { t.classList.toggle('active', false); if (i === 0) t.addEventListener('click', () => close()); });
  sheet.appendChild(clone);
  /* 5 quick taps on the QR tab -> hidden "Full Page Scan" (see js/fullscan.js) */
  let tapN = 0, tapAt = 0;
  const tap5 = () => { const n = Date.now(); tapN = n - tapAt < 1500 ? tapN + 1 : 1; tapAt = n; if (tapN >= 5) { tapN = 0; if (window.nxFullScan) window.nxFullScan.open(); } };
  const cq = clone.querySelector('.tab.qr'); if (cq) cq.addEventListener('click', tap5);

  /* ---- reading the QR text: Raast / Nexora (EMV), JSON, vCard, "name|number", plain number ---- */
  const phoneIn = s => {
    s = String(s || '').replace(/[\s-]/g, '');
    const re = /(\+92|0092|92|0)?(3\d{9})(?!\d)/g; let m;
    while ((m = re.exec(s))) { const p = s[m.index - 1]; if (p && /\d/.test(p)) continue; return '0' + m[2]; }
    return '';
  };
  const tlv = s => {
    const o = []; let i = 0;
    while (i + 4 <= s.length) {
      const l = s.substr(i + 2, 2); if (!/^\d\d$/.test(l) || !/^\d\d$/.test(s.substr(i, 2))) return null;
      const n = parseInt(l, 10); if (i + 4 + n > s.length) return null;
      o.push([s.substr(i, 2), s.substr(i + 4, n)]); i += 4 + n;
    }
    return i === s.length && o.length ? o : null;
  };
  const emv = text => {
    const top = tlv(text); if (!top || !top.some(x => x[0] === '00')) return null;
    const leaves = [];
    const walk = (list, d) => list.forEach(([t, v]) => {
      const sub = d < 2 && ((+t >= 26 && +t <= 51) || t === '62') ? tlv(v) : null;
      if (sub) walk(sub, d + 1); else leaves.push([t, v, d]);
    });
    walk(top, 0);
    const n59 = top.find(x => x[0] === '59'), inner = leaves.filter(l => l[2] >= 1).map(l => l[1]), all = leaves.map(l => l[1]);
    let num = '';
    /* Nexora IBAN style account, e.g. PK57JCMA2402 + 92 + 3246135807 -> 03246135807 */
    const ibanPhone = v => { const m = /^PK\d{2}[A-Z]{4}\d{8,}$/i.test(v) && v.match(/(?:92)?(3\d{9})$/); return m ? '0' + m[1] : ''; };
    for (const v of all) { num = ibanPhone(v); if (num) break; }
    if (!num) for (const v of inner) { num = phoneIn(v); if (num) break; }
    if (!num) for (const v of all) { if (/^(?:\+?92|0)?3\d{9}$/.test(v.replace(/[\s-]/g, ''))) { num = phoneIn(v); if (num) break; } }
    if (!num) num = phoneIn(text);
    if (!num) { const a = all.find(v => /^\d{6,20}$/.test(v) || /^PK\d{2}[A-Z0-9]{20}$/i.test(v)); if (a) num = a; }
    if (!num) { const a = leaves.filter(l => (+l[0] >= 26 && +l[0] <= 51) || l[2] >= 1).map(l => l[1]).find(v => v.length >= 4 && !/^[a-z]+(\.[a-z]+)+$/i.test(v)); if (a) num = a; }
    return { name: n59 ? n59[1] : '', num };
  };
  const parse = raw => {
    const t = String(raw || '').trim(); if (!t) return null;
    let r = /^0002/.test(t) ? emv(t) : null, name = '', num = '';
    if (r) { name = r.name; num = r.num; }
    if (!r) {
      try {
        const j = JSON.parse(t);
        if (j && typeof j === 'object') {
          const g = (...k) => { for (const x of k) if (j[x] != null && j[x] !== '') return String(j[x]); return ''; };
          name = g('name', 'Name', 'accountTitle', 'title', 'merchant', 'n');
          const nn = g('number', 'mobile', 'phone', 'msisdn', 'account', 'num', 'p'); num = phoneIn(nn) || nn.replace(/\D/g, '');
        }
      } catch (e) {}
      if (!name && !num) {
        try { const u = new URL(t), q = k => u.searchParams.get(k) || ''; name = q('name') || q('n') || q('pn'); num = phoneIn(q('number') || q('mobile') || q('phone') || q('p') || q('pa') || u.pathname); } catch (e) {}
      }
      if (!name && !num) {
        const nm = t.match(/(?:^|[\n;,|&])\s*(?:name|fn|title|account\s*title)\s*[:=]\s*([^\n;,|&]+)/i);
        if (nm) name = nm[1].trim();
        num = phoneIn(t);
        if (num && !name) {
          const w = t.split(/[\n|;,]+/).map(s => s.trim()).find(s => /[A-Za-z]{2,}/.test(s) && !phoneIn(s) && !/^(https?:|tel:|mailto:|BEGIN|END|VERSION)/i.test(s));
          if (w) name = w;
        }
      }
    }
    /* any other QR: still show what it contains (site name for links, otherwise the text itself) */
    if (!name && !num) {
      try { const u = new URL(t); name = u.hostname.replace(/^www\./, '') || t; }
      catch (e) { name = t.replace(/\s+/g, ' '); }
    }
    name = String(name || '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 40);
    num = String(num || '').trim().slice(0, 40);
    return name || num ? { name, num } : null;
  };

  /* ---- recent scans (stored in this browser) ---- */
  const KEY = 'nxQrRecent_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = i => { try { const l = load().filter(x => !(x.p === i.num && x.n === i.name)); l.unshift({ n: i.name, p: i.num }); localStorage.setItem(KEY, JSON.stringify(l.slice(0, 8))); } catch (e) {} };
  const renderRec = () => {
    const l = load(); rec.textContent = '';
    if (!l.length) { const p = document.createElement('p'); p.textContent = 'No recent scans'; rec.appendChild(p); return; }
    l.forEach(x => {
      const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'), n = document.createElement('b'), m = document.createElement('em');
      b.type = 'button';
      i.textContent = ((x.n || '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('') || '#').toUpperCase();
      n.textContent = x.n || x.p; m.textContent = x.n ? x.p : '';
      s.appendChild(n); s.appendChild(m); b.appendChild(i); b.appendChild(s);
      b.addEventListener('click', () => go({ name: x.n, num: x.p }));
      rec.appendChild(b);
    });
  };

  /* ---- camera ---- */
  const stopLoop = () => { clearTimeout(timer); timer = 0; };
  const stopCam = () => {
    stopLoop();
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    video.srcObject = null; video.classList.remove('on'); torch = false; $('qrFlash').classList.remove('on');
  };
  const tick = () => {
    if (!isOpen || !stream || busy) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const w = 640, h = Math.round(video.videoHeight * w / video.videoWidth);
      cv.width = w; cv.height = h; cx.drawImage(video, 0, 0, w, h);
      const r = window.jsQR && jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (r && r.data) { found(r.data); return; }
    }
    timer = setTimeout(tick, 130);
  };
  let myMode = false;
  const startCam = async () => {
    if (myMode) return;
    if (stream || paused) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Camera not available. Use the gallery button to scan a QR image'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (!isOpen) { s.getTracks().forEach(t => t.stop()); return; }
      stream = s; video.srcObject = s; await video.play().catch(() => {}); video.classList.add('on'); stopLoop(); tick();
    } catch (e) { toast('Allow camera access to scan, or use the gallery button'); }
  };

  /* ---- result handling ---- */
  const found = text => {
    stopLoop();
    /* a QR saved from the admin "Saved QR Records" (Full Page Scan) -> its saved name / number / till id */
    const rec = window.nxQrBook && window.nxQrBook.find(text);
    if (rec) { const b = parse(text) || {}; go({ name: rec.name || b.name || '', num: rec.num || b.num || rec.till || '' }); return; }
    const info = parse(text);
    if (!info) { busy = true; badL.hidden = false; try { window.nxSound && window.nxSound.play('error'); } catch (e) {} return; }
    go(info);
  };
  const go = info => {
    busy = true; save(info); stopCam();
    const ll = $('loginLoader'); ll.innerHTML = logoLoader('Please wait'); ll.hidden = false;
    setTimeout(() => {
      ll.hidden = true; fromQr = true; backed = false;
      if (window.nxQrPay) window.nxQrPay(info.name, info.num); else if (window.nxSendTo) window.nxSendTo(info.name, info.num);
      close();
    }, 1500);
  };
  $('qrBadOk').addEventListener('click', () => { badL.hidden = true; busy = false; if (isOpen) { stopLoop(); tick(); } });

  const decodeImg = file => new Promise(res => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      let out = '';
      for (const max of [1000, 1600, 600]) {
        const s = Math.min(1, max / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s));
        cv.width = w; cv.height = h; cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
        const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
        if (r && r.data) { out = r.data; break; }
      }
      URL.revokeObjectURL(url); res(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(''); };
    img.src = url;
  });
  $('qrGal').addEventListener('click', () => { if (!busy) $('qrFile').click(); });
  $('qrFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    const t = await decodeImg(f);
    /* saved QR -> straight to the amount page; anything else -> Full Page Scan editor with this photo (read, edit, Done to save) */
    if (t && window.nxQrBook && window.nxQrBook.find(t)) { found(t); return; }
    if (window.nxFullScan && window.nxFullScan.openImage) { window.nxFullScan.openImage(f); return; }
    if (t) found(t); else toast('No QR code found in this image');
  });

  /* ---- buttons ---- */
  $('qrFlash').addEventListener('click', async () => {
    const tr = stream && stream.getVideoTracks()[0], caps = tr && tr.getCapabilities ? tr.getCapabilities() : {};
    if (!caps.torch) { toast('Flash is not available'); return; }
    try { torch = !torch; await tr.applyConstraints({ advanced: [{ torch }] }); $('qrFlash').classList.toggle('on', torch); } catch (e) { torch = false; toast('Flash is not available'); }
  });
  $('qrTill').addEventListener('click', () => toast('Till ID is not available in this demo'));
  $('qrTag').addEventListener('click', () => toast('Not available in this demo'));
  $('qrStar').addEventListener('click', () => toast('Favorite QR codes are not available in this demo'));
  /* ---- My QR tab ---- */
  const crc16 = str => { let c = 0xFFFF; for (let i = 0; i < str.length; i++) { c ^= str.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); };
  const tl = (t, v) => t + String(v.length).padStart(2, '0') + v;
  let genN = 0;
  const myText = () => {         /* Raast style EMV text: name + IBAN of the profile (the scanner above reads the same format) */
    const nm = ($('pfName').textContent || 'Demo User').trim().slice(0, 25), iban = ($('pfIban').textContent || '').trim();
    let d = tl('00', '01') + tl('01', '11') + tl('26', tl('00', 'com.p2pqrpay') + tl('01', iban)) + tl('52', '0000') + tl('53', '586') + tl('58', 'PK') + tl('59', nm) + tl('60', 'PK') + '6304';
    return d + crc16(d);
  };
  const qrSvg = text => {
    const q = qrcode(0, 'H'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 2; let p = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    const L = n + m * 2, w = Math.round(L * .24);
    return '<svg viewBox="0 0 ' + L + ' ' + L + '" shape-rendering="crispEdges"><path d="' + p + '" fill="#111"/>' +
      '<rect x="' + (L / 2 - w / 2 - .6) + '" y="' + (L / 2 - w / 2 - .6) + '" width="' + (w + 1.2) + '" height="' + (w + 1.2) + '" rx="1.6" fill="#fff"/></svg>' +
      '<img data-nx-logo class="qm-mk" alt="" draggable="false" src="' + NX_BRAND.logo() + '" style="width:' + (w / L * 100 * .78).toFixed(1) + '%">';
  };
  const renderMy = () => {
    const nm = ($('pfName').textContent || '').trim(), acc = ($('pfAcc').textContent || '').trim();
    $('qmName').textContent = nm; $('qmNum').textContent = acc.slice(-4);
    const av = $('qmAv'), ph = window.nxProfilePhoto ? window.nxProfilePhoto() : '';
    $('qmIni').textContent = Array.from(nm.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0] || '')).slice(0, 2).join('').toUpperCase();
    av.classList.toggle('has', !!ph); av.style.backgroundImage = ph ? 'url("' + ph + '")' : '';
    $('qmCode').innerHTML = qrSvg(myText());
  };
  const setTab = t => {
    const my = t === 'my'; if (my === myMode) return; myMode = my;
    page.classList.toggle('my', my); $('qrTabScan').classList.toggle('on', !my); $('qrTabMy').classList.toggle('on', my); $('qrMy').hidden = !my;
    if (my) { stopCam(); $('qrToast').classList.remove('show'); renderMy(); } else if (isOpen && !busy && !paused) startCam();
  };
  $('qrTabMy').addEventListener('click', () => setTab('my'));
  $('qrTabScan').addEventListener('click', () => setTab('scan'));
  $('qmGen').addEventListener('click', () => { const c = $('qmCode'); c.classList.add('spin'); setTimeout(() => { genN++; renderMy(); c.classList.remove('spin'); toast('New QR generated'); }, 450); });
  $('qmMer').addEventListener('click', () => toast('Become a Merchant is not available in this demo'));
  $('qmShare').addEventListener('click', async () => {
    try {
      const svg = $('qmCode').querySelector('svg'), im = $('qmCode').querySelector('img');
      const W = 720, c = document.createElement('canvas'); c.width = W; c.height = W + 180; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      const pic = new Image(); pic.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="' + (W - 80) + '" height="' + (W - 80) + '" '));
      await pic.decode(); x.drawImage(pic, 40, 40, W - 80, W - 80);
      const lg = new Image(); lg.src = NX_BRAND.logo(); await lg.decode().catch(() => {});
      const lw = (W - 80) * .17, ar = (lg.naturalWidth / lg.naturalHeight) || 1.5, lh = lw / ar; if (lg.naturalWidth) x.drawImage(lg, W / 2 - lw / 2, W / 2 - lh / 2, lw, lh);
      x.fillStyle = '#1d1d21'; x.textAlign = 'center'; x.font = '600 34px "Work Sans",Arial,sans-serif'; x.fillText($('qmName').textContent, W / 2, W + 50);
      x.fillStyle = '#6b6b70'; x.font = '400 26px "Work Sans",Arial,sans-serif'; x.fillText('Scan to send money via RAAST', W / 2, W + 100);
      const blob = await new Promise(r => c.toBlob(r, 'image/png')), f = new File([blob], NX_BRAND.fileName() + '-My-QR.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'My QR' }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('QR image saved');
    } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share the QR'); }
  });
  const toggleSheet = () => { sheet.classList.toggle('up'); if (sheet.classList.contains('up')) renderRec(); };
  $('qrGrip').addEventListener('click', toggleSheet); $('qrRecT').addEventListener('click', toggleSheet);

  /* ---- open / close ---- */
  const openScanner = () => {
    if (isOpen) return; isOpen = true; busy = false; badL.hidden = true;
    setTab('scan'); page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); sheet.classList.remove('up'); renderRec(); startCam();
  };
  function close() { isOpen = false; page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); stopCam(); sheet.classList.remove('up'); }
  qrTab.addEventListener('click', openScanner);
  qrTab.addEventListener('click', tap5);
  $('qrBack').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen && badL.hidden) close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if (isOpen && !busy && !paused) startCam(); });

  window.nxQr = {
    pause: () => { paused = true; stopCam(); },
    resume: () => { paused = false; if (isOpen && !busy) startCam(); },
    parse, toast, myText, isOpen: () => isOpen, open: () => openScanner()
  };

  /* back from the amount page returns to the scanner; finishing the payment goes home as usual */
  const mtf = $('mtfPage');
  if (mtf) {
    $('mtfBack').addEventListener('click', () => { backed = true; }, true);
    new MutationObserver(() => {
      if (mtf.getAttribute('aria-hidden') === 'true' && fromQr) { const b = backed; fromQr = false; backed = false; if (b) openScanner(); }
    }).observe(mtf, { attributes: true, attributeFilter: ['aria-hidden'] });
  }
})();


/* ---- My Favorites page (opened from every "My Favorites" tile) ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('fvPage'); if (!page) return;
  const set = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); };
  document.querySelectorAll('.mt-item[data-k="fav"]').forEach(b => b.addEventListener('click', () => set(true)));
  page.querySelectorAll('.fv-chips button').forEach(b => b.addEventListener('click', () => { page.querySelectorAll('.fv-chips button').forEach(x => x.classList.toggle('on', x === b)); }));
  $('fvBack').addEventListener('click', () => set(false));
  $('fvHome').addEventListener('click', () => { set(false); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) set(false); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();


/* ---------- shared popup: 5 quick taps on a number box -> type the recipient's name (+ optional number) ---------- */
(function () {
  window.nxNamePopup = function (c) {
    const layer = document.createElement('div');
    layer.className = 'pf-layer mr-layer'; layer.hidden = true;
    layer.innerHTML = '<div class="mr-card" role="dialog" aria-label="Add recipient"><div class="mr-t">Add recipient</div>' +
      '<label>Name</label><input type="text" class="np-name" maxlength="24" autocomplete="off" placeholder="Enter name">' +
      '<label>' + c.label + ' (optional)</label><input type="text" class="np-num" autocomplete="off" placeholder="' + c.ph + '">' +
      '<p class="mr-err" hidden></p><div class="mr-act"><button type="button" class="np-cancel">Cancel</button><button type="button" class="np-ok">Okey</button></div></div>';
    c.page.appendChild(layer);
    const q = k => layer.querySelector(k), nm = q('.np-name'), nu = q('.np-num'), er = q('.mr-err');
    const open = () => { nm.value = ''; nu.value = ''; er.hidden = true; layer.hidden = false; if (document.activeElement) document.activeElement.blur(); setTimeout(() => nm.focus(), 80); };
    nm.addEventListener('input', () => { nm.value = nm.value.replace(/[^A-Za-z .'-]/g, '').replace(/\s{2,}/g, ' '); er.hidden = true; });
    nu.addEventListener('input', () => { nu.value = c.filter(nu.value); er.hidden = true; });
    q('.np-cancel').addEventListener('click', () => { layer.hidden = true; });
    layer.addEventListener('click', e => { if (e.target === layer) layer.hidden = true; });
    q('.np-ok').addEventListener('click', () => {
      const name = nm.value.trim().replace(/\s+/g, ' '), num = nu.value.trim();
      if (!name) { er.textContent = 'Enter recipient name'; er.hidden = false; return; }
      if (num && !c.valid(num)) { er.textContent = typeof c.err === 'function' ? c.err() : c.err; er.hidden = false; return; }
      layer.hidden = true; c.done(name.toUpperCase(), num);
    });
    let taps = 0, tt;
    c.box.addEventListener('click', () => { taps++; clearTimeout(tt); if (taps >= 5) { taps = 0; open(); return; } tt = setTimeout(() => { taps = 0; }, 600); });
  };
})();

/* ---------- Money Transfer > Other Wallet: "Via Other Wallet" page ---------- */
(function () {
  const $ = id => document.getElementById(id), page = $('owPage'), tile = document.querySelector('#mtLayer .mt-item[data-k="wallet"]');
  if (!page || !tile) return;
  const LIMIT = 100000;
  const WALLETS = [['HUBPAY PRIVATE LIMITED', '#dde6fa', '#2c5bd1', 'hubpay'], ['Digitt+', '#fde3d3', '#d9541e', 'digitt'], ['RUPIN', '#d8f3f0', '#0e9486', 'rupin'], ['Upaisa', '#ffe9d1', '#e07b00', 'upaisa'], ['Easypaisa Bank Limited', '#d9f2e3', '#0f8a4c', 'easypaisa'], ['Opay', '#e7e0fa', '#6a3fd1', 'opay'], ['KEENU', '#fbd3de', '#e6195a', 'keenu'], ['Payvay', '#d9ece5', '#0d6b4b', 'payvay'], ['OneZapp', '#fff0c2', '#b07a00', 'onezapp'], ['Yap', '#d6eefb', '#0a7bb8', 'yap'], ['NayaPay', '#dde6fa', '#2c5bd1', 'nayapay'], ['SADAPAY', '#fde3d3', '#d9541e', 'sadapay'], ['Konnect', '#d8f3f0', '#0e9486', 'konnect'], ['aik Digital', '#ffe9d1', '#e07b00', 'aik'], ['HBL MfB Wallet', '#d9f2e3', '#0f8a4c', 'hblmfb']];
  window.NX_WALLETS = WALLETS.map(w => w[0]);
  const PURPOSES = window.NX_PURPOSES;
  let wallet = '', purpose = 'Others', tt, sheetKind = '';
  const toast = m => { const e = $('owToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); };
  const fmt = v => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const amount = () => parseFloat($('owAmt').value) || 0;
  const rvSub = t => { const s = document.querySelector('#rvPage h1 small'); if (s) s.textContent = t; };
  function check() {
    const a = amount(), n = $('owNum').value, ok = /^03\d{9}$/.test(n), bal = window.getTestBalance ? window.getTestBalance() : Infinity;
    $('owOk').hidden = !ok;
    $('owSendT').textContent = 'Send Rs.' + (a > 0 ? ' ' + fmt(a) : '');
    let err = '';
    if (a > LIMIT) err = 'Amount exceeds your remaining debit limit';
    else if (a + (window.nxFeeFor ? window.nxFeeFor('wallet', wallet, a) : 0) > bal) err = 'Insufficient balance';
    $('owErr').hidden = !err; $('owErr').textContent = err; $('owLim').hidden = !!err;
    $('owSend').disabled = !(wallet && ok && a > 0 && !err);
  }
  function setWallet(w) { wallet = w; $('owWalT').textContent = w || 'Select Other Wallet'; $('owWalT').classList.toggle('ph', !w); }
  function setPurpose(p) { purpose = p; $('owPurT').textContent = p; }
  function tab(rec) {
    $('owTabRec').classList.toggle('on', rec); $('owTabFav').classList.toggle('on', !rec);
    $('owRec').hidden = !rec; $('owFav').hidden = rec;
  }
  /* bottom sheet for Wallet / Purpose */
  function openSheet(kind) {
    sheetKind = kind;
    const isW = kind === 'wallet', cur = isW ? wallet : purpose, tick = '<svg viewBox="0 0 24 24"><path d="m5.500 12.500 4.200 4.200 8.800-9"/></svg>';
    $('owSt').textContent = isW ? 'Select Other Wallet' : 'Select Purpose';
    $('owList').innerHTML = isW
      ? WALLETS.map(w => '<button type="button" data-v="' + w[0] + '">' + (w[3] ? '<img src="assets/img/ow/' + w[3] + '.png" alt="">' : '<i style="background:' + w[1] + ';color:' + w[2] + '">' + w[0][0].toUpperCase() + '</i>') + '<span>' + w[0] + '</span>' + (cur === w[0] ? tick : '') + '</button>').join('')
      : PURPOSES.map(p => '<button type="button" data-v="' + p + '"><span>' + p + '</span>' + (cur === p ? tick : '') + '</button>').join('');
    $('owBk').classList.add('on'); $('owSheet').classList.add('on'); $('owSheet').setAttribute('aria-hidden', 'false');
  }
  function closeSheet() { $('owBk').classList.remove('on'); $('owSheet').classList.remove('on'); $('owSheet').setAttribute('aria-hidden', 'true'); }
  function open() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // closes the Money Transfer popup
    setWallet(''); setPurpose('Others');
    $('owNum').value = ''; $('owNum').dataset.nm = ''; $('owNum').dataset.src = ''; $('owAmt').value = '';
    tab(false); closeSheet(); check(); $('owScroll').scrollTop = 0;
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
  }
  const close = () => { closeSheet(); page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); document.activeElement && document.activeElement.blur(); rvSub('Via ' + nxName() + ' Wallet'); };
  tile.addEventListener('click', open);
  window.nxRepeatOw = (w, num, nm, amt, pu) => { open(); setWallet(w || ''); setPurpose(pu || 'Others'); $('owNum').value = num || ''; $('owNum').dataset.nm = nm || ''; $('owNum').dataset.src = 'recent'; $('owAmt').value = String(amt); check(); };
  $('owBack').addEventListener('click', close); $('owHome').addEventListener('click', close);
  document.addEventListener('nxmtfclose', close);   // payment finished / Home from the receipt
  $('owTabFav').addEventListener('click', () => tab(false)); $('owTabRec').addEventListener('click', () => tab(true));
  $('owRec').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    setWallet(b.dataset.w); $('owNum').value = b.dataset.p; $('owNum').dataset.nm = b.dataset.n; $('owNum').dataset.src = 'recent'; check(); toast('Recipient selected');
  }));
  $('owWal').addEventListener('click', () => openSheet('wallet'));
  $('owPur').addEventListener('click', () => openSheet('purpose'));
  $('owBk').addEventListener('click', closeSheet);
  $('owList').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (sheetKind === 'wallet') { setWallet(b.dataset.v); if ($('owNum').dataset.src !== 'manual') $('owNum').dataset.nm = ''; } else setPurpose(b.dataset.v);
    closeSheet(); check();
  });
  $('owNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11); if (e.target.dataset.src !== 'manual') e.target.dataset.nm = ''; check(); });
  window.nxNamePopup({ page, box: $('owNum').closest('.mtf-box'), label: 'Mobile number', ph: '03XXXXXXXXX', filter: v => v.replace(/\D/g, '').slice(0, 11), valid: v => /^03\d{9}$/.test(v), err: 'Enter a valid 11-digit mobile number',
    done: (name, num) => { const i = $('owNum'); i.dataset.nm = name; i.dataset.src = 'manual'; if (num) i.value = num; check(); toast('Recipient name saved'); } });
  $('owAmt').addEventListener('input', e => { let v = e.target.value.replace(/[^0-9.]/g, ''); const d = v.indexOf('.'); if (d > -1) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, '').slice(0, 2); e.target.value = v; check(); });
  $('owInfo').addEventListener('click', () => toast('Enter the 11-digit wallet mobile number (03XXXXXXXXX)'));
  $('owPlus').addEventListener('click', () => toast('Favorites are not available in this demo'));
  /* Send -> same Review & Confirm -> PIN -> receipt steps as the other transfers */
  $('owSend').addEventListener('click', () => {
    if (!window.nxQrConfirm) return;
    rvSub('Via Other Wallet');
    window.nxFeeNext = window.nxFeeFor ? window.nxFeeFor('wallet', wallet, amount()) : 0;
    window.nxQrConfirm($('owNum').dataset.nm || '', $('owNum').value, String(amount()));
    window.nxBankCtx = { bank: wallet, acc: $('owNum').value, nm: $('owNum').dataset.nm || '', kind: 'ow' };
    { const nv = $('owNum').value; $('rvNum').innerHTML = String(wallet).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '<br>' + '*'.repeat(Math.max(nv.length - 4, 0)) + nv.slice(-4); }   // wallet name + hidden number
    const loy = $('rvLoy'); if (loy) loy.hidden = true;   // loyalty points do not apply to wallet transfers
    window.nxSetPurpose(purpose); const oth = $('rvOther'); if (oth) oth.hidden = false;
  });
})();


/* ---------- Money Transfer > Bank Transfer: "Via Bank Transfer" page ---------- */
(function () {
  const $ = id => document.getElementById(id), page = $('bkPage'), tile = document.querySelector('#mtLayer .mt-item[data-k="bank"]');
  if (!page || !tile) return;
  const LIMIT = 100000, IMG = 'assets/img/bk/';
  /* order as in the real app's Select Bank list (no duplicates) */
  const BANKS = [['ABHI Microfinance Bank Limited', 'abhi'], ['Al Baraka Bank', 'albaraka'], ['Allied Bank', 'allied'], ['Apna Microfinance Bank', 'apna'], ['Askari Bank', 'askari'], ['Bank Al Habib', 'alhabib'], ['Bank Alfalah', 'alfalah'], ['Bank Islami', 'islami'], ['Bank Makramah', 'makramah'], ['Bank of Khyber', 'khyber'], ['Bank of Punjab', 'punjab'], ['Burj Bank', 'burj'], ['Digitt+', 'digitt'], ['Dubai Islamic Bank', 'dib'], ['Easypaisa Bank Limited', 'easypaisa'], ['Faysal Bank Limited', 'faysal'], ['First Women Bank Ltd', 'fwbl'], ['HBL MFB', 'hblmfb'], ['Habib Bank Limited', 'hbl'], ['Habib Metro Bank', 'metro'], ['Halan Microfinance Bank', 'halan'], ['HugoBank Limited', 'hugo'], ['JS Bank Limited - Zindigi', 'js'], ['KASB Bank', 'kasb'], ['Khushali Bank', 'khushali'], ['Meezan Bank Limited', 'meezan'], ['RUPIN', 'rupin'], ['Raqami Islamic Digital Bank', 'raqami'], ['SADAPAY', 'sadapay'], ['Samba Bank Limited', 'samba'], ['Sindh Bank', 'sindh'], ['Soneri Bank', 'soneri'], ['Standard Chartered Bank', 'stanchart'], ['U Microfinance Bank', 'umfb'], ['United Bank Limited', 'ubl'], ['ZTBL', 'ztbl']];
  window.NX_BANKS = BANKS.map(b => b[0]);
  const SHORT = { 'United Bank Limited': 'UBL', 'Habib Bank Limited': 'HBL' };
  const PURPOSES = window.NX_PURPOSES;
  let bank = '', purpose = 'Others', tt;
  const toast = m => { const e = $('bkToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); };
  const fmt = v => v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const esc = t => String(t).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const amount = () => parseFloat($('bkAmt').value) || 0;
  /* account-number length of each bank (DEMO values: edit here, default 14 digits) */
  const LEN = { 'United Bank Limited': 13, 'Allied Bank': 16, 'Bank Al Habib': 16, 'Bank of Punjab': 16, 'Standard Chartered Bank': 11, 'SADAPAY': 11, 'RUPIN': 11 };
  const lenOf = b => LEN[b] || 14;
  const isIban = v => /^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(v);
  const accOk = v => isIban(v) || (!!bank && new RegExp('^\\d{' + lenOf(bank) + '}$').test(v));   // green tick: IBAN or exactly this bank's digits
  const accValid = v => isIban(v) || (bank ? new RegExp('^\\d{' + lenOf(bank) + '}$').test(v) : /^\d{8,20}$/.test(v));
  const rvSub = t => { const x = document.querySelector('#rvPage h1 small'); if (x) x.textContent = t; };
  function check() {
    const a = amount(), v = $('bkAcc').value, ok = accOk(v), bal = window.getTestBalance ? window.getTestBalance() : Infinity;
    $('bkOk').hidden = !ok;
    $('bkSendT').textContent = 'Send Rs.' + (a > 0 ? ' ' + fmt(a) : '');
    let err = '';
    if (a > LIMIT) err = 'Amount exceeds your remaining debit limit';
    else if (a + (window.nxFeeFor ? window.nxFeeFor('bank', bank, a) : 0) > bal) err = 'Insufficient balance';
    $('bkErr').hidden = !err; $('bkErr').textContent = err; $('bkLim').hidden = !!err;
    $('bkSend').disabled = !(bank && ok && a > 0 && !err);
  }
  const setBank = b => { bank = b; $('bkBnkT').textContent = b || 'Select Bank'; $('bkBnkT').classList.toggle('ph', !b); };
  const setPurpose = p => { purpose = p; $('bkPurT').textContent = p; };
  function tab(rec) {
    $('bkTabRec').classList.toggle('on', rec); $('bkTabFav').classList.toggle('on', !rec);
    $('bkRec').hidden = !rec; $('bkFav').hidden = rec;
  }
  function renderBanks() {
    const q = $('bkSrch').value.trim().toLowerCase();
    const rows = BANKS.filter(b => !q || b[0].toLowerCase().includes(q));
    $('bkList').innerHTML = rows.length ? rows.map(b => '<button type="button" data-v="' + esc(b[0]) + '"><img src="' + IMG + b[1] + '.png" alt=""><span>' + esc(b[0]) + '</span></button>').join('') : '<div class="bk-none">No bank found</div>';
  }
  function closeSheets() { ['bkBk'].forEach(i => $(i).classList.remove('on')); ['bkSheet', 'bkPSheet'].forEach(i => { $(i).classList.remove('on'); $(i).setAttribute('aria-hidden', 'true'); }); }
  function openSheet(id) { $('bkBk').classList.add('on'); $(id).classList.add('on'); $(id).setAttribute('aria-hidden', 'false'); }
  function openBank() { $('bkSrch').value = ''; renderBanks(); $('bkList').scrollTop = 0; openSheet('bkSheet'); }
  function openPurpose() {
    const tick = '<svg viewBox="0 0 24 24"><path d="m5.500 12.500 4.200 4.200 8.800-9"/></svg>';
    $('bkPList').innerHTML = PURPOSES.map(p => '<button type="button" data-v="' + p + '"><span>' + p + '</span>' + (purpose === p ? tick : '') + '</button>').join('');
    openSheet('bkPSheet');
  }
  function open() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));   // closes the Money Transfer popup
    setBank(''); setPurpose('Others'); $('bkAcc').value = ''; $('bkAcc').dataset.nm = ''; $('bkAcc').dataset.src = ''; $('bkAmt').value = '';
    tab(false); closeSheets(); check(); $('bkScroll').scrollTop = 0;
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
  }
  const close = () => {
    closeSheets(); page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); document.activeElement && document.activeElement.blur();
    rvSub('Via ' + nxName() + ' Wallet'); const oth = $('rvOther'); if (oth) oth.hidden = true;
  };
  tile.addEventListener('click', open);
  window.nxRepeatBk = (b, acc, nm, amt, pu) => { open(); setBank(b || ''); setPurpose(pu || 'Others'); $('bkAcc').value = acc || ''; $('bkAcc').dataset.nm = nm || ''; $('bkAcc').dataset.src = 'recent'; $('bkAmt').value = String(amt); check(); };
  $('bkBack').addEventListener('click', close); $('bkHome').addEventListener('click', close);
  document.addEventListener('nxmtfclose', close);   // payment finished / Home from the receipt
  $('bkTabFav').addEventListener('click', () => tab(false)); $('bkTabRec').addEventListener('click', () => tab(true));
  $('bkRec').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    setBank(b.dataset.b); $('bkAcc').value = b.dataset.a; $('bkAcc').dataset.nm = b.dataset.n; $('bkAcc').dataset.src = 'recent'; check(); toast('Recipient selected');
  }));
  $('bkBnk').addEventListener('click', openBank);
  $('bkPur').addEventListener('click', openPurpose);
  $('bkBk').addEventListener('click', closeSheets);
  $('bkSrch').addEventListener('input', renderBanks);
  $('bkList').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setBank(b.dataset.v); if ($('bkAcc').dataset.src !== 'manual') $('bkAcc').dataset.nm = ''; capAcc(); closeSheets(); check(); });
  $('bkPList').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setPurpose(b.dataset.v); closeSheets(); });
  const capAcc = () => { let v = $('bkAcc').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24); if (bank && /^\d/.test(v)) v = v.replace(/\D/g, '').slice(0, lenOf(bank)); $('bkAcc').value = v; };   // digits only, up to this bank's length
  $('bkAcc').addEventListener('input', e => { capAcc(); if (e.target.dataset.src !== 'manual') e.target.dataset.nm = ''; check(); });
  window.nxNamePopup({ page, box: $('bkAcc').closest('.mtf-box'), label: 'Account number', ph: 'Account number / IBAN', filter: v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24), valid: accValid, err: () => bank ? 'Enter a valid ' + lenOf(bank) + '-digit account number or IBAN' : 'Enter a valid account number or IBAN',
    done: (name, num) => { const i = $('bkAcc'); i.dataset.nm = name; i.dataset.src = 'manual'; if (num) { i.value = num; capAcc(); } check(); toast('Recipient name saved'); } });
  $('bkAmt').addEventListener('input', e => { let v = e.target.value.replace(/[^0-9.]/g, ''); const d = v.indexOf('.'); if (d > -1) v = v.slice(0, d + 1) + v.slice(d + 1).replace(/\./g, '').slice(0, 2); e.target.value = v; check(); });
  $('bkInfo').addEventListener('click', () => toast('Enter the account number or 24-character IBAN (PK..)'));
  $('bkPlus').addEventListener('click', () => toast('Favorites are not available in this demo'));
  /* Send -> same Review & Confirm -> PIN -> receipt steps as the other transfers */
  $('bkSend').addEventListener('click', () => {
    if (!window.nxQrConfirm) return;
    const acc = $('bkAcc').value, masked = '*'.repeat(Math.max(acc.length - 4, 0)) + acc.slice(-4);
    rvSub('Via Bank Transfer');
    window.nxFeeNext = window.nxFeeFor ? window.nxFeeFor('bank', bank, amount()) : 0;
    window.nxQrConfirm($('bkAcc').dataset.nm || '', acc, String(amount()));
    window.nxBankCtx = { bank, acc, nm: $('bkAcc').dataset.nm || '' };
    const loy = $('rvLoy'); if (loy) loy.hidden = true;
    $('rvNum').innerHTML = esc(SHORT[bank] || bank) + '<br>' + masked;
    window.nxSetPurpose(purpose); $('rvOther').hidden = false;
  });
})();



/* ---- Gift Hub (bottom-nav gift tab) ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('ghPage'), nav = document.querySelector('.app > .bottom-nav'), tab = nav && nav.querySelector('.tab.gift');
  if (!page || !tab) return;
  const set = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); };
  const clone = nav.cloneNode(true); clone.classList.add('gh-nav'); clone.querySelector('.tab').innerHTML = '<svg viewBox="0 0 24 24"><path d=\"M2.5 11.8 12 3.6l9.5 8.2\"/><path d=\"M5.6 11.8v8.7h4.2v-5.4q0-.9.9-.9h2.4q.9 0 .9.9v5.4h4.2v-8.7\"/></svg>';
  clone.querySelectorAll('.tab').forEach((t, i) => { t.classList.remove('active'); if (i === 0) t.addEventListener('click', () => set(false)); });
  const g = clone.querySelector('.tab.gift'); if (g) g.classList.add('active');
  page.appendChild(clone);
  tab.addEventListener('click', () => set(true));
  let tt; page.querySelectorAll('.gh-tiles button').forEach(b => b.addEventListener('click', () => { const e = $('ghToast'); e.textContent = 'This feature is not available in this demo'; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); }));
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) set(false); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();


/* ---- Favorites Management page (bottom-nav star tab + My Account row) ---- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('fmPage'), nav = document.querySelector('.app > .bottom-nav'), tab = nav && nav.querySelector('.tab[aria-label="Favorites"]');
  if (!page || !tab) return;
  const set = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); };
  const clone = nav.cloneNode(true); clone.classList.add('fm-nav'); clone.querySelector('.tab').innerHTML = '<svg viewBox="0 0 24 24"><path d=\"M2.5 11.8 12 3.6l9.5 8.2\"/><path d=\"M5.6 11.8v8.7h4.2v-5.4q0-.9.9-.9h2.4q.9 0 .9.9v5.4h4.2v-8.7\"/></svg>';
  clone.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  const star = clone.querySelector('.tab[aria-label="Favorites"]'); if (star) star.classList.add('active');
  clone.querySelector('.tab[aria-label="Home"]').addEventListener('click', () => set(false));
  clone.querySelector('.tab.gift').addEventListener('click', () => { set(false); tab.parentNode.querySelector('.tab.gift').click(); });
  page.appendChild(clone);
  tab.addEventListener('click', () => set(true));
  const gf = document.querySelector('.gh-nav .tab[aria-label="Favorites"]');
  if (gf) gf.addEventListener('click', () => { const g = $('ghPage'); g.classList.remove('open'); g.setAttribute('aria-hidden', 'true'); set(true); });
  document.querySelectorAll('.ma-row[data-n="Favorites Management"]').forEach(r => r.addEventListener('click', () => set(true)));
  $('fmBack').addEventListener('click', () => set(false));
  $('fmHome').addEventListener('click', () => { set(false); const x = $('myAcct'); if (x) { x.classList.remove('open'); x.setAttribute('aria-hidden', 'true'); } });
  let tt; $('fmAdd').addEventListener('click', () => { const e = $('fmToast'); e.textContent = 'This feature is not available in this demo'; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) set(false); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Admin panel: 7. Brand (name, logo, loader, brand pack export / import) ---- */
(function () {
  const page = document.getElementById('tbPage'), B_ = window.NX_BRAND; if (!page || !B_) return;
  const $ = id => document.getElementById(id);
  let tt; const toast = m => { const e = $('tbToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2600); };
  const done = msg => { toast(msg); setTimeout(() => location.reload(), 900); };     // reload = every text / image picks up the new brand
  const fail = e => toast((e && e.message) || 'Kuch masla aa gaya');
  const fill = () => { $('brName').value = B_.hasCustom().name ? B_.name() : ''; };
  $('maTestDot').addEventListener('click', fill); fill();

  $('brApply').addEventListener('click', () => {
    const v = $('brName').value.trim();
    if (v.length < 2) { toast('Naam kam az kam 2 harf ka likhein'); return; }
    if (!B_.setName(v)) { toast('Save nahi hua (storage full)'); return; }
    done('Name applied: ' + v);
  });
  $('brName').addEventListener('keydown', e => { if (e.key === 'Enter') $('brApply').click(); });

  $('brExp').addEventListener('click', async () => {
    try {
      const b = await B_.exportZip(), a = document.createElement('a');
      a.href = URL.createObjectURL(b); a.download = B_.fileName() + '-brand-pack.zip';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Brand pack exported');
    } catch (e) { fail(e); }
  });
  $('brImp').addEventListener('click', () => $('brFile').click());
  $('brFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const got = await B_.importZip(f); done('Imported: ' + got.join(', ')); } catch (er) { fail(er); }
  });
  $('brLogoB').addEventListener('click', () => $('brLogoF').click());
  $('brLoadB').addEventListener('click', () => $('brLoadF').click());
  const ext = f => (/\.([a-z0-9]+)$/i.exec(f.name) || [, ''])[1];
  $('brLogoF').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { if (await B_.setLogo(f, ext(f))) done('Logo applied'); else toast('Save nahi hua (file bari hai)'); } catch (er) { fail(er); }
  });
  $('brLoadF').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { if (await B_.setLoader(f, ext(f))) done('Loader applied'); else toast('Save nahi hua (file bari hai)'); } catch (er) { fail(er); }
  });
  $('brReset').addEventListener('click', () => { B_.reset('all'); done('Default restored'); });
})();

/* ---- Admin panel: 8. Links (editable external links) ---- */
window.nxLinks = (function () {
  const KEY = 'nxLinks_v1', DEF = { deals: 'https://example.com/nexora-discounts' };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const api = {
    DEF, get: k => load()[k] || DEF[k],
    set(k, v) { const o = load(); if (v) o[k] = v; else delete o[k]; try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
  };
  const inp = document.getElementById('lkDeals'); if (!inp) return api;
  const $ = id => document.getElementById(id);
  let tt; const toast = m => { const e = $('tbToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2200); };
  const fill = () => { inp.value = load().deals || ''; };
  $('maTestDot').addEventListener('click', fill); fill();
  $('lkSave').addEventListener('click', () => {
    let v = inp.value.trim();
    if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    try { if (v) new URL(v); } catch (e) { toast('Link sahi nahi hai'); return; }
    api.set('deals', v); inp.value = v; toast(v ? 'Link saved' : 'Default link restored');
  });
  $('lkReset').addEventListener('click', () => { api.set('deals', ''); fill(); toast('Default link restored'); });
  return api;
})();

/* ---------- Account Limits page (My Account > account card arrow / Account Limits row) ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('limPage'); if (!page) return;
  const show = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); if (on) { page.querySelector('.lim-scroll').scrollTop = 0; paint('m'); } };
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
  const DATA = {
    d: { s: [0, 100000], r: [0, 100000] },
    m: { s: [222, 300000], r: [220, 300000] },
    y: { s: [269644.1, 3600000], r: [283826, 3600000] }
  };
  function ring(p, used, tot) {
    const pct = Math.round(used / tot * 100);
    $(p + 'Pct').textContent = pct + '%';
    $(p + 'Arc').setAttribute('stroke-dasharray', Math.min(100, used / tot * 100) + ' 100');
    $(p + 'Used').textContent = 'Rs. ' + fmt(used);
    $(p + 'Tot').textContent = 'Rs. ' + fmt(tot);
  }
  function paint(k) {
    ring('limS', DATA[k].s[0], DATA[k].s[1]); ring('limR', DATA[k].r[0], DATA[k].r[1]);
    page.querySelectorAll('#limTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
  }
  page.querySelectorAll('#limTabs button').forEach(b => b.addEventListener('click', () => paint(b.dataset.k)));
  const open = e => { if (e) e.stopPropagation(); show(true); };
  const acc = document.querySelector('.ma-acc'); if (acc) { acc.addEventListener('click', open); acc.setAttribute('role', 'button'); acc.tabIndex = 0; acc.addEventListener('keydown', e => { if (e.key === 'Enter') open(e); }); }
  const row = $('maLimRow'); if (row) { row.addEventListener('click', open); row.addEventListener('keydown', e => { if (e.key === 'Enter') open(e); }); }
  $('limBack').addEventListener('click', () => show(false));
  paint('m');
})();

/* ---------- Upgrade Account page (Upgrade on My Account card / Account Limits) ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('upPage'); if (!page) return;
  const show = on => { page.classList.toggle('open', on); page.setAttribute('aria-hidden', String(!on)); if (on) page.querySelector('.up-scroll').scrollTop = 0; };
  const open = e => { if (e) { e.stopPropagation(); e.preventDefault(); } show(true); };
  [document.querySelector('.ma-card .ma-upgrade'), document.querySelector('.lim-up')].forEach(b => { if (b) b.addEventListener('click', open); });
  $('upBack').addEventListener('click', () => show(false));
  $('upHome').addEventListener('click', () => {
    show(false);
    const lim = $('limPage'); if (lim) { lim.classList.remove('open'); lim.setAttribute('aria-hidden', 'true'); }
    const ma = $('myAcct'); if (ma && ma.classList.contains('open') && $('maBack')) $('maBack').click();
  });
  // tap the header icon to flip between the two offer layouts (ADA/FDA  <->  ADRA/Digital Account)
  $('upIco').addEventListener('click', () => { page.dataset.v = page.dataset.v === '1' ? '2' : '1'; });
})();

(function () {
  const how = document.getElementById('upHow'), hd = document.getElementById('upHowHd'); if (!how || !hd) return;
  const tog = () => { const on = how.classList.toggle('open'); hd.setAttribute('aria-expanded', String(on)); };
  hd.addEventListener('click', tog);
  hd.addEventListener('keydown', e => { if (e.key === 'Enter') tog(); });
  const reset = () => { how.classList.remove('open'); hd.setAttribute('aria-expanded', 'false'); };
  [document.querySelector('.ma-card .ma-upgrade'), document.querySelector('.lim-up')].forEach(b => { if (b) b.addEventListener('click', reset); });
})();

/* ---------- Upgrade Requirements popup: ADA/FDA -> 3 points, ADRA/Digital Account -> 4 points ---------- */
(function () {
  const page = document.getElementById('upPage'), ov = document.getElementById('rqOv'); if (!page || !ov) return;
  const show = (on, n) => { if (n) ov.dataset.n = n; ov.classList.toggle('open', on); ov.setAttribute('aria-hidden', String(!on)); };
  page.querySelectorAll('.up-v1 .up-card').forEach(c => c.addEventListener('click', () => show(true, '3')));
  // 4th point: ADRA (1st card of the 2nd layout) = Remitter's Relationship, Digital Account (2nd card) = Proof of income
  const P4 = [
    ['Remitter\u2019s Relationship', 'Define your relationship with remitter'],
    ['Proof of income', 'Please upload your proof of income as per the categories provided.']
  ];
  page.querySelectorAll('.up-v2 .up-card').forEach((c, i) => c.addEventListener('click', () => {
    document.getElementById('rqT4').textContent = P4[i][0]; document.getElementById('rqP4').textContent = P4[i][1]; show(true, '4');
  }));
  page.querySelectorAll('.up-card').forEach(c => { c.setAttribute('role', 'button'); c.tabIndex = 0; c.addEventListener('keydown', e => { if (e.key === 'Enter') c.click(); }); });
  document.getElementById('rqNext').addEventListener('click', () => { if (window.nxLiveNext) window.nxLiveNext(); else show(false); });
  ov.addEventListener('click', e => { if (e.target === ov) show(false); });
  ['upBack', 'upHome'].forEach(id => document.getElementById(id).addEventListener('click', () => show(false)));
  [document.querySelector('.ma-card .ma-upgrade'), document.querySelector('.lim-up')].forEach(b => { if (b) b.addEventListener('click', () => show(false)); });
})();

/* ---------- Live Selfie flow: Next (Upgrade Requirements) -> countdown 4..0 -> hold phone / face not found -> processing -> result popup ---------- */
(function () {
  const $ = id => document.getElementById(id);
  const page = $('lvPage'), row = $('rqLive'); if (!page || !row) return;
  const vid = $('lvVid'), bg = $('lvBg'), prog = $('lvProg'), num = $('lvNum'), title = $('lvTitle');
  let stream = null, token = 0, done = false;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const setS = (s, t) => { page.dataset.s = s; if (t) title.textContent = t; };
  const setP = p => prog.style.strokeDasharray = Math.max(0, Math.min(100, p)) + ' 100';
  const stopCam = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } vid.srcObject = null; bg.srcObject = null; };
  const closePage = () => { page.classList.remove('open', 'still', 'bad'); page.setAttribute('aria-hidden', 'true'); stopCam(); };
  async function startCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'unsupported';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      [vid, bg].forEach(v => { v.srcObject = stream; const p = v.play && v.play(); if (p && p.catch) p.catch(() => {}); });
      return 'ok';
    } catch (e) { return 'denied'; }
  }
  async function flow() {
    const my = ++token;
    page.classList.remove('still', 'bad'); page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
    setS('count', 'Position your face'); setP(0); num.textContent = '4';
    const cam = await startCam(); if (my !== token) return;
    if (cam === 'unsupported') page.classList.add('still');   // no camera API (e.g. plain http): demo with the profile photo
    if (cam === 'denied') page.classList.add('bad');
    // countdown 4 .. 0
    for (let n = 4; n >= 0; n--) { num.textContent = n; await wait(1000); if (my !== token) return; }
    page.classList.remove('bad');
    // capture: ring fills while a face is visible, red "Face not Found" when it is not
    setS('hold', 'Keep your phone vertically');
    const ok = await new Promise(res => {
      let p = 0, lost = 0, last = Date.now(); const t0 = last;
      const iv = setInterval(() => {
        if (my !== token) { clearInterval(iv); return res(null); }
        const now = Date.now(), dt = now - last; last = now;
        const f = cam === 'ok' ? window.NX_FACE.detect(vid) : cam === 'unsupported';
        if (f) { lost = 0; if (page.dataset.s === 'nf') setS('hold', 'Keep your phone vertically'); p += dt / 40; }
        else { lost += dt; if (lost > 700 && page.dataset.s !== 'nf') { setS('nf', 'Face not Found'); p = 0; } }
        setP(p);
        if (p >= 100) { clearInterval(iv); res(true); }
        else if (now - t0 > 15000) { clearInterval(iv); res(false); }
      }, 110);
    });
    if (ok === null) return;
    // processing (+ face match with the faces saved in Admin Panel > 9. Face Verification)
    let vr = { status: 'off' };
    if (ok) { setS('proc', 'Please wait processing selfie'); setP(100); }
    else { page.classList.add('bad'); setS('proc', 'Please wait processing selfie'); }
    const vp = (ok && cam === 'ok' && window.NX_FM && window.NX_FM.active()) ? window.NX_FM.verify(vid).then(r => { vr = r; }) : Promise.resolve();
    await Promise.all([wait(2600), vp]); if (my !== token) return;
    closePage();
    if (!ok || vr.status === 'noface' || vr.status === 'error') $('lvFailLayer').hidden = false;
    else if (vr.status === 'nomatch') $('lvNmLayer').hidden = false;
    else $('lvOkLayer').hidden = false;
  }
  $('lvOkBtn').addEventListener('click', () => { $('lvOkLayer').hidden = true; done = true; row.classList.add('done'); });
  $('lvFailBtn').addEventListener('click', () => { $('lvFailLayer').hidden = true; });
  $('lvNmBtn').addEventListener('click', () => { $('lvNmLayer').hidden = true; });
  // Next on the Upgrade Requirements popup
  window.nxLiveNext = () => { if (done) { const l = $('lcLayer'); if (l) l.hidden = false; } else flow(); };
  const reset = () => { token++; done = false; row.classList.remove('done'); closePage(); $('lvOkLayer').hidden = true; $('lvFailLayer').hidden = true; $('lvNmLayer').hidden = true; };
  ['upBack', 'upHome'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', reset); });
  [document.querySelector('.ma-card .ma-upgrade'), document.querySelector('.lim-up')].forEach(b => { if (b) b.addEventListener('click', reset); });
})();


/* ---------- Admin panel: 9. Face Verification + 10. Fingerprint (test) ---------- */
(function () {
  const $ = id => document.getElementById(id), FM = window.NX_FM; if (!$('fcSec') || !FM) return;
  let tt; const toast = m => { const e = $('tbToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2600); };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const list = $('fcList'), cam = $('fcCam'), vid = $('fcVid'), hint = $('fcHint'), btns = $('fcBtns');
  let stream = null, busy = false;
  function paint() {
    const a = FM.load();
    $('fcCount').textContent = a.length + (a.length === 1 ? ' face saved' : ' faces saved');
    $('fcOn').setAttribute('aria-checked', String(FM.enabled()));
    list.innerHTML = a.length ? '' : '<div class="qb-none">Abhi koi face save nahi hai.</div>';
    a.forEach(r => {
      const row = document.createElement('div'); row.className = 'qb-row fc-row';
      row.innerHTML = '<img class="fc-th" alt="" src="' + r.thumb + '"><div class="fc-mid"><input class="tb-in" maxlength="24" autocomplete="off" value="' + esc(r.name) + '" aria-label="Face name"><button type="button" class="qb-del">Delete</button></div>';
      row.querySelector('input').addEventListener('change', e => FM.rename(r.id, e.target.value.trim() || r.name));
      row.querySelector('.qb-del').addEventListener('click', () => { FM.remove(r.id); paint(); toast('Face deleted'); });
      list.appendChild(row);
    });
  }
  const stop = () => { if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; } vid.srcObject = null; cam.hidden = true; btns.hidden = false; };
  const loadFail = () => toast('Face model load nahi hua - app ko http/https (ya localhost) se kholein');
  async function save(src, label) {
    if (busy) return false; busy = true;
    try {
      toast('Scanning face...');
      const r = await FM.describe(src);
      if (!r) { toast('Chehra nahi mila - saaf roshni me dobara try karein'); return false; }
      const near = FM.load().some(x => FM.dist(r.d, x.d) < FM.TH);
      FM.add(label, r); paint(); toast(near ? 'Face saved (ye pehle se save hua face lagta hai)' : 'Face saved');
      return true;
    } catch (e) { loadFail(); return false; } finally { busy = false; }
  }
  $('fcOn').addEventListener('click', () => { const on = $('fcOn').getAttribute('aria-checked') !== 'true'; FM.setEnabled(on); paint(); });
  $('fcAdd').addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Camera sirf https ya localhost par chalta hai'); return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
    } catch (e) { toast('Camera permission allow karein'); return; }
    vid.srcObject = stream; vid.play().catch(() => {}); cam.hidden = false; btns.hidden = true; hint.textContent = 'Chehra circle ke samne rakhein';
    FM.ready().catch(loadFail);
  });
  $('fcCancel').addEventListener('click', stop);
  $('fcSnap').addEventListener('click', async () => { if (!stream || busy) return; if (await save(vid, '')) stop(); });   // camera stays open if no face was found
  const fp = $('fpOk');
  const fpPaint = () => fp.setAttribute('aria-checked', String(window.nxFpMatch ? window.nxFpMatch() : true));
  fp.addEventListener('click', () => { const on = fp.getAttribute('aria-checked') !== 'true'; try { localStorage.setItem('nxFpOk_v1', on ? '1' : '0'); } catch (e) {} fpPaint(); });
  $('maTestDot').addEventListener('click', () => { paint(); fpPaint(); });
  $('tbBack').addEventListener('click', stop);
  paint(); fpPaint();
})();


/* ---------- Admin panel: 11. Receipt - "Hide Details" option on/off ---------- */
(function () {
  const sw = document.getElementById('rcHideOn'); if (!sw) return;
  const K = 'nxRcHide_v1';
  window.nxRcHide = () => { try { return localStorage.getItem(K) !== '0'; } catch (e) { return true; } };
  sw.setAttribute('aria-checked', String(window.nxRcHide()));
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    try { localStorage.setItem(K, on ? '1' : '0'); } catch (e) {}
  });
})();


/* ---------- Admin panel: 12. Profile (photo, name, phone, CNIC, email) ---------- */
(function () {
  const $ = id => document.getElementById(id); if (!$('pdSec')) return;
  const KEY = 'nxAdminProfile_v1';
  const DEF = { name: 'Muhammad Muzammil Hassan', phone: '03001234567', cnic: '35202-*******-1', email: 'waqas.awan@gmail.com' };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const store = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); return true; } catch (e) { return false; } };
  let tt; const toast = m => { const e = $('tbToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2400); };
  const digits = v => String(v).replace(/\D/g, '');
  const fmtCnic = d => d.slice(0, 13).replace(/^(\d{5})(\d{1,7})(\d?)$/, (m, a, b, c) => a + '-' + b + (c ? '-' + c : ''));
  const maskCnic = d => d.slice(0, 5) + '-*******-' + d.slice(12, 13);
  function apply() {
    const o = load(), P = window.nxProfile;
    const name = o.name || DEF.name, phone = o.phone || DEF.phone, email = o.email || DEF.email;
    if (P) P.setName(name);
    $('pfEmail').textContent = email;
    $('pfAcc').textContent = phone;
    $('pfIban').textContent = 'PK12JCMA07' + phone;
    $('pfCnic').textContent = o.cnic ? maskCnic(digits(o.cnic)) : DEF.cnic;
    if (P) { if (o.photo === '') P.setPhoto(null); else if (o.photo) P.setPhoto(o.photo); }
  }
  function thumb() {
    const o = load(), u = o.photo === '' ? '' : (o.photo || 'assets/img/me.jpg'), t = $('pdThumb');
    t.style.backgroundImage = u ? 'url("' + u + '")' : ''; t.classList.toggle('none', !u);
  }
  function fill() {
    const o = load();
    $('pdName').value = o.name || ''; $('pdPhone').value = o.phone || ''; $('pdCnic').value = o.cnic ? fmtCnic(digits(o.cnic)) : ''; $('pdMail').value = o.email || '';
    thumb();
  }
  $('pdPhone').addEventListener('input', e => { e.target.value = digits(e.target.value).slice(0, 11); });
  $('pdCnic').addEventListener('input', e => { e.target.value = fmtCnic(digits(e.target.value)); });
  $('pdUpload').addEventListener('click', () => $('pdFile').click());
  $('pdFile').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const S = 480, c = document.createElement('canvas'); c.width = c.height = S;
        const m = Math.min(im.width, im.height), sx = (im.width - m) / 2, sy = (im.height - m) / 2;
        c.getContext('2d').drawImage(im, sx, sy, m, m, 0, 0, S, S);
        const o = load(); o.photo = c.toDataURL('image/jpeg', .86);
        if (!store(o)) { toast('Photo save nahi hui (browser storage full)'); return; }
        apply(); thumb(); toast('Profile photo saved');
      };
      im.onerror = () => toast('Photo open nahi hui');
      im.src = r.result;
    };
    r.readAsDataURL(f); e.target.value = '';
  });
  $('pdRemove').addEventListener('click', () => { const o = load(); o.photo = ''; store(o); apply(); thumb(); toast('Profile photo removed'); });
  $('pdSave').addEventListener('click', () => {
    const name = $('pdName').value.trim().replace(/\s+/g, ' '), phone = digits($('pdPhone').value), cn = digits($('pdCnic').value), mail = $('pdMail').value.trim();
    if (name && name.length < 2) { toast('Name bohat chhota hai'); return; }
    if (phone && !/^03\d{9}$/.test(phone)) { toast('Phone 03XXXXXXXXX (11 digits) hona chahiye'); return; }
    if (cn && cn.length !== 13) { toast('CNIC 13 digits ka hona chahiye'); return; }
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { toast('Email sahi nahi hai'); return; }
    const o = load();
    [['name', name], ['phone', phone], ['cnic', cn ? fmtCnic(cn) : ''], ['email', mail]].forEach(([k, v]) => { if (v) o[k] = v; else delete o[k]; });
    if (!store(o)) { toast('Save nahi hua'); return; }
    apply(); fill(); toast('Profile saved');
  });
  $('pdReset').addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch (e) {}
    apply(); window.nxProfile && window.nxProfile.setPhoto('assets/img/me.jpg'); fill(); toast('Profile reset');
  });
  $('maTestDot').addEventListener('click', fill);
  setTimeout(() => { apply(); fill(); }, 0);
})();

/* ---- Reward Hub: header "Reward Hub" + Rewards Hub banner open the page; both buttons show the Oops popup ---- */
(function () {
  const page = document.getElementById('rhPage'); if (!page) return;
  const err = document.getElementById('rhErrLayer');
  const open = () => { page.classList.add('open'); page.setAttribute('aria-hidden', 'false'); };
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); err.hidden = true; };
  const showErr = () => { err.hidden = false; try { window.nxSound && window.nxSound.play('error'); } catch (e) {} };
  document.querySelectorAll('.userline .reward, .promo-rewards').forEach(el => {
    el.style.cursor = 'pointer';
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'button');
    el.addEventListener('click', e => { e.preventDefault(); open(); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') open(); });
  });
  document.getElementById('rhBack').addEventListener('click', close);
  document.getElementById('rhHome').addEventListener('click', close);
  document.getElementById('rhSub').addEventListener('click', showErr);
  document.getElementById('rhLoy').addEventListener('click', showErr);
  document.getElementById('rhErrBtn').addEventListener('click', () => { err.hidden = true; });
  const session = document.querySelector('.session-layer');
  if (session) new MutationObserver(() => { if (!session.hidden) close(); }).observe(session, { attributes: true, attributeFilter: ['hidden'] });
})();

/* ---- Admin 14: Receive Money (simulate money arriving from a bank account / other wallet) ---- */
(function () {
  const $ = id => document.getElementById(id); if (!$('rmSec')) return;
  let type = 'bank', last = null, tt;
  const toast = m => { const e = $('tbToast'); if (!e) return; e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2400); };
  const digits = v => String(v).replace(/\D/g, '');
  const mask = a => { a = String(a).replace(/\s/g, ''); if (/^PK\d{2}/i.test(a)) return 'PK' + '*'.repeat(Math.max(a.length - 6, 0)) + a.slice(-4); return a.length > 6 ? a.slice(0, 2) + '*'.repeat(a.length - 6) + a.slice(-4) : a; };
  const money = n => { const p = n.toFixed(2).split('.'); return [p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','), p[1]]; };
  const fillList = () => {
    const names = (type === 'bank' ? window.NX_BANKS : window.NX_WALLETS) || [];
    $('rmWho').innerHTML = names.map(n => '<option value="' + n.replace(/"/g, '&quot;') + '">' + n + '</option>').join('');
    $('rmSAcc').placeholder = type === 'bank' ? 'Sender account number / IBAN' : 'Sender wallet number (03xx...)';
  };
  const syncMine = () => { $('rmMyName').value = ($('pfName').textContent || '').trim(); $('rmMyNum').value = ($('pfAcc').textContent || '').trim(); };
  document.querySelectorAll('#rmSec [data-t]').forEach(b => b.addEventListener('click', () => { type = b.dataset.t; document.querySelectorAll('#rmSec [data-t]').forEach(x => x.classList.toggle('on', x === b)); fillList(); }));
  $('rmMyNum').addEventListener('input', e => { e.target.value = digits(e.target.value).slice(0, 11); });
  $('rmSAcc').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase(); });
  $('rmAmt').addEventListener('input', e => { let v = e.target.value.replace(/[^\d.]/g, ''); const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '').slice(0, 2); e.target.value = v; });
  $('tbPage').addEventListener('transitionend', () => { if ($('tbPage').classList.contains('open')) { syncMine(); if (!$('rmWho').options.length) fillList(); } });
  $('rmSec').querySelector('.tb-sh').addEventListener('click', () => { syncMine(); if (!$('rmWho').options.length) fillList(); });
  $('rmSend').addEventListener('click', () => {
    const myN = $('rmMyName').value.trim(), myP = digits($('rmMyNum').value), sn = $('rmSName').value.trim(), sa = $('rmSAcc').value.trim(), amt = parseFloat($('rmAmt').value);
    if (!sn) return toast('Sender name likhen');
    if (sa.length < 6) return toast('Sender account / number likhen');
    if (!(amt > 0)) return toast('Amount likhen');
    // my own name / number changed here -> save it as the profile so the new one shows everywhere (not the old one)
    if ((myN && myN !== ($('pfName').textContent || '').trim()) || (myP.length === 11 && myP !== ($('pfAcc').textContent || '').trim())) {
      if (myN) $('pdName').value = myN; if (myP.length === 11) $('pdPhone').value = myP; $('pdSave').click(); syncMine();
    }
    const d = new Date(), p2 = n => String(n).padStart(2, '0'), M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const tid = '4652' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'), m = money(amt), who = $('rmWho').value;
    const rec = { recv: true, when: M[d.getMonth()] + ' ' + d.getDate() + ',' + d.getFullYear() + ' at ' + p2(d.getHours()) + ':' + p2(d.getMinutes()), main: 'Rs. ' + m[0], dec: '.' + m[1],
      name: sn, acc: 'Account # ' + mask(sa), bankLine: who, tid, fromName: ($('pfName').textContent || '').trim(), fromAcc: ($('pfAcc').textContent || '').trim() };
    const tx = { id: tid, dir: 'in', amt: Math.round(amt * 100) / 100, sub: 'RAAST Credit', name: sn, acc: mask(sa), dt: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes()), ttl: 'Money Transfer', cat: 'Money Transfer', rec };
    if (window.nxAddTx) window.nxAddTx(tx);
    if (window.nxCreditBalance) window.nxCreditBalance(tx.amt);
    last = tx;
    const r = $('rmRes'); r.hidden = false;
    r.innerHTML = '<b>Rs. ' + m[0] + '.' + m[1] + ' received</b><span>from ' + sn + ' &middot; ' + who + '</span><div><button type="button" id="rmRc">Open receipt</button><button type="button" id="rmHist">Open History</button></div>';
    $('rmRc').onclick = () => { if (window.nxReceipt) window.nxReceipt.open(rec, 'hist'); };
    $('rmHist').onclick = () => { $('tbBack').click(); const row = $('maTxRow'); if (row) setTimeout(() => row.click(), 350); };
    $('rmSAcc').value = ''; $('rmAmt').value = '';
    toast('Money received');
  });
  fillList();
})();

/* ---- Admin 16: Transfer Fee / Tax per bank / wallet (amount ranges, unlimited rows) ---- */
(function () {
  const $ = id => document.getElementById(id); if (!$('feSec')) return;
  const KEY = 'nxFees_v1';
  let cfg = {}; try { cfg = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { cfg = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); return true; } catch (e) { return false; } };
  const calc = (slabs, amt) => {
    if (!slabs || !slabs.length || !(amt > 0)) return 0;
    for (let i = 0; i < slabs.length; i++) { const s = slabs[i]; if (amt >= s.from && (s.to == null || amt <= s.to)) return s.pct ? Math.round(amt * s.fee) / 100 : s.fee; }
    return 0;
  };
  window.nxFeeFor = (kind, name, amt) => calc(cfg[kind + '|' + name], amt);

  let kind = 'bank', sel = new Set(), rows = [{ from: '', to: '', fee: '', pct: false }], tt;
  const toast = m => { const e = $('tbToast'); if (!e) return; e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2400); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const names = () => ((kind === 'bank' ? window.NX_BANKS : window.NX_WALLETS) || []).filter((n, i, a) => a.indexOf(n) === i);
  const key = n => kind + '|' + n;
  const num = v => { const n = parseFloat(String(v).replace(/,/g, '')); return isNaN(n) ? NaN : n; };
  const fmt = n => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

  function drawList() {
    const q = $('feSearch').value.trim().toLowerCase();
    $('feList').innerHTML = names().filter(n => !q || n.toLowerCase().indexOf(q) >= 0).map(n => {
      const c = cfg[key(n)];
      return '<div class="fe-it' + (sel.has(key(n)) ? ' on' : '') + '" data-n="' + esc(n) + '"><i class="fe-cb"></i><b>' + esc(n) + '</b><span>' + (c && c.length ? c.length + ' range' + (c.length > 1 ? 's' : '') : 'Free') + '</span></div>';
    }).join('') || '<div class="fe-none">Koi nahi mila</div>';
    const cnt = Array.from(sel).filter(k => k.indexOf(kind + '|') === 0).length, all = sel.size;
    $('feCnt').textContent = all + ' selected' + (all !== cnt ? ' (' + cnt + ' yahan)' : '');
    $('feApply').textContent = 'Apply to selected (' + all + ')';
  }
  function drawRows() {
    $('feRows').innerHTML = rows.map((r, i) => '<div class="fe-row" data-i="' + i + '">' +
      '<input class="tb-in" data-f="from" inputmode="decimal" placeholder="0" value="' + esc(r.from) + '">' +
      '<input class="tb-in" data-f="to" inputmode="decimal" placeholder="no limit" value="' + esc(r.to) + '">' +
      '<input class="tb-in" data-f="fee" inputmode="decimal" placeholder="Fee" value="' + esc(r.fee) + '">' +
      '<button type="button" class="fe-u' + (r.pct ? ' pct' : '') + '" data-u="1">' + (r.pct ? '%' : 'Rs') + '</button>' +
      '<button type="button" class="fe-x" data-x="1" aria-label="Remove">&times;</button></div>').join('');
    testShow();
  }
  const parsed = () => {   // -> slabs array or error text
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]; if (r.from === '' && r.to === '' && r.fee === '') continue;
      const f = r.from === '' ? 0 : num(r.from), t = r.to === '' ? null : num(r.to), fe = num(r.fee);
      if (isNaN(f) || f < 0) return 'Row ' + (i + 1) + ': From galat hai';
      if (t !== null && (isNaN(t) || t < f)) return 'Row ' + (i + 1) + ': To, From se chhota hai';
      if (isNaN(fe) || fe < 0) return 'Row ' + (i + 1) + ': Fee likhen';
      out.push({ from: f, to: t, fee: fe, pct: !!r.pct });
    }
    if (!out.length) return 'Kam az kam ek range likhen';
    out.sort((a, b) => a.from - b.from);
    return out;
  };
  function testShow() {
    const a = num($('feTest').value), p = parsed();
    $('feTestR').textContent = !(a > 0) ? '-' : (typeof p === 'string' ? '?' : 'Fee Rs. ' + fmt(calc(p, a)) + '  |  Total Rs. ' + fmt(a + calc(p, a)));
  }
  function loadFrom(k) {   // one account selected -> show its saved ranges for editing
    const c = cfg[k]; if (!c || !c.length) return;
    rows = c.map(s => ({ from: String(s.from), to: s.to == null ? '' : String(s.to), fee: String(s.fee), pct: !!s.pct })); drawRows();
  }
  document.querySelectorAll('#feSec [data-k]').forEach(b => b.addEventListener('click', () => { kind = b.dataset.k; document.querySelectorAll('#feSec [data-k]').forEach(x => x.classList.toggle('on', x === b)); $('feSearch').value = ''; drawList(); }));
  $('feSearch').addEventListener('input', drawList);
  $('feList').addEventListener('click', e => {
    const it = e.target.closest('.fe-it'); if (!it) return; const k = key(it.dataset.n);
    sel.has(k) ? sel.delete(k) : sel.add(k); drawList();
    if (sel.size === 1) loadFrom(Array.from(sel)[0]);
  });
  $('feAll').addEventListener('click', () => { const q = $('feSearch').value.trim().toLowerCase(); names().filter(n => !q || n.toLowerCase().indexOf(q) >= 0).forEach(n => sel.add(key(n))); drawList(); });
  $('feNone').addEventListener('click', () => { sel.clear(); drawList(); });
  $('feRows').addEventListener('input', e => { const r = e.target.closest('.fe-row'); if (!r || !e.target.dataset.f) return; e.target.value = e.target.value.replace(/[^\d.]/g, ''); rows[+r.dataset.i][e.target.dataset.f] = e.target.value; testShow(); });
  $('feRows').addEventListener('click', e => {
    const r = e.target.closest('.fe-row'); if (!r) return; const i = +r.dataset.i;
    if (e.target.closest('[data-u]')) { rows[i].pct = !rows[i].pct; drawRows(); }
    else if (e.target.closest('[data-x]')) { rows.splice(i, 1); if (!rows.length) rows.push({ from: '', to: '', fee: '', pct: false }); drawRows(); }
  });
  $('feAdd').addEventListener('click', () => { const last = rows[rows.length - 1], lt = last ? num(last.to) : NaN; rows.push({ from: isNaN(lt) ? '' : String(Math.round((lt + 0.01) * 100) / 100), to: '', fee: '', pct: false }); drawRows(); });
  $('feTest').addEventListener('input', e => { e.target.value = e.target.value.replace(/[^\d.]/g, ''); testShow(); });
  $('feApply').addEventListener('click', () => {
    if (!sel.size) return toast('Pehle bank / wallet chunen');
    const p = parsed(); if (typeof p === 'string') return toast(p);
    sel.forEach(k => { cfg[k] = JSON.parse(JSON.stringify(p)); });
    toast(save() ? 'Fee set: ' + sel.size + ' account' + (sel.size > 1 ? 's' : '') : 'Save nahi ho saka'); drawList();
  });
  $('feFree').addEventListener('click', () => {
    if (!sel.size) return toast('Pehle bank / wallet chunen');
    sel.forEach(k => { delete cfg[k]; }); save(); toast('Selected ab Free hain'); drawList();
  });
  $('feSec').querySelector('.tb-sh').addEventListener('click', () => { drawList(); drawRows(); });
  drawList(); drawRows();
})();
