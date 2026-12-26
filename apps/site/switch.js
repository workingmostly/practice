/* The "Switch in a few minutes" picture at the end of the homepage and the About page. */
(function () {
  'use strict';
  var doc = document;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- switching: a calm import on a loop ----------
     Counts up over about five seconds, holds on "Import complete", then fades out and starts again. */
  var to = doc.querySelector('.migrate__to');
  if (to) {
    var mig = doc.querySelector('.migrate');
    var title = doc.querySelector('[data-import-title]'), countOut = doc.querySelector('[data-import-count]'), bar = doc.querySelector('[data-import-bar]');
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
    else if (!('IntersectionObserver' in window)) run();
    else new IntersectionObserver(function (es) {
      migTimers.forEach(clearTimeout); migTimers = [];
      if (es[es.length - 1].isIntersecting) run();
    }).observe(to);
  }
})();
