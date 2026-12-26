/* Light, dark or system, for the website and the help centre. Loaded in the page's head so the theme is set before anything is drawn.
   It starts as whatever they've picked in the app, which leaves it in the "practice-theme" cookie (components/theme-provider.tsx
   there; no cookie means System). The menu at the top picks something else for this site, kept as "pick:what the app had then",
   so changing it in the app later brings the two back together. */
(function () {
  'use strict'
  var root = document.documentElement, q = matchMedia('(prefers-color-scheme: dark)')
  function app() { return (document.cookie.match(/(?:^|; )practice-theme=(dark|light)/) || [])[1] || 'system' }
  function choice() {
    var a = app(), p = []
    try { p = (localStorage.getItem('theme') || '').split(':') } catch (e) {}
    return /^(system|light|dark)$/.test(p[0]) && (p[1] || 'system') === a ? p[0] : a
  }
  function paint(c) {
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

  /* The menu */
  var svg = function (paths, s) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>' }
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
  var MOON = '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'
  var SYSTEM = '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>'
  document.addEventListener('DOMContentLoaded', function () {
    var box = document.querySelector('[data-theme-menu]')
    if (!box) return
    box.innerHTML = '<button class="theme__btn" type="button" aria-label="Theme" title="Theme" aria-haspopup="menu" aria-expanded="false" aria-controls="theme-menu">' + svg(SUN, 18) + svg(MOON, 18) + '</button><div class="theme__menu" id="theme-menu" role="menu" aria-label="Theme" hidden>' +
      [['system', 'System', SYSTEM], ['light', 'Light', SUN], ['dark', 'Dark', MOON]].map(function (o) { return '<button type="button" role="menuitemradio" aria-checked="false" tabindex="-1" data-theme-pick="' + o[0] + '">' + svg(o[2], 16) + o[1] + svg('<path d="M20 6 9 17l-5-5"/>', 16) + '</button>' }).join('') + '</div>'
    var button = box.firstChild, menu = box.lastChild, items = [].slice.call(menu.children)
    function open(yes) {
      menu.hidden = !yes
      button.setAttribute('aria-expanded', String(yes))
      if (!yes) return
      var now = choice()
      items.forEach(function (i) { i.setAttribute('aria-checked', String(i.dataset.themePick === now)); if (i.dataset.themePick === now) i.focus({ preventScroll: true }) })
    }
    button.addEventListener('click', function () { open(menu.hidden) })
    menu.addEventListener('click', function (e) {
      var item = e.target.closest('[data-theme-pick]')
      if (item) { pick(item.dataset.themePick); open(false); button.focus() }
    })
    box.addEventListener('keydown', function (e) {
      if (menu.hidden) return
      var step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
      if (step) { e.preventDefault(); items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus() }
      else if (e.key === 'Escape') { open(false); button.focus() }
      else if (e.key === 'Tab') open(false)
    })
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) open(false) })
  })
})()
