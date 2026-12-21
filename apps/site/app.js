/* Practice vision site. Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Settings. Everything you may want to change lives here.
     ------------------------------------------------------------------ */
  var CONFIG = {
    currency: '£',
    freeClients: 2,      // clients a coach can have for free
    pricePerClient: 2,   // per active client, per month, after the free ones
    monthlyCap: 100,     // the most a coach ever pays in a month. 0 = no cap
    formEndpoint: '/api/waitlist', // where the waitlist form posts { email, company }; forwarded to the app (see vercel.json). Empty = preview mode: nothing is sent.
    intercomAppId: '',   // your Intercom workspace ID (Settings > Installation). Empty = no chat widget
    icons: {
      macro: 'icons/macro.png' // path to Macro's app icon. Empty = the placeholder "M" tile
    }
  };

  var doc = document;
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function money(n) {
    var whole = n % 1 === 0;
    return CONFIG.currency + n.toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  }
  function costFor(clients) {
    var cost = Math.max(0, clients - CONFIG.freeClients) * CONFIG.pricePerClient;
    return CONFIG.monthlyCap ? Math.min(cost, CONFIG.monthlyCap) : cost;
  }

  // Run fn(true) when el scrolls into view and fn(false) when it leaves.
  function whenVisible(el, fn, margin) {
    if (!el) return;
    if (!hasIO) { fn(true); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { fn(e.isIntersecting); });
    }, { rootMargin: margin || '0px' }).observe(el);
  }

  /* ---------- prices on the page ---------- */
  $$('[data-price]').forEach(function (n) { n.textContent = money(CONFIG.pricePerClient); });
  $$('[data-free]').forEach(function (n) { n.textContent = CONFIG.freeClients; });
  $$('[data-cap]').forEach(function (n) { n.textContent = money(CONFIG.monthlyCap); });

  /* ---------- cost estimate in Pay as you grow ---------- */
  var range = doc.getElementById('clients-range');
  if (range) {
    var out = doc.getElementById('clients-out');
    var costOut = doc.getElementById('calc-cost');
    var breakdown = doc.getElementById('calc-breakdown');
    var updateEst = function () {
      var n = +range.value, c = costFor(n);
      out.textContent = n;
      costOut.textContent = money(c);
      if (n <= CONFIG.freeClients) breakdown.textContent = 'Free for up to ' + CONFIG.freeClients + ' clients';
      else if (CONFIG.monthlyCap && c >= CONFIG.monthlyCap) breakdown.textContent = 'Capped, however many you add';
      else breakdown.textContent = 'You’d pay';
      range.style.setProperty('--p', (n - +range.min) / (+range.max - +range.min));
      range.setAttribute('aria-valuetext', n + ' clients, ' + money(c) + ' a month');
    };
    range.addEventListener('input', updateEst);
    updateEst();
  }

  /* ---------- announcement pill: a light that runs round the edge ----------
     Like attio.com: the centre of a conic wedge travels along the pill's midline
     at a steady speed and swings 180 degrees round each rounded end. */
  var glow = $('[data-glow]');
  if (glow && !reduceMotion) {
    var SPEED = 70; // px per second
    var t0 = null, running = false, w = glow.offsetWidth, h = glow.offsetHeight;
    // Measure the pill only when its size changes: reading it every frame forces a layout.
    if (window.ResizeObserver) new ResizeObserver(function () { w = glow.offsetWidth; h = glow.offsetHeight; }).observe(glow);
    var frame = function (t) {
      if (!running) return;
      if (t0 === null) t0 = t;
      var r = h / 2;
      var line = Math.max(w - 2 * r, 0), arc = Math.PI * r, loop = 2 * line + 2 * arc;
      var d = ((t - t0) / 1000 * SPEED) % loop, x, ang;
      if (d < line) { x = r + d; ang = -80; }                                        // along the top, left to right
      else if (d < line + arc) { x = w - r; ang = -80 + 180 * (d - line) / arc; }     // round the right end
      else if (d < 2 * line + arc) { x = w - r - (d - line - arc); ang = 100; }       // along the bottom, right to left
      else { x = r; ang = 100 + 180 * (d - 2 * line - arc) / arc; }                   // round the left end
      glow.style.setProperty('--x', x.toFixed(2) + 'px');
      glow.style.setProperty('--y', r.toFixed(2) + 'px');
      glow.style.setProperty('--angle', ang.toFixed(2) + 'deg');
      requestAnimationFrame(frame);
    };
    // Only run while the pill is on screen.
    whenVisible(glow, function (on) {
      if (on && !running) { running = true; requestAnimationFrame(frame); }
      else if (!on) running = false;
    });
  }

  /* ---------- Macro icon, once supplied ---------- */
  if (CONFIG.icons.macro) {
    $$('[data-app="macro"]').forEach(function (n) {
      var img = doc.createElement('img');
      img.src = CONFIG.icons.macro; img.alt = '';
      n.replaceWith(img);
    });
  }

  /* ---------- hero: the client list, as it looks in the app ----------
     Jess's cursor opens a client's profile and looks through its tabs, a payment lands, a check-in
     comes in and a new client is added, on a loop. When a visitor moves over the window the demo
     pauses and the rows and tabs are theirs; it carries on a few seconds after they leave. */
  var win = $('.win');
  var drawer = $('[data-drawer]');
  if (win && drawer) {
    var APP = { hevy: 'Hevy', strong: 'Strong', garmin: 'Garmin', runna: 'Runna', myfitnesspal: 'MyFitnessPal', cronometer: 'Cronometer', macro: 'Macro' };
    // In the same order as the rows: sorted by name, as the app sorts them.
    var CLIENTS = [
      { name: 'Ella Brooks', ini: 'EB', av: '#E3DAF5', goal: 'Competition prep', email: 'ella@example.com', since: 'Mon 4 Aug', apps: ['hevy', 'macro'],
        program: ['Comp prep', 'Body part · 12 weeks'], past: [['Off-season', 'Apr – Jul']],
        plan: ['Prep phase 2', 1900, 160, 180, 55], next: ['Today 19:30', 'Check-in with Ella'],
        upcoming: [['Check-in with Ella', 'Today 19:30', true], ['Posing practice', 'Sat 10:00 · Studio', false]],
        checkins: [['Mon 8 Dec', 'Done'], ['Mon 1 Dec', 'Done'], ['Mon 24 Nov', 'Done']],
        bills: [['Comp prep', '1 Dec', '£120', 'Retrying'], ['Comp prep', '1 Nov', '£120', 'Paid']], notes: 'Peak week plan agreed. Water and sodium from Monday.' },
      { name: 'Tom Fletcher', ini: 'TF', av: '#D5EBDD', goal: 'Build muscle, Get stronger', email: 'tom@example.com', since: 'Mon 6 Jan', apps: ['strong', 'myfitnesspal'],
        program: ['Hypertrophy', 'Upper / lower · 8 weeks'], past: [['Foundations', 'Jan – Mar']],
        plan: ['Lean gain', 2800, 190, 330, 80], next: ['Wed 07:00', 'PT session'],
        upcoming: [['PT session', 'Wed 07:00 · Gym', false], ['Check-in with Tom', 'Sun 18:00', true]],
        checkins: [['Sun 7 Dec', 'Done'], ['Sun 30 Nov', 'Missed'], ['Sun 23 Nov', 'Done']],
        bills: [['In-person sessions', '28 Nov', '£180', 'Paid'], ['In-person sessions', '28 Oct', '£180', 'Paid']], notes: 'Left shoulder niggle: swap barbell bench for dumbbells this block.' },
      { name: 'Becky Holmes', ini: 'BH', av: '#D9E4EA', goal: 'Improve gut health', email: 'becky@example.com', since: 'Thu 13 Nov', apps: [null, 'cronometer'],
        program: null, past: [],
        plan: ['Gut health reset', 1800, 110, 200, 65], next: ['Thu 10:00', 'Follow-up consultation'],
        upcoming: [['Follow-up consultation', 'Thu 10:00', true]],
        checkins: [['Thu 4 Dec', 'Done'], ['Thu 20 Nov', 'Done']],
        bills: [['Follow-up consultation', 'Due 18 Dec', '£65', 'Requested'], ['Initial consultation', '13 Nov', '£95', 'Paid']], notes: 'Bloating eases on low FODMAP. Reintroduce one food group a week and keep the diary going.' },
      { name: 'Hannah Price', ini: 'HP', av: '#CFE0F7', goal: 'Run a half marathon', email: 'hannah@example.com', since: 'Mon 2 Jun', apps: ['garmin', 'macro'],
        program: ['Half marathon', 'Running · 12 weeks'], past: [['10k build', 'Jun – Aug']],
        plan: ['Endurance', 2100, 130, 260, 65], next: ['Tue 09:30', 'Check-in with Hannah'],
        upcoming: [['Check-in with Hannah', 'Tue 09:30', true], ['Long run review', 'Sun 17:00', true]],
        checkins: [['Tue 9 Dec', 'Done'], ['Tue 2 Dec', 'Done'], ['Tue 25 Nov', 'Done']],
        bills: [['Online coaching', '3 Dec', '£150', 'Paid'], ['Online coaching', '3 Nov', '£150', 'Paid']], notes: 'Race is 15 March. Taper from 1 March.' },
      { name: 'Dan Walsh', ini: 'DW', av: '#F6D7C8', goal: 'Build muscle', email: 'dan@example.com', since: 'Mon 3 Mar', apps: ['hevy', 'myfitnesspal'],
        program: ['Strength block 2', 'Push / pull / legs · 8 weeks'], past: [['Strength block 1', 'Sep – Oct'], ['Foundations', 'Mar – Aug']],
        plan: ['Lean gain', 2400, 180, 280, 70], next: ['Today 18:00', 'Check-in with Dan'],
        upcoming: [['Check-in with Dan', 'Today 18:00', true], ['PT session', 'Thu 07:00 · Gym', false]],
        checkins: [['Mon 8 Dec', 'Done'], ['Mon 1 Dec', 'Done'], ['Mon 24 Nov', 'Done']],
        bills: [['Online coaching', '1 Dec', '£150', 'Paid'], ['Online coaching', '1 Nov', '£150', 'Paid']], notes: 'Squat depth much better. Add a pause rep next block.' },
      { name: 'Tom Walsh', ini: 'TW', av: '#F2E6BE', goal: 'Lose fat', email: 'tom@example.com', since: 'Mon 6 Oct', apps: [null, 'myfitnesspal'],
        program: null, past: [],
        plan: ['Weight loss', 2000, 170, 190, 60], next: ['Fri 12:00', 'Follow-up consultation'],
        upcoming: [['Follow-up consultation', 'Fri 12:00', true]],
        checkins: [['Fri 5 Dec', 'Done'], ['Fri 28 Nov', 'Done']],
        bills: [['Nutrition package', '5 Dec', '£120', 'Paid']], notes: 'Steps up to 10k a day. Happy with the pace of loss.' }
    ];

    var rows = $$('.tr[data-client]', win);
    var openRow = null;
    var D = function (k) { return $('[data-' + k + ']', drawer); };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var appImg = function (a) { return '<img src="icons/' + a + '.png" alt="">' + APP[a]; };
    var empty = function (t) { return '<li><small>' + t + '</small></li>'; };

    var setTab = function (tab) {
      $$('[data-tab]', drawer).forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab); });
      $$('[data-pane]', drawer).forEach(function (pn) { pn.hidden = pn.getAttribute('data-pane') !== tab; });
    };
    var openClient = function (i) {
      var c = CLIENTS[i];
      rows.forEach(function (r, j) { r.classList.toggle('is-open', i === j); });
      openRow = i;
      var av = D('d-av'); av.textContent = c.ini; av.style.setProperty('--av', c.av);
      D('d-name').textContent = c.name;
      D('d-goal').textContent = c.goal;
      var plan = c.plan;
      D('d-stats').innerHTML = [
        ['Program', c.program ? c.program[0] : 'None', c.program ? c.program[1].split(' · ')[0] : 'Nutrition only'],
        ['Nutrition', plan ? plan[1] + ' kcal' : 'Not set', plan ? plan[2] + 'g protein' : ''],
        ['Next session', c.next[0], c.next[1]]
      ].map(function (st) { return '<div><small>' + st[0] + '</small><b>' + esc(st[1]) + '</b><em>' + esc(st[2]) + '</em></div>'; }).join('');
      D('d-upcoming').innerHTML = c.upcoming.length ? c.upcoming.map(function (u) {
        return '<li><span><b>' + esc(u[0]) + '</b><small>' + esc(u[1]) + '</small></span>' + (u[2] ? '<span class="mini-btn mini-btn--line"><svg width="12" height="12"><use href="#i-video"/></svg>Join</span>' : '') + '</li>';
      }).join('') : empty('No sessions booked.');
      D('d-details').innerHTML = [
        ['Email', esc(c.email)], ['Preferred contact', 'WhatsApp'], ['Started', esc(c.since)],
        ['Training app', c.apps[0] ? appImg(c.apps[0]) : '<span class="none">Not set</span>'], ['Nutrition app', c.apps[1] ? appImg(c.apps[1]) : '<span class="none">Not set</span>']
      ].map(function (d) { return '<div><dt>' + d[0] + '</dt><dd>' + d[1] + '</dd></div>'; }).join('');
      D('p-current').innerHTML = c.program ? '<b>' + esc(c.program[0]) + '</b><small>' + esc(c.program[1]) + '</small>' : '<small>No training program. Nutrition only.</small>';
      D('p-history').innerHTML = c.past.length ? c.past.map(function (h) { return '<li><b>' + esc(h[0]) + '</b><small>' + esc(h[1]) + '</small></li>'; }).join('') : empty('None yet.');
      D('n-current').innerHTML = plan
        ? '<b>' + esc(plan[0]) + '</b><div class="macros">' + [['Calories', plan[1], ' kcal'], ['Protein', plan[2], 'g'], ['Carbs', plan[3], 'g'], ['Fat', plan[4], 'g']].map(function (m) {
          return '<span>' + m[0] + '<br><b>' + m[1] + m[2] + '</b></span>';
        }).join('') + '</div>'
        : '<small>No nutrition plan assigned.</small>';
      D('c-list').innerHTML = c.checkins.length ? c.checkins.map(function (x) { return '<li><b>' + x[0] + '</b><span class="chip">' + x[1] + '</span></li>'; }).join('') : empty('No check-ins yet.');
      D('b-list').innerHTML = c.bills.map(function (x) {
        return '<li><span><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></span><span class="paid">' + x[2] + '<small' + (x[3] === 'Paid' ? '' : ' class="is-due"') + '>' + x[3] + '</small></span></li>';
      }).join('');
      D('notes').textContent = c.notes;
      setTab('overview');
      drawer.classList.remove('is-open'); void drawer.offsetWidth;
      drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
      $$('button', drawer).forEach(function (b) { b.tabIndex = 0; });
    };
    var closeClient = function () {
      drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
      rows.forEach(function (r) { r.classList.remove('is-open'); });
      openRow = null;
      $$('button', drawer).forEach(function (b) { b.tabIndex = -1; });
    };

    var toast = $('[data-toast]'), toastTimer;
    var showToast = function (icon, title, sub) {
      $('[data-toast-icon]', toast).innerHTML = icon;
      $('[data-toast-title]', toast).textContent = title;
      $('[data-toast-sub]', toast).textContent = sub;
      toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2800);
    };

    // ---- the demo, and handing over to the visitor ----
    var cursor = $('[data-cursor]');
    var table = $('.table', win), header = $('.th', table);
    var metaBill = $('[data-meta-billing]', win), navChk = $('[data-nav-checkins]', win);
    var initialBill = metaBill.textContent;
    var demoOn = false, timers = [], resumeTimer = null, inside = false;
    var at = function (ms, fn) { timers.push(setTimeout(function () { if (demoOn) fn(); }, ms)); };
    var moveTo = function (el, dx, dy) {
      var w = win.getBoundingClientRect(), r = el.getBoundingClientRect();
      cursor.style.transform = 'translate(' + (r.left - w.left + dx) + 'px,' + (r.top - w.top + dy) + 'px)';
    };
    var click = function () { cursor.classList.add('is-click'); setTimeout(function () { cursor.classList.remove('is-click'); }, 160); };
    var setMeta = function (el, text) { el.style.opacity = 0; setTimeout(function () { el.textContent = text; el.style.opacity = ''; }, 250); };
    var resetTable = function () {
      metaBill.textContent = initialBill;
      if (CLIENTS[1].checkins[0][1] === 'New') CLIENTS[1].checkins.shift();
      $$('.tr.is-new', table).forEach(function (r) { r.remove(); });
    };
    var stopDemo = function () {
      if (!demoOn) return;
      demoOn = false;
      timers.forEach(clearTimeout); timers = [];
      cursor.classList.remove('is-on');
      clearTimeout(toastTimer); toast.classList.remove('is-on');
    };
    var startDemo = function () {
      if (reduceMotion || demoOn) return;
      closeClient(); resetTable();
      demoOn = true;
      runDemo();
    };
    var addRow = function () {
      var r = doc.createElement('div');
      r.className = 'tr is-new'; r.setAttribute('role', 'row');
      r.innerHTML = '<span role="cell" class="who"><i class="av" style="--av:#F3DCE4">GW</i>Gemma Wood</span><span role="cell"><span class="none">None booked</span></span>'
        + '<span role="cell" class="prog"><span class="none">Not set</span></span><span role="cell" class="apps2"><img src="icons/strava.png" alt=""></span>'
        + '<span role="cell" class="goals"><span class="tag">Get fitter</span></span><span role="cell"><span class="none">Not set</span></span>'
        + '<span role="cell" class="contact"><span class="msg"><svg width="13" height="13"><use href="#i-wa"/></svg>Message</span></span>';
      header.after(r);
    };
    var runDemo = function () {
      var who = function (i) { return $('.who', rows[i]); };
      var tab = function (t) { return $('[data-tab="' + t + '"]', drawer); };
      cursor.style.transition = 'none'; moveTo(who(2), 220, 60); void cursor.offsetWidth; cursor.style.transition = '';
      at(200, function () { cursor.classList.add('is-on'); moveTo(who(0), 40, 12); });
      at(1200, click);
      at(1300, function () { openClient(0); });
      at(3900, function () { moveTo(tab('program'), 18, 10); });
      at(4700, click);
      at(4800, function () { setTab('program'); });
      at(6600, function () { moveTo(tab('nutrition'), 20, 10); });
      at(7400, click);
      at(7500, function () { setTab('nutrition'); });
      at(9400, function () { moveTo(D('d-close'), 10, 10); });
      at(10100, click);
      at(10200, closeClient);
      at(10800, function () { moveTo(metaBill, 10, 6); });
      at(11800, function () {
        setMeta(metaBill, '');
        showToast('<img src="icons/stripe.png" alt="">', 'Ella Brooks paid £120', 'Card retried automatically · Stripe');
      });
      at(13600, function () { moveTo(navChk, 60, 8); });
      at(14500, function () {
        if (CLIENTS[1].checkins[0][1] !== 'New') CLIENTS[1].checkins.unshift(['Today', 'New']);
        showToast('<i class="av" style="--av:#D5EBDD">TF</i>', 'Tom Fletcher sent a check-in', 'Weight, photos and notes');
      });
      at(16500, function () { moveTo(who(1), 44, 12); });
      at(17500, click);
      at(17600, function () { openClient(1); });
      at(20000, function () { moveTo(tab('checkins'), 22, 10); });
      at(20800, click);
      at(20900, function () { setTab('checkins'); });
      at(22900, function () { moveTo(D('d-close'), 10, 10); });
      at(23600, click);
      at(23700, closeClient);
      at(24300, function () { moveTo($('[data-add]', win), 30, 12); });
      at(25300, click);
      at(25400, function () { addRow(); showToast('<i class="av" style="--av:#F3DCE4">GW</i>', 'Gemma Wood added', 'Free while you have 2 clients or fewer'); });
      at(27600, function () { cursor.classList.remove('is-on'); });
      at(29500, function () { demoOn = false; startDemo(); });
    };

    rows.forEach(function (r, i) {
      r.addEventListener('click', function () { stopDemo(); if (openRow === i) closeClient(); else openClient(i); });
      r.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); } });
    });
    $$('[data-tab]', drawer).forEach(function (b) { b.addEventListener('click', function () { stopDemo(); setTab(b.getAttribute('data-tab')); }); });
    D('d-close').addEventListener('click', function () { stopDemo(); closeClient(); });
    win.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; inside = true; clearTimeout(resumeTimer); stopDemo(); });
    win.addEventListener('pointerleave', function (e) {
      if (e.pointerType !== 'mouse') return;
      inside = false; clearTimeout(resumeTimer);
      resumeTimer = setTimeout(function () { if (!inside && !win.contains(doc.activeElement)) startDemo(); }, 3500);
    });
    win.addEventListener('focusin', stopDemo);

    if (!reduceMotion) {
      var started = false;
      whenVisible(win, function (on) { if (on && !started) { started = true; setTimeout(startDemo, 1400); } });
    }
  }

  /* ---------- testimonial loop: duplicate the cards so the scroll is seamless ---------- */
  var track = $('.marquee__track');
  if (track && !reduceMotion) {
    $$('li', track).forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  }

  /* ---------- Why Practice: the sticky list follows the chapter you're reading ---------- */
  var chaps = $$('.chap');
  var links = $$('.tour__list a');
  if (chaps.length && hasIO) {
    // the active chapter is the last one whose top has passed 40% of the way down the screen
    var curTour = -1, tourQueued = false;
    var syncTour = function () {
      tourQueued = false;
      var line = innerHeight * 0.4, i = 0;
      chaps.forEach(function (c, j) { if (c.getBoundingClientRect().top <= line) i = j; });
      var last = chaps[chaps.length - 1].getBoundingClientRect();
      if (last.bottom <= innerHeight + 2) i = chaps.length - 1;
      if (i === curTour) return;
      curTour = i;
      links.forEach(function (a, j) { if (i === j) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    addEventListener('scroll', function () { if (!tourQueued) { tourQueued = true; requestAnimationFrame(syncTour); } }, { passive: true });
    addEventListener('resize', syncTour);
    syncTour();
    var artIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); artIO.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -25% 0px' });
    chaps.forEach(function (c) { artIO.observe(c); });
  } else {
    chaps.forEach(function (c) { c.classList.add('is-in'); });
  }

  /* 01: new things Practice has handled keep arriving */
  var feed = $('[data-feed]');
  var feedCount = $('[data-feed-count]');
  if (feed && !reduceMotion) {
    var pool = [
      ['<img src="icons/stripe.png" alt="">', 'Tom Fletcher paid £120', 'Monthly coaching · Stripe', '<span class="tag tag--green">Paid</span>'],
      ['<span class="feed__av av" style="--av:#E3DAF5">EB</span>', 'Ella sent her check-in', 'Weight, sleep and notes', '<span class="tag tag--amber">New</span>'],
      ['<img src="icons/googlemeet.png" alt="">', 'Check-in call with Becky', 'Today, 6:30pm · Google Meet', '<span class="tag tag--blue">Today</span>'],
      ['<img src="icons/hevy.png" alt="">', 'Dan finished Lower body A', 'Logged in Hevy · 46 min', '<span class="tag">Synced</span>'],
      ['<span class="feed__logo"><svg width="14" height="11"><use href="#logo"/></svg></span>', 'Reminder sent to Tom', 'Check-in due tomorrow', '<span class="tag">Sent</span>'],
      ['<img src="icons/calendly.png" alt="">', 'New intro call booked', 'Fri 18 Dec, 12:00pm · Calendly', '<span class="tag tag--blue">Booked</span>']
    ];
    var poolI = 0, count = +feedCount.textContent, feedTimer = null;
    var addFeed = function () {
      var d = pool[poolI++ % pool.length];
      var li = doc.createElement('li');
      li.className = 'is-new';
      li.innerHTML = d[0] + '<span><b>' + d[1] + '</b><small>' + d[2] + '</small></span>' + d[3];
      feed.insertBefore(li, feed.firstChild);
      while (feed.children.length > 5) feed.removeChild(feed.lastChild);
      feedCount.textContent = ++count;
    };
    whenVisible(feed, function (on) {
      clearInterval(feedTimer);
      if (on) feedTimer = setInterval(addFeed, 2600);
    });
  }

  /* 03: one client's first day ticks through the tools you already use, on a loop */
  var journey = $('[data-journey]');
  if (journey && !reduceMotion) {
    var jSteps = $$('li', journey), jFill = $('.journey__fill', journey), jTimers = [], jOn = false;
    var jLater = function (ms, fn) { jTimers.push(setTimeout(fn, ms)); };
    var jCentre = function (li) { return li.offsetTop + li.offsetHeight / 2; };
    var jReach = function (n) { // the first n steps are done
      jSteps.forEach(function (li, k) { li.classList.toggle('is-done', k < n); li.classList.toggle('is-now', k === n - 1); });
      jFill.style.top = jCentre(jSteps[0]) + 'px';
      jFill.style.height = n > 1 ? (jCentre(jSteps[n - 1]) - jCentre(jSteps[0])) + 'px' : '0px';
    };
    var STEP = 1100, HOLD = 3200;
    var jRun = function () {
      jReach(0);
      for (var k = 1; k <= jSteps.length; k++) { (function (n) { jLater(500 + (n - 1) * STEP, function () { jReach(n); }); })(k); }
      var end = 500 + jSteps.length * STEP + HOLD;
      jLater(end, function () { journey.classList.add('is-fading'); });
      jLater(end + 450, function () { journey.classList.remove('is-fading'); if (jOn) jRun(); });
    };
    whenVisible(journey, function (on) {
      if (on === jOn) return;
      jOn = on;
      jTimers.forEach(clearTimeout); jTimers = [];
      journey.classList.remove('is-fading');
      if (on) jRun(); else jReach(jSteps.length);
    });
  }

  /* 04: booking an intro call */
  var book = $('[data-book]');
  if (book) {
    var slots = $('[data-slots]'), booked = $('[data-booked]');
    book.addEventListener('click', function () { book.hidden = true; slots.hidden = false; });
    $$('button', slots).forEach(function (s) {
      s.addEventListener('click', function () {
        slots.hidden = true;
        $('span', booked).textContent = 'Intro call booked for ' + s.textContent;
        booked.hidden = false;
        setTimeout(function () { booked.hidden = true; book.hidden = false; }, 4000);
      });
    });
  }

  /* ---------- AI: example questions ---------- */
  var promptBtns = $$('.prompts [data-thread]');
  if (promptBtns.length) {
    var showThread = function (i) {
      promptBtns.forEach(function (b, j) { b.setAttribute('aria-selected', i === j); });
      $$('[data-thread-body]').forEach(function (t, j) { t.hidden = i !== j; });
    };
    var aiTimer = null, aiI = 0;
    promptBtns.forEach(function (b, i) {
      b.addEventListener('click', function () { clearInterval(aiTimer); aiTimer = 'stopped'; showThread(i); });
    });
    if (!reduceMotion) {
      whenVisible($('.chat'), function (on) {
        if (aiTimer === 'stopped') return;
        clearInterval(aiTimer);
        if (on) aiTimer = setInterval(function () { aiI = (aiI + 1) % promptBtns.length; showThread(aiI); }, 7000);
      });
    }
  }

  /* ---------- switching: a calm import on a loop ----------
     Counts up over about five seconds, holds on "Import complete", then fades out and starts again. */
  var to = $('.migrate__to');
  if (to) {
    var mig = $('.migrate');
    var title = $('[data-import-title]'), countOut = $('[data-import-count]'), bar = $('[data-import-bar]');
    var TOTAL = 12, step = 0, migTimers = [];
    var later = function (ms, fn) { migTimers.push(setTimeout(fn, ms)); };
    var show = function (n) {
      countOut.textContent = n + ' of ' + TOTAL + ' clients';
      bar.style.width = (n / TOTAL * 100) + '%';
    };
    var done = function () {
      mig.classList.remove('is-running');
      to.classList.add('is-done');
      title.textContent = 'Import complete';
      countOut.textContent = TOTAL + ' clients added';
      bar.style.width = '100%';
    };
    var run = function () {
      step = 0;
      to.classList.remove('is-done');
      title.textContent = 'Importing clients';
      bar.style.transition = 'none'; show(0); void bar.offsetWidth; bar.style.transition = '';
      to.classList.remove('is-fading');
      mig.classList.add('is-running');
      // uneven steps read as real work rather than a ticker
      var t = 600;
      for (var k = 1; k <= TOTAL; k++) { (function (n) { later(t, function () { show(n); }); })(k); t += 300 + (k % 3) * 120; }
      later(t + 300, done);
      later(t + 5300, function () { to.classList.add('is-fading'); });
      later(t + 5900, run);
    };
    if (reduceMotion) done();
    else whenVisible(to, function (on) {
      migTimers.forEach(clearTimeout); migTimers = [];
      if (on) run();
    });
  }

  /* ---------- reveal sections as they scroll in ---------- */
  if (hasIO && !reduceMotion) {
    var targets = $$('.sec-head, .plans, .grow, .start__grid, .ai__head, .ai__demo, .foot__top');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    targets.forEach(function (t) { t.classList.add('reveal'); io.observe(t); });
  }

  /* ---------- header takes the colour of the section underneath ---------- */
  var nav = $('.nav');
  var darkSections = $$('[data-nav="dark"]');
  function onNavScroll() {
    var y = nav.offsetHeight / 2, dark = false;
    darkSections.forEach(function (sec) { var r = sec.getBoundingClientRect(); if (r.top <= y && r.bottom >= y) dark = true; });
    nav.classList.toggle('is-dark', dark);
  }
  if (nav && darkSections.length) { window.addEventListener('scroll', onNavScroll, { passive: true }); onNavScroll(); }

  /* ---------- support chat (Intercom) ---------- */
  if (CONFIG.intercomAppId) {
    window.intercomSettings = { api_base: 'https://api-iam.intercom.io', app_id: CONFIG.intercomAppId };
    (function () {
      var w = window, ic = w.Intercom;
      if (typeof ic === 'function') { ic('reattach_activator'); ic('update', w.intercomSettings); return; }
      var i = function () { i.c(arguments); }; i.q = []; i.c = function (args) { i.q.push(args); }; w.Intercom = i;
      var load = function () {
        var sc = doc.createElement('script'); sc.async = true;
        sc.src = 'https://widget.intercom.io/widget/' + CONFIG.intercomAppId;
        doc.head.appendChild(sc);
      };
      if (doc.readyState === 'complete') load(); else w.addEventListener('load', load, false);
    })();
    $$('[data-chat]').forEach(function (b) { b.addEventListener('click', function () { window.Intercom('show'); }); });
  } else {
    // No chat yet: "Chat with us" links are hidden and "Get in touch" reads as plain text.
    $$('[data-chat]').forEach(function (b) {
      var li = b.closest('.foot__cols li');
      if (li) { li.hidden = true; return; }
      var plain = doc.createElement('span'); plain.textContent = b.textContent; b.replaceWith(plain);
    });
  }

  /* ---------- sign-up ---------- */
  var form = $('.signup');
  var msg = $('.signup__msg');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = $('input[type=email]', form);
      var email = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msg.textContent = 'Please enter a valid email address.';
        input.focus();
        return;
      }
      var button = $('button', form);
      if (!CONFIG.formEndpoint) {
        msg.textContent = 'Thanks! (Preview: the waitlist isn’t connected yet, so nothing was sent.)';
        form.reset();
        return;
      }
      button.disabled = true;
      fetch(CONFIG.formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, company: ($('input[name=company]', form) || {}).value || '' })
      }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        msg.textContent = 'You’re on the list. We’ll email you when it’s your turn.';
        form.reset();
      }).catch(function () {
        msg.textContent = 'Something went wrong. Please try again.';
      }).then(function () { button.disabled = false; });
    });
  }
})();

/* Local feedback toolbar (Agentation). Loads only when the site is opened on this
   machine; dev/ is git-ignored, so it is never part of the live site. */
(function () {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  var s = document.createElement('script');
  s.src = 'dev/agentation.js';
  s.defer = true;
  document.body.appendChild(s);
})();
