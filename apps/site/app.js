/* Practice marketing site. Plain JavaScript, no dependencies. */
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
    intercomAppId: ''    // your Intercom workspace ID (Settings > Installation). Empty = no chat widget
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

  /* ---------- hero: the client list, as it looks in the app ----------
     Jess's cursor opens a client and looks through their tabs, a payment lands and an enquiry
     arrives from her profile, on a loop. When a visitor
     moves over the window the demo pauses and the rows and tabs are theirs; it carries on a few
     seconds after they leave. Labels follow the app's. */
  var win = $('.win');
  var drawer = $('[data-drawer]');
  if (win && drawer) {
    var APP = { hevy: 'Hevy', strong: 'Strong', garmin: 'Garmin', myfitnesspal: 'MyFitnessPal', cronometer: 'Cronometer', macrofactor: 'MacroFactor', macro: 'Macro' };
    var CONTACT = { wa: ['i-wa', 'WhatsApp'], insta: ['i-insta', 'Instagram'], mail: ['i-mail', 'Email'] };
    // In the same order as the rows.
    var CLIENTS = [
      { name: 'Dan Walsh', ini: 'DW', av: '#D5EBDD', goal: 'Build muscle', email: 'dan@example.com', since: 'Mon 3 Mar', contact: 'wa', apps: ['strong', 'myfitnesspal'],
        program: ['Upper / lower', '8 weeks · 4 days'], past: [['Full body', 'Mar – Aug'], ['Simple strength', 'Sep – Oct']],
        plan: ['Lean gain', 2400, 180, 280, 70],
        upcoming: [['PT session', 'Today 18:00 · Gym', false], ['Check-in with Dan', 'Mon 09:00', true]],
        checkins: [['Mon 14 Dec', 'Done'], ['Mon 7 Dec', 'Done'], ['Mon 30 Nov', 'Done']],
        subs: [['Online coaching', '£150 every month · card', 'Active']],
        bills: [['Online coaching', '1 Dec · card', '£150', 'Paid'], ['Online coaching', '1 Nov · card', '£150', 'Paid']], notes: 'Squat depth much better. Pause reps on the squat this block.' },
      { name: 'Ella Brooks', ini: 'EB', av: '#E3DAF5', goal: 'Build muscle, Get stronger', email: 'ella@example.com', since: 'Mon 4 Aug', contact: 'insta', apps: ['hevy', 'macro'],
        program: ['Glute focus', '12 weeks · 4 days'], past: [['Beginner full body', 'Aug – Oct']],
        plan: ['Lean gain', 1900, 140, 210, 60],
        upcoming: [['PT session', 'Tue 07:00 · Gym', false], ['Check-in with Ella', 'Mon 14:00', true]],
        checkins: [['Mon 21 Dec', 'To review'], ['Mon 14 Dec', 'Done'], ['Mon 7 Dec', 'Done']],
        subs: [['Online coaching', '£120 every month · card', 'Active']],
        bills: [['Online coaching', '1 Dec · card', '£120', 'Paid'], ['Online coaching', '1 Nov · card', '£120', 'Paid']], notes: 'Hip thrust up to 110 kg. Add 100 kcal on training days.' },
      { name: 'Hannah Price', ini: 'HP', av: '#CFE0F7', goal: 'Run a race', email: 'hannah@example.com', since: 'Mon 2 Jun', contact: 'insta', apps: ['garmin', 'cronometer'],
        program: ['Strength for runners', '12 weeks · 2 days'], past: [['Running base', 'Jun – Aug']],
        plan: ['Endurance', 2100, 130, 260, 65],
        upcoming: [['Check-in with Hannah', 'Wed 09:30', true]],
        checkins: [['Wed 16 Dec', 'Done'], ['Wed 9 Dec', 'Done'], ['Wed 2 Dec', 'Missed']],
        subs: [['Online coaching', '£95 every 4 weeks · bank transfer', 'Active']],
        bills: [['Online coaching', '3 Dec · bank transfer', '£95', 'Paid'], ['Online coaching', '5 Nov · bank transfer', '£95', 'Paid']], notes: 'Half marathon on 15 March. Taper from 1 March.' },
      { name: 'Becky Holmes', ini: 'BH', av: '#D9E4EA', goal: 'General health', email: 'becky@example.com', since: 'Thu 13 Nov', contact: 'mail', apps: [null, 'macrofactor'],
        program: null, past: [],
        plan: ['Gut health reset', 1800, 110, 200, 65],
        upcoming: [['Check-in with Becky', 'Thu 10:00', true]],
        checkins: [['Thu 10 Dec', 'Done'], ['Thu 26 Nov', 'Done']],
        subs: [],
        bills: [['10 sessions', 'Due 24 Dec · bank transfer', '£450', 'Unpaid'], ['First consultation', '13 Nov · card', '£95', 'Paid']], notes: 'Bloating eases on low FODMAP. Reintroduce one food group a week.' },
      { name: 'Tom Fletcher', ini: 'TF', av: '#D5EBDD', goal: 'Get stronger', email: 'tom@example.com', since: 'Mon 6 Jan', contact: 'wa', apps: ['hevy', 'myfitnesspal'],
        program: ['Simple strength', '6 weeks · 3 days'], past: [['Full body', 'Jan – Mar']],
        plan: ['Maintain', 2800, 190, 330, 80],
        upcoming: [['PT session', 'Fri 06:30 · Gym', false]],
        checkins: [['Mon 21 Dec', 'Missed'], ['Mon 14 Dec', 'Done']],
        subs: [['PT sessions', '£180 every month · card', 'Active']],
        bills: [['PT sessions', '28 Nov · card', '£180', 'Paid']], notes: 'Left shoulder niggle: dumbbells instead of barbell bench this block.' },
      { name: 'Sophie Owen', ini: 'SO', av: '#F2E6BE', goal: 'Lose fat', email: 'sophie@example.com', since: 'Mon 6 Oct', contact: 'insta', apps: ['strong', 'myfitnesspal'],
        program: ['Full body', '8 weeks · 3 days'], past: [],
        plan: ['Cut: 1,700 kcal', 1700, 140, 160, 55],
        upcoming: [],
        checkins: [['Mon 7 Dec', 'Done']],
        subs: [],
        bills: [['PT session', '18 Dec · cash', '£45', 'Unpaid']], notes: 'Steps up to 10k a day. Happy with the pace of loss.' }
    ];

    var rows = $$('.tr[data-client]', win);
    var openRow = null;
    var D = function (k) { return $('[data-' + k + ']', drawer); };
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var appImg = function (a) { return '<img src="icons/' + a + '.png" alt="">' + APP[a]; };
    var empty = function (t) { return '<li><small>' + t + '</small></li>'; };
    var STATUS = { 'Paid': 'tag--green', 'Unpaid': 'tag--amber', 'Active': 'tag--green' };
    var CHIP = { 'Missed': ' chip--miss', 'To review': ' chip--rev' };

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
      D('d-contact').innerHTML = '<svg width="13" height="13"><use href="#' + CONTACT[c.contact][0] + '"/></svg>';
      D('d-upcoming').innerHTML = c.upcoming.length ? c.upcoming.map(function (u) {
        return '<li><span><b>' + esc(u[0]) + '</b><small>' + esc(u[1]) + '</small></span>' + (u[2] ? '<span class="mini-btn mini-btn--line"><svg width="12" height="12"><use href="#i-video"/></svg>Join</span>' : '') + '</li>';
      }).join('') : empty('Nothing booked.');
      D('d-details').innerHTML = [
        ['Email', esc(c.email)], ['Preferred contact', CONTACT[c.contact][1]], ['Started', esc(c.since)], ['Goals', esc(c.goal)],
        ['Training app', c.apps[0] ? appImg(c.apps[0]) : '<span class="none">None</span>'], ['Nutrition app', c.apps[1] ? appImg(c.apps[1]) : '<span class="none">None</span>']
      ].map(function (d) { return '<div><dt>' + d[0] + '</dt><dd>' + d[1] + '</dd></div>'; }).join('');
      D('p-current').innerHTML = c.program
        ? '<b>' + esc(c.program[0]) + '</b><small>' + esc(c.program[1]) + '</small>' + (c.apps[0] ? '<span class="link-row"><img src="icons/' + c.apps[0] + '.png" alt="">Follows it in ' + APP[c.apps[0]] + '</span>' : '')
        : '<small>No training plan assigned.</small>';
      D('p-history').innerHTML = c.past.length ? c.past.map(function (h) { return '<li><b>' + esc(h[0]) + '</b><small>' + esc(h[1]) + '</small></li>'; }).join('') : empty('None yet.');
      var plan = c.plan;
      D('n-current').innerHTML = '<b>' + esc(plan[0]) + '</b><div class="macros">' + [['Calories', plan[1], ' kcal'], ['Protein', plan[2], 'g'], ['Carbs', plan[3], 'g'], ['Fat', plan[4], 'g']].map(function (m) {
        return '<span>' + m[0] + '<br><b>' + m[1].toLocaleString('en-GB') + m[2] + '</b></span>';
      }).join('') + '</div>';
      D('c-list').innerHTML = c.checkins.length ? c.checkins.map(function (x) { return '<li><b>' + x[0] + '</b><span class="chip' + (CHIP[x[1]] || '') + '">' + x[1] + '</span></li>'; }).join('') : empty('No check-ins yet.');
      D('b-subs').innerHTML = c.subs.length ? c.subs.map(function (x) {
        return '<li><span><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small></span><span class="tag ' + (STATUS[x[2]] || '') + '">' + x[2] + '</span></li>';
      }).join('') : empty('No subscriptions.');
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
    var metaInbox = $('[data-meta-inbox]', win), navInbox = $('[data-nav-inbox]', win);
    var initialInbox = metaInbox.textContent;
    var demoOn = false, timers = [], resumeTimer = null, inside = false;
    var demoShift = 0;
    var at = function (ms, fn) { timers.push(setTimeout(function () { if (demoOn) fn(); }, ms + demoShift)); };
    var stage = win.closest('.hero__stage') || win;
    var moveTo = function (el, dx, dy) {
      var w = win.getBoundingClientRect(), r = el.getBoundingClientRect(), s = stage.getBoundingClientRect();
      var x = r.left - w.left + dx, y = r.top - w.top + dy;
      // the label hangs right of and below the pointer; flip it where the window or the hero's
      // bottom edge would cut it off
      var right = w.width - 12, bottom = Math.min(w.height, s.bottom - w.top) - 12;
      cursor.classList.toggle('is-flip-x', x + 72 > right);
      cursor.classList.toggle('is-flip-y', y + 40 > bottom);
      cursor.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    };
    var click = function () { cursor.classList.add('is-click'); setTimeout(function () { cursor.classList.remove('is-click'); }, 160); };
    var setMeta = function (el, text) { el.style.opacity = 0; setTimeout(function () { el.textContent = text; el.style.opacity = ''; }, 250); };
    var resetTable = function () {
      metaInbox.textContent = initialInbox;
      $$('.tr.is-new', table).forEach(function (r) { r.remove(); });
    };
    var stopDemo = function () {
      if (!demoOn) return;
      demoOn = false;
      demoShift = 0;
      showHome(false); // the visitor takes over on the client list
      timers.forEach(clearTimeout); timers = [];
      cursor.classList.remove('is-on');
      clearTimeout(toastTimer); toast.classList.remove('is-on');
    };
    // Home first: the demo opens on the coach's Home, then the cursor goes to Clients
    var home = $('[data-home]', win), navHome = $('[data-nav-home]', win), navClients = $('[data-nav-clients]', win);
    var homeShows = function () { return home && navClients && navClients.offsetParent !== null; };
    var showHome = function (on) {
      if (!home) return;
      home.classList.toggle('is-on', on);
      navHome.classList.toggle('is-on', on);
      navClients.classList.toggle('is-on', !on);
    };
    var startDemo = function () {
      if (reduceMotion || demoOn) return;
      closeClient(); resetTable();
      showHome(homeShows());
      demoOn = true;
      runDemo();
    };
    var addRow = function () {
      var r = doc.createElement('div');
      r.className = 'tr is-new'; r.setAttribute('role', 'row');
      r.innerHTML = '<span role="cell" class="who"><i class="av" style="--av:#F3DCE4">GW</i>Gemma Wood</span><span role="cell" class="goals"><span class="tag">Get stronger</span></span>'
        + '<span role="cell"><span class="none">None booked</span></span><span role="cell" class="appcell"><span class="none">None</span></span>'
        + '<span role="cell" class="appcell"><span class="none">None</span></span>'
        + '<span role="cell" class="contact"><span class="msg" title="Email"><svg width="14" height="14"><use href="#i-mail"/></svg></span></span>';
      header.after(r);
    };
    var runDemo = function () {
      var who = function (i) { return $('.who', rows[i]); };
      var tab = function (t) { return $('[data-tab="' + t + '"]', drawer); };
      demoShift = 0;
      if (home && home.classList.contains('is-on')) {
        // from Home: the cursor goes to Clients in the sidebar and opens it, then the rest follows
        cursor.style.transition = 'none'; moveTo(navHome, 140, 40); void cursor.offsetWidth; cursor.style.transition = '';
        at(1600, function () { cursor.classList.add('is-on'); });
        at(2000, function () { moveTo(navClients, 30, 10); });
        at(3000, click);
        at(3100, function () { showHome(false); });
        demoShift = 3500;
        at(0, function () { moveTo(who(0), 40, 12); });
      } else {
        cursor.style.transition = 'none'; moveTo(who(2), 220, 60); void cursor.offsetWidth; cursor.style.transition = '';
        at(200, function () { cursor.classList.add('is-on'); moveTo(who(0), 40, 12); });
      }
      at(1200, click);
      at(1300, function () { openClient(0); });
      at(3900, function () { moveTo(tab('training'), 18, 10); });
      at(4700, click);
      at(4800, function () { setTab('training'); });
      at(6600, function () { moveTo(tab('nutrition'), 20, 10); });
      at(7400, click);
      at(7500, function () { setTab('nutrition'); });
      at(11000, function () { moveTo(D('d-close'), 10, 10); });
      at(11700, click);
      at(11800, closeClient);
      at(13400, function () {
        showToast('<img src="icons/stripe.png" alt="">', 'Becky Holmes paid £450', '10 sessions · payment link');
      });
      at(15400, function () { moveTo(who(1), 44, 12); });
      at(16400, click);
      at(16500, function () { openClient(1); });
      at(18900, function () { moveTo(tab('checkins'), 22, 10); });
      at(19700, click);
      at(19800, function () { setTab('checkins'); });
      at(21600, function () { moveTo(tab('billing'), 18, 10); });
      at(22400, click);
      at(22500, function () { setTab('billing'); });
      at(24300, function () { moveTo(D('d-close'), 10, 10); });
      at(25000, click);
      at(25100, closeClient);
      at(25600, function () { moveTo(navInbox, 60, 8); });
      at(26400, function () {
        setMeta(metaInbox, '3');
        showToast('<i class="av" style="--av:#F3DCE4">GW</i>', 'New enquiry from Gemma Wood', 'From your profile’s form');
      });
      at(28400, function () { moveTo($('[data-add]', win), 30, 12); });
      at(29400, click);
      at(29500, function () { addRow(); setMeta(metaInbox, initialInbox); showToast('<i class="av" style="--av:#F3DCE4">GW</i>', 'Gemma Wood is now a client', 'Converted from her enquiry'); });
      at(31600, function () { cursor.classList.remove('is-on'); });
      at(33500, function () { demoOn = false; startDemo(); });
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
    // it slides by half its length, so each half has to be at least as wide as the screen
    var cards = $$('li', track), sets = Math.max(1, Math.ceil(Math.max(innerWidth, screen.width) / track.scrollWidth));
    for (var n = 1; n < sets * 2; n++) cards.forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
    track.style.setProperty('--sets', sets);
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

  /* ---------- Why Practice: each chapter's scene fits its column, and plays when on screen ---------- */
  var scenes = $$('.scn[data-scene]');
  var fitScenes = function () {
    scenes.forEach(function (s) {
      if (innerWidth <= 640) { s.style.zoom = ''; return; }
      var box = s.parentNode, cs = getComputedStyle(box);
      var room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      // phone scenes sit 40px right of centre, so they need that much room again on each side
      var w = parseFloat(getComputedStyle(s).width) / (parseFloat(s.style.zoom) || 1) + (s.classList.contains('scn--ph') ? 80 : 0);
      s.style.zoom = Math.min(1.08, room / w).toFixed(3);
    });
  };
  if (scenes.length) { fitScenes(); addEventListener('resize', fitScenes); }

  var loopScene = function (name, run) {
    var s = $('.scn[data-scene="' + name + '"]');
    if (!s) return;
    var timers = [];
    var later = function (ms, fn) { timers.push(setTimeout(fn, ms)); };
    // a scene stops looping for good once a visitor takes over
    var ctl = { el: s, manual: false, stop: function () { ctl.manual = true; timers.forEach(clearTimeout); timers = []; } };
    if (reduceMotion) { run(s, function (ms, fn) { fn(); }, true); return ctl; }
    whenVisible(s, function (on) {
      timers.forEach(clearTimeout); timers = [];
      if (on && !ctl.manual) run(s, later, false);
    });
    return ctl;
  };

  // 01: the plan is sent, and lands in each client's app
  loopScene('train', function (s, later, still) {
    var btn = $('[data-send]', s), dests = $$('[data-dest]', s);
    var cycle = function () {
      s.classList.remove('is-go'); dests.forEach(function (d) { d.classList.remove('is-got'); });
      later(900, function () { btn.classList.add('is-press'); });
      later(1150, function () { btn.classList.remove('is-press'); s.classList.add('is-go'); });
      dests.forEach(function (d, i) { later(1700 + i * 450, function () { d.classList.add('is-got'); }); });
      if (!still) later(8000, cycle);
    };
    cycle();
  });

  // 02: the targets land in each food app
  loopScene('food', function (s, later) {
    s.classList.add('is-go');
    $$('[data-dest]', s).forEach(function (d, i) { later(900 + i * 500, function () { d.classList.add('is-got'); }); });
  });

  // 03: the client looks at both ways to pay, then pays
  var payCtl = loopScene('pay', function (s, later, still) {
    var seg = $('[data-pay-seg]', s), tabs = $$('span', seg);
    var bank = function (on) { s.classList.toggle('is-bank', on); seg.classList.toggle('is-bank', on); tabs[0].classList.toggle('is-on', !on); tabs[1].classList.toggle('is-on', on); };
    if (still) { s.classList.add('is-paid'); return; }
    var cycle = function () {
      bank(false); s.classList.remove('is-paid');
      later(900, function () { s.classList.add('is-paid'); });
      later(3400, function () { bank(true); });
      later(6400, function () { bank(false); });
      later(8600, cycle);
    };
    cycle();
  });

  // 04: notes from the call appear on the check-in, a line at a time
  loopScene('cal', function (s, later, still) {
    if (still) return;
    var items = $$('[data-notes] li', s);
    var cycle = function () {
      s.classList.add('is-typing'); items.forEach(function (li) { li.classList.remove('is-on'); });
      items.forEach(function (li, i) { later(1000 + i * 800, function () { li.classList.add('is-on'); }); });
      later(9000, cycle);
    };
    cycle();
  });

  // Waivers: the client types their name, draws their signature and signs, and the coach sees what to talk through
  var signCtl = loopScene('waiver', function (s, later, still) {
    var name = $('[data-wv-name]', s), btn = $('[data-wv-sign]', s), full = 'Becky Holmes';
    if (still) { s.classList.add('is-signed'); return; }
    var cycle = function () {
      s.classList.remove('is-signed', 'is-drawn'); name.textContent = '';
      full.split('').forEach(function (_, i) { later(1200 + i * 80, function () { name.textContent = full.slice(0, i + 1); }); });
      later(2500, function () { s.classList.add('is-drawn'); });
      later(3900, function () { btn.classList.add('is-press'); });
      later(4100, function () { btn.classList.remove('is-press'); s.classList.add('is-signed'); });
      later(11000, cycle);
    };
    cycle();
  });

  // 05: Home, then the inbox, then a client; each step does something
  loopScene('mob', function (s, later, still) {
    var scrs = $$('[data-scr]', s), tabs = $$('[data-tabs] span', s), toasts = $$('[data-mtoast]', s);
    var tabFor = [0, 1, 2];
    var show = function (i) {
      scrs.forEach(function (sc, j) { sc.classList.toggle('is-on', i === j); sc.classList.toggle('is-off', j < i); sc.classList.remove('is-tapped'); });
      tabs.forEach(function (t, j) { t.classList.toggle('is-on', j === tabFor[i]); });
    };
    if (still) { toasts.forEach(function (t) { t.classList.add('is-on'); }); return; }
    var cycle = function () {
      toasts.forEach(function (t) { t.classList.remove('is-on'); });
      show(0);
      later(900, function () { toasts[0].classList.add('is-on'); });
      later(3400, function () { show(1); });
      later(4400, function () { toasts[1].classList.add('is-on'); });
      later(6900, function () { show(2); });
      later(8100, function () { scrs[2].classList.add('is-tapped'); });
      later(8500, function () { toasts[2].classList.add('is-on'); });
      later(11500, cycle);
    };
    cycle();
  });

  /* ---------- Why Practice: the scenes can be played with ----------
     The loops keep running on their own; a click takes over where a loop would fight it. */
  var tappable = function (el, fn) {
    el.setAttribute('role', 'button'); el.tabIndex = 0; el.classList.add('is-tap');
    el.addEventListener('click', fn);
    el.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); fn.call(el, ev); } });
  };

  // Training: the day tabs switch the exercises, and the plan each app receives
  var trainS = $('.scn[data-scene="train"]');
  if (trainS) {
    var DAYS = {
      'Upper A': { ex: [['bench', 'Bench Press', '4 × 8–10'], ['pulldown', 'Lat Pulldown', '3 × 10–12'], ['ohp', 'Shoulder Press', '3 × 8–10']], set: 'Set 2 of 4 · 70 kg × 8' },
      'Lower A': { ex: [['squat', 'Barbell Full Squat', '3 × 5'], ['rdl', 'Romanian Deadlift', '3 × 8'], ['hipthrust', 'Barbell Hip Thrust', '3 × 10']], set: 'Set 2 of 3 · 100 kg × 5' },
      'Upper B': { ex: [['pullup', 'Pull-up', '3 × 6–8'], ['row', 'Barbell Row', '4 × 8'], ['facepull', 'Face Pull', '3 × 12–15']], set: 'Set 2 of 3 · bodyweight × 7' }
    };
    var dayTabs = $$('.bdays span', trainS), trainRows = $('.brows', trainS);
    var showDay = function (name) {
      var d = DAYS[name]; if (!d) return;
      dayTabs.forEach(function (t) { t.classList.toggle('is-on', t.textContent === name); t.setAttribute('aria-pressed', t.textContent === name); });
      trainRows.innerHTML = d.ex.map(function (e) { return '<li><img src="img/ex/' + e[0] + '.svg" alt=""><span><b>' + e[1] + '</b><small>' + e[2] + '</small></span></li>'; }).join('');
      trainRows.classList.remove('is-swap'); void trainRows.offsetWidth; trainRows.classList.add('is-swap');
      $$('.dest b', trainS).forEach(function (b) { if (!b.closest('.pl')) b.textContent = name; });
      var pl = $('.pl', trainS);
      if (pl) { $('img', pl).src = 'img/ex/' + d.ex[0][0] + '.svg'; $('b', pl).textContent = d.ex[0][1]; $('small', pl).textContent = d.set; }
    };
    dayTabs.forEach(function (t) { tappable(t, function () { showDay(t.textContent); }); });
  }

  // Billing: Card or Bank transfer, by hand (this stops the scene's own loop)
  if (payCtl) {
    var payS = payCtl.el, paySeg = $('[data-pay-seg]', payS), payTabs = $$('span', paySeg);
    payTabs.forEach(function (t, i) {
      tappable(t, function () {
        payCtl.stop();
        var on = i === 1;
        payS.classList.toggle('is-bank', on); paySeg.classList.toggle('is-bank', on);
        payTabs[0].classList.toggle('is-on', !on); payTabs[1].classList.toggle('is-on', on);
        payS.classList.add('is-paid');
      });
    });
  }

  // Waivers: sign it by hand
  if (signCtl) tappable($('[data-wv-sign]', signCtl.el), function () { signCtl.stop(); $('[data-wv-name]', signCtl.el).textContent = 'Becky Holmes'; signCtl.el.classList.add('is-signed'); });

  // Calendar: pick a day to see what's booked; today is the 18th
  var calS = $('.scn[data-scene="cal"]');
  if (calS) {
    var calDay = $('.mcal__day', calS), todayHTML = calDay.innerHTML;
    var hours = $$('.hr', calDay).map(function (h) { return h.outerHTML; }).join('');
    var calEv = function (c, t, h, b, sm) { return '<span class="ev ev--' + c + '" style="--t:' + t + ';--h:' + h + '"><b>' + b + '</b>' + (sm ? '<small>' + sm + '</small>' : '') + '</span>'; };
    var CAL = {
      14: [calEv('session', .1, .9, 'PT session · Dan', '09:00 · Gym'), calEv('checkin', 2, .5, 'Check-in · Tom'), calEv('session', 4.1, .9, 'PT session · Hannah', '13:00 · Park')],
      15: [calEv('session', 1.1, .9, 'PT session · Ella', '10:00 · Gym'), calEv('consult', 3, .5, 'Consult · Lee'), calEv('checkin', 6, .5, 'Check-in · Becky')],
      16: [calEv('session', .6, .9, 'PT session · Hannah', '09:30 · Park'), calEv('checkin', 5, .5, 'Check-in · Dan'), calEv('session', 6.1, .9, 'PT session · Tom', '15:00 · Gym')],
      17: [calEv('session', 1.1, .9, 'PT session · Becky', '10:00 · Gym'), calEv('consult', 2.5, .5, 'Consult · Gemma'), calEv('session', 4.1, .9, 'PT session · Tom', '13:00 · Gym')],
      19: [calEv('session', 1.1, .9, 'PT session · Sophie', '10:00 · Gym')],
      20: []
    };
    var calTabs = $$('.mcal__week span', calS);
    calTabs.forEach(function (t) {
      tappable(t, function () {
        var n = parseInt(t.lastChild.textContent, 10);
        calTabs.forEach(function (x) { x.classList.toggle('is-on', x === t); x.setAttribute('aria-pressed', x === t); });
        calDay.innerHTML = n === 18 ? todayHTML : hours + (CAL[n] && CAL[n].length ? CAL[n].join('') : '<span class="mcal__free">Nothing booked</span>');
        calDay.classList.remove('is-swap'); void calDay.offsetWidth; calDay.classList.add('is-swap');
      });
    });
  }

  // Profile: Work with me opens the enquiry form, as on a real profile
  var profS = $('.scn[data-scene="prof"]');
  if (profS) {
    var mpProfile = $('[data-mp-profile]', profS), mpForm = $('[data-mp-form]', profS), mpDone = $('[data-mp-done]', profS);
    var mpStep = function (which) {
      mpProfile.hidden = which !== 'profile'; mpForm.hidden = which !== 'form'; mpDone.hidden = which !== 'done';
      $$('input, select, button', mpForm).forEach(function (f) { f.tabIndex = which === 'form' ? 0 : -1; });
      var shown = which === 'profile' ? mpProfile : which === 'form' ? mpForm : mpDone;
      shown.classList.remove('is-swap'); void shown.offsetWidth; shown.classList.add('is-swap');
    };
    $('[data-mp-open]', profS).addEventListener('click', function () { mpStep('form'); });
    $$('[data-mp-back]', profS).forEach(function (b) { b.addEventListener('click', function () { mpForm.reset(); mpStep('profile'); }); });
    mpForm.addEventListener('submit', function (ev) { ev.preventDefault(); mpStep('done'); });
  }

  /* ---------- AI: a conversation you can drive ----------
     Suggested questions sit in the chat. Asking one adds it to the conversation, Claude "looks"
     for a moment, then answers. On its own it asks them in turn; a click hands control to the visitor. */
  var chatLog = $('[data-chat-log]');
  if (chatLog) {
    var askBtns = $$('[data-ask]'), resetBtn = $('[data-chat-reset]'), answers = $$('template[data-answer]');
    var chatBusy = false, asked = [], chatAuto = null, chatMine = false, chatOn = false;
    var toEnd = function () { chatLog.scrollTo({ top: chatLog.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' }); };
    var queue;
    var ask = function (i) {
      if (chatBusy || asked.indexOf(i) > -1) return;
      chatBusy = true; asked.push(i);
      askBtns[i].hidden = true;
      var frag = answers[i].content.cloneNode(true), me = $('.msg--me', frag), ai = $('.msg--ai', frag);
      chatLog.appendChild(me); toEnd();
      var finish = function () {
        chatBusy = false;
        if (asked.length === askBtns.length) resetBtn.hidden = false;
        if (!chatMine) queue(asked.length === askBtns.length ? 9000 : 5200);
      };
      if (reduceMotion) { chatLog.appendChild(ai); toEnd(); finish(); return; }
      var tool = $('.tool', ai), typing = document.createElement('div');
      typing.className = 'msg msg--ai msg--typing';
      var tl = tool.cloneNode(true);
      tl.lastChild.textContent = tl.lastChild.textContent.replace('Looked at', 'Looking at');
      var dots = document.createElement('i'); dots.className = 'dots';
      for (var d = 0; d < 3; d++) dots.appendChild(document.createElement('i'));
      tl.appendChild(dots); typing.appendChild(tl);
      setTimeout(function () { chatLog.appendChild(typing); toEnd(); }, 450);
      setTimeout(function () { typing.replaceWith(ai); toEnd(); setTimeout(toEnd, 900); finish(); }, 1900);
    };
    var clearLog = function () {
      while (chatLog.firstChild) chatLog.removeChild(chatLog.firstChild);
      asked = [];
      askBtns.forEach(function (b) { b.hidden = false; });
      resetBtn.hidden = true;
    };
    queue = function (ms) {
      clearTimeout(chatAuto);
      if (chatMine || !chatOn || reduceMotion) return;
      chatAuto = setTimeout(function () {
        if (asked.length === askBtns.length) { clearLog(); queue(900); return; }
        for (var k = 0; k < askBtns.length; k++) if (asked.indexOf(k) < 0) { ask(k); return; }
      }, ms);
    };
    askBtns.forEach(function (b, i) { b.addEventListener('click', function () { chatMine = true; clearTimeout(chatAuto); ask(i); }); });
    resetBtn.addEventListener('click', function () { chatMine = true; clearTimeout(chatAuto); clearLog(); });
    if (reduceMotion) ask(0);
    else whenVisible($('.chat'), function (on) {
      chatOn = on;
      if (!on) { clearTimeout(chatAuto); return; }
      if (!chatBusy) queue(asked.length ? 3000 : 700);
    });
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
    var targets = $$('.sec-head, .apps__row, .plans, .start__grid, .ai__head, .ai__demo');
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
    $$('[data-chat]').forEach(function (b) { b.addEventListener('click', function (ev) { ev.preventDefault(); window.Intercom('show'); }); });
  } else {
    // No chat yet: "Chat with us" links are hidden, links with an email fallback keep it, and the rest read as plain text.
    $$('[data-chat]').forEach(function (b) {
      var li = b.closest('.foot__cols li');
      if (li) { li.hidden = true; return; }
      if (b.hasAttribute('href')) return; // a link with its own fallback, such as an email, stays as it is
      var plain = doc.createElement('span'); plain.textContent = b.textContent; b.replaceWith(plain);
    });
  }

  /* ---------- sign-up: the form at the foot of the page and the one in the pop-up ---------- */
  $$('.signup').forEach(function (form) {
    var msg = $('.signup__msg', form.parentNode);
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
  });

  /* ---------- hero: notifications arrive on Jess's phone, stay a moment, then go ---------- */
  var heroNotes = $('.hnotes');
  if (heroNotes && !reduceMotion) {
    var hnNOTES = [
      ['Payment received', 'Becky Holmes paid £450'],
      ['New enquiry', 'Gemma Wood wants coaching'],
      ['Payment received', 'Dan Walsh paid £120'],
      ['New enquiry', 'Lee Barton wants PT sessions'],
      ['Payment received', 'Ella Brooks paid £45'],
      ['New enquiry', 'Kerry Doyle wants a nutrition plan']
    ];
    var hnLive = [], hnNext = 0, hnRunning = false, hnLoop = null;
    var hnPlace = function () {
      // the newest sits in front; older ones peek out underneath as slimmer slivers, as on iOS
      hnLive.forEach(function (n, i) {
        n.el.style.zIndex = 10 - i;
        n.el.classList.toggle('is-back', i > 0);
        n.el.style.transform = 'translateY(' + (i * 10) + 'px) scale(' + (1 - i * .05) + ')';
      });
    };
    var hnDismiss = function (n) {
      if (n.gone) return;
      n.gone = true;
      clearTimeout(n.timer);
      // every exit is the same: the note slips up behind the one in front, shrinking as it fades,
      // so it disappears into the stack rather than dropping out below it
      n.el.style.zIndex = 1;
      n.el.style.transform = 'translateY(0) scale(.86)';
      n.el.classList.add('is-leave');
      hnLive = hnLive.filter(function (x) { return x !== n; });
      hnPlace();
      setTimeout(function () { n.el.remove(); }, 700);
    };
    var hnPush = function () {
      var m = hnNOTES[hnNext++ % hnNOTES.length];
      var el = doc.createElement('div');
      el.className = 'hnote is-enter';
      el.innerHTML = '<img src="img/app-icon.png" alt=""><b>' + m[0] + '</b><time>now</time><span>' + m[1] + '</span>';
      heroNotes.appendChild(el);
      // anything still underneath leaves first, so a new arrival only ever moves one note back
      hnLive.slice(1).forEach(hnDismiss);
      var n = { el: el };
      hnLive.unshift(n);
      void el.offsetWidth;
      el.classList.remove('is-enter');
      hnPlace();
      // the one that has just moved behind leaves three seconds later, every time
      var back = hnLive[1];
      if (back) back.timer = setTimeout(function () { hnDismiss(back); }, 3000);
    };
    var hnStart = function () {
      if (hnRunning) return;
      hnRunning = true;
      hnPush();
      // a second one shortly after the first, then one every five seconds
      hnLoop = setTimeout(function () { if (!hnRunning) return; hnPush(); hnLoop = setInterval(hnPush, 5000); }, 2400);
    };
    var hnStop = function () {
      hnRunning = false; clearTimeout(hnLoop); clearInterval(hnLoop);
      hnLive.slice().forEach(hnDismiss);
    };
    // swap the static pair for live ones once the phone has risen
    $$('.hnote', heroNotes).forEach(function (el) { el.remove(); });
    heroNotes.classList.add('is-live');
    setTimeout(function () {
      if (!('IntersectionObserver' in window)) { hnStart(); return; }
      new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && !doc.hidden) hnStart(); else hnStop(); });
      }).observe(heroNotes);
    }, 1000);
    doc.addEventListener('visibilitychange', function () { if (doc.hidden) hnStop(); });
  }

  /* ---------- the waitlist pop-up, opened from the buttons at the top ---------- */
  var wl = $('.wl');
  if (wl && typeof wl.showModal === 'function') {
    $$('[data-waitlist]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        $('.signup__msg', wl).textContent = '';
        wl.showModal();
        $('input[type=email]', wl).focus();
      });
    });
    $('[data-wl-close]', wl).addEventListener('click', function () { wl.close(); });
    // a click on the dimmed backdrop closes it
    wl.addEventListener('click', function (ev) { if (ev.target === wl) wl.close(); });
  }

  /* ---------- Gyms: "Get in touch" opens a contact form that emails us (see /api/contact) ---------- */
  var ct = $('.ct');
  if (ct && typeof ct.showModal === 'function') {
    var ctForm = $('.ct__form', ct), ctMsg = $('.ct__msg', ct);
    $$('[data-contact]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        ctMsg.textContent = ''; ctForm.hidden = false;
        ct.showModal();
        $('input[name=name]', ct).focus();
      });
    });
    $('[data-ct-close]', ct).addEventListener('click', function () { ct.close(); });
    ctForm.addEventListener('input', function () { if (!ctForm.hidden) ctMsg.textContent = ''; });
    ct.addEventListener('click', function (ev) { if (ev.target === ct) ct.close(); });
    ctForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var val = function (n) { return ($('[name=' + n + ']', ctForm).value || '').trim(); };
      var data = { name: val('name'), email: val('email'), gym: val('gym'), message: val('message'), company: val('company') };
      var bad = !data.name ? 'name' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ? 'email' : data.message.length < 2 ? 'message' : '';
      if (bad) {
        ctMsg.textContent = bad === 'name' ? 'Please add your name.' : bad === 'email' ? 'Please enter a valid email address.' : 'Please add a message.';
        $('[name=' + bad + ']', ctForm).focus();
        return;
      }
      var btn = $('button[type=submit]', ctForm);
      btn.disabled = true; ctMsg.textContent = 'Sending…';
      fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ''); }); })
        .then(function () { ctForm.reset(); ctForm.hidden = true; ctMsg.textContent = 'Thanks, we’ll be in touch soon.'; })
        .catch(function (e) { ctMsg.textContent = e.message || 'Something went wrong. Please try again.'; })
        .then(function () { btn.disabled = false; });
    });
  }
})();

/* Integrations: dotted lines from the Practice icon out to each app. Each line runs the whole way,
   and fades out briefly wherever it passes behind a label or the Practice icon's shadow. */
(function () {
  var q = function (sel, el) { return (el || document).querySelector(sel); }, qa = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };
  var hubRow = q('[data-hub]');
  if (!hubRow) return;
  var NS = 'http://www.w3.org/2000/svg';
  qa('span', hubRow).forEach(function (sp) {
    var t = sp.lastChild; if (t && t.nodeType === 3) { var i = document.createElement('i'); i.className = 'apps__label'; i.textContent = t.textContent; sp.replaceChild(i, t); }
  });
  var rect = function (el, r, pad) { var k = el.getBoundingClientRect(); return { l: k.left - r.left - pad, t: k.top - r.top - pad, r: k.right - r.left + pad, b: k.bottom - r.top + pad }; };
  // where the segment p -> p + d (t from 0 to 1) is inside rect k, or null
  var span = function (px, py, dx, dy, k) {
    var lo = 0, hi = 1, clip = function (p, q2) { if (p === 0) return q2 >= 0; var t = q2 / p; if (p < 0) { if (t > hi) return false; if (t > lo) lo = t; } else { if (t < lo) return false; if (t < hi) hi = t; } return true; };
    if (clip(-dx, px - k.l) && clip(dx, k.r - px) && clip(-dy, py - k.t) && clip(dy, k.b - py) && hi > lo) return [lo, hi];
    return null;
  };
  var draw = function () {
    var old = q('.apps__lines', hubRow); if (old) old.remove();
    var r = hubRow.getBoundingClientRect(), hub = q('.apps__hub', hubRow), hi = q('img', hub).getBoundingClientRect();
    var cx = hi.left + hi.width / 2 - r.left, cy = hi.top + hi.height / 2 - r.top;
    var hides = [rect(q('.apps__label', hub), r, 5)];
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'apps__lines'); svg.setAttribute('aria-hidden', 'true');
    var defs = document.createElementNS(NS, 'defs'), g = document.createElementNS(NS, 'g');
    qa('span:not(.apps__hub) img', hubRow).forEach(function (img, n) {
      var ib = img.getBoundingClientRect(), tx = ib.left + ib.width / 2 - r.left, ty = ib.top + ib.height / 2 - r.top;
      var dx = tx - cx, dy = ty - cy;
      // a line that would cross its own app's label stops just short of it instead
      var own = Math.abs(dx) < 4 && span(cx, cy, dx, dy, rect(q('.apps__label', img.parentNode), r, 6));
      if (own) { tx = cx + dx * own[0]; ty = cy + dy * own[0]; dx = tx - cx; dy = ty - cy; }
      var len = Math.hypot(dx, dy), ramp = 10 / len;
      var gaps = hides.map(function (k) { return span(cx, cy, dx, dy, k); }).filter(Boolean).sort(function (a, b) { return a[0] - b[0]; });
      var stops = [[0, 1]];
      gaps.forEach(function (gp) { stops.push([Math.max(0, gp[0] - ramp), 1], [gp[0], 0], [gp[1], 0], [Math.min(1, gp[1] + ramp), 1]); });
      stops.push([1, 1]);
      var id = 'apps-fade-' + n, gr = document.createElementNS(NS, 'linearGradient');
      gr.setAttribute('id', id); gr.setAttribute('gradientUnits', 'userSpaceOnUse');
      gr.setAttribute('x1', cx); gr.setAttribute('y1', cy); gr.setAttribute('x2', tx); gr.setAttribute('y2', ty);
      var last = 0;
      stops.forEach(function (st) { var o = Math.max(last, Math.min(1, st[0])); last = o; var e = document.createElementNS(NS, 'stop'); e.setAttribute('offset', o); e.setAttribute('stop-color', '#B9B3AA'); e.setAttribute('stop-opacity', st[1]); gr.appendChild(e); });
      defs.appendChild(gr);
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', cx); l.setAttribute('y1', cy); l.setAttribute('x2', tx); l.setAttribute('y2', ty); l.style.stroke = 'url(#' + id + ')';
      g.appendChild(l);
    });
    svg.appendChild(defs); svg.appendChild(g);
    hubRow.prepend(svg);
  };
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(draw, 120); });
  if (document.readyState === 'complete') draw(); else window.addEventListener('load', draw);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();

/* Nav: the waitlist button stays hidden while the hero's own one is on screen, and slides in once you scroll past the hero */
(function () {
  var nav = document.querySelector('.nav'), hero = document.querySelector('.hero');
  var busy = [].slice.call(document.querySelectorAll('.start, .foot'));
  if (!nav || !hero) return;
  var on = null, check = function () {
    var nh = nav.offsetHeight, past = hero.getBoundingClientRect().bottom <= nh;
    // also step aside at the foot of the page, where the sign-up form and footer are
    if (past) busy.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > nh) past = false; });
    if (past !== on) { on = past; nav.classList.toggle('nav--cta', past); }
  };
  nav.classList.add('nav--cta-ready');
  check();
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
})();

/* Hero: on desktop the hero and testimonials fill the window exactly, the testimonials along its bottom edge.
   Where there isn't the height for both, the mockup fills the window and the testimonials start just below.
   In very tall windows the mockup stops growing and the headline gets the extra room. */
(function () {
  var hero = document.querySelector('.hero'), stage = document.querySelector('.hero__stage'), quotes = document.querySelector('.quotes');
  if (!stage || !quotes) return;
  var MIN = 400, MAX = 640, AIR = 360;
  var fit = function () {
    ['--hero-air', '--phone-top', '--stage'].forEach(function (v) { hero.style.removeProperty(v); });
    if (window.innerWidth <= 900) { stage.style.height = ''; return; }
    var room = window.innerHeight - (stage.getBoundingClientRect().top + window.scrollY), air = 0;
    var both = room - quotes.getBoundingClientRect().height, h;
    if (both >= MIN) {
      air = Math.max(0, Math.min(AIR, both - MAX));
      h = both - air;
    } else h = Math.max(MIN, Math.min(MAX, room));
    hero.style.setProperty('--hero-air', air / 2 + 'px');
    // the phone is 513px tall: keep its last part below the edge
    hero.style.setProperty('--phone-top', Math.max(110, Math.round(h - 470)) + 'px');
    hero.style.setProperty('--stage', Math.ceil(h) + 'px');
    stage.style.height = h + 'px';
  };
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();

/* "Back to top" links (the logo) go right to the top of the page, not just to the hero below the nav */
(function () {
  [].slice.call(document.querySelectorAll('a[href="#top"]')).forEach(function (a) {
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
  });
})();
