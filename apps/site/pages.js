/* The forms on the Careers and Partners pages. They post to the same place as the home page's "Get in touch" form. */
(function () {
  'use strict';
  var form = document.querySelector('.pg__form');
  if (!form) return;
  var msg = document.querySelector('.pg__msg'), btn = form.querySelector('button[type=submit]');
  var field = function (n) { return form.elements.namedItem(n); };
  var val = function (n) { var f = field(n); return f ? f.value.trim() : ''; };
  form.addEventListener('input', function () { msg.textContent = ''; });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var data = { kind: form.dataset.kind, name: val('name'), email: val('email'), link: val('link'), reach: val('reach'), message: val('message'), company: val('company') };
    var missing = function (n) { return field(n) && field(n).required && !data[n]; };
    var bad = !data.name ? ['name', 'Please add your name.']
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) ? ['email', 'Please enter a valid email address.']
      : missing('link') ? ['link', 'Please add your main account.']
      : missing('reach') ? ['reach', 'Please choose how many followers you have.']
      : data.message.length < 2 ? ['message', 'Please add a message.'] : null;
    if (bad) { msg.textContent = bad[1]; field(bad[0]).focus(); return; }
    btn.disabled = true; msg.textContent = 'Sending…';
    fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ''); }); })
      .then(function () { form.reset(); form.hidden = true; msg.textContent = form.dataset.done; })
      .catch(function (e) { msg.textContent = (e.name !== 'TypeError' && e.message) || 'Something went wrong. Please try again.'; })
      .then(function () { btn.disabled = false; });
  });
})();
