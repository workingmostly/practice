/* Practice vision site. Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Settings. Everything you may want to change lives here.
     ------------------------------------------------------------------ */
  var CONFIG = {
    currency: '£',
    pricePerClient: 2,   // per active client, per month, after the free ones
    freeClients: 2,      // clients a coach can have for free
    contactAt: 20,       // above this many clients, coaches are asked to get in touch
    formEndpoint: '',    // URL that accepts a JSON POST of { email }. Empty = preview mode: nothing is sent.
    intercomAppId: '',   // your Intercom workspace ID (Settings > Installation). Empty = no chat widget
    icons: {
      macro: ''          // path to Macro's app icon, e.g. 'icons/macro.png'. Empty = the placeholder "M" tile
    }
  };

  var doc = document;
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  function money(n) { return CONFIG.currency + n.toLocaleString('en-GB'); }
  function costFor(clients) { return Math.max(0, clients - CONFIG.freeClients) * CONFIG.pricePerClient; }
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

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
  $$('[data-contact-at]').forEach(function (n) { n.textContent = CONFIG.contactAt; });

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
      if (n <= CONFIG.freeClients) breakdown.textContent = 'Free for up to ' + CONFIG.freeClients;
      else if (n > CONFIG.contactAt) breakdown.textContent = 'Over ' + CONFIG.contactAt + '? Ask about a better rate';
      else breakdown.textContent = CONFIG.freeClients + ' free, then ' + (n - CONFIG.freeClients) + ' × ' + money(CONFIG.pricePerClient);
      range.style.setProperty('--fill', (n - 1) / (+range.max - 1) * 100 + '%');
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
    var t0 = null;
    var frame = function (t) {
      if (t0 === null) t0 = t;
      var w = glow.offsetWidth, h = glow.offsetHeight, r = h / 2;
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
    requestAnimationFrame(frame);
  }

  /* ---------- Macro icon, once supplied ---------- */
  if (CONFIG.icons.macro) {
    $$('[data-app="macro"]').forEach(function (n) {
      var img = doc.createElement('img');
      img.src = CONFIG.icons.macro; img.alt = '';
      n.replaceWith(img);
    });
  }

  /* ---------- hero: a live client list ----------
     Jess's cursor opens clients, flips to their program, a payment lands, a check-in
     arrives and a new client is invited, on a loop. When a visitor moves over the window
     the demo pauses and the rows and tabs are theirs; it carries on a few seconds after they leave. */
  var win = $('.win');
  var drawer = $('[data-drawer]');
  if (win && drawer) {
    // today is Monday: the strip shows the last seven days, Tuesday to Monday
    var DAYS7 = ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'];
    var STRENGTH = function (app, appName, block, w) {
      return {
        block: block, sync: [app, appName],
        days: {
          Mon: [['Back squat', '4 × 5', (100 + w) + ' kg', 'Last ' + (97.5 + w)], ['Romanian deadlift', '3 × 8', (90 + w) + ' kg', 'Last ' + (87.5 + w)], ['Walking lunge', '3 × 10', '20 kg', 'Last 20'], ['Leg curl', '3 × 12', '45 kg', 'Last 40']],
          Wed: [['Bench press', '4 × 6', (72.5 + w / 2) + ' kg', 'Last ' + (70 + w / 2)], ['Pull-up', '4 × 8', 'BW', 'Last 4 × 7'], ['Overhead press', '3 × 8', '45 kg', 'Last 42.5'], ['Cable row', '3 × 12', '50 kg', 'Last 50']],
          Fri: [['Deadlift', '3 × 5', (140 + w) + ' kg', 'Last ' + (135 + w)], ['Front squat', '3 × 6', '75 kg', 'Last 72.5'], ['Hip thrust', '3 × 10', '100 kg', 'Last 95'], ['Calf raise', '4 × 12', '60 kg', 'Last 60']]
        }
      };
    };
    var RUN = function (app, appName, block) {
      return {
        block: block, sync: [app, appName],
        days: {
          Tue: [['Easy warm-up', '2 km', '6:00 /km', ''], ['Intervals', '6 × 800 m', '3:55 /km', 'Last 4:00'], ['Cool-down', '2 km', 'Easy', '']],
          Thu: [['Tempo run', '8 km', '4:40 /km', 'Last 4:45'], ['Strides', '4 × 100 m', 'Fast', '']],
          Sun: [['Long run', '16 km', '5:30 /km', 'Last 14 km']]
        }
      };
    };
    var CHECKINS = [['Week 3 check-in', 'Received this morning'], ['Week 2 check-in', 'Received 7 Dec'], ['Week 1 check-in', 'Received 30 Nov']];
    var CLIENTS = [
      { name: 'Sam Moore', av: '#F6D7C8', ini: 'SM', meta: 'Online coaching · since March', week: ['done', 'rest', 'done', 'rest', 'done', 'rest', 'plan'], next: 'Today · <b>Lower body A</b>, 4 exercises',
        stats: [['Bodyweight', '80.6 kg', '−0.3 kg'], ['Sessions', '3 of 3', 'On track'], ['Sleep', '7.4 h', '+0.2 h']], trendLabel: 'Bodyweight · 8 weeks', trendDelta: '−1.8 kg', trend: [82.4, 82.1, 81.9, 81.6, 81.7, 81.2, 80.9, 80.6],
        prog: STRENGTH('icons/hevy.png', 'Hevy', 'Strength block 2 · Week 3', 0), bill: [['Online coaching', '£150 a month'], ['Next payment', '1 Jan'], ['Last payment', '£150 · paid 1 Dec']] },
      { name: 'Priya Shah', av: '#CFE0F7', ini: 'PS', meta: 'Online coaching · since June', week: ['done', 'rest', 'done', 'rest', 'rest', 'done', 'rest'], next: 'Tomorrow · <b>Intervals</b>, 6 × 800 m',
        stats: [['Distance', '38 km', '+3 km'], ['Long run', '16 km', '+2 km'], ['Avg pace', '5:12', '−4 s']], trendLabel: 'Weekly distance · 8 weeks', trendDelta: '+14 km', trend: [24, 26, 25, 30, 32, 31, 35, 38],
        prog: RUN('icons/runna.png', 'Runna', 'Half marathon · Week 6'), bill: [['Online coaching', '£150 a month'], ['Next payment', '3 Jan'], ['Last payment', '£150 · paid 3 Dec']] },
      { name: 'Jordan Lee', av: '#D5EBDD', ini: 'JL', meta: 'In person · since January', week: ['done', 'rest', 'done', 'miss', 'done', 'rest', 'plan'], next: 'Today · <b>Lower body A</b> at 6pm',
        stats: [['Bodyweight', '73.9 kg', '+0.5 kg'], ['Sessions', '3 of 4', '1 missed'], ['Sleep', '6.9 h', '−0.1 h']], trendLabel: 'Bodyweight · 8 weeks', trendDelta: '+1.9 kg', trend: [72.0, 72.3, 72.6, 72.5, 73.0, 73.2, 73.4, 73.9],
        prog: STRENGTH('icons/strong.png', 'Strong', 'Hypertrophy · Week 5', -20), bill: [['In-person sessions', '£180 a month'], ['Next payment', '28 Dec'], ['Last payment', '£180 · paid 28 Nov']] },
      { name: 'Ella Brooks', av: '#E3DAF5', ini: 'EB', meta: 'Comp prep · since August', week: ['done', 'done', 'rest', 'done', 'done', 'rest', 'plan'], next: 'Today · <b>Lower body A</b>, 9 weeks out',
        stats: [['Bodyweight', '58.8 kg', '−0.3 kg'], ['Sessions', '4 of 4', 'On track'], ['Steps', '11.2k', '+0.8k']], trendLabel: 'Bodyweight · 8 weeks', trendDelta: '−2.4 kg', trend: [61.2, 60.8, 60.5, 60.1, 59.8, 59.6, 59.1, 58.8],
        prog: STRENGTH('icons/hevy.png', 'Hevy', 'Comp prep · 9 weeks out', -35), bill: [['Comp prep', '£120 a month'], ['Payment', '£120 · retrying'], ['Last payment', '£120 · paid 14 Nov']] },
      { name: 'Tom Walsh', av: '#F2E6BE', ini: 'TW', meta: 'Online coaching · since October', week: ['done', 'rest', 'rest', 'done', 'rest', 'done', 'plan'], next: 'Today · <b>Lower body A</b>, 4 exercises',
        stats: [['Bodyweight', '92.1 kg', '−0.6 kg'], ['Sessions', '3 of 3', 'On track'], ['Steps', '8.4k', '+1.1k']], trendLabel: 'Bodyweight · 8 weeks', trendDelta: '−3.9 kg', trend: [96.0, 95.2, 94.9, 94.1, 93.6, 93.0, 92.7, 92.1],
        prog: STRENGTH('icons/strong.png', 'Strong', 'Fat loss · Week 8', -10), bill: [['Online coaching', '£150 a month'], ['Next payment', '5 Jan'], ['Last payment', '£150 · paid 5 Dec']] },
      { name: 'Maya Patel', av: '#D9E4EA', ini: 'MP', meta: 'New client · joined Monday', week: ['rest', 'rest', 'rest', 'rest', 'rest', 'rest', 'plan'], next: 'Today · <b>First session</b>, easy 5 km',
        stats: [['Distance', '26 km', 'Baseline'], ['Long run', '10 km', 'Baseline'], ['Avg pace', '6:05', 'Baseline']], trendLabel: 'Weekly distance · 8 weeks', trendDelta: 'Before Practice', trend: [18, 20, 19, 22, 21, 23, 24, 26],
        prog: RUN('icons/garmin.png', 'Garmin', 'Base building · Week 1'), bill: [['Online coaching', '£150 a month'], ['First payment', '21 Dec'], ['Last payment', 'None yet']] }
    ];

    var rows = $$('.tr[data-client]', win);
    var openRow = null, cur = null;
    var D = function (k) { return $('[data-' + k + ']', drawer); };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

    var sparkPaths = function (vals) {
      var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), W = 260, H = 56, pad = 6;
      var pts = vals.map(function (v, i) { return [i / (vals.length - 1) * W, H - pad - (v - min) / ((max - min) || 1) * (H - pad * 2)]; });
      var line = pts.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ');
      return { line: line, area: line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z' };
    };
    var check = '<svg width="10" height="10" aria-hidden="true"><use href="#i-check"/></svg>';

    var setDay = function (day) {
      var list = cur.prog.days[day];
      $$('button', D('p-days')).forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === day); });
      D('p-list').innerHTML = list.map(function (l) {
        return '<li><i>' + check + '</i><span>' + esc(l[0]) + '</span><em>' + esc(l[1]) + ' · ' + esc(l[2]) + '</em><small>' + esc(l[3]) + '</small></li>';
      }).join('');
    };
    var setTab = function (tab) {
      $$('[data-tab]', drawer).forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab); });
      $$('[data-pane]', drawer).forEach(function (pn) { pn.hidden = pn.getAttribute('data-pane') !== tab; });
    };
    var openClient = function (i) {
      var c = CLIENTS[i]; cur = c;
      rows.forEach(function (r, j) { r.classList.toggle('is-open', i === j); });
      openRow = i;
      var av = D('d-av'); av.textContent = c.ini; av.style.setProperty('--av', c.av);
      D('d-name').textContent = c.name;
      D('d-meta').textContent = c.meta;
      var done = c.week.filter(function (w) { return w === 'done'; }).length;
      var planned = c.week.filter(function (w) { return w !== 'rest'; }).length;
      D('d-done').textContent = done + ' of ' + planned + ' sessions';
      D('d-week').innerHTML = c.week.map(function (w, k) {
        return '<li class="is-' + w + (k === 6 ? ' is-today' : '') + '"><i>' + (w === 'done' ? check : '') + '</i>' + (k === 6 ? 'Today' : DAYS7[k]) + '</li>';
      }).join('');
      D('d-next').innerHTML = 'Next: ' + c.next;
      D('d-stats').innerHTML = c.stats.map(function (st) {
        var flat = /track|Baseline|missed/.test(st[2]);
        return '<div><small>' + st[0] + '</small><b>' + st[1] + '</b><em' + (flat ? ' class="is-flat"' : '') + '>' + st[2] + '</em></div>';
      }).join('');
      D('d-trend-label').textContent = c.trendLabel;
      D('d-trend-delta').textContent = c.trendDelta;
      var sp = sparkPaths(c.trend);
      D('d-line').setAttribute('d', sp.line); D('d-area').setAttribute('d', sp.area);
      D('p-block').textContent = c.prog.block;
      D('p-sync').innerHTML = '<img src="' + c.prog.sync[0] + '" alt="">Synced to ' + c.prog.sync[1];
      D('p-days').innerHTML = Object.keys(c.prog.days).map(function (d) { return '<button type="button" aria-pressed="false">' + d + '</button>'; }).join('');
      $$('button', D('p-days')).forEach(function (b) { b.addEventListener('click', function () { stopDemo(); setDay(b.textContent); }); });
      setDay(Object.keys(c.prog.days)[0]);
      D('c-list').innerHTML = CHECKINS.map(function (x) { return '<li><span>' + x[0] + '</span><small>' + x[1] + '</small></li>'; }).join('');
      D('b-list').innerHTML = c.bill.map(function (x) { return '<li><span>' + x[0] + '</span><small>' + x[1] + '</small></li>'; }).join('');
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
      D; $('[data-toast-icon]', toast).innerHTML = icon;
      $('[data-toast-title]', toast).textContent = title;
      $('[data-toast-sub]', toast).textContent = sub;
      toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2600);
    };
    var setTag = function (cell, cls, text) { cell.innerHTML = '<span class="tag ' + cls + '">' + text + '</span>'; };

    // ---- the demo, and handing over to the visitor ----
    var cursor = $('[data-cursor]');
    var table = $('.table', win), header = $('.th', table);
    var initial = rows.map(function (r) { return [$('[data-chk]', r).innerHTML, $('[data-bill-cell]', r).innerHTML]; });
    var demoOn = false, timers = [], resumeTimer = null, inside = false;
    var at = function (ms, fn) { timers.push(setTimeout(function () { if (demoOn) fn(); }, ms)); };
    var moveTo = function (el, dx, dy) {
      var w = win.getBoundingClientRect(), r = el.getBoundingClientRect();
      cursor.style.transform = 'translate(' + (r.left - w.left + dx) + 'px,' + (r.top - w.top + dy) + 'px)';
    };
    var click = function () { cursor.classList.add('is-click'); setTimeout(function () { cursor.classList.remove('is-click'); }, 160); };
    var resetTable = function () {
      rows.forEach(function (r, i) { $('[data-chk]', r).innerHTML = initial[i][0]; $('[data-bill-cell]', r).innerHTML = initial[i][1]; });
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
      r.innerHTML = '<span role="cell" class="who"><i class="av" style="--av:#F3DCE4">AK</i>Alex Kim</span><span role="cell" class="prog">Not started</span>'
        + '<span role="cell" class="none">None</span><span role="cell" class="none">None</span><span role="cell"><span class="tag tag--blue">Invited</span></span>'
        + '<span role="cell"><span class="tag">Free</span></span><span role="cell" class="contact"></span>';
      header.after(r);
    };
    var runDemo = function () {
      var who = function (i) { return $('.who', rows[i]); };
      cursor.style.transition = 'none'; moveTo(who(5), 220, 70); void cursor.offsetWidth; cursor.style.transition = '';
      at(200, function () { cursor.classList.add('is-on'); moveTo(who(0), 40, 10); });
      at(1200, click);
      at(1300, function () { openClient(0); });
      at(3800, function () { moveTo($('[data-tab="program"]', drawer), 16, 8); });
      at(4600, click);
      at(4700, function () { setTab('program'); });
      at(6400, function () { moveTo($$('button', D('p-days'))[1], 12, 8); });
      at(7100, click);
      at(7200, function () { setDay('Wed'); });
      at(9400, function () { moveTo(D('d-close'), 8, 8); });
      at(10100, click);
      at(10200, closeClient);
      at(10700, function () { moveTo($('[data-bill-cell]', rows[3]), 30, 8); });
      at(11800, function () {
        setTag($('[data-bill-cell]', rows[3]), 'tag--green', 'Paid');
        showToast('<img src="icons/stripe.png" alt="">', 'Ella Brooks paid £120', 'Card retried automatically · Stripe');
      });
      at(13400, function () { moveTo($('[data-chk]', rows[2]), 30, 8); });
      at(14300, function () {
        setTag($('[data-chk]', rows[2]), 'tag--green', 'Received');
        showToast('<i class="av" style="--av:#D5EBDD">JL</i>', 'Jordan sent his check-in', 'Weight, photos and notes');
      });
      at(16300, function () { moveTo(who(1), 46, 10); });
      at(17300, click);
      at(17400, function () { openClient(1); });
      at(19800, function () { moveTo($('[data-tab="program"]', drawer), 16, 8); });
      at(20600, click);
      at(20700, function () { setTab('program'); });
      at(22900, function () { moveTo(D('d-close'), 8, 8); });
      at(23600, click);
      at(23700, closeClient);
      at(24300, function () { moveTo($('.mini-btn', win), 30, 10); });
      at(25300, click);
      at(25400, function () { addRow(); showToast('<i class="av" style="--av:#F3DCE4">AK</i>', 'Invite sent to Alex Kim', 'Free while you have 2 clients or fewer'); });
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
      ['<img src="icons/stripe.png" alt="">', 'Jordan Lee paid £120', 'Monthly coaching · Stripe', '<span class="tag tag--green">Paid</span>'],
      ['<span class="feed__av av" style="--av:#E3DAF5">EB</span>', 'Ella sent her check-in', 'Weight, sleep and notes', '<span class="tag tag--amber">New</span>'],
      ['<img src="icons/googlemeet.png" alt="">', 'Check-in call with Maya', 'Today, 6:30pm · Google Meet', '<span class="tag tag--blue">Today</span>'],
      ['<img src="icons/hevy.png" alt="">', 'Sam finished Lower body A', 'Logged in Hevy · 46 min', '<span class="tag">Synced</span>'],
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

  /* 03: the integration switches work */
  $$('.appcard .toggle').forEach(function (t) {
    t.addEventListener('click', function () {
      var on = t.getAttribute('aria-checked') !== 'true';
      t.setAttribute('aria-checked', on);
      var card = t.closest('.appcard');
      card.classList.toggle('is-off', !on);
      $('[data-state]', card).textContent = on ? 'Connected' : 'Not connected';
    });
  });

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

  /* 05: pausing a client changes the bill */
  var bill = $('[data-bill]');
  if (bill) {
    var activeOut = $('[data-bill-active]'), totalOut = $('[data-bill-total]');
    var updateBill = function () {
      var n = $$('button[aria-pressed="true"]', bill).length;
      activeOut.textContent = n;
      totalOut.textContent = money(costFor(n));
    };
    $$('button', bill).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on);
        var tag = $('.tag', b);
        tag.textContent = on ? 'Active' : 'Paused';
        tag.className = on ? 'tag tag--green' : 'tag';
        updateBill();
        bump(totalOut);
      });
    });
    updateBill();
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
      countOut.textContent = TOTAL + ' clients · 9 programs';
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

/* Local feedback toolbar (Agentation). Loads only when the site is opened on this
   machine; dev/ is git-ignored, so it is never part of the live site. */
(function () {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  var s = document.createElement('script');
  s.src = 'dev/agentation.js';
  s.defer = true;
  document.body.appendChild(s);
})();
