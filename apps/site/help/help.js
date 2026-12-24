/* The theme menu. The theme itself is set in the page's head, before anything is drawn. */
(function () {
  'use strict'
  var root = document.documentElement, box = document.querySelector('[data-theme-menu]')
  if (!box) return
  var icon = document.querySelector('link[rel=icon]'), light = icon && icon.getAttribute('href')
  var button = box.querySelector('.theme__btn'), menu = box.querySelector('.theme__menu'), items = [].slice.call(menu.children)
  var picked = function () { var t; try { t = localStorage.getItem('theme') } catch (e) {} return t === 'light' || t === 'dark' ? t : 'system' }
  var show = function () { if (icon) icon.setAttribute('href', root.dataset.theme === 'dark' ? '/icons/tab-dark.svg' : light) }
  function open(yes) {
    menu.hidden = !yes
    button.setAttribute('aria-expanded', String(yes))
    if (!yes) return
    var now = picked()
    items.forEach(function (i) { i.setAttribute('aria-checked', String(i.dataset.themePick === now)); if (i.dataset.themePick === now) i.focus({ preventScroll: true }) })
  }
  button.addEventListener('click', function () { open(menu.hidden) })
  menu.addEventListener('click', function (e) {
    var item = e.target.closest('[data-theme-pick]')
    if (item) { window.setHelpTheme(item.dataset.themePick); open(false); button.focus() }
  })
  box.addEventListener('keydown', function (e) {
    if (menu.hidden) return
    var step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (step) { e.preventDefault(); items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus() }
    else if (e.key === 'Escape') { open(false); button.focus() }
    else if (e.key === 'Tab') open(false)
  })
  document.addEventListener('click', function (e) { if (!box.contains(e.target)) open(false) })
  new MutationObserver(show).observe(root, { attributeFilter: ['data-theme'] })
  show()
})();

/* Help centre search. Everything happens in the browser: nothing anyone types is sent anywhere. */
(function () {
  'use strict'
  var form = document.querySelector('[data-help-search]')
  if (!form) return
  var input = form.querySelector('input'), list = form.querySelector('.hs__list'), all = null, at = -1
  var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] }) }
  var load = function () { all = all || fetch('/help/search.json').then(function (r) { return r.json() }).catch(function () { all = null; return [] }); return all }
  // Small words would match everything.
  var SKIP = /^(a|an|the|to|do|i|my|is|in|of|on|for|how|can|and|it|with|what|from)$/

  function find(articles, q) {
    var words = q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)
    var useful = words.filter(function (w) { return !SKIP.test(w) })
    words = useful.length ? useful : words
    return articles.map(function (a) {
      var t = a.t.toLowerCase(), k = (a.k + ' ' + a.c).toLowerCase(), d = a.d.toLowerCase(), b = a.b.toLowerCase(), n = 0
      for (var i = 0; i < words.length; i++) {
        // "payments" should find "payment".
        var w = words[i].length > 4 ? words[i].replace(/(ing|ies|es|s)$/, '') : words[i]
        var s = (t.indexOf(w) >= 0 ? 10 : 0) + (k.indexOf(w) >= 0 ? 6 : 0) + (d.indexOf(w) >= 0 ? 4 : 0) + (b.indexOf(w) >= 0 ? 1 + Math.min(b.split(w).length - 2, 4) * .5 : 0)
        if (!s) return { n: 0 }
        n += s
      }
      return { n: n, a: a }
    }).filter(function (x) { return x.n }).sort(function (x, y) { return y.n - x.n }).slice(0, 7).map(function (x) { return x.a })
  }
  function close() { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); at = -1 }
  function pick(i) {
    var opts = list.querySelectorAll('a')
    if (!opts.length) return
    at = (i + opts.length) % opts.length
    opts.forEach(function (o, j) { o.setAttribute('aria-selected', String(j === at)) })
    input.setAttribute('aria-activedescendant', opts[at].id)
    opts[at].scrollIntoView({ block: 'nearest' })
  }
  function show() {
    var q = input.value.trim()
    if (q.length < 2) return close()
    load().then(function (articles) {
      if (input.value.trim() !== q) return
      var hits = find(articles, q)
      list.innerHTML = hits.length
        ? hits.map(function (a, i) { return '<a role="option" aria-selected="false" id="hit-' + i + '" tabindex="-1" href="/help/' + a.s + '/"><strong>' + esc(a.t) + '</strong><small>' + esc(a.c) + '</small></a>' }).join('')
        : '<p>Nothing found for “' + esc(q) + '”. Try a different word.</p>'
      list.hidden = false; at = -1
      input.setAttribute('aria-expanded', 'true')
    })
  }
  input.addEventListener('focus', load)
  input.addEventListener('input', show)
  input.addEventListener('focus', show)
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); pick(at + 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); pick(at < 0 ? -1 : at - 1) }
    else if (e.key === 'Escape') { close(); input.blur() }
  })
  form.addEventListener('submit', function (e) {
    e.preventDefault()
    var hit = list.querySelectorAll('a')[Math.max(at, 0)]
    if (hit && !list.hidden) location.href = hit.href
  })
  document.addEventListener('click', function (e) { if (!form.contains(e.target)) close() })
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus() }
  })
})()
