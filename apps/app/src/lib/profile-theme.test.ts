import { describe, expect, it } from "vitest"
import { contrast, DEFAULT_THEME, normaliseTheme, textOn, themeCss, themeStyle, PAGE_COLORS } from "./profile-theme"
import { registerFor, verifiedLabel } from "./qualifications"
import { profileAddresses } from "./profile"

describe("profile theme", () => {
  it("fills in missing or unknown values with the defaults", () => {
    expect(normaliseTheme(null)).toEqual(DEFAULT_THEME)
    expect(normaliseTheme({ accent: "#2F6B4F", background: "neon", font: "classic" })).toEqual({ ...DEFAULT_THEME, accent: "#2f6b4f", font: "classic" })
    expect(normaliseTheme({ accent: "red" }).accent).toBe(DEFAULT_THEME.accent)
  })

  it("picks readable text for an accent", () => {
    expect(textOn("#111111")).toBe("#ffffff")
    expect(textOn("#f5d90a")).toBe("#111111")
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21)
  })

  it("keeps buttons visible when the accent matches the background", () => {
    const night = themeStyle(DEFAULT_THEME, true)
    expect(night["--pp-accent"]).toBe("#f4f2ee")
    const pale = themeStyle({ ...DEFAULT_THEME, accent: "#fefefe" })
    expect(pale["--pp-accent"]).toBe("#111111")
    const green = themeStyle({ ...DEFAULT_THEME, accent: "#2f6b4f" })
    expect(green["--pp-accent"]).toBe("#2f6b4f")
    expect(green["--pp-on-accent"]).toBe("#ffffff")
  })
})

describe("light or dark", () => {
  it("follows the visitor's device unless the coach picks one", () => {
    expect(themeCss(DEFAULT_THEME)).toContain("@media (prefers-color-scheme:dark)")
    expect(themeCss(DEFAULT_THEME, true)).toContain(".dark .pp-theme")
    for (const appearance of ["light", "dark"] as const) expect(themeCss({ ...DEFAULT_THEME, appearance }, true)).toMatch(new RegExp(`^\\.pp-theme\\{[^}]*color-scheme:${appearance}\\}$`))
    expect(themeCss({ ...DEFAULT_THEME, appearance: "dark" })).toMatch(/@media print\{\.pp-theme\{[^}]*color-scheme:light\}\}$/)
  })

  it("keeps profiles that used the Night cover dark", () => {
    expect(normaliseTheme({ background: "night" })).toMatchObject({ appearance: "dark", background: "grid" })
  })

  it("deepens a light page colour on a dark page, and leaves a dark one", () => {
    const page = (c: string) => themeStyle({ ...DEFAULT_THEME, page_color: c }, true)["--pp-page"]
    expect(textOn(page("#dfe6dc"))).toBe("#ffffff")
    expect(page("#2b2a28")).toBe("#2b2a28")
    expect(new Set(PAGE_COLORS.map((c) => page(c.value))).size).toBe(PAGE_COLORS.length)
    expect(page("#ffffff")).toBe("#202020")
  })
})

describe("registers", () => {
  it("recognises known registers by host, subdomains included", () => {
    expect(registerFor("https://www.cimspa.co.uk/directory/someone")?.name).toBe("CIMSPA")
    expect(registerFor("https://practitioner-search.bant.org.uk/x")?.name).toBe("BANT")
    expect(registerFor("https://www.hcpc-uk.org/check-the-register/")?.name).toBe("HCPC")
  })

  it("doesn't recognise look-alikes or plain http", () => {
    expect(registerFor("https://cimspa.co.uk.evil.example/")).toBeNull()
    expect(registerFor("https://notcimspa.co.uk/")).toBeNull()
    expect(registerFor("http://www.cimspa.co.uk/")).toBeNull()
    expect(registerFor("not a url")).toBeNull()
  })

  it("says how a qualification was checked", () => {
    expect(verifiedLabel("certificate", null)).toBe("Certificate checked by Practice")
    expect(verifiedLabel("register", "https://www.hcpc-uk.org/x")).toBe("Checked by Practice on the HCPC register")
    expect(verifiedLabel("register", "https://example.com/x")).toBe("Checked by Practice on a public register")
  })
})

describe("profile addresses", () => {
  it("lists one address per domain, ourpractice.co first", () => {
    expect(profileAddresses("jess").map((a) => a.url)).toEqual(["https://ourpractice.co/jess", "https://practice.pt/jess", "https://practice.nu/jess"])
    expect(profileAddresses("jess")[0].live).toBe(true)
  })
})
