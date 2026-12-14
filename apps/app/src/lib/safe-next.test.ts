import { describe, expect, it } from "vitest"
import { safeNext } from "./safe-next"

describe("safeNext", () => {
  it("keeps paths on this site", () => {
    expect(safeNext("/clients?client=1")).toBe("/clients?client=1")
  })
  it("refuses other sites and odd input", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "clients", "", null, undefined]) {
      expect(safeNext(bad)).toBe("/home")
    }
  })
})
