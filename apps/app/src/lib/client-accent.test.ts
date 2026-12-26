import { describe, expect, it } from "vitest"
import { accentOnDark, clientAccent } from "@/lib/client-accent"
import { contrast } from "@/lib/profile-theme"

describe("a coach's colour on a client's dark page", () => {
  it("swaps black for the page's ink", () => expect(accentOnDark("#111111")).toBe("#ece9e3"))
  it("leaves a colour that already shows", () => expect(accentOnDark("#e07a3f")).toBe("#e07a3f"))
  it("lightens a dark colour until it shows", () => {
    const navy = accentOnDark("#1e2a5a")
    expect(navy).not.toBe("#ece9e3")
    expect(contrast(navy, "#1a1918")).toBeGreaterThanOrEqual(3)
  })
  it("keeps the words on buttons readable", () => {
    const s = clientAccent("#111111") as Record<string, string>
    expect(s["--on-accent-light"]).toBe("#ffffff")
    expect(contrast(s["--on-accent-dark"], s["--accent-dark"])).toBeGreaterThan(4.5)
  })
})
