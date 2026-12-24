/** Formatting helpers. Dates are shown in the coach's own timezone. */

export function formatTime(iso: string | Date, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(iso))
}

export function formatDay(iso: string | Date, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone }).format(new Date(iso))
}

/** "Today 18:00", "Tomorrow 09:30", "Wed 16 Dec 07:00". */
export function formatWhen(iso: string | Date, timeZone?: string, now = new Date()) {
  const d = new Date(iso)
  const key = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(x)
  const tomorrow = new Date(now.getTime() + 86_400_000)
  const day = key(d) === key(now) ? "Today" : key(d) === key(tomorrow) ? "Tomorrow" : formatDay(d, timeZone)
  return `${day} ${formatTime(d, timeZone)}`
}

/**
 * When an event is, in words: its day and its times. "Wednesday 23 December" and "11:30 – 12:30 · 1h", or
 * for one that runs over midnight or for days, where it starts and where it ends.
 */
export function eventWhen(e: { startsAt: string; endsAt: string; allDay: boolean }, timeZone: string) {
  const from = new Date(e.startsAt)
  const to = new Date(e.endsAt)
  const words = (d: Date, short = false) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { weekday: short ? "short" : "long", day: "numeric", month: short ? "short" : "long", timeZone }).formatToParts(d).map((x) => [x.type, x.value]))
    return `${p.weekday} ${p.day} ${p.month}`
  }
  // The last moment it covers: an event ending at midnight belongs to the day before.
  const last = new Date(Math.max(from.getTime(), to.getTime() - 1))
  const oneDay = words(from) === words(last) && last.getTime() - from.getTime() < 2 * 86_400_000
  if (e.allDay) return oneDay ? { day: words(from), time: "All day" } : { day: `${words(from, true)} – ${words(last, true)}`, time: "All day" }
  const minutes = Math.round((to.getTime() - from.getTime()) / 60_000)
  if (!oneDay) return { day: `${words(from, true)}, ${formatTime(from, timeZone)} –`, time: `${words(to, true)}, ${formatTime(to, timeZone)}` }
  const h = Math.floor(minutes / 60)
  const length = [h ? `${h}h` : "", minutes % 60 ? `${minutes % 60}${h ? "m" : " min"}` : ""].filter(Boolean).join(" ")
  return { day: words(from), time: `${formatTime(from, timeZone)} – ${formatTime(to, timeZone)}${length ? ` · ${length}` : ""}` }
}

export function formatMoney(pence: number, currency = "GBP") {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
  }).format(pence / 100)
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?"
}

/** Clients' avatar colours, as on the website, none of them grey: the soft tint, and the deep version of it for dark mode. */
const TINTS = [
  ["#F6D7C8", "#4A3026"], ["#CFE0F7", "#27374E"], ["#D5EBDD", "#243E2F"], ["#E3DAF5", "#3A3152"],
  ["#F2E6BE", "#433A1F"], ["#CBE8E6", "#1F403F"], ["#F3DCE4", "#482E3A"], ["#E1EBC4", "#38401F"],
]
/**
 * A stable colour for someone's initials, from their name. In dark mode the circle goes deep and the
 * initials take the soft tint, so each person keeps their colour. Use both together.
 */
export function tint(seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  // Mixed once more, or similar names bunch on the same few colours.
  const [soft, deep] = TINTS[((h ^ (h >>> 16)) >>> 0) % TINTS.length]
  return { "--tint": soft, "--tint-deep": deep } as React.CSSProperties
}
export const TINTED = "bg-(--tint) text-[#1f1e1c]/80 dark:bg-(--tint-deep) dark:text-(--tint)"

/** The calendar date (year, month 1-12, day, weekday 0=Sun) of an instant in a timezone. */
export function zonedParts(at: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23", weekday: "short" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday),
  }
}

/** The instant that local midnight starts on a date in a timezone. Days and months may overflow (day 0, month 13). */
export function zonedMidnight(year: number, month: number, day: number, timeZone: string) {
  const guess = new Date(Date.UTC(year, month - 1, day))
  const p = zonedParts(guess, timeZone)
  const offset = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess.getTime()
  const first = new Date(guess.getTime() - offset)
  // Check again across a daylight-saving change.
  const q = zonedParts(first, timeZone)
  const offset2 = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second) - first.getTime()
  return offset2 === offset ? first : new Date(guess.getTime() - offset2)
}

/** Start of today, this week (Monday) and this month, in a timezone. */
export function periodStarts(now: Date, timeZone: string) {
  const p = zonedParts(now, timeZone)
  const mondayOffset = (p.weekday + 6) % 7
  return {
    today: zonedMidnight(p.year, p.month, p.day, timeZone),
    tomorrow: zonedMidnight(p.year, p.month, p.day + 1, timeZone),
    week: zonedMidnight(p.year, p.month, p.day - mondayOffset, timeZone),
    nextWeek: zonedMidnight(p.year, p.month, p.day - mondayOffset + 7, timeZone),
    month: zonedMidnight(p.year, p.month, 1, timeZone),
    nextMonth: zonedMidnight(p.year, p.month + 1, 1, timeZone),
    hour: p.hour,
  }
}
