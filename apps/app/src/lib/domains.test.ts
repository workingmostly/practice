import { describe, expect, it } from "vitest"
import { bankForIssuer } from "./banks"
import { dnsRecords, ownDomain, parseDomain } from "./domains"

describe("parseDomain", () => {
  it("takes a domain however it's pasted", () => {
    for (const s of ["jesscarter.com", " https://www.JessCarter.com/about?x=1 ", "jesscarter.com.", "http://jesscarter.com:80"]) expect(parseDomain(s)).toEqual({ domain: "jesscarter.com" })
    expect(parseDomain("coach.jess.co.uk")).toEqual({ domain: "coach.jess.co.uk" })
    expect(parseDomain("münchen.de")).toEqual({ domain: "xn--mnchen-3ya.de" })
  })
  it("refuses what can't be one", () => {
    for (const s of ["", "jess", "jess@carter.com", "192.168.0.1", "jess carter.com", "my.local", "a_b.com", "ourpractice.co", "app.ourpractice.co", "x.vercel.app"]) expect(parseDomain(s), s).toHaveProperty("error")
  })
})

describe("ownDomain", () => {
  it("leaves Practice's own addresses and local computers to the app", () => {
    for (const h of [null, "localhost:3000", "127.0.0.1:3000", "192.168.0.9:3100", "[::1]:3000", "macbook.local:3000", "app.ourpractice.co", "www.ourpractice.co", "practice-git-x.vercel.app", "staging.host.dev"]) expect(ownDomain(h, "https://staging.host.dev"), String(h)).toBeNull()
  })
  it("knows a coach's", () => {
    expect(ownDomain("WWW.jesscarter.com:443")).toBe("jesscarter.com")
    expect(ownDomain("notourpractice.co")).toBe("notourpractice.co")
  })
})

it("lists the records to add, named as DNS providers ask", () => {
  const o = { apex: "jess.co.uk", ip: "216.198.79.1", cname: "abc.vercel-dns-017.com." }
  expect(dnsRecords({ ...o, domain: "jess.co.uk", txt: [{ name: "_vercel.jess.co.uk", value: "v" }] })).toEqual([
    { type: "A", name: "@", value: "216.198.79.1" }, { type: "CNAME", name: "www", value: "abc.vercel-dns-017.com" }, { type: "TXT", name: "_vercel", value: "v" },
  ])
  expect(dnsRecords({ ...o, domain: "coach.jess.co.uk" })).toEqual([{ type: "CNAME", name: "coach", value: "abc.vercel-dns-017.com" }])
})

it("knows a bank from a card's issuer name", () => {
  expect(bankForIssuer("MONZO BANK LTD")?.id).toBe("monzo")
  expect(bankForIssuer("The Royal Bank of Scotland plc")?.id).toBe("rbs")
  expect(bankForIssuer("BOWING CREDIT UNION")).toBeNull()
  expect(bankForIssuer(null)).toBeNull()
})
