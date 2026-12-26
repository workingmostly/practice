import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Plan } from "@/lib/plan"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/dal", () => ({ getScope: vi.fn(), getUser: vi.fn(), hasAccess: vi.fn() }))
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }))
const state = vi.hoisted(() => ({ plan: null as unknown as Plan }))
vi.mock("@/lib/data/plan", () => ({ getPlan: async () => state.plan }))

import { sendPlan } from "@/lib/phone"
import { agreedSeats } from "@/lib/phone-seats"
import { roomLimits } from "@/lib/plan"

const free: Plan = { active: 2, free: 2, reserved: 0, live: false, unlimited: false, pastDue: false, over: false, ended: false, endsOn: null, renewsOn: null, credit: 0, card: null, owner: true }
beforeEach(() => { state.plan = free })

describe("seats bought in the iPhone app", () => {
  it("are what they asked for in all, at the price they saw", async () => {
    expect((await agreedSeats({ room: 3, cost: 200 })).reserved).toBe(1)
    state.plan = { ...free, live: true, active: 4, reserved: 2 }
    expect((await agreedSeats({ room: 7, cost: 1000 })).reserved).toBe(5)
    // Down to the clients they have: nothing's held empty, so the price follows them.
    expect((await agreedSeats({ room: 4, cost: 400 })).reserved).toBe(0)
  })

  it("aren't bought at a price that has changed", async () => {
    state.plan = { ...free, active: 5, over: true }
    await expect(agreedSeats({ room: 3, cost: 200 })).rejects.toMatchObject({ status: 409 })
    await expect(agreedSeats({ room: 5, cost: 200 })).rejects.toMatchObject({ status: 409 })
    expect((await agreedSeats({ room: 5, cost: 600 })).reserved).toBe(0)
  })

  it("can't be fewer than they need, more than there are, or nonsense", async () => {
    expect(roomLimits(free)).toEqual({ least: 3, most: 52 })
    await expect(agreedSeats({ room: 2, cost: 0 })).rejects.toMatchObject({ status: 409 })
    await expect(agreedSeats({ room: 53, cost: 10_000 })).rejects.toMatchObject({ status: 409 })
    for (const room of ["3", 3.5, null, undefined]) await expect(agreedSeats({ room, cost: 200 })).rejects.toMatchObject({ status: 400 })
  })

  it("are the owner's to change, and not on a plan that's ending", async () => {
    state.plan = { ...free, owner: false }
    await expect(agreedSeats({ room: 3, cost: 200 })).rejects.toMatchObject({ status: 403 })
    state.plan = { ...free, live: true, reserved: 1, endsOn: "2027-01-03" }
    await expect(agreedSeats({ room: 4, cost: 400 })).rejects.toMatchObject({ status: 409 })
  })
})

it("plan links go in a message when the client can be sent one", () => {
  const tom = { name: "Tom Reid", preferred_contact: "whatsapp", contact_handle: "+447700900123", email: null, phone: null }
  const send = sendPlan(tom, "training", "https://x.test/w/1")
  expect(send).toMatchObject({ method: "whatsapp", label: "WhatsApp" })
  expect(decodeURIComponent(send!.href)).toContain("Hi Tom, here's your training plan")
  expect(sendPlan({ ...tom, preferred_contact: "instagram", contact_handle: "tom" }, "nutrition", "https://x.test/n/1")).toBeNull()
})
