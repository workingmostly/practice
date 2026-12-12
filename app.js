/* Practice vision site. Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Settings. Everything you may want to change lives here.
     ------------------------------------------------------------------ */
  var CONFIG = {
    currency: '£',
    pricePerClient: 2,   // per active client, per month
    monthlyCap: 100,     // the most a coach pays in a month. 0 = no cap
    trialDays: 30,
    formEndpoint: '',    // URL that accepts a JSON POST of { email }. Empty = preview mode: nothing is sent.
    icons: {
      macro: ''          // path to Macro's app icon, e.g. 'icons/macro.png'. Empty = the placeholder "M" tile
    }
  };

  var doc = document;
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function money(n) {
    var whole = Math.abs(n - Math.round(n)) < 0.005;
    return CONFIG.currency + n.toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  }
  function costFor(clients) {
    var cost = clients * CONFIG.pricePerClient;
    return CONFIG.monthlyCap > 0 ? Math.min(cost, CONFIG.monthlyCap) : cost;
  }

  /* ---------- prices on the page ---------- */
  $$('[data-price]').forEach(function (n) { n.textContent = money(CONFIG.pricePerClient); });
  $$('[data-cap]').forEach(function (n) { n.textContent = money(CONFIG.monthlyCap); });
  $$('[data-trial]').forEach(function (n) { n.textContent = CONFIG.trialDays; });
  $$('[data-cost]').forEach(function (n) { n.textContent = money(costFor(+n.getAttribute('data-cost'))); });
  if (!CONFIG.monthlyCap) {
    $$('[data-cap]').forEach(function (n) { var li = n.closest('li'); if (li) li.hidden = true; });
  }

  /* ---------- price slider ---------- */
  var range = doc.getElementById('clients-range');
  var out = doc.getElementById('clients-out');
  var cost = doc.getElementById('calc-cost');
  function updateCalc() {
    var n = +range.value;
    out.textContent = n;
    cost.textContent = money(costFor(n));
    range.setAttribute('aria-valuetext', n + ' clients, ' + money(costFor(n)) + ' a month');
  }
  if (range) { range.addEventListener('input', updateCalc); updateCalc(); }

  /* ---------- Macro icon, once supplied ---------- */
  if (CONFIG.icons.macro) {
    $$('[data-app="macro"]').forEach(function (n) {
      var img = doc.createElement('img');
      img.src = CONFIG.icons.macro; img.alt = '';
      n.replaceWith(img);
    });
  }

  /* ---------- testimonial loop: duplicate the cards so the scroll is seamless ---------- */
  var track = doc.querySelector('.marquee__track');
  if (track && !reduceMotion) {
    $$('li', track).forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  }

  /* ---------- reveal sections as they scroll in ---------- */
  if ('IntersectionObserver' in window && !reduceMotion) {
    var targets = $$('.sec-head, .row__art > *, .price-grid, .start__grid');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    targets.forEach(function (t) { t.classList.add('reveal'); io.observe(t); });
  }

  /* ---------- early-access sign-up ---------- */
  var form = doc.querySelector('.signup');
  var msg = doc.querySelector('.signup__msg');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = form.querySelector('input[type=email]');
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.textContent = 'Please enter a valid email address.';
        input.focus();
        return;
      }
      var button = form.querySelector('button');
      if (!CONFIG.formEndpoint) {
        msg.textContent = 'Thanks! (Preview: no sign-up form is connected yet, so nothing was sent.)';
        form.reset();
        return;
      }
      button.disabled = true;
      fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email })
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        msg.textContent = 'Check your inbox to finish setting up your account.';
        form.reset();
      }).catch(function () {
        msg.textContent = 'Something went wrong. Please try again.';
      }).then(function () { button.disabled = false; });
    });
  }
})();
