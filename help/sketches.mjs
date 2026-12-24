/**
 * Simple drawings of other tools' screens: just enough to show where to click. They use only the labels that
 * matter for the step, and grey bars for the rest. A `sketch` block in an article holds one of these as JSON:
 *   { "kind": "list", "app": "truecoach", "title": "Clients", "button": "Export" }
 */
const APPS = {
  truecoach: { name: "TrueCoach", icon: "truecoach.png" }, everfit: { name: "Everfit", icon: "everfit.png" }, mypthub: { name: "My PT Hub", icon: "mypthub.png" },
  hevycoach: { name: "Hevy Coach", icon: "hevy.png" }, sheets: { name: "Google Sheets", icon: "googlesheets.svg" }, strong: { name: "Strong", icon: "strong.png" }, notion: { name: "Notion", icon: "notion.png" },
  trainerize: { name: "Trainerize", icon: "trainerize.png" }, ptdistinction: { name: "PT Distinction", icon: "ptdistinction.png" }, coachrx: { name: "CoachRx", icon: "coachrx.png" }, kahunas: { name: "Kahunas", icon: "kahunas.png" },
  excel: { name: "Excel", letters: "X" }, numbers: { name: "Numbers", letters: "N" }, contacts: { name: "Google Contacts", letters: "C" }, email: { name: "Your email", letters: "@" },
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
export const appIcon = (key, cls = "draw__icon") => { const a = APPS[key]; if (!a) throw new Error(`No app called ${key}`); return a.icon ? `<img class="${cls}" src="/icons/${a.icon}" alt="">` : `<span class="${cls} ${cls}--letters">${a.letters}</span>` }

const PEOPLE = [["Ella Brooks", "ella@example.com"], ["Tom Reid", "tom@example.com"], ["Amy Fox", "amy@example.com"], ["Sam O’Neil", "sam@example.com"]]
const bar = (w) => `<i class="draw__bar" style="width:${w}px"></i>`
const spot = (label, n, cls = "") => `<span class="draw__spot ${cls}">${esc(label)}${n ? `<b class="draw__n">${n}</b>` : ""}</span>`

const KINDS = {
  /** A client list. `button`: what to press. `ticks`: choose people first. `select`: drag over the names to copy them. `then`: a small box that opens after. */
  list({ title, nav, button, ticks, select, then, tabs }) {
    let n = 0
    const navs = nav ? spot(nav, ++n, "draw__nav is-on") : `<span class="draw__nav is-on">${esc(title)}</span>`
    const tick = ticks ? ++n : 0
    return `<div class="draw__side">${navs}${bar(56)}${bar(44)}${bar(62)}</div><div class="draw__main">
      <div class="draw__head"><strong>${esc(title)}</strong>${button ? spot(button, ++n, "draw__btn") : ""}</div>
      ${tabs ? `<div class="draw__tabs">${tabs.map((t, i) => `<span class="${i ? "" : "is-on"}">${esc(t)}</span>`).join("")}</div>` : ""}
      <ul class="draw__rows ${select ? "is-select" : ""}">${PEOPLE.map(([a, b], i) => `<li>${ticks ? `<i class="draw__tick is-on">✓</i>` : `<i class="draw__face"></i>`}<span>${a}</span><small>${b}</small>${i === 0 && (tick || select) ? `<b class="draw__n">${tick || ++n}</b>` : ""}</li>`).join("")}</ul>
      ${then ? `<div class="draw__pop"><strong>${esc(then.title)}</strong>${(then.lines ?? []).map((l) => `<span class="draw__check"><i class="draw__tick is-on">✓</i>${esc(l)}</span>`).join("")}${spot(then.button, ++n, "draw__btn")}</div>` : ""}</div>`
  },
  /** A menu bar with menus open. `path`: what to pick in each. `around`: other things in each menu. */
  menu({ path, around = [] }) {
    return `<div class="draw__main draw__main--wide"><div class="draw__menubar">${spot(path[0], 1)}${["Edit", "View", "Insert"].map((m) => `<span>${m}</span>`).join("")}</div>
      <div class="draw__menus">${path.slice(1).map((p, i) => `<ul class="draw__menu">${(around[i] ?? []).map((x) => (x === "*" ? `<li>${spot(p, i + 2)}</li>` : `<li>${x ? esc(x) : bar(60)}</li>`)).join("") || `<li>${spot(p, i + 2)}</li>`}</ul>`).join("")}</div>
      <div class="draw__cells">${["Name", "Email", "Phone", ...PEOPLE.slice(0, 3).flatMap(([a, b], i) => [a, b, `07700 90012${i + 3}`])].map((c, i) => `<span class="${i < 3 ? "is-head" : ""}">${c}</span>`).join("")}</div></div>`
  },
  /** An email with a file on it. */
  email({ from, subject, file }) {
    return `<div class="draw__main draw__main--wide draw__mail"><strong>${esc(subject)}</strong><small>From ${esc(from)}</small>${bar(260)}${bar(200)}<span class="draw__file"><i>CSV</i>${esc(file)}</span>${spot("Download", 1, "draw__btn")}</div>`
  },
  /** Something with a ••• menu on it. */
  dots({ title, item, path, others = 2 }) {
    return `<div class="draw__main draw__main--wide"><div class="draw__card"><div class="draw__head"><strong>${esc(title)}</strong>${spot("•••", 1)}</div>${bar(180)}${bar(140)}${bar(160)}</div>
      <ul class="draw__menu draw__menu--dots">${Array.from({ length: others }, () => `<li>${bar(70)}</li>`).join("")}<li>${spot(item ?? path, 2)}</li></ul></div>`
  },
}

// One thing to press doesn't need a number.
const tidy = (html) => ((html.match(/class="draw__n"/g) ?? []).length === 1 ? html.replace(/<b class="draw__n">\d<\/b>/, "") : html)

export function sketch(o) {
  const a = APPS[o.app]
  if (!KINDS[o.kind]) throw new Error(`No sketch called ${o.kind}`)
  return `<figure class="draw" role="img" aria-label="${esc(o.alt)}"><div class="draw__win" aria-hidden="true"><div class="draw__bar-top"><i></i><i></i><i></i><span>${appIcon(o.app)}${esc(a.name)}</span></div><div class="draw__body">${tidy(KINDS[o.kind](o))}</div></div><figcaption>${esc(o.caption ?? "")}${o.caption ? " " : ""}<em>A simple drawing of ${esc(a.name === "Your email" ? "the email" : a.name)}, so yours will look a little different.</em></figcaption></figure>`
}
