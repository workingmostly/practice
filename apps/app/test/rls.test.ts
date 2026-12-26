import { beforeAll, describe, expect, it } from "vitest"
import { asUser, createTestDb, createUser, type TestDb } from "./db"
import { PLAN_TEMPLATES } from "@/lib/plan-templates"
import { starterDays } from "@/lib/starter-programs"

const JESS = "11111111-1111-4111-8111-111111111111"
const MARK = "22222222-2222-4222-8222-222222222222"

let db: TestDb
let jessWs: string
let markWs: string

beforeAll(async () => {
  db = await createTestDb()
  await createUser(db, JESS, "Jess Carter")
  await createUser(db, MARK, "Mark Lee")
  jessWs = await asUser(db, JESS, async () =>
    (await db.query<{ id: string }>(`select public.create_workspace('Jess Carter Coaching', 'jess') as id`)).rows[0].id,
  )
  markWs = await asUser(db, MARK, async () =>
    (await db.query<{ id: string }>(`select public.create_workspace('Mark Lee PT', 'mark-lee') as id`)).rows[0].id,
  )
  await asUser(db, JESS, () =>
    db.query(`insert into public.clients (workspace_id, name, email) values ($1, 'Dan Walsh', 'dan@example.com')`, [jessWs]),
  )
})

describe("signing up while there's a waitlist", () => {
  const ANNA = "44444444-4444-4444-8444-444444444444"
  const signUp = (id: string, email: string, confirmed = true) =>
    db.query(`insert into auth.users (id, email, email_confirmed_at) values ($1, $2, case when $3 then now() end)`, [id, email, confirmed])
  const listed = async (email: string) => (await db.query(`select 1 from public.waitlist where email = $1`, [email])).rows.length
  const access = async (id: string) => (await asUser(db, id, () => db.query<{ ok: boolean }>(`select public.has_access() as ok`))).rows[0].ok
  const setUp = (id: string, handle: string) => asUser(db, id, () => db.query(`select public.create_workspace('Test', $1)`, [handle]))

  it("puts a new account on the waitlist, and doesn't let it set up a practice", async () => {
    await signUp(ANNA, "Anna@Example.com")
    expect(await listed("anna@example.com")).toBe(1)
    expect(await access(ANNA)).toBe(false)
    await expect(setUp(ANNA, "anna")).rejects.toThrow(/waitlist/)
  })

  it("waits for an emailed code to be used before listing the address", async () => {
    const id = "33333333-3333-4333-8333-333333333333"
    await signUp(id, "typo@example.com", false)
    expect(await listed("typo@example.com")).toBe(0)
    await db.query(`update auth.users set email_confirmed_at = now() where id = $1`, [id])
    expect(await listed("typo@example.com")).toBe(1)
  })

  it("lets them set up once they're approved", async () => {
    await db.query(`update public.waitlist set invited_at = now() where email = 'anna@example.com'`)
    expect(await access(ANNA)).toBe(true)
    await expect(setUp(ANNA, "anna")).resolves.toBeTruthy()
  })

  it("doesn't let anyone read the list or add to it themselves", async () => {
    for (const who of [null, MARK]) {
      expect((await asUser(db, who, () => db.query(`select email from public.waitlist`))).rows).toHaveLength(0)
      await expect(asUser(db, who, () => db.query(`insert into public.waitlist (email) values ('x@example.com')`))).rejects.toThrow()
    }
    for (const who of [null, MARK]) await expect(asUser(db, who, () => db.query(`select public.join_waitlist('x@example.com')`))).rejects.toThrow(/permission denied/)
    await asUser(db, MARK, () => db.query(`update public.waitlist set invited_at = now()`))
    expect(await access("33333333-3333-4333-8333-333333333333")).toBe(false)
  })
})

describe("admin", () => {
  it("is only for Practice admins", async () => {
    await db.query(`insert into public.platform_admins (user_id) values ($1)`, [JESS])
    const admin = await asUser(db, JESS, () => db.query<{ ok: boolean }>(`select public.is_platform_admin() as ok`))
    const coach = await asUser(db, MARK, () => db.query<{ ok: boolean }>(`select public.is_platform_admin() as ok`))
    expect(admin.rows[0].ok).toBe(true)
    expect(coach.rows[0].ok).toBe(false)

    for (const sql of [
      `select * from public.admin_waitlist()`,
      `select * from public.admin_accounts()`,
      `select public.admin_invite('sneaky@example.com')`,
      `select public.admin_uninvite('waiting@example.com')`,
      `select public.admin_remove_from_waitlist('waiting@example.com')`,
    ]) {
      await expect(asUser(db, MARK, () => db.query(sql))).rejects.toThrow(/admins/)
      await expect(asUser(db, null, () => db.query(sql))).rejects.toThrow()
    }
    await expect(asUser(db, MARK, () => db.query(`select * from public.platform_admins`))).resolves.toMatchObject({ rows: [] })
    await expect(asUser(db, MARK, () => db.query(`insert into public.platform_admins (user_id) values ($1)`, [MARK]))).rejects.toThrow()
  })

  it("lets an admin invite someone new, who goes straight in", async () => {
    await asUser(db, JESS, () => db.query(`select public.admin_invite(' Friend@Example.com ')`))
    await db.query(`insert into auth.users (id, email, email_confirmed_at) values ('55555555-5555-4555-8555-555555555555', 'friend@example.com', now())`)
    const { rows } = await asUser(db, JESS, () =>
      db.query<{ email: string; invited_at: string | null; signed_up_at: string | null }>(`select * from public.admin_waitlist() where email = 'friend@example.com'`),
    )
    expect(rows[0].invited_at).not.toBeNull()
    expect(rows[0].signed_up_at).not.toBeNull()
    const { rows: [mine] } = await asUser(db, "55555555-5555-4555-8555-555555555555", () => db.query<{ ok: boolean }>(`select public.has_access() as ok`))
    expect(mine.ok).toBe(true)
  })

  it("lists every account with its practice", async () => {
    const { rows } = await asUser(db, JESS, () => db.query<{ practice: string | null; clients: string }>(`select * from public.admin_accounts() where user_id = $1`, [JESS]))
    expect(rows[0].practice).toBe("Jess Carter Coaching")
    expect(Number(rows[0].clients)).toBe(1)
  })

  it("can take an invite back or remove an address", async () => {
    await asUser(db, JESS, () => db.query(`select public.admin_invite('later@example.com')`))
    await asUser(db, JESS, () => db.query(`select public.admin_uninvite('later@example.com')`))
    await db.query(`insert into auth.users (id, email, email_confirmed_at) values ('66666666-6666-4666-8666-666666666666', 'later@example.com', now())`)
    const { rows: [later] } = await asUser(db, "66666666-6666-4666-8666-666666666666", () => db.query<{ ok: boolean }>(`select public.has_access() as ok`))
    expect(later.ok).toBe(false)
    // Removing them takes the account they made to join, but never one with a practice.
    await db.query(`insert into public.waitlist (email) select email from auth.users where id = $1 on conflict do nothing`, [MARK])
    await asUser(db, JESS, () => db.query(`select public.admin_remove_from_waitlist('later@example.com')`))
    await asUser(db, JESS, () => db.query(`select public.admin_remove_from_waitlist('22222222@example.com')`))
    expect((await db.query(`select 1 from auth.users where id = $1`, [MARK])).rows).toHaveLength(1)
    const { rows } = await db.query(`select 1 from public.waitlist where email = 'later@example.com' union all select 1 from auth.users where email = 'later@example.com'`)
    expect(rows).toHaveLength(0)
  })
})

describe("migrations", () => {
  it("create a profile for each new user", async () => {
    const { rows } = await db.query<{ full_name: string }>(`select full_name from public.profiles where id = $1`, [JESS])
    expect(rows[0].full_name).toBe("Jess Carter")
  })

  it("make the creator the owner and give them an intake form", async () => {
    const { rows } = await db.query(`select role from public.workspace_members where workspace_id = $1`, [jessWs])
    expect(rows).toEqual([{ role: "owner" }])
    const forms = await db.query(`select 1 from public.intake_forms where workspace_id = $1`, [jessWs])
    expect(forms.rows).toHaveLength(1)
  })

  it("reject a taken or badly formed handle", async () => {
    await expect(
      asUser(db, MARK, () => db.query(`select public.create_workspace('Copy', 'JESS')`)),
    ).rejects.toThrow()
    await expect(
      asUser(db, MARK, () => db.query(`select public.create_workspace('Bad', 'no spaces')`)),
    ).rejects.toThrow()
  })
})

describe("what a practice coaches", () => {
  it("starts as both, and the owner can change it to training or nutrition only", async () => {
    await asUser(db, JESS, async () => {
      expect((await db.query<{ coaches: string[] | null }>(`select coaches from public.workspaces where id = $1`, [jessWs])).rows[0].coaches).toBeNull()
      await db.query(`update public.workspaces set coaches = '{macros}' where id = $1`, [jessWs])
      expect((await db.query<{ coaches: string[] | null }>(`select coaches from public.workspaces where id = $1`, [jessWs])).rows[0].coaches).toEqual(["macros"])
      await expect(db.query(`update public.workspaces set coaches = '{physio}' where id = $1`, [jessWs])).rejects.toThrow(/check/)
      await db.query(`update public.workspaces set coaches = null where id = $1`, [jessWs])
    })
  })
})

describe("reserved handles", () => {
  it("can't be taken or reported as available", async () => {
    await expect(
      asUser(db, MARK, () => db.query(`select public.create_workspace('Sneaky', 'privacy')`)),
    ).rejects.toThrow()
    const { rows } = await asUser(db, MARK, () =>
      db.query<{ ok: boolean }>(`select public.handle_available('terms') as ok`),
    )
    expect(rows[0].ok).toBe(false)
  })
})

describe("row level security", () => {
  it("lets a coach see their own clients", async () => {
    const { rows } = await asUser(db, JESS, () => db.query(`select name from public.clients`))
    expect(rows).toEqual([{ name: "Dan Walsh" }])
  })

  it("hides one coach's clients from another", async () => {
    const { rows } = await asUser(db, MARK, () => db.query(`select name from public.clients`))
    expect(rows).toEqual([])
  })

  it("stops a coach writing into another coach's workspace", async () => {
    await expect(
      asUser(db, MARK, () =>
        db.query(`insert into public.clients (workspace_id, name) values ($1, 'Intruder')`, [jessWs]),
      ),
    ).rejects.toThrow(/row-level security/)
  })

  it("hides other workspaces entirely", async () => {
    const { rows } = await asUser(db, MARK, () => db.query<{ id: string }>(`select id from public.workspaces`))
    expect(rows.map((r) => r.id)).toEqual([markWs])
  })

  it("applies to every workspace table", async () => {
    const tables = [
      "programs", "nutrition_plans", "events", "check_ins", "content_items", "content_folders", "content_folder_items", "content_folder_shares",
      "intake_forms", "inbox_items", "services", "invoices", "integrations", "stripe_accounts", "workout_logs", "nutrition_logs",
    ]
    for (const t of tables) {
      const { rows } = await asUser(db, MARK, () =>
        db.query(`select count(*)::int as n from public.${t} where workspace_id = $1`, [jessWs]),
      )
      expect(rows, t).toEqual([{ n: 0 }])
    }
  })

  it("gives signed-out visitors nothing", async () => {
    const { rows } = await asUser(db, null, () => db.query(`select * from public.clients`))
    expect(rows).toEqual([])
  })
})

describe("function permissions", () => {
  it("keeps onboarding helpers away from signed-out visitors", async () => {
    for (const sql of [
      `select public.create_workspace('Spam', 'spam-co')`,
      `select public.handle_available('jess')`,
      `select public.handle_new_user()`,
    ]) {
      await expect(asUser(db, null, () => db.query(sql))).rejects.toThrow(/permission denied/)
    }
  })

  it("lets a coach remove members only from their own workspace", async () => {
    const { affectedRows } = await asUser(db, MARK, () =>
      db.query(`delete from public.workspace_members where workspace_id = $1`, [jessWs]),
    )
    expect(affectedRows ?? 0).toBe(0)
  })
})

describe("public profile and intake form", () => {
  it("shows nothing until the profile is published", async () => {
    const { rows } = await asUser(db, null, () =>
      db.query<{ p: unknown }>(`select public.get_public_profile('jess') as p`),
    )
    expect(rows[0].p).toBeNull()
  })

  it("accepts an enquiry once published, and it lands in the coach's inbox", async () => {
    await asUser(db, JESS, () =>
      db.query(`update public.workspaces set profile_published = true, headline = 'Strength coach' where id = $1`, [jessWs]),
    )
    const profile = await asUser(db, null, () =>
      db.query<{ p: { name: string; form: { fields: unknown[] } } }>(`select public.get_public_profile('JESS') as p`),
    )
    expect(profile.rows[0].p.name).toBe("Jess Carter Coaching")
    expect(profile.rows[0].p.form.fields.length).toBeGreaterThan(0)

    const ok = await asUser(db, null, () =>
      db.query<{ ok: boolean }>(`select public.submit_intake('jess', $1) as ok`, [
        JSON.stringify({ name: "Hannah Price", email: "hannah@example.com", goal: "Run a half marathon" }),
      ]),
    )
    expect(ok.rows[0].ok).toBe(true)

    const inbox = await asUser(db, JESS, () => db.query(`select from_name, kind, source from public.inbox_items`))
    expect(inbox.rows).toEqual([{ from_name: "Hannah Price", kind: "enquiry", source: "practice_form" }])
    const markSees = await asUser(db, MARK, () => db.query(`select 1 from public.inbox_items`))
    expect(markSees.rows).toEqual([])
  })
})

describe("search", () => {
  it("finds a coach's own clients only", async () => {
    const jess = await asUser(db, JESS, () =>
      db.query<{ title: string }>(`select title from public.search_workspace($1, 'dan')`, [jessWs]),
    )
    expect(jess.rows.map((r) => r.title)).toEqual(["Dan Walsh"])
    const mark = await asUser(db, MARK, () =>
      db.query(`select title from public.search_workspace($1, 'dan')`, [jessWs]),
    )
    expect(mark.rows).toEqual([])
  })
})

describe("programs", () => {
  const days = JSON.stringify([
    { name: "Upper", exercises: [{ name: "Bench press", sets: "4", reps: "6-8", load: "RPE 8" }, { name: "" }] },
    { name: "", exercises: [{ name: "Squat", sets: "5", reps: "5" }] },
  ])

  it("save every built-in starting point in full", async () => {
    for (const { key } of PLAN_TEMPLATES) {
      const starter = starterDays(key)
      const programId = await asUser(db, JESS, async () =>
        (await db.query<{ id: string }>(`insert into public.programs (workspace_id, name) values ($1, $2) returning id`, [jessWs, key])).rows[0].id,
      )
      await asUser(db, JESS, () => db.query(`select public.save_program_days($1, $2::jsonb)`, [programId, JSON.stringify(starter)]))
      const { rows } = await asUser(db, JESS, () =>
        db.query<{ day: string; ex: string; sets: number; reps: string; rest: string | null; notes: string | null }>(
          `select d.name as day, e.name as ex, e.sets, e.reps, e.rest, e.notes from public.program_days d
             join public.program_exercises e on e.day_id = d.id
            where d.program_id = $1 order by d.position, e.position`, [programId]),
      )
      // Nothing dropped or cut short on the way in.
      expect(rows).toEqual(starter.flatMap((d) => d.exercises.map((e) => ({
        day: d.name, ex: e.name, sets: Number(e.sets), reps: e.reps, rest: e.rest || null, notes: e.notes || null,
      }))))
    }
  })

  it("save plans set by set, and duplicate every set", async () => {
    const programId = await asUser(db, JESS, async () =>
      (await db.query<{ id: string }>(`insert into public.programs (workspace_id, name) values ($1, 'Sets') returning id`, [jessWs])).rows[0].id,
    )
    const setList = [
      { kind: "warmup", reps: "8", weight: "40", rpe: "", time: "" },
      { kind: "working", reps: "5", weight: "70", rpe: "8", time: "" },
    ]
    const payload = [{ name: "Upper", exercises: [
      { name: "Bench Press", exercise_id: "bench-press-barbell", measure: "weight_reps", set_list: setList, sets: "1", reps: "5", load: "70 kg", rest: "150s", rest_seconds: 150, superset: "a", notes: "" },
    ] }]
    await asUser(db, JESS, () => db.query(`select public.save_program_days($1, $2::jsonb)`, [programId, JSON.stringify(payload)]))
    const copy = await asUser(db, JESS, async () =>
      (await db.query<{ id: string }>(`select public.duplicate_program($1, 'Sets 2') as id`, [programId])).rows[0].id,
    )
    for (const id of [programId, copy]) {
      const { rows } = await asUser(db, JESS, () =>
        db.query(`select e.exercise_id, e.measure, e.set_list, e.rest_seconds, e.superset, e.sets, e.load from public.program_exercises e
                    join public.program_days d on d.id = e.day_id where d.program_id = $1`, [id]),
      )
      expect(rows).toEqual([{ exercise_id: "bench-press-barbell", measure: "weight_reps", set_list: setList, rest_seconds: 150, superset: "a", sets: 1, load: "70 kg" }])
    }
  })

  it("save days and exercises in one go, and duplicate them", async () => {
    const programId = await asUser(db, JESS, async () =>
      (await db.query<{ id: string }>(`insert into public.programs (workspace_id, name) values ($1, 'Strength') returning id`, [jessWs])).rows[0].id,
    )
    await asUser(db, JESS, () => db.query(`select public.save_program_days($1, $2::jsonb)`, [programId, days]))
    await asUser(db, JESS, () => db.query(`select public.save_program_days($1, $2::jsonb)`, [programId, days]))
    const { rows } = await asUser(db, JESS, () =>
      db.query<{ day: string; ex: string; sets: number | null }>(
        `select d.name as day, e.name as ex, e.sets from public.program_days d
           join public.program_exercises e on e.day_id = d.id
          where d.program_id = $1 order by d.position, e.position`, [programId]),
    )
    expect(rows).toEqual([
      { day: "Upper", ex: "Bench press", sets: 4 },
      { day: "Day 2", ex: "Squat", sets: 5 },
    ])

    const copy = await asUser(db, JESS, async () =>
      (await db.query<{ id: string }>(`select public.duplicate_program($1, 'Strength 2') as id`, [programId])).rows[0].id,
    )
    const copied = await asUser(db, JESS, () =>
      db.query(`select 1 from public.program_exercises e join public.program_days d on d.id = e.day_id where d.program_id = $1`, [copy]),
    )
    expect(copied.rows).toHaveLength(2)

    await expect(asUser(db, MARK, () => db.query(`select public.save_program_days($1, '[]'::jsonb)`, [programId]))).rejects.toThrow()
    await expect(asUser(db, MARK, () => db.query(`select public.duplicate_program($1, 'Stolen')`, [programId]))).rejects.toThrow()
  })
})

describe("client goals", () => {
  it("are stored as a list and found by search", async () => {
    await asUser(db, JESS, () =>
      db.query(`update public.clients set goals = array['Build muscle', 'Run a half marathon'] where name = 'Dan Walsh'`),
    )
    const { rows } = await asUser(db, JESS, () =>
      db.query<{ title: string; subtitle: string }>(`select title, subtitle from public.search_workspace($1, 'marathon')`, [jessWs]),
    )
    expect(rows).toEqual([{ title: "Dan Walsh", subtitle: "Build muscle, Run a half marathon" }])
  })

  it("reject an empty entry in the list", async () => {
    await expect(
      asUser(db, JESS, () => db.query(`update public.clients set goals = array[null::text] where name = 'Dan Walsh'`)),
    ).rejects.toThrow()
  })
})
