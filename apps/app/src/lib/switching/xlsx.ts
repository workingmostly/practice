/** Just enough of Excel's format to read a list: an .xlsx is a zip of XML files. Gives the first sheet that isn't empty. */
const MAX_BYTES = 50_000_000

export async function readXlsx(bytes: Uint8Array<ArrayBuffer>): Promise<string[][]> {
  const files = zipIndex(bytes)
  let left = MAX_BYTES
  const open = async (name: string) => {
    const f = files.get(name)
    if (!f) return ""
    const out = await unzip(bytes, f, left)
    left -= out.length
    return new TextDecoder().decode(out)
  }
  const strings = [...(await open("xl/sharedStrings.xml")).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textOf(m[1] ?? ""))
  // In the order they're shown, which isn't always the order they're stored.
  const links = new Map([...(await open("xl/_rels/workbook.xml.rels")).matchAll(/<Relationship\b[^>]*>/g)].map(([t]) => [attr(t, "Id"), attr(t, "Target")]))
  const sheets = [...(await open("xl/workbook.xml")).matchAll(/<sheet\b[^>]*>/g)].map(([t]) => links.get(attr(t, "r:id")) ?? "")
    .filter(Boolean).map((t) => (t.startsWith("/") ? t.slice(1) : `xl/${t}`))
  for (const sheet of sheets.length ? sheets : ["xl/worksheets/sheet1.xml"]) {
    const rows = readSheet(await open(sheet), strings)
    if (rows.length) return rows
  }
  return []
}

function readSheet(xml: string, strings: string[]): string[][] {
  const rows: string[][] = []
  for (const [, body] of xml.matchAll(/<row\b[^>]*?(?<!\/)>([\s\S]*?)<\/row>/g)) {
    const row: string[] = []
    for (const [, attrs, inner = ""] of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = column(attr(attrs, "r")) ?? row.length
      if (at > 500) continue
      const type = attr(attrs, "t"), v = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] ?? ""
      row[at] = (type === "s" ? strings[+v] ?? "" : type === "inlineStr" ? textOf(inner) : unescape(v)).trim()
    }
    const full = Array.from(row, (c) => c ?? "")
    if (full.some(Boolean)) rows.push(full)
  }
  return rows
}

const attr = (tag: string, name: string) => unescape(tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? "")
const textOf = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((m) => unescape(m[1])).join("")
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
const unescape = (s: string) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : NAMED[name] ?? all))
/** "C7" is the third column, so 2. */
const column = (ref: string) => { const l = ref.match(/^[A-Z]+/)?.[0]; return l ? [...l].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : null }

type Entry = { at: number; size: number; method: number }
/** Reads the list of files at the end of a zip. */
function zipIndex(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let end = b.length - 22
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error("Not a zip")
  const files = new Map<string, Entry>()
  let p = v.getUint32(end + 16, true)
  for (let i = v.getUint16(end + 10, true); i > 0 && v.getUint32(p, true) === 0x02014b50; i--) {
    const n = v.getUint16(p + 28, true)
    files.set(new TextDecoder().decode(b.subarray(p + 46, p + 46 + n)), { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) })
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
  }
  return files
}

async function unzip(b: Uint8Array<ArrayBuffer>, f: Entry, limit: number) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true)
  const data = b.subarray(start, start + f.size)
  if (f.method === 0) return data
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    // A tiny file can unpack into something enormous.
    if (size > limit) { await reader.cancel(); throw new Error("Too big") }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}
