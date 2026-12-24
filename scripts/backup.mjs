#!/usr/bin/env node
/**
 * Encrypted backups of Practice's live data to this Mac: every table, the accounts, and uploaded files.
 * No secrets in here. The Supabase key and the backup password live in the Mac's Keychain. See docs/backups.md.
 *
 *   node scripts/backup.mjs setup      once: asks for the key, makes the password, backs up daily from then on
 *   node scripts/backup.mjs now        back up now
 *   node scripts/backup.mjs list       what there is
 *   node scripts/backup.mjs open       unlock the newest (or a named one) into a folder, with restore.sql
 *   node scripts/backup.mjs password   copy the password again
 *   node scripts/backup.mjs remove     stop the daily backups (keeps the files)
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto"
import { spawnSync } from "node:child_process"
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync, gzipSync } from "node:zlib"

const PROJECT = "https://arlfgnycbjzfumtlhvog.supabase.co"
const LABEL = "co.ourpractice.backup"
const HOME = homedir()
const DIR = join(HOME, "Practice Backups")
// Outside Documents, which macOS doesn't let background jobs read.
const APP = join(HOME, "Library/Application Support/Practice Backup")
const PLIST = join(HOME, "Library/LaunchAgents", `${LABEL}.plist`)
/** The privacy policy says copies in backups are gone within 30 days. */
const KEEP_DAYS = 28
const HOUR = 3600_000

/* ---------- locking and unlocking ---------- */

const MAGIC = Buffer.from("PRACTICE1")
const keyFrom = (password, salt) => scryptSync(password, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 27 })

export function lock(data, password) {
  const salt = randomBytes(16), iv = randomBytes(12)
  const c = createCipheriv("aes-256-gcm", keyFrom(password, salt), iv)
  const body = Buffer.concat([c.update(gzipSync(JSON.stringify(data))), c.final()])
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body])
}

export function unlock(file, password) {
  const m = MAGIC.length
  if (!file.subarray(0, m).equals(MAGIC)) throw new Error("That isn't a Practice backup.")
  const d = createDecipheriv("aes-256-gcm", keyFrom(password, file.subarray(m, m + 16)), file.subarray(m + 16, m + 28))
  d.setAuthTag(file.subarray(m + 28, m + 44))
  try { return JSON.parse(gunzipSync(Buffer.concat([d.update(file.subarray(m + 44)), d.final()])).toString()) }
  catch { throw new Error("Couldn't unlock it: the password is wrong, or the file is damaged.") }
}

/* ---------- reading everything ---------- */

export async function collect(url, key) {
  const get = async (path, init = {}) => {
    const res = await fetch(url + path, { ...init, headers: { apikey: key, ...init.headers }, signal: AbortSignal.timeout(60_000) })
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "Supabase didn't accept the key." : `Supabase answered ${res.status} for ${path.split("?")[0]}.`)
    return res
  }
  const schema = await (await get("/rest/v1/")).json()
  const names = Object.keys(schema.definitions ?? {}).sort()
  if (!names.includes("workspaces") || !names.includes("clients")) throw new Error("The list of tables came back incomplete.")

  const tables = {}
  for (const name of names) {
    const columns = Object.entries(schema.definitions[name].properties)
    const keys = columns.filter(([, c]) => /<pk\/>/.test(c.description ?? "")).map(([c]) => c)
    const order = (keys.length ? keys : columns.map(([c]) => c)).join(",")
    // Kept as the text that came back, so no number is ever rounded on the way through.
    const parts = []
    let count = 0, total = 0
    do {
      const res = await get(`/rest/v1/${name}?select=*&order=${order}&limit=1000&offset=${count}`, { headers: { Prefer: "count=exact" } })
      total = Number(res.headers.get("content-range")?.split("/")[1])
      const text = (await res.text()).trim(), rows = JSON.parse(text).length
      if (!Number.isInteger(total) || (!rows && count < total)) throw new Error(`Couldn't read all of ${name}.`)
      if (rows) parts.push(text.slice(1, -1))
      count += rows
    } while (count < total)
    tables[name] = { count, columns: columns.map(([c]) => c), rows: `[${parts.join(",")}]` }
  }

  const users = []
  for (let page = 1; ; page++) {
    const { users: some } = await (await get(`/auth/v1/admin/users?page=${page}&per_page=200`)).json()
    for (const u of some) users.push(await (await get(`/auth/v1/admin/users/${u.id}`)).json())
    if (some.length < 200) break
  }

  const buckets = await (await get("/storage/v1/bucket")).json(), files = []
  const walk = async (bucket, prefix) => {
    for (let offset = 0; ; offset += 100) {
      const list = await (await get(`/storage/v1/object/list/${bucket}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
      })).json()
      for (const f of list) {
        const path = prefix ? `${prefix}/${f.name}` : f.name
        if (!f.id) { await walk(bucket, path); continue }
        const res = await get(`/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`)
        files.push({ bucket, path, type: f.metadata?.mimetype ?? res.headers.get("content-type"), data: Buffer.from(await res.arrayBuffer()).toString("base64") })
      }
      if (list.length < 100) break
    }
  }
  for (const b of buckets) await walk(b.id, "")
  return { version: 1, takenAt: new Date().toISOString(), project: url, tables, users, buckets, files }
}

/* ---------- putting it back ---------- */

/** SQL that fills a new, empty Supabase project, once the repo's migrations have been run in it. */
export function restoreSql({ takenAt, tables, users }) {
  let tag
  const all = JSON.stringify(users) + Object.values(tables).map((t) => t.rows).join("")
  do { tag = `$b${randomBytes(6).toString("hex")}$` } while (all.includes(tag))
  const q = (s) => `"${s.replaceAll('"', '""')}"`
  const out = [`-- Practice, as it was at ${takenAt}. For a new, empty project with the migrations already run.`, "begin;",
    "set local session_replication_role = replica; -- no triggers or link checks while it fills"]
  if (users.length) out.push(`create temp table _u on commit drop as select value u from json_array_elements(${tag}${JSON.stringify(users)}${tag}::json);`,
    `insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', (u->>'id')::uuid, coalesce(u->>'aud', 'authenticated'), coalesce(u->>'role', 'authenticated'), u->>'email', (u->>'email_confirmed_at')::timestamptz, (u->>'last_sign_in_at')::timestamptz, (u->'app_metadata')::jsonb, (u->'user_metadata')::jsonb, (u->>'created_at')::timestamptz, (u->>'updated_at')::timestamptz, '', '', '', '' from _u on conflict do nothing;`,
    `insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select (i->>'identity_id')::uuid, (i->>'user_id')::uuid, i->>'id', i->>'provider', (i->'identity_data')::jsonb, (i->>'last_sign_in_at')::timestamptz, (i->>'created_at')::timestamptz, (i->>'updated_at')::timestamptz from _u, json_array_elements(case when json_typeof(u->'identities') = 'array' then u->'identities' else '[]'::json end) i on conflict do nothing;`)
  for (const [name, t] of Object.entries(tables)) {
    if (!t.count) continue
    const cols = t.columns.map(q).join(", ")
    out.push(`insert into public.${q(name)} (${cols}) select ${cols} from json_populate_recordset(null::public.${q(name)}, ${tag}${t.rows}${tag}::json) on conflict do nothing;`)
  }
  return [...out, "commit;", ""].join("\n")
}

/* ---------- this Mac ---------- */

const keychain = (name) => {
  const r = spawnSync("/usr/bin/security", ["find-generic-password", "-s", LABEL, "-a", name, "-w"], { encoding: "utf8" })
  return r.status === 0 ? r.stdout.trim() : null
}
const toKeychain = (name, value) => {
  if (!/^[\w-]+$/.test(value)) throw new Error("That doesn't look like a key.")
  // Through stdin, so it never appears in the list of running commands.
  spawnSync("/usr/bin/security", ["-i"], { input: `add-generic-password -U -s ${LABEL} -a ${name} -w ${value} -T /usr/bin/security\n` })
  if (keychain(name) !== value) throw new Error("Couldn't save to the Keychain.")
}
const copy = (text) => spawnSync("/usr/bin/pbcopy", { input: text })
const backups = () => (existsSync(DIR) ? readdirSync(DIR).filter((f) => /^practice-[\d-]+\.backup$/.test(f)).sort() : [])
const when = (f) => statSync(join(DIR, f)).mtimeMs

async function backUp() {
  const key = keychain("supabase"), password = keychain("password")
  if (!key || !password) throw new Error("It isn't set up yet. Run setup first.")
  const data = await collect(PROJECT, key)
  mkdirSync(DIR, { recursive: true, mode: 0o700 })
  const name = `practice-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}.backup`, path = join(DIR, name)
  writeFileSync(`${path}.part`, lock(data, password), { mode: 0o600 })
  // Only counts once it's been read back and opened.
  const back = unlock(readFileSync(`${path}.part`), password)
  if (JSON.stringify(back) !== JSON.stringify(data)) throw new Error("The backup didn't read back correctly.")
  renameSync(`${path}.part`, path)
  for (const f of backups()) if (f !== name && Date.now() - when(f) > KEEP_DAYS * 24 * HOUR) rmSync(join(DIR, f))
  const rows = Object.values(data.tables).reduce((n, t) => n + t.count, 0)
  return `Backed up ${Object.keys(data.tables).length} tables (${rows} rows), ${data.users.length} account${data.users.length === 1 ? "" : "s"} and ${data.files.length} file${data.files.length === 1 ? "" : "s"} to ${path}`
}

/** Hourly, but only backs up once the last is most of a day old. So a Mac that's asleep or off catches up. */
async function auto() {
  const last = Math.max(0, ...backups().map(when))
  if (Date.now() - last < 20 * HOUR) return
  try { console.log(new Date().toISOString(), await backUp()) } catch (e) {
    console.error(new Date().toISOString(), e.message)
    // One missed day is probably just the wifi. After two, say so, once a day.
    const said = join(APP, "warned"), saidAt = existsSync(said) ? statSync(said).mtimeMs : 0
    if (Date.now() - last < 48 * HOUR || Date.now() - saidAt < 24 * HOUR) return
    writeFileSync(said, "")
    spawnSync("/usr/bin/osascript", ["-e", 'display notification "There hasn’t been a backup for over two days. Ask Claude to look at it." with title "Practice backup isn’t working"'])
  }
}

function ask(question, hidden) {
  process.stdout.write(question)
  if (hidden) spawnSync("/bin/stty", ["-echo"], { stdio: "inherit" })
  try {
    const r = spawnSync("/bin/sh", ["-c", 'IFS= read -r x; printf %s "$x"'], { stdio: ["inherit", "pipe", "inherit"], encoding: "utf8" })
    return r.stdout.trim()
  } finally { if (hidden) { spawnSync("/bin/stty", ["echo"], { stdio: "inherit" }); process.stdout.write("\n") } }
}

async function setup() {
  const key = ask("Paste the Supabase secret key, then press Return (it won't show): ", true)
  if (!key.startsWith("sb_secret_")) throw new Error("That isn't a Supabase secret key: they start with sb_secret_. Nothing was changed.")
  console.log("Checking it…")
  await collect(PROJECT, key)
  toKeychain("supabase", key)
  if (!keychain("password")) toKeychain("password", randomBytes(24).toString("base64url"))
  copy(keychain("password"))
  ask("\nThe backup password is on your clipboard. Save it in 1Password now, as \"Practice backups\".\nWithout it, nobody can open the backups. Press Return once it's saved: ")
  copy("")
  console.log(await backUp())

  mkdirSync(APP, { recursive: true, mode: 0o700 })
  const script = join(APP, "backup.mjs")
  copyFileSync(fileURLToPath(import.meta.url), script)
  const x = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  mkdirSync(dirname(PLIST), { recursive: true })
  writeFileSync(PLIST, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${LABEL}</string>
<key>ProgramArguments</key><array><string>${x(process.execPath)}</string><string>${x(script)}</string><string>auto</string></array>
<key>StartInterval</key><integer>3600</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>${x(join(APP, "log.txt"))}</string>
<key>StandardErrorPath</key><string>${x(join(APP, "log.txt"))}</string>
</dict></plist>
`)
  const me = `gui/${process.getuid()}`
  spawnSync("/bin/launchctl", ["bootout", `${me}/${LABEL}`])
  const r = spawnSync("/bin/launchctl", ["bootstrap", me, PLIST], { encoding: "utf8" })
  if (r.status !== 0) throw new Error(`Backed up, but couldn't start the daily backups: ${r.stderr.trim()}`)
  console.log("Done. It'll back up every day from now on, whenever this Mac is on.")
}

function open(which) {
  const name = which ?? backups().at(-1)
  if (!name) throw new Error("There are no backups yet.")
  const path = existsSync(name) ? name : join(DIR, name)
  const password = keychain("password") ?? ask("Backup password (it won't show): ", true)
  const data = unlock(readFileSync(path), password)
  const to = join(DIR, `opened-${data.takenAt.slice(0, 16).replace(/[T:]/g, "-")}`)
  mkdirSync(join(to, "tables"), { recursive: true, mode: 0o700 })
  const save = (file, content) => {
    const full = resolve(to, file)
    if (!full.startsWith(to + sep)) throw new Error("A file in the backup has an unsafe name.")
    mkdirSync(dirname(full), { recursive: true, mode: 0o700 }); writeFileSync(full, content, { mode: 0o600 })
  }
  save("restore.sql", restoreSql(data))
  save("users.json", JSON.stringify(data.users, null, 2))
  for (const [t, { rows }] of Object.entries(data.tables)) save(`tables/${t}.json`, rows)
  for (const f of data.files) save(`files/${f.bucket}/${f.path}`, Buffer.from(f.data, "base64"))
  chmodSync(to, 0o700)
  console.log(`Unlocked to ${to}\nThese copies aren't encrypted. Delete the folder when you're finished with it.`)
}

const COMMANDS = {
  setup, auto,
  now: async () => console.log(await backUp()),
  list: () => console.log(backups().map((f) => `${f}  ${(statSync(join(DIR, f)).size / 1024).toFixed(0)} KB`).join("\n") || "No backups yet."),
  open: () => open(process.argv[3]),
  password: () => { const p = keychain("password"); if (!p) throw new Error("It isn't set up yet."); copy(p); console.log("The backup password is on your clipboard.") },
  remove: () => { spawnSync("/bin/launchctl", ["bootout", `gui/${process.getuid()}/${LABEL}`]); rmSync(PLIST, { force: true }); console.log(`Daily backups are off. The ones you have are still in ${DIR}`) },
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const run = COMMANDS[process.argv[2]]
  if (!run) { console.log(`Use one of: ${Object.keys(COMMANDS).filter((c) => c !== "auto").join(", ")}`); process.exit(1) }
  try { await run() } catch (e) { console.error(e.message); process.exit(1) }
}
