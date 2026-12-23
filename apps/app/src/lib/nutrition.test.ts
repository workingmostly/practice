import { describe, expect, it } from "vitest"
import { byDay, caloriesFrom, localDay, shiftDay, total } from "./nutrition"

const food = (calories: number, protein_g: number | null = null) => ({ calories, protein_g, carbs_g: null, fat_g: null })

describe("nutrition", () => {
  it("adds food up, treating missing macros as none", () => {
    expect(total([food(200, 10.1), food(150, 0.2), food(50)])).toEqual({ calories: 400, protein_g: 10.3, carbs_g: 0, fat_g: 0 })
    expect(total([])).toMatchObject({ calories: 0 })
  })
  it("works calories out from macros", () => {
    expect(caloriesFrom({ protein_g: 30, carbs_g: 40, fat_g: 10 })).toBe(370)
    expect(caloriesFrom({ protein_g: null, carbs_g: null, fat_g: 5 })).toBe(45)
  })
  it("moves between days across months and clock changes", () => {
    expect(shiftDay("2027-03-01", -1)).toBe("2027-02-28")
    expect(shiftDay("2027-03-28", 1)).toBe("2027-03-29")
    expect(localDay(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05")
  })
  it("groups by day, newest first", () => {
    const days = byDay([{ day: "2026-12-22", ...food(300) }, { day: "2026-12-23", ...food(100) }, { day: "2026-12-22", ...food(50) }])
    expect(days.map((d) => [d.day, d.total.calories])).toEqual([["2026-12-23", 100], ["2026-12-22", 350]])
  })
})
