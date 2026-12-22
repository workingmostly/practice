import { describe, expect, it } from "vitest"
import { pastedLink } from "./pasted-link"

describe("pastedLink", () => {
  it("takes links, with or without https", () => {
    expect(pastedLink(" https://youtu.be/abc?t=4 \n")).toBe("https://youtu.be/abc?t=4")
    expect(pastedLink("youtube.com/watch?v=abc")).toBe("https://youtube.com/watch?v=abc")
    expect(pastedLink("https://my-page.notion.site/Plan-1")).toBe("https://my-page.notion.site/Plan-1")
  })
  it("leaves anything else alone", () => {
    for (const t of ["", "youtube", "https://", "https://youtube", "youtube.", "look at youtube.com", "mailto:a@b.com", "me@example.com", "javascript:alert(1)", "ftp://a.com"]) expect(pastedLink(t)).toBeNull()
  })
})
