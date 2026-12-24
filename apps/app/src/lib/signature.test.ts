import { expect, it } from "vitest"
import { isSignature, MAX_POINTS, MAX_SIGNATURE, strokesToPath, type Point } from "./signature"

it("turns strokes into a smooth path, and a tap into a dot", () => {
  expect(strokesToPath([[[10, 10]]])).toBe("M10 10L10 10")
  expect(strokesToPath([[[0, 0], [10, 10], [20, 0]], [[5, 5], [6, 6]]])).toBe("M0 0Q10 10 15 5L20 0M5 5L6 6")
  expect(strokesToPath([])).toBe("")
})

it("accepts only what the pad makes, however long it can get", () => {
  const long = strokesToPath([Array.from({ length: MAX_POINTS }, (): Point => [599, 199])])
  expect(long.length).toBeLessThan(MAX_SIGNATURE)
  expect(isSignature(long)).toBe(true)
  for (const bad of ["", "10 10", 'M0 0"/><script>', "M0 0url(x)", "M" + "0".repeat(MAX_SIGNATURE)]) expect(isSignature(bad)).toBe(false)
})
