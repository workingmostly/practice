/* The page about the app: its workouts can be tapped, as in the app, and the iPad shows one screen or another. */
(function () {
  'use strict';
  var clock = function (s) { s = Math.max(0, s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };

  /* ---------- a workout: ticking a set fills it in and starts the rest ---------- */
  document.querySelectorAll('[data-workout]').forEach(function (w) {
    var ticks = [].slice.call(w.querySelectorAll('.st__r button')), REST = 120, until = 0, total = REST, timer;
    var bar = w.querySelector('[data-prog] b'), count = w.querySelector('[data-count]');
    var out = w.querySelector('[data-rest]'), ring = w.querySelector('[data-ring]');
    var stop = function () { clearInterval(timer); w.classList.remove('is-resting'); };
    var draw = function () {
      var left = Math.ceil((until - Date.now()) / 1000);
      if (left <= 0) { stop(); return; }
      out.textContent = clock(left);
      ring.style.strokeDashoffset = 100 - left / total * 100;
    };
    ticks.forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on);
        b.parentNode.classList.toggle('is-done', on);
        var done = ticks.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).length;
        if (bar) bar.style.width = done / ticks.length * 100 + '%';
        if (count) count.textContent = done + ' of ' + ticks.length + ' sets';
        w.classList.toggle('is-all', done === ticks.length);
        stop();
        if (on) { total = REST; until = Date.now() + REST * 1000; w.classList.add('is-resting'); draw(); timer = setInterval(draw, 250); }
      });
    });
    w.querySelector('.ft').addEventListener('click', function (e) {
      var t = e.target.closest('em');
      if (!t || !w.classList.contains('is-resting')) return;
      if (t.classList.contains('ft__s')) { stop(); return; }
      var by = t.textContent.charAt(0) === '+' ? 15 : -15;
      until += by * 1000;
      if (by > 0) total += by;
      draw();
    });
  });

  /* ---------- training or the calendar, on the iPad ---------- */
  var tabs = [].slice.call(document.querySelectorAll('.ios__tabs [role=tab]'));
  var pick = function (tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pick(tabs[(i + 1) % tabs.length], true); }
    });
  });
})();
