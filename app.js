/* Roster marketing site. Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  /* ------------------------------------------------------------------
     Settings. Everything a founder may want to change lives here.
     On a normal web host the same keys can be overridden in the address
     bar for quick tests with coaches, for example
       ?price=3&currency=$      another price
       ?name=Mainstay           another working name
       ?stage=live              "Start for free" wording instead of early access
       ?free=3&cap=0            first three clients free, no monthly cap
       ?trial=14                another trial length
       ?nocut=1                 show the "no percentage of your payments" promise
       ?readback=0              take "logged sessions come back from Hevy" off the page
       ?macro=1                 list Macro, and say that the founder makes it
       ?spelling=us             "program" instead of "programme"
     The sample data inside the mock-ups (Northside Strength) stays in pounds.
     ------------------------------------------------------------------ */
  var CONFIG = {
    name: 'Roster',
    stage: 'early',        // 'early' = early access (honest for a product in development), 'live' = open for sign-up
    currency: '£',
    pricePerClient: 2,
    trialDays: 30,
    freeClients: 0,        // clients that cost nothing each month. 0 = none. Test with ?free=3
    monthlyCap: 100,       // the most a coach ever pays in a month. 0 = no cap, the flat price in the original brief
    noCutOfPayments: false, // true once it is decided that no percentage is taken from what clients pay. Shows that promise in pricing and the FAQ
    readBackFromHevy: true, // true = version 1 shows the sessions a Hevy client logs. false = the original brief: nothing is read from client apps
    discloseMacro: false,  // true = Macro is listed among the apps, with a line saying the founder makes it
    spelling: 'uk',        // 'uk' = programme, 'us' = program
    founderName: '',       // your name. Adds "Built by ..." to the footer and a "Who is building this?" question
    founderLine: '',       // one or two sentences about you, used as the answer to that question
    formEndpoint: '',      // URL that accepts a JSON POST. Empty = preview mode: nothing is sent anywhere.
    contactEmail: '',      // shown in the footer and beside the form. With no formEndpoint, the last step offers "Email my answers" to this address
    icons: {}              // official app icons once supplied, e.g. { hevy: 'icons/hevy.svg', strong: 'icons/strong.svg' }
  };

  var doc = document;
  var root = doc.documentElement;
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(id, size) {
    var s = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('width', size || 16); s.setAttribute('height', size || 16); s.setAttribute('aria-hidden', 'true');
    var u = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  function focusQuietly(node) {
    if (!node || !node.focus) return;
    try { node.focus({ preventScroll: true }); } catch (e) { node.focus(); }
  }
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- settings from the address bar ---------- */
  (function readOverrides() {
    var q;
    try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
    var name = q.get('name');
    if (name && /^[\w .&'-]{2,24}$/.test(name)) CONFIG.name = name;
    var stage = q.get('stage');
    if (stage === 'live' || stage === 'early') CONFIG.stage = stage;
    var cur = q.get('currency');
    if (cur && /^[£$€]$|^[A-Za-z]{1,3}\$?$/.test(cur)) CONFIG.currency = cur;
    var price = parseFloat(q.get('price'));
    if (price > 0 && price <= 50) CONFIG.pricePerClient = price;
    var trial = parseInt(q.get('trial'), 10);
    if (trial > 0 && trial <= 90) CONFIG.trialDays = trial;
    var free = parseInt(q.get('free'), 10);
    if (free > 0 && free <= 20) CONFIG.freeClients = free;
    if (q.get('free') === '0') CONFIG.freeClients = 0;
    var cap = parseFloat(q.get('cap'));
    if (cap > 0 && cap <= 2000) CONFIG.monthlyCap = cap;
    if (q.get('cap') === '0') CONFIG.monthlyCap = 0;
    function flag(key, prop) {
      if (q.get(key) === '1') CONFIG[prop] = true;
      if (q.get(key) === '0') CONFIG[prop] = false;
    }
    flag('nocut', 'noCutOfPayments');
    flag('readback', 'readBackFromHevy');
    flag('macro', 'discloseMacro');
    var spelling = q.get('spelling');
    if (spelling === 'us' || spelling === 'uk') CONFIG.spelling = spelling;
  })();

  function money(n) {
    var whole = Math.abs(n - Math.round(n)) < 0.005;
    return CONFIG.currency + n.toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  }
  function percent(share) { return (share < 10 ? share.toFixed(1) : Math.round(share)) + '%'; }

  /* What a coach pays for a month with this many active clients. */
  function costFor(clients) {
    var cost = Math.max(0, clients - CONFIG.freeClients) * CONFIG.pricePerClient;
    return CONFIG.monthlyCap > 0 ? Math.min(cost, CONFIG.monthlyCap) : cost;
  }
  /* Clients beyond this number cost nothing extra (Infinity when there is no cap). */
  function paidUpTo() {
    return CONFIG.monthlyCap > 0 ? CONFIG.freeClients + Math.ceil(CONFIG.monthlyCap / CONFIG.pricePerClient - 1e-9) : Infinity;
  }
  function firstFreeText() {
    return CONFIG.freeClients === 1 ? 'Your first client is free' : 'Your first ' + CONFIG.freeClients + ' clients are free';
  }

  /* ---------- apply settings ---------- */
  root.setAttribute('data-stage', CONFIG.stage);
  function mark(attr, on) { if (on) root.setAttribute(attr, ''); else root.removeAttribute(attr); }
  mark('data-nocut', CONFIG.noCutOfPayments);
  mark('data-cap', CONFIG.monthlyCap > 0);
  mark('data-readback', CONFIG.readBackFromHevy);
  mark('data-macro', CONFIG.discloseMacro);
  mark('data-founder', !!CONFIG.founderName);
  mark('data-contact', !!CONFIG.contactEmail);
  if (CONFIG.name !== 'Roster') {
    $$('[data-brand]').forEach(function (n) { n.textContent = CONFIG.name; });
    $$('a.brand[aria-label]').forEach(function (n) { n.setAttribute('aria-label', n.getAttribute('aria-label').replace('Roster', CONFIG.name)); });
    doc.title = doc.title.replace('Roster', CONFIG.name);
  }
  if (CONFIG.founderName) {
    $$('[data-founder-name]').forEach(function (n) { n.textContent = CONFIG.founderName; });
    $$('[data-founder-line]').forEach(function (n) { n.textContent = CONFIG.founderLine || CONFIG.name + ' is being built by ' + CONFIG.founderName + '.'; });
  }
  if (CONFIG.contactEmail) {
    $$('[data-contact-text]').forEach(function (n) { n.textContent = CONFIG.contactEmail; });
    $$('[data-contact-link]').forEach(function (n) { n.setAttribute('href', 'mailto:' + CONFIG.contactEmail); });
  }
  $$('[data-price-each]').forEach(function (n) { n.textContent = money(CONFIG.pricePerClient); });
  $$('[data-currency]').forEach(function (n) { n.textContent = CONFIG.currency; });
  $$('[data-trial]').forEach(function (n) { n.textContent = String(CONFIG.trialDays); });
  // worked examples in the copy, e.g. <span data-cost-at="50">£100</span>, <span data-money="150">£150</span>
  $$('[data-cost-at]').forEach(function (n) { n.textContent = money(costFor(parseInt(n.getAttribute('data-cost-at'), 10) || 0)); });
  $$('[data-money]').forEach(function (n) { n.textContent = money(parseFloat(n.getAttribute('data-money')) || 0); });
  $$('[data-share-at]').forEach(function (n) { n.textContent = percent(CONFIG.pricePerClient / (parseFloat(n.getAttribute('data-share-at')) || 1) * 100); });
  $$('[data-after-free]').forEach(function (n) {
    n.textContent = CONFIG.freeClients > 0 ? ' after your first' + (CONFIG.freeClients === 1 ? '' : ' ' + CONFIG.freeClients) : '';
  });
  // "From about 15 clients up" compares the default price with flat-price tools. Any other price gets the general wording.
  if (!(CONFIG.pricePerClient === 2 && CONFIG.currency === '£' && CONFIG.freeClients === 0)) {
    $$('[data-flat-note]').forEach(function (n) { n.textContent = 'At some sizes,'; });
  }
  if (CONFIG.monthlyCap > 0) {
    $$('[data-cap-amount]').forEach(function (n) { n.textContent = money(CONFIG.monthlyCap); });
    $$('[data-cap-at]').forEach(function (n) { n.textContent = String(paidUpTo()); });
  }
  (function bill() {
    var ACTIVE = 24;   // Northside Strength, the sample business used across the page
    var uncapped = Math.max(0, ACTIVE - CONFIG.freeClients) * CONFIG.pricePerClient;
    var total = costFor(ACTIVE);
    $$('[data-bill-active-label]').forEach(function (n) {
      n.textContent = ACTIVE + ' active clients' + (CONFIG.freeClients > 0 ? ', first ' + CONFIG.freeClients + ' free' : '');
    });
    $$('[data-bill-active]').forEach(function (n) { n.textContent = money(uncapped); });
    $$('[data-bill-zero]').forEach(function (n) { n.textContent = money(0); });
    $$('[data-bill-cap-row]').forEach(function (n) { n.hidden = !(total < uncapped); });
    $$('[data-bill-cap]').forEach(function (n) { n.textContent = '−' + money(uncapped - total); });
    $$('[data-bill-total]').forEach(function (n) { n.textContent = money(total); });
    $$('[data-term-free]').forEach(function (n) { n.hidden = !(CONFIG.freeClients > 0); });
    $$('[data-term-free-text]').forEach(function (n) { n.textContent = firstFreeText(); });
  })();
  $$('.app-mark[data-app]').forEach(function (n) {
    var src = CONFIG.icons[n.getAttribute('data-app')];
    if (!src) return;
    var img = doc.createElement('img');
    img.alt = ''; img.src = src; img.loading = 'lazy';
    n.textContent = ''; n.style.background = 'none'; n.appendChild(img);
  });

  /* ---------- spelling: the page is written in British English ---------- */
  function spell(text) {
    if (CONFIG.spelling !== 'us') return text;
    return text.replace(/\b([Pp])rogramme(s?)\b/g, '$1rogram$2').replace(/travelling/g, 'traveling').replace(/one-to-one/g, 'one-on-one').replace(/alright/g, 'all right');
  }
  if (CONFIG.spelling === 'us' && doc.createTreeWalker) {
    (function () {
      var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) {
        if (/rogramme|travelling|one-to-one|alright/.test(node.nodeValue)) node.nodeValue = spell(node.nodeValue);
      }
      $$('meta[name="description"], meta[property="og:description"]').forEach(function (m) { m.setAttribute('content', spell(m.getAttribute('content'))); });
    })();
  }

  /* ---------- shortcut label: Cmd on Apple devices, Ctrl elsewhere ---------- */
  var isApple = /Mac|iPhone|iPad|iPod/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
  $$('[data-modkey], [data-modkey-inline]').forEach(function (n) { n.textContent = isApple ? '⌘K' : 'Ctrl+K'; });

  /* smooth scrolling for in-page links only once the page has settled, so a deep link or Back does not fly through it */
  window.addEventListener('load', function () { setTimeout(function () { root.classList.add('is-ready'); }, 0); });

  /* ==================================================================
     Nav
     ================================================================== */
  (function nav() {
    var nav = $('#nav');
    if (!nav) return;
    var toggle = $('.nav__toggle', nav);
    function onScroll() { nav.classList.toggle('is-stuck', window.scrollY > 8); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      root.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () { setOpen(!nav.classList.contains('is-open')); });
    $$('.nav__sheet a', nav).forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    doc.addEventListener('pointerdown', function (e) {
      if (nav.classList.contains('is-open') && !nav.contains(e.target)) setOpen(false);
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) setOpen(false); });

    // highlight the section in view, and clear the highlight over sections that have no link
    var links = $$('.nav__links a', nav);
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    if (!('IntersectionObserver' in window)) return;
    var current = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = byId[en.target.id] || null;
        if (a === current) return;
        if (current) current.removeAttribute('aria-current');
        if (a) a.setAttribute('aria-current', 'true');
        current = a;
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    $$('.site main > section, .site .closing').forEach(function (s) { io.observe(s); });
  })();

  /* ==================================================================
     Product demo: saved views, client panel, command palette
     ================================================================== */
  var CLIENTS = {
    amara: {
      name: 'Amara Okafor', initials: 'AO', sub: 'Hypertrophy block 2 · Week 3 of 6',
      facts: [
        ['Tracker', 'Hevy', null, 'automatic'],
        ['Billing', '£160 a month', ['ok', 'Paid 1 Dec']],
        ['Check-in', null, ['due', 'Due Friday']],
        ['Next call', 'Thu 10:00', null, 'Meet']
      ],
      timeline: [
        ['Mon', 'Week 3 sent to Hevy', '4 routines with this week’s targets, under Hevy’s exercise names.'],
        ['Fri 4', 'Check-in reviewed', '4 of 4 sessions. Top sets on target. Your note: add load on the rows next week.'],
        ['1 Dec', 'Payment received · £160', 'Monthly coaching.'],
        ['27 Nov', 'Call · Block 1 review', '30 minutes on Meet. Note: stay on four days, bring the rows up.']
      ]
    },
    tom: {
      name: 'Tom Whitfield', initials: 'TW', sub: 'Powerlifting meet prep · Week 5 of 8',
      facts: [
        ['Tracker', 'Strong', null, 'guided setup'],
        ['Billing', '£180 a month', ['bad', 'Payment failed']],
        ['Check-in', null, ['ink', 'Ready to review']],
        ['Next call', 'Not booked']
      ],
      timeline: [
        ['Today', 'Check-in submitted', 'All 4 sessions done. Bodyweight 92.6 kg. Squat top single 200 kg.', ['ink', 'Ready to review']],
        ['Mon', 'Payment failed · £180', 'Card declined. Retry 2 of 4 runs Thursday. Tom has a link to update the card.', ['bad', 'Retrying']],
        ['Fri 4', 'Loom added · Squat form review', '2:14. Note: brace earlier, same bar path.'],
        ['Wed 2', 'Check-in reviewed', '4 of 4 sessions. Bodyweight 92.9 kg. Squat top single 195 kg.'],
        ['9 Nov', 'Meet prep setup page sent', '4 routines, written in Strong’s own exercise names.']
      ]
    },
    priya: {
      name: 'Priya Raman', initials: 'PR', sub: 'Physique cut · Week 2 of 12',
      facts: [
        ['Tracker', 'Hevy', null, 'automatic'],
        ['Billing', '£170 a month', ['ok', 'Paid 3 Dec']],
        ['Check-in', null, ['bad', '2 days overdue']],
        ['Next call', 'Mon 18:30', null, 'Meet']
      ],
      timeline: [
        ['Today', 'Check-in reminder sent', 'Second reminder by email. One click opens the WhatsApp chat.'],
        ['Sun', 'Check-in due', 'Not received yet.', ['bad', 'Overdue']],
        ['3 Dec', 'Payment received · £170', 'Monthly coaching.'],
        ['30 Nov', 'Targets updated', '1,720 kcal · 140 P · 155 C · 60 F. Card re-sent for MyFitnessPal.']
      ]
    },
    lukas: {
      name: 'Lukas Brandt', initials: 'LB', sub: 'Strength base · Week 6 of 6',
      facts: [
        ['Tracker', 'Notebook', null, 'link and PDF'],
        ['Billing', '£120 a month', ['ok', 'Paid 2 Dec']],
        ['Check-in', null, ['due', 'Due Sunday']],
        ['Block', 'Ends Sunday', ['due', 'Next block not built']]
      ],
      timeline: [
        ['Today', 'Block ends in 5 days', 'Strength base finishes Sunday. Build the next block from it.', ['due', 'Block ending']],
        ['Fri 4', 'Check-in reviewed', '3 of 3 sessions. Deadlift 160 × 5 felt easy.'],
        ['2 Dec', 'Payment received · £120', 'Monthly coaching.'],
        ['2 Nov', 'Block shared', 'Phone link and PDF. Opened the same day.']
      ]
    },
    sofia: {
      name: 'Sofia Marín', initials: 'SM', sub: 'Glute focus · Week 1 of 8',
      facts: [
        ['Tracker', 'Strong', null, 'guided setup'],
        ['Billing', '£140 a month', ['idle', 'Renews Fri']],
        ['Check-in', null, ['ok', 'Reviewed']],
        ['Next call', 'Wed 12:15', null, 'Zoom']
      ],
      timeline: [
        ['Mon', 'Glute focus setup page sent', '4 routines, written in Strong’s own exercise names.'],
        ['Sun', 'Check-in reviewed', 'Last week of the old block. Targets held at 1,950 kcal.'],
        ['12 Nov', 'Onboarding call', '45 minutes on Zoom. Goals and training history on file.'],
        ['11 Nov', 'Invite accepted', 'Signed in with an emailed code.']
      ]
    },
    daniel: {
      name: 'Daniel Cho', initials: 'DC', sub: 'Off-season mass · Week 4 of 10',
      facts: [
        ['Tracker', 'Hevy', null, 'automatic'],
        ['Billing', '£160 a month', ['ok', 'Paid 5 Dec']],
        ['Check-in', null, ['ok', 'Reviewed']],
        ['Next call', 'Fri 07:30', null, 'Zoom']
      ],
      timeline: [
        ['Mon', 'Week 4 sent to Hevy', '4 routines with this week’s targets.'],
        ['Sun', 'Check-in reviewed', '4 of 4 sessions. Bodyweight 88.3 kg, up 0.5 kg.'],
        ['5 Dec', 'Payment received · £160', 'Monthly coaching.'],
        ['1 Dec', 'Targets updated', '3,150 kcal · 190 P · 395 C · 90 F.']
      ]
    }
  };

  // Sessions read back from Hevy, shown only while that is part of version 1
  if (CONFIG.readBackFromHevy) {
    CLIENTS.amara.timeline.unshift(['Mon', 'Upper A logged in Hevy', '5 exercises, 17 sets. Bench press 82.5 kg for 6, 6, 6 and 5.']);
    CLIENTS.priya.timeline.splice(2, 0, ['Sat', 'Lower B logged in Hevy', '6 exercises, 19 sets. All sets at the target weight.']);
    CLIENTS.daniel.timeline.unshift(['Mon', 'Push day logged in Hevy', '6 exercises, 21 sets. Incline press up 2.5 kg.']);
  }

  (function demo() {
    var win = $('#demo');
    if (!win) return;
    var main = $('.app__main', win);
    var rowsBox = $('[data-rows]', win);
    var rows = $$('tr[data-client]', rowsBox);
    var viewBtns = $$('.view', win);
    var countEl = $('[data-view-count]', win);
    var panel = $('[data-panel]', win);
    var scrim = $('[data-scrim]', win);
    var palette = $('[data-palette]', win);
    var pInput = $('#palette-input');
    var pList = $('#palette-list');
    var pSay = $('[data-palette-say]', win);
    var toast = $('[data-toast]', win);
    var toastTimer = null;
    var openId = null;
    var lastFocus = null;

    /* saved views */
    function setView(view) {
      var shown = 0;
      rows.forEach(function (r) {
        var on = view === 'all' || (' ' + r.getAttribute('data-views') + ' ').indexOf(' ' + view + ' ') !== -1;
        r.hidden = !on;
        if (on) shown++;
      });
      viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === view ? 'true' : 'false'); });
      countEl.textContent = view === 'all' ? 'Showing ' + shown + ' of 24' : (shown === 1 ? '1 client' : shown + ' clients');
    }
    viewBtns.forEach(function (b) { b.addEventListener('click', function () { closePanel(); setView(b.getAttribute('data-view')); }); });

    /* The columns keep the widths of the full list, so nothing shifts sideways when a saved view filters it. */
    var table = $('.ctable', win);
    var heads = $$('thead th', table);
    var lockTimer = null;
    function lockColumns() {
      table.style.tableLayout = '';
      heads.forEach(function (th) { th.style.width = ''; });
      if (window.matchMedia && window.matchMedia('(max-width: 720px)').matches) return;   // phones show stacked rows
      var hiddenRows = rows.filter(function (r) { return r.hidden; });
      hiddenRows.forEach(function (r) { r.hidden = false; });
      var total = table.getBoundingClientRect().width;
      var widths = heads.map(function (th) { return th.getBoundingClientRect().width; });
      hiddenRows.forEach(function (r) { r.hidden = true; });
      if (!total) return;
      heads.forEach(function (th, i) { if (widths[i]) th.style.width = (widths[i] / total * 100).toFixed(3) + '%'; });
      table.style.tableLayout = 'fixed';
    }
    lockColumns();
    window.addEventListener('resize', function () { clearTimeout(lockTimer); lockTimer = setTimeout(lockColumns, 120); });
    window.addEventListener('load', lockColumns);
    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(lockColumns);

    /* toast */
    function say(text) {
      $('span', toast).textContent = text;
      // The message sits at the bottom of the part of the window that is on screen, so it is never below the fold.
      var box = toast.offsetParent || win;
      var r = box.getBoundingClientRect();
      var vh = window.innerHeight || root.clientHeight;
      var up = Math.max(0, r.bottom - Math.min(r.bottom, vh));
      toast.style.bottom = Math.max(16, Math.min(up + 16, r.height - toast.offsetHeight - 16)) + 'px';
      toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 3600);
    }

    /* client panel */
    function chip(kind, text) {
      return el('span', 'chip' + (kind && kind !== 'idle' ? ' chip--' + kind : ''), text);
    }
    function firstName(c) { return c.name.split(' ')[0]; }
    var ACTIONS = [
      ['i-chat', 'WhatsApp', function (c) { return 'In the real thing this opens your WhatsApp chat with ' + firstName(c) + ', with your message typed in.'; }],
      ['i-mail', 'Email', function (c) { return 'In the real thing this opens an email to ' + firstName(c) + ', with your message typed in.'; }],
      ['i-cal', 'Book a call', function (c) { return 'Call with ' + c.name + ' added to your Google Calendar.'; }],
      ['i-card', 'Send invoice', function (c) { return 'Invoice sent to ' + c.name + '.'; }]
    ];
    function buildPanel(id) {
      var c = CLIENTS[id];
      panel.textContent = '';
      var head = el('div', 'cpanel__head');
      head.appendChild(el('span', 'avatar avatar--lg', c.initials));
      var ht = el('div');
      var h = el('h3', null, c.name); h.id = 'cpanel-h';
      ht.appendChild(h); ht.appendChild(el('p', null, c.sub));
      head.appendChild(ht);
      var close = el('button', 'iconbtn cpanel__close'); close.type = 'button'; close.setAttribute('aria-label', 'Close ' + c.name);
      close.appendChild(icon('i-x', 16));
      close.addEventListener('click', function () { closePanel(true); });
      head.appendChild(close);
      panel.appendChild(head);

      var acts = el('div', 'cpanel__acts');
      ACTIONS.forEach(function (a) {
        var b = el('button', 'act'); b.type = 'button';
        b.appendChild(icon(a[0], 14)); b.appendChild(doc.createTextNode(a[1]));
        b.addEventListener('click', function () { say(a[2](c)); });
        acts.appendChild(b);
      });
      panel.appendChild(acts);

      var facts = el('dl', 'cpanel__facts');
      c.facts.forEach(function (f) {
        var d = el('div', 'fact');
        d.appendChild(el('dt', null, f[0]));
        var dd = el('dd');
        if (f[1]) dd.appendChild(doc.createTextNode(f[1]));
        if (f[2]) dd.appendChild(chip(f[2][0], f[2][1]));
        if (f[3]) dd.appendChild(el('span', 'fact__more', '· ' + f[3]));
        d.appendChild(dd); facts.appendChild(d);
      });
      panel.appendChild(facts);

      var body = el('div', 'cpanel__body');
      body.appendChild(el('div', 'cpanel__label', 'Timeline'));
      var tl = el('ul', 'tl');
      c.timeline.forEach(function (t) {
        var li = el('li');
        li.appendChild(el('span', 't', t[0]));
        var d = el('div');
        var b = el('b', null, t[1]);
        if (t[3]) b.appendChild(chip(t[3][0], t[3][1]));
        d.appendChild(b); d.appendChild(el('p', null, t[2]));
        li.appendChild(d); tl.appendChild(li);
      });
      body.appendChild(tl);
      panel.appendChild(body);
      panel.setAttribute('aria-labelledby', 'cpanel-h');
      return close;
    }
    function openPanel(id) {
      if (!CLIENTS[id]) return;
      var row = rows.filter(function (r) { return r.getAttribute('data-client') === id; })[0];
      if (row && row.hidden) setView('all');
      var active = doc.activeElement;
      lastFocus = (active && active !== doc.body && active !== pInput) ? active : (row ? $('.who', row) : null);
      var close = buildPanel(id);
      openId = id;
      rows.forEach(function (r) { r.classList.toggle('is-open', r === row); });
      panel.classList.add('is-open'); panel.setAttribute('aria-hidden', 'false');
      scrim.classList.add('is-on');
      main.inert = true;      // the list behind the panel is out of reach until it closes
      focusQuietly(close);
    }
    function closePanel(restoreFocus) {
      if (!openId) return;
      openId = null;
      panel.classList.remove('is-open'); panel.setAttribute('aria-hidden', 'true');
      scrim.classList.remove('is-on');
      main.inert = false;
      rows.forEach(function (r) { r.classList.remove('is-open'); });
      if (restoreFocus) focusQuietly(lastFocus);
    }
    rowsBox.addEventListener('click', function (e) {
      var tr = e.target.closest ? e.target.closest('tr[data-client]') : null;
      if (!tr) return;
      var id = tr.getAttribute('data-client');
      if (openId === id) closePanel(true); else openPanel(id);
    });
    scrim.addEventListener('click', function () { closePanel(true); });

    /* command palette */
    var COMMANDS = [
      { group: 'Clients', label: 'Amara Okafor', hint: 'Hypertrophy block 2', ico: 'i-users', keys: 'amara okafor hevy', run: function () { openPanel('amara'); } },
      { group: 'Clients', label: 'Tom Whitfield', hint: 'Payment failed', ico: 'i-users', keys: 'tom whitfield strong', run: function () { openPanel('tom'); } },
      { group: 'Clients', label: 'Priya Raman', hint: 'Check-in overdue', ico: 'i-users', keys: 'priya raman hevy', run: function () { openPanel('priya'); } },
      { group: 'Clients', label: 'Lukas Brandt', hint: 'Block ends Sunday', ico: 'i-users', keys: 'lukas brandt', run: function () { openPanel('lukas'); } },
      { group: 'Clients', label: 'Sofia Marín', hint: 'Glute focus', ico: 'i-users', keys: 'sofia marin strong', run: function () { openPanel('sofia'); } },
      { group: 'Clients', label: 'Daniel Cho', hint: 'Off-season mass', ico: 'i-users', keys: 'daniel cho hevy', run: function () { openPanel('daniel'); } },
      { group: 'Actions', label: 'Send invoice to Tom Whitfield', hint: '£180', ico: 'i-card', keys: 'send invoice pay bill tom', run: function () { say('Invoice for £180 sent to Tom Whitfield.'); } },
      { group: 'Actions', label: 'Book a call with Lukas Brandt', hint: 'Google Calendar', ico: 'i-cal', keys: 'book call schedule meet zoom lukas', run: function () { say('Call with Lukas Brandt added to your Google Calendar, with your Meet link.'); } },
      { group: 'Actions', label: 'Schedule Friday check-ins for 09:00', hint: '19 clients', ico: 'i-form', keys: 'schedule check-in checkin form friday', run: function () { say('Friday check-in forms scheduled for 09:00.'); } },
      { group: 'Actions', label: 'Send Sofia the Strong setup page', hint: 'Guided setup', ico: 'i-send', keys: 'send deliver block program programme strong sofia setup', run: function () { say('Setup page for Strong sent to Sofia Marín.'); } },
      { group: 'Views', label: 'Check-in due', hint: '3 clients', ico: 'i-grid', keys: 'view show check-in checkin due overdue', run: function () { closePanel(); setView('checkin'); } },
      { group: 'Views', label: 'Payment failed', hint: '1 client', ico: 'i-grid', keys: 'view show payment failed billing', run: function () { closePanel(); setView('billing'); } },
      { group: 'Views', label: 'Block ending', hint: '1 client', ico: 'i-grid', keys: 'view show block ending', run: function () { closePanel(); setView('block'); } },
      { group: 'Views', label: 'All clients', hint: '24 clients', ico: 'i-grid', keys: 'view show all clients', run: function () { closePanel(); setView('all'); } }
    ];
    var results = [];
    var sel = 0;
    var paletteOpen = false;
    var paletteFocus = null;

    function norm(s) {
      s = s.toLowerCase();
      return s.normalize ? s.normalize('NFD').replace(/[̀-ͯ]/g, '') : s;
    }
    function renderPalette() {
      var q = norm(pInput.value.trim());
      var words = q ? q.split(/\s+/) : [];
      results = COMMANDS.filter(function (c) {
        var hay = norm(c.label + ' ' + c.keys + ' ' + c.group);
        return words.every(function (w) { return hay.indexOf(w) !== -1; });
      });
      if (!q) results = results.filter(function (c, i) { return c.group !== 'Clients' || i < 3; });
      else {
        // within each group, a match in the name of the command comes before a match on a keyword
        var GROUPS = ['Clients', 'Actions', 'Views'];
        var inLabel = function (c) { var l = norm(c.label); return words.every(function (w) { return l.indexOf(w) !== -1; }) ? 0 : 1; };
        results = results.map(function (c, i) { return [c, i]; }).sort(function (a, b) {
          return (GROUPS.indexOf(a[0].group) - GROUPS.indexOf(b[0].group)) || (inLabel(a[0]) - inLabel(b[0])) || (a[1] - b[1]);
        }).map(function (x) { return x[0]; });
      }
      if (sel >= results.length) sel = 0;
      pList.textContent = '';
      if (!results.length) {
        pList.appendChild(el('div', 'palette__empty', 'Nothing matches. Try a client’s name, “invoice” or “check-in”.'));
        pInput.removeAttribute('aria-activedescendant');
        pSay.textContent = 'No results';
        return;
      }
      pSay.textContent = 'Sample data';
      var group = null;
      results.forEach(function (c, i) {
        if (c.group !== group) { group = c.group; var g = el('div', 'palette__group', group); g.setAttribute('role', 'presentation'); pList.appendChild(g); }
        var b = el('div', 'palette__item');
        b.id = 'pal-' + i; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', i === sel ? 'true' : 'false');
        var ic = el('span', 'ico'); ic.appendChild(icon(c.ico, 14)); b.appendChild(ic);
        b.appendChild(el('span', null, c.label));
        b.appendChild(el('span', 'hint', c.hint));
        b.addEventListener('mousemove', function () { if (sel !== i) { sel = i; markSel(); } });
        b.addEventListener('click', function () { runAt(i); });
        pList.appendChild(b);
      });
      pInput.setAttribute('aria-activedescendant', 'pal-' + sel);
    }
    function markSel() {
      $$('.palette__item', pList).forEach(function (n, i) {
        n.setAttribute('aria-selected', i === sel ? 'true' : 'false');
        if (i === sel && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
      });
      pInput.setAttribute('aria-activedescendant', 'pal-' + sel);
    }
    function runAt(i) {
      var c = results[i];
      if (!c) return;
      var back = paletteFocus;
      closePalette(false);
      c.run();
      // a command that opens a client moves focus into the panel; anything else hands it back
      if (!openId) focusQuietly(visibleTarget(back));
    }
    /* Somewhere sensible to put focus back: the element that had it, or the search button if that is off screen. */
    function visibleTarget(node) {
      if (!node || !node.getBoundingClientRect || node === doc.body || (!openId && panel.contains(node))) return $('.searchbtn', win);
      var r = node.getBoundingClientRect();
      if (r.bottom < 0 || r.top > (window.innerHeight || root.clientHeight) || (!r.width && !r.height)) return $('.searchbtn', win);
      return node;
    }
    function openPalette() {
      if (paletteOpen) { focusQuietly(pInput); return; }
      paletteOpen = true;
      paletteFocus = doc.activeElement;
      clearTimeout(toastTimer); toast.classList.remove('is-on');     // an earlier message would sit under the search box
      pInput.value = ''; sel = 0;
      renderPalette();
      palette.classList.add('is-open'); palette.setAttribute('aria-hidden', 'false');
      pInput.tabIndex = 0;
      focusQuietly(pInput);
    }
    function closePalette(restore) {
      if (!paletteOpen) return;
      paletteOpen = false;
      palette.classList.remove('is-open'); palette.setAttribute('aria-hidden', 'true');
      pInput.tabIndex = -1; pInput.blur();
      if (restore) focusQuietly(visibleTarget(paletteFocus));
    }
    pInput.addEventListener('input', function () { sel = 0; renderPalette(); });
    pInput.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (results.length) { sel = (sel + 1) % results.length; markSel(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (results.length) { sel = (sel - 1 + results.length) % results.length; markSel(); } }
      else if (e.key === 'Enter') { e.preventDefault(); runAt(sel); }
      else if (e.key === 'Tab') { closePalette(false); }
    });
    // a click on the dimmed area closes it; a click anywhere else inside keeps the cursor in the search box
    palette.addEventListener('mousedown', function (e) {
      if (e.target === palette) { e.preventDefault(); closePalette(true); }
      else if (e.target !== pInput) { e.preventDefault(); }
    });
    $$('[data-palette-close]', win).forEach(function (b) { b.addEventListener('click', function () { closePalette(true); }); });

    /* Is the demo placed so that the open palette is fully on screen and clear of the sticky nav? */
    function navHeight() { return ($('#nav') || {}).offsetHeight || 0; }
    function demoInView() {
      var r = win.getBoundingClientRect();
      var vh = window.innerHeight || root.clientHeight;
      var navH = navHeight();
      return r.top >= navH - 40 && r.top <= Math.max(navH + 12, vh - 520);
    }
    function showDemoThenOpen() {
      openPalette();       // open first, so nothing typed during the scroll is lost
      if (demoInView()) return;
      var y = win.getBoundingClientRect().top + window.scrollY - navHeight() - 12;
      window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    $$('[data-open-palette]').forEach(function (b) {
      b.addEventListener('click', function () { showDemoThenOpen(); });
    });
    doc.addEventListener('keydown', function (e) {
      if (root.getAttribute('data-view') === 'early-access') return;
      if (e.key === 'Escape' && paletteOpen) { e.preventDefault(); closePalette(true); return; }
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        if (paletteOpen) closePalette(true); else showDemoThenOpen();
      } else if (e.key === 'Escape' && openId) {
        closePanel(true);
      }
    });
  })();

  /* ==================================================================
     Check-in review queue
     ================================================================== */
  (function review() {
    var box = $('[data-review]');
    if (!box) return;
    // photos: [this week, last week]
    var QUEUE = [
      { initials: 'TW', name: 'Tom Whitfield', rows: [['Sessions done', '4 of 4', '4 of 4'], ['Bodyweight', '92.6 kg', '92.9 kg'], ['Squat top single', '200 kg', '195 kg'], ['Sleep', '6.5 h', '7 h']], photos: [3, 3], note: '“Squat moved well. Left hip was tight on the last deadlift set.”' },
      { initials: 'GM', name: 'Grace Mbeki', rows: [['Sessions done', '5 of 5', '4 of 5'], ['Average bodyweight', '63.2 kg', '63.9 kg'], ['Daily steps', '9,400', '8,700'], ['Hunger', '3 of 5', '4 of 5']], photos: [3, 3], note: '“Meal out on Saturday, back on plan since. Energy is good.”' },
      { initials: 'MB', name: 'Marcus Bell', rows: [['Sessions done', '3 of 4', '4 of 4'], ['Bodyweight', '84 kg', '83.6 kg'], ['Bench top set', '110 × 5', '107.5 × 5'], ['Sleep', '7.5 h', '7 h']], photos: [0, 3], note: '“Missed Thursday, travelling for work. Can I move it to Sunday?”' },
      { initials: 'HL', name: 'Hannah Lindqvist', rows: [['Sessions done', '3 of 3', '3 of 3'], ['Bodyweight', '70.1 kg', '70.4 kg'], ['Stress', '2 of 5', '3 of 5'], ['Energy', '4 of 5', '3 of 5']], photos: [2, 2], note: '“Split squats felt strong this week.”' },
      { initials: 'OP', name: 'Owen Price', rows: [['Sessions done', '4 of 4', '4 of 4'], ['Bodyweight', '95.4 kg', '95 kg'], ['Calories', '3,400', '3,300'], ['Sleep', '8 h', '7.5 h']], photos: [3, 3], note: '“Appetite is fine. I could eat more if you want it.”' }
    ];
    var i = 0;
    var state = $('[data-r="state"]', box);
    var doneBtn = $('[data-r-done]', box);
    function waiting() { return QUEUE.filter(function (q) { return !q.done; }).length; }
    function photos(cell, n) {
      cell.textContent = '';
      if (!n) { cell.appendChild(doc.createTextNode('None')); return; }
      var t = el('span', 'thumbs'); t.setAttribute('aria-hidden', 'true');
      for (var k = 0; k < n; k++) t.appendChild(el('i'));
      cell.appendChild(t);
      cell.appendChild(el('span', 'sr-only', n === 1 ? '1 photo' : n + ' photos'));
    }
    function paint() {
      var c = QUEUE[i];
      $('[data-r="initials"]', box).textContent = c.initials;
      $('[data-r="name"]', box).textContent = c.name;
      $('[data-r="pos"]', box).textContent = (i + 1) + ' of ' + QUEUE.length;
      var rows = $('[data-r="rows"]', box);
      rows.textContent = '';
      c.rows.forEach(function (r) {
        var d = el('div', 'review__cols');
        d.appendChild(el('span', null, r[0])); d.appendChild(el('span', null, r[1])); d.appendChild(el('span', null, r[2]));
        rows.appendChild(d);
      });
      $('[data-r="note"]', box).textContent = spell(c.note);
      photos($('[data-r="photos-now"]', box), c.photos[0]);
      photos($('[data-r="photos-last"]', box), c.photos[1]);
      state.className = 'chip ' + (c.done ? 'chip--ok' : 'chip--ink');
      state.textContent = c.done ? 'Reviewed' : 'Ready to review';
      doneBtn.textContent = !c.done ? 'Mark reviewed' : (waiting() ? 'Next check-in' : 'Start again');
    }
    $('[data-r-prev]', box).addEventListener('click', function () { i = (i - 1 + QUEUE.length) % QUEUE.length; paint(); });
    $('[data-r-next]', box).addEventListener('click', function () { i = (i + 1) % QUEUE.length; paint(); });
    doneBtn.addEventListener('click', function () {
      var c = QUEUE[i];
      if (!c.done) { c.done = true; paint(); return; }
      if (!waiting()) { QUEUE.forEach(function (q) { q.done = false; }); i = 0; paint(); return; }
      do { i = (i + 1) % QUEUE.length; } while (QUEUE[i].done);
      paint();
    });
    paint();
  })();

  /* ==================================================================
     Delivery explorer (tabs)
     ================================================================== */
  (function routes() {
    var tabs = $$('.route[role="tab"]');
    if (!tabs.length) return;
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var pane = doc.getElementById(t.getAttribute('aria-controls'));
        if (pane) pane.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, idx) {
      t.addEventListener('click', function () { select(t, false); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = tabs[(idx + 1) % tabs.length];
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = tabs[(idx - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') n = tabs[0];
        else if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
  })();

  /* ==================================================================
     "Show all" buttons. They only appear on phones, where two long lists start shortened.
     ================================================================== */
  $$('[data-more]').forEach(function (b) {
    var target = $(b.getAttribute('data-more'));
    if (!target) return;
    var closed = b.textContent;
    b.addEventListener('click', function () {
      var open = !target.classList.contains('is-open');
      target.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.textContent = open ? 'Show fewer' : closed;
    });
  });

  /* ==================================================================
     Pricing calculator
     ================================================================== */
  var calcState = { clients: 24, fee: 160, now: null, touched: false };
  (function calc() {
    var box = $('[data-calc]');
    if (!box) return;
    var rClients = $('#pc-clients'), rFee = $('#pc-fee'), rNow = $('#pc-now');
    var cells = $('[data-calc-cells]', box);
    var cellEls = [];
    for (var n = 0; n < 100; n++) { var c = doc.createElement('i'); cells.appendChild(c); cellEls.push(c); }
    function fill(input) {
      var min = +input.min, max = +input.max;
      input.style.setProperty('--fill', ((+input.value - min) / (max - min) * 100) + '%');
    }
    /* What the coach typed for "what do you pay now". null = nothing usable, so no comparison is shown. */
    function parseNow(raw) {
      raw = (raw || '').trim();
      if (!raw || raw.charAt(0) === '-') return null;
      if (/^\D*\d+,\d{1,2}$/.test(raw)) raw = raw.replace(',', '.');     // 49,99 typed with a decimal comma
      var v = parseFloat(raw.replace(/[^0-9.]/g, ''));
      return isNaN(v) ? null : v;
    }
    function paint() {
      var clients = Math.max(1, parseInt(rClients.value, 10) || 1);
      var fee = Math.max(1, parseInt(rFee.value, 10) || 1);
      calcState.clients = clients; calcState.fee = fee;
      var cost = costFor(clients);
      $('[data-calc-cost]', box).textContent = money(cost);
      $('[data-calc-cost2]', box).textContent = money(cost);
      $('[data-calc-clients]', box).textContent = clients === 1 ? '1 active client' : clients + ' active clients';
      $('[data-calc-fee]', box).textContent = money(fee);
      $('[data-calc-income]', box).textContent = money(clients * fee);
      $('[data-calc-share]', box).textContent = percent(cost / (clients * fee) * 100);
      var last = paidUpTo();
      cellEls.forEach(function (c, i) {
        var paid = i < clients && i >= CONFIG.freeClients && i < last;
        c.classList.toggle('on', paid);
        c.classList.toggle('free', i < clients && !paid);
      });
      // one line under the sliders: what the next client costs
      var bits = [];
      if (CONFIG.freeClients > 0) bits.push(firstFreeText() + '.');
      if (clients > last) bits.push('Capped at ' + money(CONFIG.monthlyCap) + ' a month, so ' + (clients - last) + (clients - last === 1 ? ' of these clients costs' : ' of these clients cost') + ' nothing extra.');
      else if (clients === last) bits.push('Your next client costs nothing extra. The bill stops at ' + money(CONFIG.monthlyCap) + '.');
      else if (clients >= CONFIG.freeClients) bits.push('Your next client adds ' + money(CONFIG.pricePerClient) + ' a month.');
      $('[data-calc-note]', box).textContent = bits.join(' ');
      // against what the coach pays for software today
      var nowOut = $('[data-calc-now]', box);
      var now = rNow ? parseNow(rNow.value) : null;
      calcState.now = now;
      nowOut.textContent = '';
      if (now === null) {
        nowOut.textContent = 'Type what you pay now to see the difference.';
      } else if (now === 0) {
        nowOut.appendChild(el('b', null, money(cost) + ' a month of new spend.'));
        nowOut.appendChild(doc.createTextNode(' You pay nothing for software now.'));
      } else {
        var diff = Math.round((now - cost) * 100) / 100;
        nowOut.appendChild(el('b', null, diff === 0 ? 'The same' : money(Math.abs(diff)) + (diff > 0 ? ' less' : ' more')));
        nowOut.appendChild(doc.createTextNode(diff === 0 ? ' as you pay now.' : ' a month than you pay now.'));
      }
      fill(rClients); fill(rFee);
    }
    [rClients, rFee, rNow].forEach(function (r) {
      if (r) r.addEventListener('input', function () { calcState.touched = true; paint(); });
    });
    paint();
  })();

  /* ==================================================================
     Early access view (shown for #early-access) and its form
     ================================================================== */
  (function earlyAccess() {
    var view = $('#early-access');
    if (!view) return;
    var site = $('.site');
    var box = $('[data-ea]', view);
    var step1 = $('[data-ea-step="1"]', box), step2 = $('[data-ea-step="2"]', box), done = $('[data-ea-step="done"]', box);
    var emailInput = $('#ea-email');
    var answers = {};
    var source = 'direct';
    $$('a[href="#early-access"]').forEach(function (a) {
      a.addEventListener('click', function () {
        var sec = a.closest ? a.closest('section[id], header, .closing, footer') : null;
        source = sec ? (sec.id || sec.className.split(' ')[0]) : 'page';
      });
    });

    var touchOnly = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches);
    function focusStep() {
      var visible = [step1, step2, done].filter(function (s) { return !s.hidden; })[0];
      // on a phone, focus goes to the heading: putting it in the email field would open the keyboard over the page
      focusQuietly(visible === step1 && !touchOnly ? emailInput : $('[data-ea-focus]', visible));
    }
    function jumpTo(y) {
      try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, y); }
    }
    var active = false;       // is the early-access view showing?
    var lastScroll = 0;       // where the reader was on the page when they opened it
    var fromHash = null;      // the address fragment they came from (null on a direct load)
    var pageTitle = doc.title;
    function route(e) {
      var on = window.location.hash === '#early-access';
      if (on && !active) {
        active = true;
        lastScroll = window.scrollY;
        fromHash = e && e.oldURL ? (e.oldURL.split('#')[1] || '') : null;
        root.setAttribute('data-view', 'early-access');
        if (site) site.hidden = true;
        doc.title = (CONFIG.stage === 'live' ? 'Create your account' : 'Get early access') + ' · ' + CONFIG.name;
        jumpTo(0);
        focusStep();
      } else if (!on && active) {
        active = false;
        root.removeAttribute('data-view');
        if (site) site.hidden = false;
        doc.title = pageTitle;
        // back where the reader was, unless the address now names another section
        var hash = window.location.hash.slice(1);
        var target = hash && hash !== 'top' && hash !== fromHash ? doc.getElementById(hash) : null;
        if (target) { try { target.scrollIntoView({ behavior: 'instant', block: 'start' }); } catch (err) { target.scrollIntoView(); } }
        else jumpTo(lastScroll);
      }
    }
    window.addEventListener('hashchange', route);
    route();
    // A direct load on #early-access can run before the page is ready to take focus, and the browser's own
    // jump to the fragment can take focus away again a moment later. Put it back, unless the reader has moved it.
    function refocus() {
      var a = doc.activeElement;
      if (active && (!a || a === doc.body || a === root)) focusStep();
    }
    window.addEventListener('load', function () {
      if (!active) return;
      focusStep();
      setTimeout(refocus, 80);
      setTimeout(refocus, 400);
    });

    var leadId = (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
    function variant() {
      return {
        name: CONFIG.name, stage: CONFIG.stage, price: CONFIG.pricePerClient, currency: CONFIG.currency, freeClients: CONFIG.freeClients,
        monthlyCap: CONFIG.monthlyCap, trialDays: CONFIG.trialDays, readBackFromHevy: CONFIG.readBackFromHevy,
        noCutOfPayments: CONFIG.noCutOfPayments, discloseMacro: CONFIG.discloseMacro, spelling: CONFIG.spelling
      };
    }
    /* Posts to the form endpoint. Gives up after 10 seconds so the coach is never left on "Sending". */
    function send(payload) {
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
      return fetch(CONFIG.formEndpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload), keepalive: true, signal: ctl ? ctl.signal : undefined
      }).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); }, function (err) { clearTimeout(timer); throw err; });
    }

    function show(step) {
      [step1, step2, done].forEach(function (s) { s.hidden = s !== step; });
      view.setAttribute('data-step', step.getAttribute('data-ea-step'));
      jumpTo(0);
      focusStep();
    }
    function fieldError(input, key, bad) {
      input.setAttribute('aria-invalid', bad ? 'true' : 'false');
      var err = $('[data-err="' + key + '"]', step1);
      if (err) {
        err.hidden = !bad;
        if (bad) { err.id = 'ea-err-' + key; input.setAttribute('aria-describedby', err.id); } else input.removeAttribute('aria-describedby');
      }
      return bad;
    }

    /* Step 1. Handled on the button and on Enter as well as on submit: a page shown inside a
       sandboxed frame (a preview, an embed) never gets the submit event. */
    function goStep2(e) {
      if (e) e.preventDefault();
      var bad = !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(emailInput.value.trim());
      if (fieldError(emailInput, 'email', bad)) { emailInput.focus(); return; }
      answers.email = emailInput.value.trim();
      if (CONFIG.formEndpoint) {
        // Save the email now, so a coach who stops at the questions is not lost.
        send({ id: leadId, step: 'contact', email: answers.email, source: source, variant: variant() }).catch(function () {});
      }
      prefill();
      show(step2);
    }
    step1.addEventListener('submit', goStep2);
    $('button[type="submit"]', step1).addEventListener('click', goStep2);
    emailInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') goStep2(e); });
    emailInput.addEventListener('input', function () { if (emailInput.getAttribute('aria-invalid') === 'true') fieldError(emailInput, 'email', false); });
    $('[data-ea-back]', step2).addEventListener('click', function () { show(step1); });

    // the price question repeats the terms that are switched on
    $$('[data-price-terms]', step2).forEach(function (n) {
      n.textContent = (CONFIG.freeClients > 0 ? ', first ' + CONFIG.freeClients + ' free' : '') + (CONFIG.monthlyCap > 0 ? ', never more than ' + money(CONFIG.monthlyCap) : '');
    });

    // show the coach their own monthly figure once they say how many clients they have
    var RANGES = { '1 to 5': [1, 5], '6 to 15': [6, 15], '16 to 30': [16, 30], '31 to 60': [31, 60], 'More than 60': [61, 0] };
    var priceHint = $('[data-price-hint]', step2);
    function showPriceHint(value) {
      var r = RANGES[value];
      if (!r) { priceHint.hidden = true; return; }
      var lo = costFor(r[0]), hi = r[1] ? costFor(r[1]) : null;
      var capped = CONFIG.monthlyCap > 0 && lo >= CONFIG.monthlyCap;
      priceHint.textContent = hi === null
        ? 'With more than 60 clients that is ' + money(lo) + (capped ? ' a month, the most you would ever pay.' : ' a month or more.')
        : 'With ' + value + ' clients that is ' + (lo === hi ? money(lo) : money(lo) + ' to ' + money(hi)) + ' a month.';
      priceHint.hidden = false;
    }
    /* A coach who has already told the calculator how many clients they have is not asked again from scratch. */
    function prefill() {
      if (!calcState.touched || $('input[name="clients"]:checked', step2)) return;
      var n = calcState.clients;
      var value = n <= 5 ? '1 to 5' : n <= 15 ? '6 to 15' : n <= 30 ? '16 to 30' : n <= 60 ? '31 to 60' : 'More than 60';
      $$('input[name="clients"]', step2).forEach(function (r) { r.checked = r.value === value; });
      showPriceHint(value);
    }

    // "Which one do most of them use?" appears once two or more trackers are ticked
    var mostBox = $('[data-most]', step2), mostChoices = $('[data-most-choices]', step2);
    function paintMost() {
      var ticked = $$('input[name="trackers"]:checked', step2).map(function (b) { return b.value; });
      var kept = $('input[name="most"]:checked', step2);
      var keep = kept ? kept.value : '';
      mostChoices.textContent = '';
      if (ticked.length < 2) { mostBox.hidden = true; return; }
      ticked.concat(['About even']).forEach(function (v) {
        var label = el('label', 'choice');
        var input = doc.createElement('input');
        input.type = 'radio'; input.name = 'most'; input.value = v; input.checked = v === keep;
        label.appendChild(input); label.appendChild(el('span', null, v));
        mostChoices.appendChild(label);
      });
      mostBox.hidden = false;
    }
    step2.addEventListener('change', function (e) {
      if (!e.target) return;
      if (e.target.name === 'clients') showPriceHint(e.target.value);
      if (e.target.name === 'trackers') paintMost();
    });

    function picked(name) { var n = $('input[name="' + name + '"]:checked', step2); return n ? n.value : ''; }
    function ticked(name) { return $$('input[name="' + name + '"]:checked', step2).map(function (b) { return b.value; }); }
    function collect() {
      answers.clients = picked('clients');
      answers.trackers = ticked('trackers');
      answers.most = answers.trackers.length > 1 ? picked('most') : '';
      answers.food = ticked('food');
      answers.pays = ticked('pays');
      answers.handover = picked('handover');
      answers.miss = picked('miss');
      answers.price = picked('price');
      answers.today = $('#ea-today').value.trim();
      answers.name = $('#ea-name').value.trim();
      answers.call = !!$('input[name="call"]:checked', step2);
      answers.pilot = !!$('input[name="pilot"]:checked', step2);
    }
    function summaryRows() {
      var rows = [['Email', answers.email]];
      if (answers.name) rows.push(['Name', answers.name]);
      if (answers.clients) rows.push(['Clients', answers.clients]);
      if (answers.trackers.length) rows.push(['Training logged in', answers.trackers.join(', ')]);
      if (answers.most) rows.push(['Most use', answers.most]);
      if (answers.food.length) rows.push(['Food tracked in', answers.food.join(', ')]);
      if (answers.pays.length) rows.push(['Clients pay by', answers.pays.join(', ')]);
      if (answers.handover) rows.push(['Hand over first', answers.handover]);
      if (answers.miss) rows.push(['Would miss most', answers.miss]);
      if (answers.price) rows.push([money(CONFIG.pricePerClient) + ' a client', answers.price]);
      if (answers.today) rows.push(['Today', answers.today]);
      if (answers.call || answers.pilot) rows.push(['Also', [answers.call ? 'happy to do a call' : '', answers.pilot ? 'would pay to use version 1 early' : ''].filter(Boolean).join(', ').replace(/^./, function (ch) { return ch.toUpperCase(); })]);
      if (calcState.touched) rows.push(['Pricing calculator', calcState.clients + ' clients at ' + money(calcState.fee) + ' a month each' + (calcState.now !== null ? ', paying ' + money(calcState.now) + ' a month for software now' : '')]);
      return rows;
    }
    function asText() {
      return CONFIG.name + ' early access\n' + summaryRows().map(function (r) { return r[0] + ': ' + r[1]; }).join('\n');
    }
    /* sent = the answers reached the form endpoint. failed = an endpoint is set but the send did not work. */
    function finish(sent, failed) {
      var first = answers.name ? answers.name.split(/\s+/)[0] : '';
      $('[data-ea-done-h]', done).textContent = sent
        ? (first ? 'You’re on the list, ' + first + '.' : 'You’re on the list.')
        : (first ? 'Thanks, ' + first + '. That’s everything.' : 'Thanks. That’s everything.');
      $('[data-ea-done-p]', done).textContent = sent
        ? 'We’ll write to ' + answers.email + ' when a place opens. Here is what you told us.'
        : 'Here is what you told us.';
      var dl = $('[data-ea-summary]', done);
      dl.textContent = '';
      summaryRows().forEach(function (r) {
        var d = el('div'); d.appendChild(el('dt', null, r[0])); d.appendChild(el('dd', null, r[1])); dl.appendChild(d);
      });
      var copy = $('[data-ea-copy]', done), mail = $('[data-ea-mail]', done), note = $('[data-ea-notice-text]', done);
      $('[data-ea-notice]', done).hidden = sent;
      copy.hidden = sent;
      var canMail = !sent && !!CONFIG.contactEmail;
      mail.hidden = !canMail;
      if (canMail) {
        mail.href = 'mailto:' + CONFIG.contactEmail + '?subject=' + encodeURIComponent(CONFIG.name + ' early access') + '&body=' + encodeURIComponent(asText());
        copy.className = 'btn btn--ghost';
        note.textContent = (failed ? 'We could not send your answers just now. ' : 'Your answers are not sent until you email them. ') + 'The button opens a message with everything filled in. If nothing opens, copy your answers and send them to ' + CONFIG.contactEmail + '.';
      } else if (failed) {
        note.textContent = 'We could not send your answers just now. They are listed here. Copy them and send them to whoever shared this page with you.';
      }
      show(done);
    }

    var busy = false;
    function finishForm(e) {
      if (e) e.preventDefault();
      if (busy) return;
      collect();
      if (!CONFIG.formEndpoint) { finish(false, false); return; }
      var btn = $('button[type="submit"]', step2);
      busy = true; btn.disabled = true; btn.textContent = 'Sending';
      var payload = {
        id: leadId, step: 'answers',
        email: answers.email, name: answers.name,
        clients: answers.clients, trackers: answers.trackers, mostUse: answers.most, foodTrackers: answers.food, clientsPayBy: answers.pays,
        handOverFirst: answers.handover, wouldMissMost: answers.miss,
        priceReaction: answers.price, today: answers.today, wantsCall: answers.call, wantsPilot: answers.pilot,
        calculator: calcState.touched ? { clients: calcState.clients, feePerClient: calcState.fee, paysForSoftwareNow: calcState.now } : null,
        source: source,
        variant: variant()
      };
      send(payload)
        .then(function () { finish(true, false); }, function () { finish(false, true); })
        .then(function () { busy = false; btn.disabled = false; btn.textContent = 'Finish'; });
    }
    step2.addEventListener('submit', finishForm);
    $('button[type="submit"]', step2).addEventListener('click', finishForm);
    $('#ea-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') finishForm(e); });

    var copyBtn = $('[data-ea-copy]', done);
    copyBtn.addEventListener('click', function () {
      var label = $('span', copyBtn);
      var text = asText();
      function ok() { label.textContent = 'Copied'; setTimeout(function () { label.textContent = 'Copy my answers'; }, 1800); }
      function fallback() {
        var ta = $('#ea-copy-fallback') || doc.createElement('textarea');
        ta.id = 'ea-copy-fallback'; ta.className = 'input'; ta.readOnly = true; ta.rows = 6; ta.value = text;
        ta.setAttribute('aria-label', 'Your answers, ready to copy');
        if (!ta.parentNode) done.appendChild(ta);
        ta.focus(); ta.select(); ta.scrollTop = 0;
        label.textContent = 'Select and copy below';
      }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback);
        else fallback();
      } catch (e) { fallback(); }
    });
  })();
})();
