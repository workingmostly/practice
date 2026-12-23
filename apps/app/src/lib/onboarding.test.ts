import { describe, expect, it } from "vitest"
import { handleProblem, spareHandles } from "./handle"
import { readContact } from "./onboarding"

describe("how to reach a first client", () => {
  it("tells an email from a phone number, and can be left empty", () => {
    expect(readContact("")).toEqual({ fields: {} })
    expect(readContact(" ella@example.com ")).toEqual({ fields: { email: "ella@example.com", preferred_contact: "email" } })
    expect(readContact("+44 7700 900123")).toEqual({ fields: { phone: "+44 7700 900123", contact_handle: "+44 7700 900123", preferred_contact: "whatsapp" } })
  })
  it("refuses anything else", () => {
    for (const v of ["ella@", "Ella", "12345"]) expect(readContact(v)).toHaveProperty("error")
  })
})

describe("addresses to offer when one is taken", () => {
  it("are all allowed, even for a long name", () => {
    for (const h of ["jesscarter", "a".repeat(40), "jess-".padEnd(39, "x")]) for (const s of spareHandles(h)) expect(handleProblem(s)).toBeNull()
  })
})
