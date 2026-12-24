import { deflateRawSync } from "node:zlib"
import { describe, expect, it } from "vitest"
import { readDate, readFile, readText } from "./read-clients"

const only = (text: string) => { const r = readText(text); expect(r.error).toBeUndefined(); return r.clients }

describe("exports from other apps", () => {
  it("TrueCoach", () => {
    const [a, b] = only(
      "First Name,Last Name,Email,Compliance Score,Total Workouts Completed,Birthday,Location,Timezone,Phone Number,Client Type,Client State,Height,Weight,Unit Preference,Gender\n" +
      'Ella,Brooks,ella@example.com,92,40,1994-02-01,"Leeds, UK",London,07700 900123,remote,active,170,65,metric,F\nTom,Reid,tom@example.com,10,2,,,,,remote,archived,,,,\n')
    expect(a).toMatchObject({ name: "Ella Brooks", email: "ella@example.com", phone: "07700 900123", status: "active" })
    expect(a.notes).toContain("Birthday: 1994-02-01")
    expect(a.notes).toContain("Location: Leeds, UK")
    expect(b).toMatchObject({ name: "Tom Reid", status: "archived", phone: null, notes: null })
  })
  it("Trainerize, where the trainer's name isn't the client's", () => {
    expect(only("First Name,Last Name,Email,Phone,Trainer Name\nElla,Brooks,ella@example.com,+447700900123,Jess Carter")[0]).toMatchObject({ name: "Ella Brooks", phone: "+447700900123" })
  })
  it("CoachRx, keeping the client's email and not the coach's, and never card details", () => {
    const [c] = only("Client ID,Client Name,Client Email,Coach,Coach Email,Status,Start Date,Phone Number,Tags,Card Last 4\n9,Ella Brooks,ella@example.com,Jess,jess@example.com,Inactive,2025-03-04,,online; strength,4242")
    expect(c).toMatchObject({ name: "Ella Brooks", email: "ella@example.com", status: "archived", started_on: "2025-03-04", notes: "Tags: online; strength" })
  })
  it("Google Contacts", () => {
    expect(only("First Name,Middle Name,Last Name,Labels,E-mail 1 - Label,E-mail 1 - Value,Phone 1 - Label,Phone 1 - Value\nElla,,Brooks,,* Work,ella@example.com,Mobile,+44 7700 900123")[0]).toMatchObject({ name: "Ella Brooks", email: "ella@example.com", phone: "+44 7700 900123" })
  })
  it("a coach's own sheet: semicolons, a title above, quotes and goals", () => {
    const [c] = only('My clients;;\nName;E-mail;Goals;Notes\n"Brooks; Ella";ella@example.com;Lose fat, Run a race;"Says ""hi"""\n')
    expect(c).toMatchObject({ name: "Brooks; Ella", goals: ["Lose fat", "Run a race"], notes: 'Says "hi"' })
  })
})

describe("a pasted list", () => {
  it("one name to a line", () => { expect(only("Ella Brooks\nTom Reid\n\n").map((c) => c.name)).toEqual(["Ella Brooks", "Tom Reid"]) })
  it("names with emails and numbers, however they're written", () => {
    expect(only("Ella Brooks ella@example.com\nTom Reid <tom@example.com>\nAmy Fox, amy@example.com, 07700 900123\n- Sam O’Neil – +44 7700 900456").map(({ name, email, phone }) => [name, email, phone])).toEqual([
      ["Ella Brooks", "ella@example.com", null], ["Tom Reid", "tom@example.com", null], ["Amy Fox", "amy@example.com", "07700 900123"], ["Sam O’Neil", null, "+44 7700 900456"],
    ])
  })
  it("copied from a page, with the email and status on their own lines", () => {
    expect(only("Ella Brooks\nella@example.com\nActive\nTom Reid\ntom@example.com\nPaused").map(({ name, email, status }) => [name, email, status])).toEqual([["Ella Brooks", "ella@example.com", "active"], ["Tom Reid", "tom@example.com", "paused"]])
  })
  it("cells copied from a spreadsheet", () => { expect(only("Name\tEmail\nElla Brooks\tella@example.com")[0].email).toBe("ella@example.com") })
})

describe("tidying", () => {
  it("leaves out rows with no name, and the same person twice", () => {
    const r = readText("Name,Email\nElla,ella@example.com\nElla B,ELLA@example.com\n,nobody@example.com\nTom,\ntom,")
    expect(r.clients.map((c) => c.name)).toEqual(["Ella", "Tom"])
    expect(r.skipped).toBe(3)
  })
  it("says so when there's nothing to use", () => {
    expect(readText("").error).toBeTruthy()
    expect(readText("Name,Email\n").error).toBeTruthy()
    expect(readText("PK\u0003\u0004\u0000\u0000").error).toBeTruthy()
  })
  it("reads dates the British way unless they can't be", () => {
    expect(["2026-03-04", "2026-03-04T10:00:00Z", "4/3/2026", "03/14/2026", "14.03.26", "46085"].map(readDate)).toEqual(["2026-03-04", "2026-03-04", "2026-03-04", "2026-03-14", "2026-03-14", "2026-03-04"])
    expect(["soon", "31/02/2026", ""].map(readDate)).toEqual([null, null, null])
  })
})

/** A small real zip, packed the way Excel does. */
function zip(files: Record<string, string>) {
  const parts: Buffer[] = [], index: Buffer[] = []
  let at = 0
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), data = deflateRawSync(Buffer.from(text))
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt16LE(n.length, 26)
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(8, 10); entry.writeUInt32LE(data.length, 20); entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42)
    parts.push(local, n, data); index.push(entry, n); at += 30 + n.length + data.length
  }
  const dir = Buffer.concat(index), end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16)
  return new Uint8Array(Buffer.concat([...parts, dir, end]))
}

describe("files", () => {
  it("an Excel file, on whichever sheet comes first, with gaps and dates", async () => {
    const file = new File([zip({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Empty" r:id="rId2"/><sheet name="Clients" r:id="rId1"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Target="/xl/worksheets/sheet2.xml" Id="rId2"/></Relationships>',
      "xl/sharedStrings.xml": "<sst><si><t>Name</t></si><si><t>Email</t></si><si><t>Start date</t></si><si><r><t>Ella </t></r><r><t>Brooks &amp; co</t></r></si></sst>",
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"/><c r="C2" s="1"><v>46085</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml": "<worksheet><sheetData/></worksheet>",
    })], "clients.xlsx")
    expect((await readFile(file)).clients).toEqual([{ name: "Ella Brooks & co", email: null, phone: null, goals: [], status: "active", started_on: "2026-03-04", notes: null }])
  })
  it("a CSV saved by an old Excel keeps its accents", async () => {
    expect((await readFile(new File([new Uint8Array([..."Name\nZo"].map((c) => c.charCodeAt(0)).concat(0xe9))], "c.csv"))).clients[0].name).toBe("Zoé")
  })
  it("explains files it can't read", async () => {
    for (const n of ["clients.numbers", "clients.pdf", "export.zip"]) expect((await readFile(new File([new Uint8Array([0x50, 0x4b, 3, 4])], n))).error).toBeTruthy()
  })
})
