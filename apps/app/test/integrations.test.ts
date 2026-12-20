import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"

const JESS = "33333333-3333-4333-8333-333333333333"
let db: TestDb
let ws: string

/** As the server with the secret key: the only caller allowed near the tokens. */
async function asService<T>(fn: () => Promise<T>) {
  await db.exec(`set role service_role`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role`)
  }
}
const store = (secret: string, label = "jess@gmail.com") =>
  db.query(`select public.store_integration_secret($1, 'google', $2, $3, $4)`, [ws, secret, label, ["openid", "email"]])

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, JESS, "Jess Carter")
  ws = await asUser(db, JESS, async () =>
    (await db.query<{ id: string }>(`select public.create_workspace('Jess Carter Coaching', 'jess-g') as id`)).rows[0].id,
  )
})

describe("connected account tokens", () => {
  it("only the server can store, read or drop them", async () => {
    for (const userId of [JESS, null]) {
      await expect(asUser(db, userId, () => store("{}"))).rejects.toThrow(/permission denied/)
      await expect(asUser(db, userId, () => db.query(`select public.read_integration_secret($1, 'google')`, [ws]))).rejects.toThrow(/permission denied/)
      await expect(asUser(db, userId, () => db.query(`select public.drop_integration_secret($1, 'google')`, [ws]))).rejects.toThrow(/permission denied/)
    }
  })

  it("connects, reconnects in place, and the coach sees the account but never the token", async () => {
    await asService(() => store(`{"refresh_token":"one"}`))
    await asService(() => store(`{"refresh_token":"two"}`, "jess@work.com"))
    const read = await asService(() => db.query<{ t: string }>(`select public.read_integration_secret($1, 'google') as t`, [ws]))
    expect(JSON.parse(read.rows[0].t)).toEqual({ refresh_token: "two" })
    expect((await db.query(`select count(*)::int as n from vault.secrets`)).rows[0]).toEqual({ n: 1 })

    const seen = await asUser(db, JESS, () => db.query(`select status, account_label from public.integrations where provider = 'google'`))
    expect(seen.rows).toEqual([{ status: "connected", account_label: "jess@work.com" }])
    await expect(asUser(db, JESS, () => db.query(`select * from vault.decrypted_secrets`))).rejects.toThrow()
  })

  it("disconnecting hands the token back once, then it's gone", async () => {
    const dropped = await asService(() => db.query<{ t: string }>(`select public.drop_integration_secret($1, 'google') as t`, [ws]))
    expect(JSON.parse(dropped.rows[0].t)).toEqual({ refresh_token: "two" })
    expect((await db.query(`select count(*)::int as n from vault.secrets`)).rows[0]).toEqual({ n: 0 })
    const row = await db.query(`select status, secret_id, account_label from public.integrations where workspace_id = $1`, [ws])
    expect(row.rows).toEqual([{ status: "disconnected", secret_id: null, account_label: null }])
  })

  it("deleting the practice deletes its tokens", async () => {
    await asService(() => store(`{"refresh_token":"three"}`))
    await db.query(`delete from public.workspaces where id = $1`, [ws])
    expect((await db.query(`select count(*)::int as n from vault.secrets`)).rows[0]).toEqual({ n: 0 })
  })
})
