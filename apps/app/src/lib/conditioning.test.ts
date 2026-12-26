import { describe, expect, it } from "vitest"
import { blockName, doneText, flatten, sessionMinutes, SessionSchema, toSession, type Session } from "./conditioning"
import { CONDITIONING_TEMPLATES } from "./conditioning-templates"
import { catchUp, goTo, inStep, overall, pause, plannedDistance, resume, startSession } from "./session-clock"

const s: Session = {
  sport: "run", note: "", blocks: [
    { times: 1, steps: [{ amount: "10", unit: "min", effort: "easy", target: "" }] },
    { times: 2, steps: [{ amount: "400", unit: "m", effort: "hard", target: "" }, { amount: "90", unit: "sec", effort: "easy", target: "" }] },
    { times: 1, steps: [{ amount: "5", unit: "min", effort: "easy", target: "" }] },
  ],
}

describe("a session", () => {
  it("is laid out in the order it's done", () => {
    expect(flatten(s).map((x) => `${x.amount}${x.unit} ${x.round}/${x.rounds}`)).toEqual(["10min 1/1", "400m 1/2", "90sec 1/2", "400m 2/2", "90sec 2/2", "5min 1/1"])
  })
  it("knows its rough length, and its warm-up and cool-down", () => {
    expect(sessionMinutes(s)).toBe(20)
    expect([0, 1, 2].map((i) => blockName(s, i))).toEqual(["Warm up", null, "Cool down"])
  })
  it("becomes empty rather than breaking when what's saved doesn't fit", () => {
    expect(toSession({ sport: "golf" })).toEqual({ sport: "run", note: "", blocks: [] })
  })
  it("can be saved, for every template", () => {
    for (const t of CONDITIONING_TEMPLATES) for (const d of t.days) expect(SessionSchema.safeParse(d.session).success, `${t.name}: ${d.name}`).toBe(true)
  })
  it("reads back how it went", () => {
    expect(doneText({ minutes: 32, distance: 5.2, unit: "km" })).toBe("5.2 km in 32 min")
    expect(doneText({ minutes: null, distance: null, unit: "km" })).toBe("Done")
  })
})

describe("following a session", () => {
  const steps = flatten(s), MIN = 60_000
  it("moves on when a timed step is up, and waits at a distance", () => {
    const g = startSession(0)
    expect(catchUp(g, steps, 9 * MIN)).toBe(g)
    // A phone asleep for 20 minutes gets past the warm-up, then waits for the 400.
    expect(catchUp(g, steps, 20 * MIN)).toMatchObject({ step: 1, since: 10 * MIN })
  })
  it("leaves pauses out of both clocks", () => {
    let g = pause(startSession(0), 2 * MIN)
    expect(catchUp(g, steps, 60 * MIN)).toBe(g)
    expect(inStep(g, 7 * MIN)).toBe(2 * MIN)
    g = resume(g, 7 * MIN)
    expect([inStep(g, 8 * MIN), overall(g, 8 * MIN)]).toEqual([3 * MIN, 3 * MIN])
  })
  it("starts a step afresh when moved to while paused", () => {
    const g = goTo(pause(startSession(0), MIN), 1, 5 * MIN)
    expect([inStep(g, 9 * MIN), overall(g, 9 * MIN)]).toEqual([0, MIN])
  })
  it("fills in the distance only when all of it was set", () => {
    expect(plannedDistance(s)).toBeNull()
    expect(plannedDistance({ ...s, blocks: [{ times: 1, steps: [{ amount: "8", unit: "km", effort: "easy", target: "" }] }] })).toEqual({ distance: 8, unit: "km" })
  })
})
