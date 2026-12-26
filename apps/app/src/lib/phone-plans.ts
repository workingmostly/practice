import "server-only"
import { EFFORTS, FEELS, SPORTS, amountText, blockName, doneText, flatten, seconds, sessionMinutes, stepMinutes, type Session } from "@/lib/conditioning"
import { getScope } from "@/lib/dal"
import { estimateMinutes, restLabel, summariseSets, supersetLetters, usesReps, usesTime, usesWeight } from "@/lib/exercises/plan"
import type { PlanDay } from "@/lib/exercises/types"
import { notFound } from "@/lib/phone"
import { phoneFigure } from "@/lib/phone-figure"
import type { MIXES } from "@/lib/plan-templates"
import { plannedDistance } from "@/lib/session-clock"
import type { LogEntry, PlayerDay } from "@/lib/workout-types"

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`

/** A run, ride or swim, with everything the app needs to follow it without knowing how sessions work. */
function toPhoneSession(s: Session) {
  const minutes = sessionMinutes(s), planned = plannedDistance(s)
  return {
    sport: s.sport, name: SPORTS[s.sport], note: s.note || null, detail: [SPORTS[s.sport], minutes ? `about ${minutes} min` : null].filter(Boolean).join(" · "),
    blocks: s.blocks.map((b, i) => ({ times: b.times, steps: b.steps.map((x, j) => ({ amount: amountText(x), effort: x.effort, detail: [j ? null : blockName(s, i), EFFORTS[x.effort], x.target].filter(Boolean).join(" · ") })) })),
    steps: flatten(s).map((x) => ({ amount: amountText(x), seconds: seconds(x), minutes: Math.round(stepMinutes(x, s.sport) * 10) / 10, effort: x.effort, label: EFFORTS[x.effort], feels: FEELS[x.effort], target: x.target || null, round: x.round, rounds: x.rounds })),
    distance: planned?.distance ?? null, unit: planned?.unit ?? (s.sport === "swim" || s.sport === "row" ? "m" : "km"),
  }
}

/** A plan's day, ready to read and to play. */
export function toPhoneDay(d: PlayerDay) {
  const plan: PlanDay = { key: String(d.position), name: d.name, exercises: d.exercises.map((x) => ({ key: x.key, exerciseId: x.exercise.id, sets: x.sets, restSeconds: x.restSeconds, notes: x.notes, superset: x.superset })) }
  const letters = supersetLetters(plan)
  return {
    position: d.position, name: d.name,
    detail: d.session ? toPhoneSession(d.session).detail : d.exercises.length ? `${count(d.exercises.length, "exercise")} · about ${estimateMinutes(plan, new Map(d.exercises.map((x) => [x.exercise.id, x.exercise])))} min` : "Nothing in it yet",
    session: d.session ? toPhoneSession(d.session) : null,
    exercises: d.exercises.map((x) => ({
      key: x.key, exerciseId: x.exercise.custom ? null : x.exercise.id, name: x.exercise.name, measure: x.exercise.measure,
      weight: usesWeight(x.exercise.measure), reps: usesReps(x.exercise.measure), time: usesTime(x.exercise.measure),
      sets: x.sets.map((s) => ({ kind: s.kind, reps: s.reps, weight: s.weight, time: s.time, rpe: s.rpe })),
      summary: [summariseSets(x.sets, x.exercise.measure), x.restSeconds ? `rest ${restLabel(x.restSeconds)}` : null].filter(Boolean).join(" · "),
      restSeconds: x.restSeconds, notes: x.notes || null, superset: x.superset, group: x.superset ? letters.get(x.superset) ?? null : null,
      figure: phoneFigure(x.exercise),
    })),
  }
}

type Log = { day_position: number | null; entries: unknown; finished_at: string }
/** What a client did last time on each day, and the day that comes after the one they did most recently. */
export function lastTime(logs: Log[], days: { position: number }[], latest: Record<number, LogEntry[]>) {
  const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, 12) : "")
  const newest = [...logs].sort((a, b) => b.finished_at.localeCompare(a.finished_at)).find((l) => l.day_position !== null && l.day_position < days.length)
  return {
    next: days.length > 1 ? (newest ? ((newest.day_position ?? 0) + 1) % days.length : 0) : null,
    // Clients' phones write these too, so nothing about their shape is trusted.
    last: Object.entries(latest).map(([day, entries]) => ({
      day: Number(day),
      session: entries[0]?.session ? doneText(entries[0].session) : null,
      exercises: entries.filter((e) => e && typeof e === "object" && Array.isArray(e.sets)).map((e) => ({ name: String(e.name ?? ""), sets: e.sets.map((s) => ({ reps: text(s?.reps), weight: text(s?.weight), time: text(s?.time), done: s?.done === true })) })),
    })),
  }
}

/** What each of these clients is following now, by client: the workout to play with them. */
export async function currentPrograms(clientIds: string[]) {
  if (!clientIds.length) return new Map<string, { id: string; name: string }>()
  const { supabase, wsId } = await getScope()
  const { data } = await supabase.from("client_programs").select("client_id, programs(id, name)").eq("workspace_id", wsId).eq("is_current", true).in("client_id", clientIds)
  return new Map((data ?? []).flatMap((p) => (p.programs ? [[p.client_id, p.programs] as const] : [])))
}

/** Stops a plan being given to someone who has gone, or changed after it's been deleted. */
export async function planExists(table: "programs" | "nutrition_plans", id: string) {
  const { supabase, wsId } = await getScope()
  const { data, error } = await supabase.from(table).select("id").eq("id", id).eq("workspace_id", wsId).maybeSingle()
  if (error) throw error
  if (!data) throw notFound("plan")
}

/** Which ready-made plans suit what the practice coaches, as on the website. */
export const mixFor = (offers: readonly string[]): (typeof MIXES)[number]["value"] | null => {
  const [lift, move] = [offers.includes("strength"), offers.includes("conditioning")]
  return lift && move ? null : move ? "conditioning" : "strength"
}
