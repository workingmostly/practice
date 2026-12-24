import { MAX_GOAL_LENGTH, MAX_GOALS } from "@/lib/clients"

/** Reads a list of clients out of whatever a coach has: another app's export, a spreadsheet, or names pasted from a page. */

export type FoundStatus = "active" | "paused" | "lead" | "archived"
export type FoundClient = {
  name: string; email: string | null; phone: string | null; goals: string[]; status: FoundStatus
  started_on: string | null; notes: string | null
}
export type Found = { clients: FoundClient[]; /** Rows left out: no name, or the same person twice. */ skipped: number; error?: string }

export const MAX_IMPORT = 2000

/** Header names, letters and digits only, for each thing we keep. In order of preference. */
const COLUMNS = {
  name: ["name", "fullname", "client", "clientname", "clientfullname", "customer", "customername", "member", "membername", "athlete", "athletename", "contactname", "displayname"],
  first: ["firstname", "first", "forename", "givenname", "clientfirstname"],
  last: ["lastname", "last", "surname", "familyname", "clientlastname"],
  email: ["email", "emailaddress", "clientemail", "emailid", "contactemail", "email1value", "email1address", "primaryemail", "mail"],
  phone: ["phone", "phonenumber", "mobile", "mobilephone", "mobilenumber", "cell", "cellphone", "telephone", "telephonenumber", "tel", "whatsapp", "whatsappnumber", "contactnumber", "clientphone", "phone1value", "primaryphone"],
  goals: ["goals", "goal", "maingoal", "primarygoal", "fitnessgoal", "traininggoal"],
  status: ["status", "clientstatus", "clientstate", "state", "membershipstatus"],
  started: ["startdate", "started", "startedon", "datejoined", "joined", "joindate", "clientsince", "dateadded", "signupdate"],
  notes: ["notes", "note", "comments", "comment"],
} as const
type Column = keyof typeof COLUMNS

/** Worth keeping, but with no box of their own, so they go into the client's notes. */
const EXTRAS: Record<string, string> = {
  birthday: "Birthday", dateofbirth: "Birthday", dob: "Birthday", gender: "Gender", sex: "Sex", location: "Location", address: "Address",
  height: "Height", heightcm: "Height (cm)", heightin: "Height (in)", weight: "Weight", weightkg: "Weight (kg)", weightlb: "Weight (lb)", weightlbs: "Weight (lb)",
  unitpreference: "Units", tags: "Tags", labels: "Labels", groups: "Groups", emergencycontact: "Emergency contact", injuries: "Injuries", referredby: "Referred by",
}

const key = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "")
const EMAIL = /[^\s<>(),;:"'|]+@[^\s<>(),;:"'|]+\.[a-z]{2,}/i
const isPhone = (s: string) => /^\+?[\d\s().-]+$/.test(s) && s.replace(/\D/g, "").length >= 7 && s.replace(/\D/g, "").length <= 15 && !/^\d{4}-\d{2}-\d{2}/.test(s)

const STATUS_WORDS: Record<string, FoundStatus> = {
  active: "active", current: "active", paused: "paused", onhold: "paused", frozen: "paused", onbreak: "paused",
  lead: "lead", prospect: "lead", enquiry: "lead", inquiry: "lead", trial: "lead",
  archived: "archived", inactive: "archived", deactivated: "archived", former: "archived", cancelled: "archived", canceled: "archived", ended: "archived", past: "archived",
}

/** Splits text into rows and cells, minding quotes. */
export function readRows(text: string, separator?: string): string[][] {
  text = text.replace(/^\uFEFF/, "") // spreadsheet exports often start with a byte-order mark
  // Excel in much of Europe writes semicolons, and cells copied from a sheet are split by tabs.
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) ?? ""
  const sep = separator ?? ["\t", ";", ","].map((s) => ({ s, n: firstLine.split(s).length })).sort((a, b) => b.n - a.n)[0].s
  const rows: string[][] = []
  let row: string[] = [], cell = "", quoted = false
  const endRow = () => { row.push(cell.trim()); cell = ""; if (row.some(Boolean)) rows.push(row); row = [] }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && !cell.trim()) quoted = true
    else if (c === sep) { row.push(cell.trim()); cell = "" }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; endRow() }
    else cell += c
  }
  endRow()
  return rows
}

const pad = (n: number) => String(n).padStart(2, "0")
/** A date as YYYY-MM-DD, or null if it isn't clearly one. 3/4/2026 is read the British way, as 3 April. */
export function readDate(v: string): string | null {
  const make = (y: number, m: number, d: number) => {
    const at = new Date(Date.UTC(y, m - 1, d))
    return y > 1900 && y < 2200 && at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null
  }
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return make(+iso[1], +iso[2], +iso[3])
  const slashed = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b/)
  if (slashed) {
    const [a, b] = [+slashed[1], +slashed[2]], y = +slashed[3] < 100 ? 2000 + +slashed[3] : +slashed[3]
    return b > 12 ? make(y, a, b) : make(y, b, a)
  }
  // Excel counts days from the end of 1899.
  if (/^\d{5}(\.\d+)?$/.test(v)) { const at = new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 86_400_000); return make(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate()) }
  if (/[a-z]{3}/i.test(v) && /\d{4}/.test(v)) { const at = new Date(v); return Number.isNaN(at.getTime()) ? null : make(at.getFullYear(), at.getMonth() + 1, at.getDate()) }
  return null
}

/** Which column holds what, if this row is a header. */
function readHeader(row: string[]) {
  const keys = row.map(key)
  const at = {} as Record<Column, number>
  for (const [k, names] of Object.entries(COLUMNS) as [Column, readonly string[]][]) at[k] = names.map((n) => keys.indexOf(n)).find((i) => i >= 0) ?? -1
  if (at.name < 0 && at.first < 0) return null
  return { at, extras: keys.flatMap((k, i) => (EXTRAS[k] ? [{ label: EXTRAS[k], i }] : [])) }
}

const blank: Omit<FoundClient, "name"> = { email: null, phone: null, goals: [], status: "active", started_on: null, notes: null }

/** Everyone once, by email, or by name where there isn't one. */
function finish(all: (FoundClient | null)[]): Found {
  const seen = new Set<string>()
  const clients: FoundClient[] = []
  for (const c of all.slice(0, MAX_IMPORT)) {
    if (!c) continue
    const id = sameAs(c)
    if (seen.has(id)) continue
    seen.add(id)
    clients.push(c)
  }
  return clients.length ? { clients, skipped: all.length - clients.length } : { clients, skipped: all.length, error: "We couldn’t find any names in that." }
}
/** What makes two entries the same person. */
export const sameAs = (c: { name: string; email: string | null }) => c.email?.toLowerCase() || `name:${c.name.toLowerCase().replace(/\s+/g, " ").trim()}`

export function readTable(rows: string[][]): Found {
  // Some exports have a title or two above the header.
  const top = rows.slice(0, 6).findIndex((r) => readHeader(r))
  if (top < 0) return readLoose(rows)
  const { at, extras } = readHeader(rows[top])!
  const body = rows.slice(top + 1)
  // A lone "Name" copied off the top of a page says nothing about the lines under it.
  if (rows[top].filter(Boolean).length === 1 && body.length) return readLoose(body)
  if (!body.length) return { clients: [], skipped: 0, error: "There’s a header row, but no clients under it." }
  return finish(body.map((r) => {
    const get = (c: Column) => (at[c] >= 0 ? (r[at[c]] ?? "").trim() : "")
    const name = (get("name") || [get("first"), get("last")].filter(Boolean).join(" ")).replace(/\s+/g, " ")
    if (!name) return null
    const more = extras.flatMap(({ label, i }) => (r[i]?.trim() ? [`${label}: ${r[i].trim()}`] : []))
    return {
      name: name.slice(0, 120),
      email: get("email").match(EMAIL)?.[0] ?? null,
      // Spreadsheets like to turn phone numbers into sums.
      phone: get("phone").replace(/^[='"]+|["']+$/g, "").slice(0, 40) || null,
      goals: [...new Set(get("goals").split(/[;,|\n]/).map((g) => g.trim().slice(0, MAX_GOAL_LENGTH)).filter(Boolean))].slice(0, MAX_GOALS),
      status: STATUS_WORDS[key(get("status"))] ?? "active",
      started_on: readDate(get("started")),
      notes: [get("notes"), more.join("\n")].filter(Boolean).join("\n\n").slice(0, 20000) || null,
    }
  }))
}

/** No header: work out what each bit is by looking at it. Copied pages often put the email on the line under the name. */
function readLoose(rows: string[][]): Found {
  const people: FoundClient[] = []
  let skipped = 0
  for (const row of rows) {
    let email: string | null = null, phone: string | null = null, status: FoundStatus | null = null
    const words: string[] = []
    for (const cell of row) {
      let rest = cell
      const mail = rest.match(EMAIL)?.[0]
      if (mail) { email ??= mail; rest = rest.replace(mail, " ") }
      const tel = rest.match(/\+?\d[\d\s().-]{5,}\d/)?.[0]
      if (tel && isPhone(tel.trim())) { phone ??= tel.trim(); rest = rest.replace(tel, " ") }
      rest = rest.replace(/[<>()|"]+/g, " ").replace(/^[\s\-–•*,:]+|[\s\-–,:]+$/g, "").replace(/\s+/g, " ").trim()
      if (STATUS_WORDS[key(rest)]) status ??= STATUS_WORDS[key(rest)]
      else if (/\p{L}/u.test(rest)) words.push(rest)
    }
    // "Ella, Brooks" is one name; otherwise the first bit is the name.
    const name = words.length === 2 && row.length === 2 && words.every((w) => !w.includes(" ")) ? words.join(" ") : words[0]
    const last = people.at(-1)
    if (name) people.push({ ...blank, name: name.slice(0, 120), email, phone, status: status ?? "active" })
    else if (last && (email || phone || status) && !(email && last.email)) { last.email ??= email; last.phone ??= phone; if (status) last.status = status }
    else skipped++
  }
  const res = finish(people)
  return { ...res, skipped: res.skipped + skipped }
}

export const readText = (text: string): Found => {
  if (text.slice(0, 2000).includes("\u0000")) return { clients: [], skipped: 0, error: "We can’t read that kind of file. Save it as a CSV or Excel file and try again." }
  return readTable(readRows(text))
}

/** A CSV, text or Excel file. */
export async function readFile(file: File): Promise<Found> {
  if (file.size > 10_000_000) return { clients: [], skipped: 0, error: "That file is too big. It should be a list of clients, under 10 MB." }
  if (/\.(numbers|xls|ods|pdf|docx?|vcf)$/i.test(file.name)) return { clients: [], skipped: 0, error: "We can’t read that kind of file. Save it as a CSV or Excel (.xlsx) file and try again." }
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    if (/\.zip$/i.test(file.name)) return { clients: [], skipped: 0, error: "That’s a zip file. Open it first, then add the CSV that’s inside." }
    const { readXlsx } = await import("./xlsx")
    const rows = await readXlsx(bytes).catch(() => null)
    return rows?.length ? readTable(rows) : { clients: [], skipped: 0, error: "We couldn’t read that spreadsheet. Save it as a CSV and try again." }
  }
  // Older versions of Excel save CSVs in Windows' own alphabet, which would garble é and ñ.
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe
  let text: string
  try { text = new TextDecoder(wide ? "utf-16le" : "utf-8", { fatal: true }).decode(bytes) }
  catch { text = new TextDecoder("windows-1252").decode(bytes) }
  return readText(text)
}
