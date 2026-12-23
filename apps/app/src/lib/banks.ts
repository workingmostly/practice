/**
 * Bank details a coach gives clients who pay by bank transfer, and telling which bank they belong
 * to, so the coach can see they typed them right. UK accounts are a sort code and account number;
 * anywhere else, an IBAN.
 *
 * The bank comes from the sort code's range or the IBAN's bank code. It's a guide, not a check
 * against the bank: UK sort codes aren't published as an open list, so this covers the main banks
 * and leaves the rest as "not recognised". Ranges are checked most specific first.
 */

export type Bank = { id: string; name: string; domain: string; color: string }

const B = {
  barclays: { name: "Barclays", domain: "barclays.co.uk", color: "#00aeef" },
  boi: { name: "Bank of Ireland", domain: "bankofireland.com", color: "#0b2a5b" },
  aib: { name: "AIB", domain: "aib.ie", color: "#7f2b7b" },
  bos: { name: "Bank of Scotland", domain: "bankofscotland.co.uk", color: "#0f2d52" },
  chase: { name: "Chase", domain: "chase.co.uk", color: "#117aca" },
  coop: { name: "Co-operative Bank", domain: "co-operativebank.co.uk", color: "#00a1e4" },
  danske: { name: "Danske Bank", domain: "danskebank.co.uk", color: "#003755" },
  firstdirect: { name: "first direct", domain: "firstdirect.com", color: "#000000" },
  halifax: { name: "Halifax", domain: "halifax.co.uk", color: "#005eb8" },
  hsbc: { name: "HSBC", domain: "hsbc.co.uk", color: "#db0011" },
  lloyds: { name: "Lloyds", domain: "lloydsbank.com", color: "#006a4d" },
  metro: { name: "Metro Bank", domain: "metrobankonline.co.uk", color: "#e3001b" },
  monzo: { name: "Monzo", domain: "monzo.com", color: "#ff4f40" },
  nationwide: { name: "Nationwide", domain: "nationwide.co.uk", color: "#1d1d6b" },
  natwest: { name: "NatWest", domain: "natwest.com", color: "#42145f" },
  rbs: { name: "Royal Bank of Scotland", domain: "rbs.co.uk", color: "#0a2f64" },
  revolut: { name: "Revolut", domain: "revolut.com", color: "#191c1f" },
  santander: { name: "Santander", domain: "santander.co.uk", color: "#ec0000" },
  starling: { name: "Starling", domain: "starlingbank.com", color: "#6935d3" },
  tide: { name: "Tide", domain: "tide.co", color: "#0a3dff" },
  tsb: { name: "TSB", domain: "tsb.co.uk", color: "#004bb4" },
  ulster: { name: "Ulster Bank", domain: "ulsterbank.co.uk", color: "#1f3a70" },
  virgin: { name: "Virgin Money", domain: "virginmoney.com", color: "#cc0000" },
  wise: { name: "Wise", domain: "wise.com", color: "#163300" },
  // Outside the UK, by IBAN bank code.
  abn: { name: "ABN AMRO", domain: "abnamro.nl", color: "#009286" },
  bunq: { name: "bunq", domain: "bunq.com", color: "#2c2c2c" },
  ing: { name: "ING", domain: "ing.com", color: "#ff6200" },
  n26: { name: "N26", domain: "n26.com", color: "#36a18b" },
  ptsb: { name: "PTSB", domain: "ptsb.ie", color: "#5b2c86" },
  rabo: { name: "Rabobank", domain: "rabobank.nl", color: "#000099" },
} as const satisfies Record<string, Omit<Bank, "id">>

type BankId = keyof typeof B
const bank = (id: BankId): Bank => ({ id, ...B[id] })

// Sort code prefixes, longest first wins: "040004" is one sort code, "4047" a range, "40" a bank's block.
const SORT_CODES: [string, BankId][] = [
  ["040004", "monzo"], ["040075", "revolut"], ["042909", "revolut"], ["040605", "tide"],
  ["608371", "starling"], ["608407", "chase"], ["231470", "wise"], ["230580", "metro"],
  ["4047", "firstdirect"], ["089", "coop"],
  ["01", "natwest"], ["50", "natwest"], ["51", "natwest"], ["52", "natwest"], ["53", "natwest"], ["54", "natwest"],
  ["55", "natwest"], ["56", "natwest"], ["60", "natwest"], ["61", "natwest"], ["62", "natwest"], ["63", "natwest"],
  ["64", "natwest"], ["65", "natwest"], ["66", "natwest"],
  ["16", "rbs"], ["83", "rbs"], ["20", "barclays"], ["30", "lloyds"], ["77", "tsb"], ["87", "tsb"],
  ["40", "hsbc"], ["09", "santander"], ["72", "santander"], ["07", "nationwide"], ["11", "halifax"],
  ["12", "bos"], ["80", "bos"], ["05", "virgin"], ["82", "virgin"], ["95", "danske"], ["98", "ulster"],
  ["90", "boi"], ["93", "aib"],
]

/**
 * The bank a UK sort code belongs to, if it's one we know. Takes "04-00-04", "04 00 04" or "040004".
 * Only a whole sort code: "60-83-71" is Starling, but "60" alone would look like NatWest.
 */
export function bankForSortCode(sortCode: string): Bank | null {
  const s = sortCode.replace(/\D/g, "")
  if (s.length !== 6) return null
  let best: [string, BankId] | null = null
  for (const entry of SORT_CODES) if (s.startsWith(entry[0]) && (!best || entry[0].length > best[0].length)) best = entry
  return best ? bank(best[1]) : null
}

// IBAN bank codes outside the sort code, by country: the letters (or digits) right after the check digits.
const IBAN_CODES: Record<string, [string, BankId][]> = {
  GB: [["MONZ", "monzo"], ["SRLG", "starling"], ["REVO", "revolut"], ["TRWI", "wise"], ["CHAS", "chase"]],
  IE: [["AIBK", "aib"], ["BOFI", "boi"], ["IPBS", "ptsb"], ["ULSB", "ulster"], ["REVO", "revolut"]],
  NL: [["ABNA", "abn"], ["INGB", "ing"], ["RABO", "rabo"], ["BUNQ", "bunq"], ["REVO", "revolut"]],
  LT: [["32500", "revolut"]],
  BE: [["967", "wise"]],
  DE: [["10011001", "n26"], ["50010517", "ing"]],
}

// IBAN lengths, for the countries a coach is likely to bank in. Others still get the checksum test.
const IBAN_LENGTH: Record<string, number> = {
  GB: 22, IE: 22, NL: 18, DE: 22, FR: 27, ES: 24, IT: 27, PT: 25, BE: 16, LT: 20, LU: 20, AT: 20, CH: 21,
  DK: 18, SE: 24, NO: 15, FI: 18, PL: 28, MT: 31, CY: 28, GR: 27, EE: 20, LV: 21, GI: 23, JE: 22, GG: 22, IM: 22,
}

export const ibanCountry = (iban: string) => normaliseIban(iban).slice(0, 2)

export function normaliseIban(iban: string) {
  return iban.replace(/\s+/g, "").toUpperCase()
}

/** "GB33BUKB20201555555555" → "GB33 BUKB 2020 1555 5555 55". */
export function formatIban(iban: string) {
  return normaliseIban(iban).replace(/(.{4})(?=.)/g, "$1 ")
}

/** Whether an IBAN's length and check digits are right. Catches nearly every typo. */
export function ibanValid(input: string) {
  const iban = normaliseIban(input)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(iban)) return false
  const want = IBAN_LENGTH[iban.slice(0, 2)]
  if (want && iban.length !== want) return false
  // Move the first four characters to the end, letters to numbers (A=10…), then mod 97 should be 1.
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  let rem = 0
  for (const d of digits) rem = (rem * 10 + Number(d)) % 97
  return rem === 1
}

/** The bank an IBAN belongs to, if it's one we know. A UK IBAN carries its sort code, so that's used too. */
export function bankForIban(input: string): Bank | null {
  const iban = normaliseIban(input)
  const country = iban.slice(0, 2)
  const code = iban.slice(4)
  const hit = IBAN_CODES[country]?.find(([prefix]) => code.startsWith(prefix))
  if (hit) return bank(hit[1])
  if (country === "GB" && iban.length >= 14) return bankForSortCode(iban.slice(8, 14))
  return null
}

export const sortCodeValid = (s: string) => /^\d{6}$/.test(s.replace(/[\s-]/g, ""))
export const accountNumberValid = (s: string) => /^\d{8}$/.test(s.replace(/\s/g, ""))

/** "040004" → "04-00-04". */
export function formatSortCode(s: string) {
  const d = s.replace(/\D/g, "").slice(0, 6)
  return d.replace(/(\d{2})(?=\d)/g, "$1-")
}

export type BankDetails =
  | { kind: "uk"; account_name: string; sort_code: string; account_number: string; bank_id: string | null }
  | { kind: "iban"; account_name: string; iban: string; bic: string | null; bank_id: string | null }

export function bankById(id: string | null | undefined): Bank | null {
  return id && id in B ? bank(id as BankId) : null
}

/** The bank a card's issuer name means, if it's one we know: "MONZO BANK LTD" is Monzo. */
export function bankForIssuer(issuer: string | null | undefined): Bank | null {
  const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `
  const name = words(issuer ?? "")
  // The longest name that fits: "Bank of Scotland" is inside "Royal Bank of Scotland".
  const hit = (Object.keys(B) as BankId[]).filter((id) => name.includes(words(B[id].name))).sort((a, b) => B[b].name.length - B[a].name.length)[0]
  return hit ? bank(hit) : null
}

/** A favicon-sized logo for the bank, from its own website. */
export function bankLogoUrl(b: Bank) {
  return `https://www.google.com/s2/favicons?domain=${b.domain}&sz=64`
}

/** The lines a client needs to pay, as they'd appear in a message. */
export function bankDetailsLines(d: BankDetails, reference?: string) {
  const lines = [`Name: ${d.account_name}`]
  if (d.kind === "uk") lines.push(`Sort code: ${formatSortCode(d.sort_code)}`, `Account number: ${d.account_number}`)
  else {
    lines.push(`IBAN: ${formatIban(d.iban)}`)
    if (d.bic) lines.push(`BIC: ${d.bic}`)
  }
  if (reference) lines.push(`Reference: ${reference}`)
  return lines
}
