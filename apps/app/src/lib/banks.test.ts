import { describe, expect, it } from "vitest"
import { bankDetailsLines, bankForIban, bankForSortCode, formatIban, formatSortCode, ibanValid } from "./banks"

describe("bankForSortCode", () => {
  it("knows fintechs by their whole sort code and big banks by their range", () => {
    expect(bankForSortCode("04-00-04")?.name).toBe("Monzo")
    expect(bankForSortCode("608371")?.name).toBe("Starling")
    expect(bankForSortCode("60 16 13")?.name).toBe("NatWest")
    expect(bankForSortCode("20-00-00")?.name).toBe("Barclays")
    expect(bankForSortCode("40-47-84")?.name).toBe("first direct")
    expect(bankForSortCode("40-11-60")?.name).toBe("HSBC")
  })
  it("waits for all six digits, and admits what it doesn't know", () => {
    expect(bankForSortCode("60-83")).toBeNull()
    expect(bankForSortCode("99-99-99")).toBeNull()
  })
})

describe("IBANs", () => {
  it("checks the check digits and length", () => {
    expect(ibanValid("GB33 BUKB 2020 1555 5555 55")).toBe(true)
    expect(ibanValid("GB33 BUKB 2020 1555 5555 56")).toBe(false)
    expect(ibanValid("DE89 3704 0044 0532 0130 00")).toBe(true)
    expect(ibanValid("DE89 3704 0044 0532 0130 0")).toBe(false)
  })
  it("finds the bank from its code, or a UK IBAN's sort code", () => {
    expect(bankForIban("IE29 AIBK 9311 5212 3456 78")?.name).toBe("AIB")
    expect(bankForIban("GB33BUKB20201555555555")?.name).toBe("Barclays")
    expect(bankForIban("NL91 ABNA 0417 1643 00")?.name).toBe("ABN AMRO")
  })
  it("formats for reading", () => {
    expect(formatIban("gb33bukb20201555555555")).toBe("GB33 BUKB 2020 1555 5555 55")
    expect(formatSortCode("040004")).toBe("04-00-04")
  })
})

it("writes the lines a client needs", () => {
  expect(bankDetailsLines({ kind: "uk", account_name: "Dan Rivers", sort_code: "040004", account_number: "12345678", bank_id: "monzo" }, "RIVERS-1A2B"))
    .toEqual(["Name: Dan Rivers", "Sort code: 04-00-04", "Account number: 12345678", "Reference: RIVERS-1A2B"])
})
