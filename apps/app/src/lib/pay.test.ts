import { expect, it } from "vitest"
import { formatAmount, payDomains, payLink, payMessage, wayLabel } from "./pay"

it("shares payment pages from the website's address, not the app's", () => {
  expect(payLink("https://app.ourpractice.co", "abc")).toBe("https://ourpractice.co/pay/abc")
  expect(payLink("http://localhost:3000", "abc")).toBe("http://localhost:3000/pay/abc")
})

it("registers every address the page can open at for Apple Pay, and none locally", () => {
  expect(payDomains("https://app.ourpractice.co")).toEqual(["ourpractice.co", "www.ourpractice.co", "app.ourpractice.co"])
  expect(payDomains("http://localhost:3000")).toEqual([])
})

it("writes amounts with pence, and the message", () => {
  expect(formatAmount(45000, "GBP")).toBe("£450.00")
  expect(payMessage("Becky", "10 PT sessions", "L")).toBe("Hi Becky, here's the link to pay for 10 PT sessions: L")
  expect(payMessage(null, "10 PT sessions", "L")).toBe("Hi, here's the link to pay for 10 PT sessions: L")
  expect([wayLabel(["card", "bank"]), wayLabel(["card"]), wayLabel(["bank"]), wayLabel([])]).toEqual(["Card or bank transfer", "Card", "Bank transfer", null])
})
