import { describe, expect, it } from "vitest"
import { handleProblem, toHandle } from "./handle"

describe("toHandle", () => {
  it("makes a username-style handle with no hyphens", () => {
    expect(toHandle("Will Green")).toBe("willgreen")
    expect(toHandle("  Strength & Co.  ")).toBe("strengthandco")
    expect(toHandle("Zoë O'Brien-Smith")).toBe("zoeobriensmith")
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
