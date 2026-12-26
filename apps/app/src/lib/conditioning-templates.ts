import type { Block, Effort, Session, Sport, Step, Unit } from "./conditioning"

/**
 * Practice's ready-made conditioning plans: a week to repeat, which the coach builds on. Paces and heart rates are left for
 * them to set per client. Only a few, one for each common need, like the strength ones.
 */
export const step = (what: string, effort: Effort, target = ""): Step => {
  const [amount, unit] = what.split(" ")
  return { amount, unit: unit as Unit, effort, target }
}
export const once = (...a: Parameters<typeof step>): Block => ({ times: 1, steps: [step(...a)] })
export const repeat = (times: number, ...steps: Step[]): Block => ({ times, steps })
export const session = (sport: Sport, note: string, ...blocks: Block[]): Session => ({ sport, note, blocks })

export type ConditioningTemplate = { key: string; name: string; level: string; weeks: number | null; summary: string; days: { name: string; session: Session }[] }

export const CONDITIONING_TEMPLATES: ConditioningTemplate[] = [
  {
    key: "c_start_running", name: "Start running", level: "Beginner", weeks: 8,
    summary: "Runs broken up with walking, for someone new to it or coming back. Make the runs longer as it gets easier.",
    days: [
      { name: "Run and walk", session: session("run", "Slow enough to talk. If you can’t, walk sooner.", once("5 min", "easy", "Walk"), repeat(8, step("1 min", "steady", "Run"), step("90 sec", "easy", "Walk")), once("5 min", "easy", "Walk")) },
      { name: "Slightly longer runs", session: session("run", "", once("5 min", "easy", "Walk"), repeat(5, step("2 min", "steady", "Run"), step("2 min", "easy", "Walk")), once("5 min", "easy", "Walk")) },
      { name: "Run and walk again", session: session("run", "", once("5 min", "easy", "Walk"), repeat(10, step("1 min", "steady", "Run"), step("1 min", "easy", "Walk")), once("5 min", "easy", "Walk")) },
    ],
  },
  {
    key: "c_faster_5k", name: "Faster 5K", level: "Intermediate", weeks: 8,
    summary: "One hard session, one steady one and one long easy run, for someone who can already run 5K.",
    days: [
      { name: "400s", session: session("run", "Run every 400 at the same speed. The last should look like the first.", once("10 min", "easy"), repeat(8, step("400 m", "hard", "5K pace"), step("90 sec", "easy", "Jog")), once("10 min", "easy")) },
      { name: "Steady run", session: session("run", "", once("10 min", "easy"), once("20 min", "steady"), once("5 min", "easy")) },
      { name: "Long easy run", session: session("run", "Easy means easy. You should be able to chat the whole way.", once("8 km", "easy")) },
    ],
  },
  {
    key: "c_half", name: "Half marathon base", level: "Intermediate", weeks: 10,
    summary: "Mostly easy running with a little faster work, building up to longer distances.",
    days: [
      { name: "Easy run", session: session("run", "", once("7 km", "easy")) },
      { name: "Kilometre repeats", session: session("run", "", once("10 min", "easy"), repeat(5, step("1 km", "hard", "10K pace"), step("2 min", "easy", "Jog")), once("10 min", "easy")) },
      { name: "Long run", session: session("run", "Add about 1 km each week, and take an easier week every fourth.", once("13 km", "easy")) },
    ],
  },
  {
    key: "c_bike", name: "Bike fitness", level: "Any level", weeks: 6,
    summary: "Three rides a week, on the road or an indoor bike.",
    days: [
      { name: "Hard intervals", session: session("cycle", "", once("10 min", "easy"), repeat(5, step("3 min", "hard"), step("3 min", "easy")), once("10 min", "easy")) },
      { name: "Steady ride", session: session("cycle", "", once("10 min", "easy"), repeat(2, step("12 min", "steady"), step("5 min", "easy")), once("5 min", "easy")) },
      { name: "Long easy ride", session: session("cycle", "", once("90 min", "easy")) },
    ],
  },
  {
    key: "c_swim", name: "Swim fitness", level: "Comfortable in the water", weeks: 6,
    summary: "Two pool sessions a week, in 25 m lengths.",
    days: [
      { name: "Short and smooth", session: session("swim", "Stop at the wall when your stroke falls apart.", once("200 m", "easy"), repeat(8, step("50 m", "steady"), step("20 sec", "rest")), once("100 m", "easy")) },
      { name: "Longer swims", session: session("swim", "", once("200 m", "easy"), repeat(4, step("200 m", "steady"), step("30 sec", "rest")), once("100 m", "easy")) },
    ],
  },
]
