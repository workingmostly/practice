import { describe, expect, it } from "vitest"
import { handleProblem, toHandle } from "./handle"

describe("toHandle", () => {
  it("makes a tidy handle from a business name", () => {
    expect(toHandle("Jess Carter Coaching")).toBe("jess-carter-coaching")
    expect(toHandle("  Strength & Co.  ")).toBe("strength-and-co")
    expect(toHandle("Zoë's PT")).toBe("zoe-s-pt")
  })
})

describe("handleProblem", () => {
  it("accepts good handles and explains bad ones", () => {
    expect(handleProblem("jess")).toBeNull()
    expect(handleProblem("jc")).toMatch(/3 characters/)
    expect(handleProblem("-jess")).toMatch(/hyphens/)
    expect(handleProblem("Jess")).toMatch(/Lowercase/)
  })
})
