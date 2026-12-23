/* QR payment: "Enter Amount to Pay" page.
   QR scan -> loader -> this page (scanned name on top, keypad with "." for paisa) -> Continue -> Review & Confirm -> PIN -> receipt */
(function () {
  const $ = id => document.getElementById(id), page = $('qaPage');
  if (!page) return;
  const LIMIT = 100000;
  let val = '', name = '', num = '', tt;
  const toast = m => { const e = $('qaToast'); e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); };
  const comma = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const amount = () => parseFloat(val) || 0;
  function update() {
    const dot = val.indexOf('.'), ip = dot < 0 ? val : val.slice(0, dot);
    $('qaVal').textContent = val === '' ? '0' : comma(ip || '0') + (dot < 0 ? '' : '.' + val.slice(dot + 1));
    $('qaVal').classList.toggle('empty', val === '');
    const a = amount(), bal = window.getTestBalance ? window.getTestBalance() : Infinity;
    let err = '';
    if (a > LIMIT) err = 'Amount exceeds your remaining debit limit';
    else if (a > bal) err = 'Insufficient balance';
    $('qaLim').textContent = err || 'You have a daily debit limit of Rs. 100,000.00';
    $('qaLim').classList.toggle('err', !!err);
    $('qaGo').disabled = !(a > 0 && !err);
  }
  function press(k) {
    if (k === 'del') val = val.slice(0, -1);
    else if (k === '.') { if (val.indexOf('.') < 0) val = (val || '0') + '.'; }
    else {
      const dot = val.indexOf('.');
      if (dot > -1) { if (val.length - dot > 2) return; }
      else if (val.replace(/^0+/, '').length >= 7) return;
      val = val === '0' ? k : val + k;
    }
    update();
  }
  function open(nm, n) {
    val = ''; name = String(nm || '').trim(); num = String(n || '').trim();
    $('qaName').textContent = name || num || 'Merchant';
    update();
    page.classList.add('open'); page.setAttribute('aria-hidden', 'false');
  }
  const close = () => { page.classList.remove('open'); page.setAttribute('aria-hidden', 'true'); };
  window.nxQrPay = open;

  $('qaPad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b.dataset.k); });
  $('qaGo').addEventListener('click', () => {
    if ($('qaGo').disabled || !window.nxQrConfirm) return;
    window.nxQrConfirm(name, num, val.replace(/\.$/, ''));
  });
  $('qaBack').addEventListener('click', () => { close(); if (window.nxQr && window.nxQr.open) window.nxQr.open(); });
  $('qaHome').addEventListener('click', close);
  $('qaHelp').addEventListener('click', () => toast('Help is not available in this demo'));
  document.addEventListener('nxmtfclose', close);        // payment finished / Home from Review & Confirm
  document.addEventListener('keydown', e => {
    const rv = $('rvPage');
    if (!page.classList.contains('open') || (rv && rv.classList.contains('open'))) return;
    if (/^[0-9.]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') $('qaGo').click();
  });
})();
