import { existsSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { guideFor } from "@/lib/exercises/guides"
import { EXERCISES } from "@/lib/exercises/library"
import { drawMotion, motionBox, motionFor, MOTIONS, type MotionName } from "@/lib/exercises/motion"
import { STARTER_EXERCISES } from "@/lib/exercises/starter"
import { ARTICLES, minutesToRead } from "@/lib/guide-articles"
import { bedtimes, caffeineStops, proteinTarget, warmUpSets } from "@/lib/guide-tools"
import { contentHref, freshGuide, guideBySlug, guideId, guideOf, GUIDES, slugOfId } from "@/lib/guides"

vi.mock("server-only", () => ({}))

describe("exercise guides", () => {
  it("has steps for the everyday exercises, and nearly all the rest", () => {
    expect(STARTER_EXERCISES.filter((e) => !guideFor({ id: e.id, sourceId: undefined, custom: false } as never)?.tip)).toEqual([])
    expect(EXERCISES.filter((e) => !guideFor(e)).length).toBeLessThan(5)
  })

  it("only shows a movement when the name plainly says it's that one", () => {
    const is = (name: string) => motionFor({ name })
    expect(is("Back Squat")).toBe("backSquat")
    expect(is("Lat Pulldown")).toBe("pulldown")
    for (const n of ["Catch and Overhead Throw", "Kneeling Jump Squat", "Decline Barbell Bench Press", "One-Legged Squat", "Hamstring Stretch", "Alternating Kettlebell Row"]) expect(is(n), n).toBeNull()
    expect(EXERCISES.filter((e) => e.category === "stretching" && motionFor(e))).toEqual([])
  })

  it("draws every movement all the way through, inside its picture", () => {
    for (const name of Object.keys(MOTIONS) as MotionName[]) {
      const ex = EXERCISES.find((e) => motionFor(e) === name)!
      expect(ex, name).toBeTruthy()
      const box = motionBox(ex, name)
      for (const at of [0, 0.3, 0.7, 1]) for (const s of drawMotion(ex, name, at, box).shapes) for (const v of Object.values(s).flat()) if (typeof v === "number") expect(Number.isFinite(v), name).toBe(true)
    }
  })
})

describe("Practice's content guides", () => {
  it("each has a cover, a picture for link previews and sources", () => {
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length)
    for (const g of GUIDES) {
      expect(existsSync(`public/guides/${g.slug}.svg`), g.slug).toBe(true)
      expect(existsSync(`public/guides/${g.slug}.png`), g.slug).toBe(true)
      const a = ARTICLES[g.slug]
      expect(g.minutes, `${g.slug} takes ${minutesToRead(a)} minutes`).toBe(minutesToRead(a))
      const strings = JSON.stringify(a.blocks).match(/"(?:[^"\\\\]|\\\\.)*"/g)!
      for (const s of strings) expect(s.split("**").length % 2, `unclosed bold: ${s}`).toBe(1)
      // Every number points to a source that's there.
      for (const m of JSON.stringify(a.blocks).matchAll(/\{(\d+)\}/g)) expect(a.sources[+m[1] - 1], `${g.slug} ${m[0]}`).toBeTruthy()
      expect("short" in a.blocks[0]).toBe(true)
    }
  })

  it("finds a saved guide by its address, on whichever site it was saved", () => {
    const saved = { provider: "practice", url: "http://localhost:3000/g/creatine", title: "Old title", description: null, thumbnail_url: null }
    expect(guideOf(saved)).toBe(guideBySlug("creatine"))
    expect(freshGuide(saved, "https://app.example.com").url).toBe("https://app.example.com/g/creatine")
    const own = { ...saved, provider: "link" }
    expect(freshGuide(own, "https://app.example.com")).toBe(own)
    expect(slugOfId(guideId("creatine"))).toBe("creatine")
    expect(contentHref("abc")).toBe("/content/abc")
  })

  it("works out the sums", () => {
    expect(proteinTarget(70, "build")).toEqual({ low: 110, high: 140, meal: [30, 35] })
    expect(proteinTarget(0, "build")).toBeNull()
    expect(proteinTarget(Number.NaN, "lose")).toBeNull()
    expect(bedtimes("07:00")).toEqual({ bed: "22:45", latest: "23:45", wind: "21:45", shower: "21:15" })
    expect(caffeineStops("00:30")).toEqual({ coffee: "15:30", latest: "20:30", strong: "11:30" })
    expect(caffeineStops("")).toBeNull()
    expect(warmUpSets(60)).toEqual([{ kg: 25, reps: 8 }, { kg: 35, reps: 5 }, { kg: 47.5, reps: 3 }])
    expect(warmUpSets(5)).toBeNull()
    for (const kg of [10, 39, 40, 99, 100, 250]) expect(warmUpSets(kg)!.every((s) => s.kg < kg), String(kg)).toBe(true)
  })
})
