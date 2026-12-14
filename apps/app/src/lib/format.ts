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

/** A soft, stable avatar tint from a name, from the site's palette. */
const TINTS = ["#F6D7C8", "#CFE0F7", "#D5EBDD", "#E3DAF5", "#F2E6BE", "#D9E4EA", "#F3DCE4", "#E4E1DA"]
export function tint(seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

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
