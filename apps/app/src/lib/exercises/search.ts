import { EQUIPMENT, MUSCLES, type Equipment, type Exercise, type Muscle } from "./types"

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim()

/** Common shorthand coaches type, so "rdl" or "ohp" still finds the exercise. */
const ALIASES: Record<string, string> = {
  rdl: "romanian deadlift", ohp: "overhead press", db: "dumbbell", bb: "barbell", kb: "kettlebell",
  bss: "bulgarian split squat", pulldown: "lat pulldown", pushup: "push up", pullup: "pull up", chinup: "chin up",
}

/**
 * Ranks exercises for a search: whole-name starts first, then word starts, then anywhere, with the
 * muscle and equipment counting too, so "chest dumbbell" works.
 */
export function searchExercises(list: Exercise[], query: string, filters: { muscle?: Muscle | null; equipment?: Equipment | null } = {}) {
  const words = norm(query).split(" ").filter(Boolean).map((w) => ALIASES[w] ?? w)
  const scored: { ex: Exercise; score: number }[] = []
  for (const ex of list) {
    if (filters.muscle && ex.muscle !== filters.muscle && !ex.secondary.includes(filters.muscle)) continue
    if (filters.equipment && ex.equipment !== filters.equipment) continue
    const name = norm(ex.name)
    const hay = `${name} ${norm(MUSCLES[ex.muscle])} ${ex.secondary.map((m) => norm(MUSCLES[m])).join(" ")} ${norm(EQUIPMENT[ex.equipment])}`
    let score = 0
    let ok = true
    for (const w of words) {
      if (name.startsWith(w)) score += 30
      else if (` ${name}`.includes(` ${w}`)) score += 20
      else if (name.includes(w)) score += 10
      else if (hay.includes(w)) score += 5
      else { ok = false; break }
    }
    if (!ok) continue
    if (filters.muscle && ex.muscle === filters.muscle) score += 3
    // Exercises we've matched in Strong and Hevy are the everyday ones, so they come first;
    // stretches only rise when someone's looking for them.
    if (ex.apps.strong || ex.apps.hevy) score += 8
    if (ex.category === "stretching" && !words.some((w) => w.startsWith("stretch"))) score -= 6
    scored.push({ ex, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name)).map((s) => s.ex)
}
