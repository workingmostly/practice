import { describe, expect, it, vi } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: vi.fn() }))
vi.mock("@/lib/data/plan", () => ({ getPlan: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn(), createServiceClient: vi.fn() }))

/** A workout_logs table that keeps what it's given and, like Postgres, won't take the same id twice. */
const rows = vi.hoisted(() => [] as Record<string, unknown>[])
vi.mock("next/server", async (real) => ({ ...(await real<object>()), after: vi.fn() }))
vi.mock("@/lib/dal", () => ({
  getUser: vi.fn(async () => ({})), hasAccess: vi.fn(),
  getScope: async () => ({
    wsId: "w", workspace: { name: "W" },
    supabase: {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          if (row.id && rows.some((r) => r.id === row.id)) return { error: { code: "23505" } }
          rows.push(row)
          return { error: null }
        },
        select: () => {
          const by: Record<string, unknown> = {}
          const q = { eq: (k: string, v: unknown) => { by[k] = v; return q }, maybeSingle: async () => ({ data: rows.find((r) => r.id === by.id && r.workspace_id === by.workspace_id) ?? null }) }
          return q
        },
      }),
    },
  }),
}))

import { logWorkout } from "@/app/(app)/training/actions"
import { sendFeedback } from "@/components/shell/actions"
import { mergeNotes, newId } from "@/lib/phone"

const log = (over = {}) => ({ dayPosition: 0, dayName: "Push", startedAt: "2026-12-20T10:00:00Z", entries: [], ...over })
const ID = "6f1c2f0e-8a53-4a5e-9d5b-0a4c5f6d7e8f"

describe("changes made with no signal", () => {
  it("save a workout once, however many times it's sent, and when it was finished", async () => {
    const sent = log({ id: ID, finishedAt: "2026-12-20T11:05:00Z" })
    expect(await logWorkout("p", sent, "c")).toEqual({})
    expect(await logWorkout("p", sent, "c")).toEqual({})
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ id: ID, started_at: "2026-12-20T10:00:00.000Z", finished_at: "2026-12-20T11:05:00.000Z" })
  })

  it("send feedback once, however many times it's sent", async () => {
    const before = rows.length, id = "0e1c2f0e-8a53-4a5e-9d5b-0a4c5f6d7e8f"
    expect(await sendFeedback("support", " It won't load ", "iPhone app 1.0", id)).toEqual({})
    expect(await sendFeedback("support", " It won't load ", "iPhone app 1.0", id)).toEqual({})
    expect(rows.slice(before)).toEqual([{ id, workspace_id: "w", kind: "support", message: "It won't load", page: "iPhone app 1.0" }])
    rows.length = before
  })

  it("don't pass off someone else's workout as saved", async () => {
    rows[0].workspace_id = "other"
    expect(await logWorkout("p", log({ id: ID }), "c")).toHaveProperty("error")
  })

  it("don't trust a phone's clock", async () => {
    rows.length = 0
    await logWorkout("p", log({ startedAt: "2099-01-01T00:00:00Z", finishedAt: "2099-01-01T01:00:00Z" }), "c")
    await logWorkout("p", log({ finishedAt: "2020-01-01T00:00:00Z" }), "c")
    for (const r of rows) expect(+new Date(r.finished_at as string)).toBeGreaterThanOrEqual(+new Date(r.started_at as string))
    expect(+new Date(rows[0].finished_at as string)).toBeLessThanOrEqual(Date.now())
  })

  it("keep notes that were changed on the web in the meantime", () => {
    expect(mergeNotes("a", "a", "a b")).toBe("a b")
    expect(mergeNotes(null, "", "new")).toBe("new")
    expect(mergeNotes("from the web", "a", "a, from the gym")).toBe("from the web\n\na, from the gym")
    // Sent twice, or carried on after an answer that never arrived.
    expect(mergeNotes("a b", "a", "a b")).toBe("a b")
    expect(mergeNotes("a b", "a", "a b c")).toBe("a b c")
    expect(mergeNotes("anything", undefined, "b")).toBe("b")
    expect(mergeNotes("a", "a", "")).toBe("")
  })

  it("only take real ids", () => expect([newId(ID.toUpperCase()), newId("1"), newId(null)]).toEqual([ID, undefined, undefined]))
})
