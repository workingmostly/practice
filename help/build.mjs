// Turns help/articles into apps/site/help. Run with: npm run help
import fs from "node:fs"
import path from "node:path"
import { TOPICS, POPULAR } from "./topics.mjs"
import { sketch } from "./sketches.mjs"

const here = import.meta.dirname, site = path.join(here, "../apps/site"), out = path.join(site, "help")
const VERSION = fs.readFileSync(path.join(site, "index.html"), "utf8").match(/styles\.css\?v=(\d+)/)[1]
const APP = "https://app.ourpractice.co"
// Kept out of search engines for as long as the front page is.
const ROBOTS = fs.readFileSync(path.join(site, "index.html"), "utf8").match(/<meta name="robots"[^>]*>/)?.[0] ?? ""
const problems = []

/* ---------- Articles ---------- */
const slugs = TOPICS.flatMap((t) => t.articles)
const articles = Object.fromEntries(slugs.map((slug) => {
  const raw = fs.readFileSync(path.join(here, "articles", `${slug}.md`), "utf8")
  const [, head, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  const meta = Object.fromEntries(head.split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i), l.slice(i + 1).trim()] }))
  return [slug, { slug, ...meta, topic: TOPICS.find((t) => t.articles.includes(slug)), body, related: meta.related?.split(",").map((s) => s.trim()) ?? [] }]
}))
for (const f of fs.readdirSync(path.join(here, "articles"))) if (!articles[f.replace(/\.md$/, "")]) problems.push(`${f} isn't in topics.mjs`)

/* ---------- The small part of Markdown the articles use ---------- */
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const idOf = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
function link(href, from) {
  if (href.startsWith("app:")) return `${APP}${href.slice(4)}`
  if (/^(https?:|mailto:|#)/.test(href)) return href
  if (href.startsWith("/")) return href
  const [slug, hash] = href.split("#")
  if (!articles[slug]) problems.push(`${from}: no article called ${slug}`)
  else if (hash && ![...articles[slug].body.matchAll(/^#{2,3} (.+)$/gm)].some((m) => idOf(m[1]) === hash)) problems.push(`${from}: no heading ${href}`)
  return `/help/${slug}/${hash ? `#${hash}` : ""}`
}
const inline = (s, from) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => { const to = link(h, from); return `<a href="${to}"${/^https?:/.test(to) ? ' target="_blank" rel="noreferrer"' : ""}>${t}</a>` })

function size(file) {
  const b = fs.readFileSync(file)
  const at = b.indexOf("VP8X"), lossy = b.indexOf("VP8 "), lossless = b.indexOf("VP8L")
  if (at === 12) return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]
  if (lossy === 12) return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  if (lossless === 12) { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1] }
  throw new Error(`${file} isn't a WebP`)
}
const used = new Set()
function figure(alt, src, from) {
  const [name, look] = src.split("|"), file = path.join(out, "img", name)
  used.add(name)
  if (!fs.existsSync(file)) { problems.push(`${from}: no picture called ${name}`); return "" }
  const [w, h] = size(file)
  // Coaches' screens have a dark picture too. Pages clients see are always light, so they have one.
  const dark = name.replace(".webp", "-dark.webp"), both = fs.existsSync(path.join(out, "img", dark))
  if (both) used.add(dark)
  const img = (n, cls) => `<img${cls ? ` class="${cls}"` : ""} src="/help/img/${n}" width="${Math.round(w / 2)}" height="${Math.round(h / 2)}" alt="${esc(alt).replace(/"/g, "&quot;")}" loading="lazy" decoding="async">`
  return `<figure class="shot${look ? ` shot--${look}` : ""}" style="--w:${Math.round(w / 2)}px">${both ? img(name, "in-light") + img(dark, "in-dark") : img(name)}</figure>`
}

function render(md, from) {
  const lines = md.split("\n"), html = []
  for (let i = 0; i < lines.length;) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    let m
    if (l.startsWith("```sketch")) {
      const buf = []
      for (i++; !lines[i].startsWith("```"); i++) buf.push(lines[i])
      i++
      html.push(sketch(JSON.parse(buf.join("\n"))))
    } else if ((m = l.match(/^(#{2,3}) (.+)$/))) { html.push(`<h${m[1].length} id="${idOf(m[2])}">${inline(m[2], from)}</h${m[1].length}>`); i++ }
    else if ((m = l.match(/^!\[([^\]]*)\]\(([^)]+)\)$/))) { html.push(figure(m[1], m[2], from)); i++ }
    else if (l.startsWith(">")) {
      const warn = l.startsWith(">!"), buf = []
      for (; lines[i]?.startsWith(">"); i++) buf.push(lines[i].replace(/^>!? ?/, ""))
      html.push(`<aside class="note${warn ? " note--warn" : ""}"><p>${inline(buf.join(" "), from)}</p></aside>`)
    } else if (l.startsWith("|")) {
      const rows = []
      for (; lines[i]?.startsWith("|"); i++) rows.push(lines[i].split("|").slice(1, -1).map((c) => c.trim()))
      const [head, , ...body] = rows
      html.push(`<div class="table"><table><thead><tr>${head.map((c) => `<th>${inline(c, from)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c, from)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`)
    } else if (/^(\d+\.|-) /.test(l)) {
      const ordered = /^\d/.test(l), mark = ordered ? /^\d+\. / : /^- /, items = []
      while (i < lines.length && (mark.test(lines[i]) || lines[i].startsWith("   ") || (!lines[i].trim() && (mark.test(lines[i + 1] ?? "") || lines[i + 1]?.startsWith("   "))))) {
        if (mark.test(lines[i])) items.push({ text: lines[i].replace(mark, ""), more: [] })
        else items.at(-1).more.push(lines[i].slice(3))
        i++
      }
      html.push(`<${ordered ? 'ol class="how"' : "ul"}>${items.map((x) => `<li>${ordered ? "<div>" : ""}${inline(x.text, from)}${x.more.some((y) => y.trim()) ? render(x.more.join("\n"), from) : ""}${ordered ? "</div>" : ""}</li>`).join("")}</${ordered ? "ol" : "ul"}>`)
    } else {
      const buf = []
      for (; lines[i]?.trim() && !/^(#{2,3} |[>|]|!\[|```|\d+\. |- )/.test(lines[i]); i++) buf.push(lines[i])
      html.push(`<p>${inline(buf.join(" "), from)}</p>`)
    }
  }
  return html.join("\n")
}

/* ---------- Pages ---------- */
const svg = (paths, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
const SEARCH = '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>'
const CHEVRON = '<path d="m9 18 6-6-6-6"/>'
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'
const MOON = '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>'
const ARROW = '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>'
const searchBox = (big) => `<form class="hs${big ? " hs--big" : ""}" role="search" data-help-search><label class="sr" for="q">Search the help centre</label>${svg(SEARCH, 18)}<input id="q" type="search" placeholder="Search for help" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="q-list" aria-autocomplete="list"><div class="hs__list" id="q-list" role="listbox" aria-label="Results" hidden></div></form>`

// Light, dark or system: whatever they've picked in the app, which leaves it in the "practice-theme" cookie
// (components/theme-provider.tsx there; no cookie means System). The menu at the top picks something else for the
// help centre, kept as "pick:what the app had then", so changing it in the app later brings the two back together.
const THEME = `(function(){var d=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function app(){return(document.cookie.match(/(?:^|; )practice-theme=(dark|light)/)||[])[1]||"system"}function choice(){var a=app(),p=[];try{p=(localStorage.getItem("theme")||"").split(":")}catch(e){}return/^(system|light|dark)$/.test(p[0])&&(p[1]||"system")===a?p[0]:a}function paint(c){d.dataset.theme=c!=="system"?c:q.matches?"dark":"light";var m=document.querySelector("meta[name=theme-color]");if(m)m.content=d.dataset.theme==="dark"?"#1A1918":"#F4F2EE"}function set(){paint(choice())}set();q.addEventListener("change",set);addEventListener("storage",set);addEventListener("pageshow",set);document.addEventListener("visibilitychange",set);window.helpTheme=choice;window.setHelpTheme=function(t){try{t===app()?localStorage.removeItem("theme"):localStorage.setItem("theme",t+":"+app())}catch(e){}paint(t)}})()`

const SYSTEM = '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>'
const THEME_MENU = `<div class="theme" data-theme-menu><button class="theme__btn" type="button" aria-label="Theme" title="Theme" aria-haspopup="menu" aria-expanded="false" aria-controls="theme-menu">${svg(SUN, 18)}${svg(MOON, 18)}</button><div class="theme__menu" id="theme-menu" role="menu" aria-label="Theme" hidden>${[["system", "System", SYSTEM], ["light", "Light", SUN], ["dark", "Dark", MOON]].map(([v, l, i]) => `<button type="button" role="menuitemradio" aria-checked="false" tabindex="-1" data-theme-pick="${v}">${svg(i, 16)}${l}${svg('<path d="M20 6 9 17l-5-5"/>', 16)}</button>`).join("")}</div></div>`

const page = ({ title, summary, url, cls, main }) => `<!DOCTYPE html>
<html lang="en-GB">
<!-- Made by help/build.mjs. Change the article in help/articles, not this file. -->
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Practice</title>
<meta name="description" content="${esc(summary).replace(/"/g, "&quot;")}">
${ROBOTS}
<meta name="theme-color" content="#F4F2EE">
<script>${THEME}</script>
<link rel="canonical" href="https://www.ourpractice.co${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Practice">
<meta property="og:title" content="${esc(title).replace(/"/g, "&quot;")} · Practice">
<meta property="og:description" content="${esc(summary).replace(/"/g, "&quot;")}">
<meta property="og:image" content="https://www.ourpractice.co/og.png?v=202612242210">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The home of your practice, above Practice on a desktop and a coach’s profile on a phone.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg?v=202612212022" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=202612212022">
<link rel="preload" href="/fonts/geist-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/styles.css?v=${VERSION}">
<link rel="stylesheet" href="/help/help.css?v=${VERSION}">
<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="/help/help.js?v=${VERSION}"></script>
</head>
<body class="help ${cls}">
<a class="skip" href="#main">Skip to the article</a>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><symbol id="logo" viewBox="0 0 26 20"><path fill="currentColor" d="M13 10V5a5 5 0 0 1 5-5h6.5A1.5 1.5 0 0 1 26 1.5V5a5 5 0 0 1-5 5zM13 10v5a5 5 0 0 1-5 5H1.5A1.5 1.5 0 0 1 0 18.5V15a5 5 0 0 1 5-5z"/></symbol></defs></svg>
<header class="nav"><div class="nav__in">
  <span class="help__brand"><a class="brand" href="/"><svg width="26" height="20" aria-hidden="true"><use href="#logo"/></svg>Practice</a><a class="help__name" href="/help/">Help centre</a></span>
  ${cls === "help--home" ? "" : searchBox()}
  <div class="nav__cta">${THEME_MENU}<a class="btn btn--sm btn--line" href="${APP}/home">Open Practice</a></div>
</div></header>
${main}
<footer class="help__foot"><p>© 2026 Practice. All rights reserved.</p><p class="foot__made"><a href="/help/">Help centre</a><a href="/terms.html">Terms</a><a href="/privacy.html">Privacy</a><a href="/cookies.html">Cookies</a></p></footer>
</body>
</html>
`
const stuck = `<section class="stuck"><div><h2>Still stuck?</h2><p>In Practice, open the menu at the top left and choose Contact support. We’ll reply by email.</p></div><a class="btn btn--line" href="${APP}/home">Open Practice</a></section>`

function write(file, html) { fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true }); fs.writeFileSync(path.join(out, file), html) }

for (const f of fs.readdirSync(out, { withFileTypes: true })) if (f.isDirectory() && f.name !== "img") fs.rmSync(path.join(out, f.name), { recursive: true })

const row = (a) => `<li><a href="/help/${a.slug}/"><span>${esc(a.title)}</span>${svg(CHEVRON, 16)}</a></li>`
write("index.html", page({
  title: "Help centre", summary: "How to use Practice: guides to clients, plans, bookings and payments, and to moving over from another app.", url: "/help/", cls: "help--home",
  main: `<main id="main">
  <section class="hero-help"><h1>How can we help?</h1>${searchBox(true)}<p class="hero-help__try">Popular: ${POPULAR.slice(0, 3).map((s) => `<a href="/help/${s}/">${esc(articles[s].short ?? articles[s].title)}</a>`).join("")}</p></section>
  <a class="moving" href="/help/switch-to-practice/">
    <span class="moving__art" aria-hidden="true"><span class="moving__from">${["truecoach.png", "everfit.png", "mypthub.png", "googlesheets.svg"].map((i) => `<img src="/icons/${i}" alt="">`).join("")}</span>${svg(ARROW, 20)}<img src="/icons/practice-dark.svg" alt=""></span>
    <span class="moving__text"><strong>Moving from another app?</strong><small>Step-by-step guides for TrueCoach, Trainerize, Everfit, My PT Hub, spreadsheets and more.</small></span>
    <span class="btn btn--line btn--sm">See the guides${svg(ARROW, 14).replace("<svg", '<svg class="btn__arrow"')}</span>
  </a>
  <div class="topics">${TOPICS.map((t) => `<section class="topic" id="${idOf(t.name)}"><h2>${svg(t.icon)}${esc(t.name)}</h2><p>${esc(t.about)}</p><ul>${t.articles.map((s) => row(articles[s])).join("")}</ul></section>`).join("")}</div>
  ${stuck}
</main>`,
}))

for (const a of Object.values(articles)) {
  const body = render(a.body, a.slug)
  const heads = [...a.body.matchAll(/^## (.+)$/gm)].map((m) => m[1])
  const i = slugs.indexOf(a.slug), next = articles[slugs[i + 1]]
  const related = a.related.length ? a.related : a.topic.articles.filter((s) => s !== a.slug).slice(0, 3)
  for (const s of related) if (!articles[s]) problems.push(`${a.slug}: no related article ${s}`)
  write(`${a.slug}/index.html`, page({
    title: a.title, summary: a.summary, url: `/help/${a.slug}/`, cls: "help--article",
    main: `<div class="help__grid">
  <nav class="help__side" aria-label="Topics">${TOPICS.map((t) => `<details${t === a.topic ? " open" : ""}><summary>${svg(t.icon, 16)}${esc(t.name)}</summary><ul>${t.articles.map((s) => `<li><a href="/help/${s}/"${s === a.slug ? ' aria-current="page"' : ""}>${esc(articles[s].short ?? articles[s].title)}</a></li>`).join("")}</ul></details>`).join("")}</nav>
  <main id="main" class="art">
    <p class="art__crumbs"><a href="/help/">Help centre</a>${svg(CHEVRON, 14)}<a href="/help/#${idOf(a.topic.name)}">${esc(a.topic.name)}</a></p>
    <h1>${esc(a.title)}</h1>
    <p class="art__sum">${inline(a.summary, a.slug)}</p>
    <article>${body}</article>
    <section class="art__more"><h2>Keep reading</h2><ul>${related.map((s) => row(articles[s])).join("")}</ul></section>
    ${stuck}
  </main>
  <aside class="art__toc">${heads.length > 1 ? `<p>On this page</p><ul>${heads.map((h) => `<li><a href="#${idOf(h)}">${esc(h)}</a></li>`).join("")}</ul>` : ""}</aside>
</div>`,
  }))
}

const plain = (s) => s.replace(/```sketch[\s\S]*?```/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[#*`>|]/g, " ").replace(/\s+/g, " ").trim()
fs.writeFileSync(path.join(out, "search.json"), JSON.stringify(Object.values(articles).map((a) => ({ s: a.slug, t: a.title, d: a.summary, c: a.topic.name, k: a.keywords ?? "", b: plain(a.body) }))))

for (const f of fs.readdirSync(path.join(out, "img"))) if (!used.has(f)) problems.push(`img/${f} isn't used`)
if (problems.length) { console.error(problems.join("\n")); process.exit(1) }
console.log(`${slugs.length} articles`)
