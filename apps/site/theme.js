/* On every page of the website and the help centre: the theme, then referral links (at the end). */

/* Light, dark or system, for the website and the help centre. Loaded in the page's head so the theme is set before anything is drawn.
   It starts as whatever they've picked in the app, which leaves it in the "practice-theme" cookie (components/theme-provider.tsx
   there; no cookie means System). The switch in the footer picks something else for this site, kept as "pick:what the app had then",
   so changing it in the app later brings the two back together. */
(function () {
  'use strict'
  var root = document.documentElement, q = matchMedia('(prefers-color-scheme: dark)'), mark = function () {}
  function app() { return (document.cookie.match(/(?:^|; )practice-theme=(dark|light)/) || [])[1] || 'system' }
  function choice() {
    var a = app(), p = []
    try { p = (localStorage.getItem('theme') || '').split(':') } catch (e) {}
    return /^(system|light|dark)$/.test(p[0]) && (p[1] || 'system') === a ? p[0] : a
  }
  function paint(c) {
    mark(c)
    root.dataset.theme = c !== 'system' ? c : q.matches ? 'dark' : 'light'
    var dark = root.dataset.theme === 'dark', m = document.querySelector('meta[name=theme-color]'), icon = document.querySelector('link[rel=icon]')
    if (m) m.content = dark ? '#131211' : '#F4F2EE'
    if (icon) {
      icon.dataset.light = icon.dataset.light || icon.getAttribute('href')
      icon.setAttribute('href', dark ? '/icons/tab-dark.svg' : icon.dataset.light)
    }
  }
  function set() { paint(choice()) }
  function pick(t) {
    try { if (t === app()) localStorage.removeItem('theme'); else localStorage.setItem('theme', t + ':' + app()) } catch (e) {}
    paint(t)
  }
  set()
  q.addEventListener('change', set)
  ;['storage', 'pageshow'].forEach(function (n) { addEventListener(n, set) })
  document.addEventListener('visibilitychange', set)

  /* The switch: three small buttons at the end of the footer */
  var svg = function (paths) { return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>' }
  var ICONS = {
    System: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
    Light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
    Dark: '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'
  }
  document.addEventListener('DOMContentLoaded', function () {
    var box = document.querySelector('[data-theme-menu]')
    if (!box) return
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', 'Theme')
    box.innerHTML = Object.keys(ICONS).map(function (n) { return '<button type="button" aria-label="' + n + '" title="' + n + '" data-theme-pick="' + n.toLowerCase() + '">' + svg(ICONS[n]) + '</button>' }).join('')
    mark = function (c) { [].forEach.call(box.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.themePick === c)) }) }
    mark(choice())
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-pick]')
      if (b) pick(b.dataset.themePick)
    })
  })
})()

/* Someone who followed a coach's link (?ref=jesscarter) keeps it as they look around and when they sign up, so the coach gets the
   credit. It's passed along in our own links and nothing's stored, so there's nothing to add to the cookie policy. */
document.addEventListener('DOMContentLoaded', function () {
  'use strict'
  var ref = new URLSearchParams(location.search).get('ref')
  if (!ref || !/^[a-z0-9-]{3,40}$/i.test(ref)) return
  ;[].forEach.call(document.querySelectorAll('a[href]'), function (a) {
    if (a.getAttribute('href').charAt(0) === '#') return
    var to
    try { to = new URL(a.href) } catch (e) { return }
    var joining = to.origin === 'https://app.ourpractice.co' && /^\/(signup|login)$/.test(to.pathname)
    if (!joining && to.origin !== location.origin) return
    to.searchParams.set('ref', ref)
    a.href = to.href
  })
})
