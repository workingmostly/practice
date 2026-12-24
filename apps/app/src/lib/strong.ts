import type { PlanDay } from "@/lib/exercises/types"

/**
 * Strong doesn't let other apps add a workout, but a template can be shared from it by link. The coach
 * makes a day once in Strong, pastes its link into Practice, and clients tap it to add it to theirs.
 */

/** Strong's own addresses, and the short-link services apps like it use. The database checks the same. */
const STRONG_HOST = /^([a-z0-9-]+\.)*strong(-?app)?(\.[a-z0-9-]+)+$/

/** The Strong link in what was pasted. Sharing from a phone often puts a sentence around it. */
export function strongLink(text: string): string | null {
  for (const [found] of text.matchAll(/(https?:\/\/)?[a-z0-9.-]*strong[a-z0-9.-]*\/[^\s"'<>]+/gi)) {
    try {
      const url = new URL(/^https?:/i.test(found) ? found : `https://${found}`)
      url.protocol = "https:"
      if (STRONG_HOST.test(url.hostname) && !url.port && !url.username && url.pathname.length > 1 && url.href.length <= 500) return url.href
    } catch { /* not a link */ }
  }
  return null
}

/**
 * What's in a day, as a short code: exercises, sets, rests and notes, but not its name. Kept with the
 * link, so when the day changes we know the workout in Strong is out of date.
 */
export function dayPrint(day: Pick<PlanDay, "exercises">): string {
  const groups: string[] = []
  const text = JSON.stringify(day.exercises.map((e) => {
    if (e.superset && !groups.includes(e.superset)) groups.push(e.superset)
    return [e.exerciseId, e.sets.map((s) => [s.kind, s.reps.trim(), s.weight.trim(), s.rpe.trim(), s.time.trim()]), e.restSeconds, e.notes.trim(), e.superset ? groups.indexOf(e.superset) : null]
  }))
  // cyrb53: plenty to tell one version of a day from the next. It isn't a security check.
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** The day's link, if the workout behind it still matches. Clients never see one that doesn't. */
export const currentStrongLink = (day: Pick<PlanDay, "exercises" | "strong">) =>
  day.strong && day.strong.print === dayPrint(day) ? day.strong.url : null

/** Whether clients may use Strong: the practice chose it in Apps, or hasn't chosen a training app yet. */
export const usesStrong = (apps: string[] | null | undefined) => Boolean(apps?.includes("strong")) || !apps?.some((a) => ["hevy", "garmin"].includes(a))
