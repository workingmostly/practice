import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/server", () => ({ createServiceClient: vi.fn() }))
vi.mock("@/lib/env", () => ({ env: { supabaseUrl: "https://db.test", supabaseSecretKey: "x" } }))
const { deleteClientPhoto, findGravatar, gravatarUrl } = await import("./client-photos")
const { createServiceClient } = await import("@/lib/supabase/server")

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks() })

describe("finding a client's photo by email", () => {
  it("never sends the email itself, and ignores capitals and spaces", () => {
    expect(gravatarUrl(" Ella@Example.com ")).toBe(gravatarUrl("ella@example.com"))
    expect(gravatarUrl("ella@example.com")).not.toContain("ella")
  })
  it("gives back the photo, says when there isn't one, and refuses anything that isn't an image", async () => {
    vi.stubGlobal("fetch", async () => new Response("abc", { headers: { "content-type": "image/jpeg" } }))
    expect(await findGravatar("a@example.com")).toEqual({ photo: "data:image/jpeg;base64,YWJj" })
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }))
    expect(await findGravatar("a@example.com")).toEqual({ error: "none" })
    vi.stubGlobal("fetch", async () => new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } }))
    expect(await findGravatar("a@example.com")).toEqual({ error: "failed" })
  })
})

describe("deleting a photo", () => {
  it("only deletes this practice's client photos", async () => {
    const remove = vi.fn(async () => ({ error: null }))
    vi.mocked(createServiceClient).mockReturnValue({ storage: { from: () => ({ remove }) } } as never)
    const at = (path: string) => `https://db.test/storage/v1/object/public/public-images/${path}`
    for (const url of [null, "https://elsewhere.test/a.png", at("other/client-1.webp"), at("mine/logo-1.webp")]) await deleteClientPhoto("mine", url)
    expect(remove).not.toHaveBeenCalled()
    await deleteClientPhoto("mine", at("mine/client-1.webp"))
    expect(remove).toHaveBeenCalledWith(["mine/client-1.webp"])
  })
})
