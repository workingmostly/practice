import { assignProgramTo } from "@/app/(app)/training/actions"
import { getScope } from "@/lib/dal"
import { listPrograms } from "@/lib/data/programs"
import { newProgram } from "@/lib/data/new-plan"
import { toOffers } from "@/lib/offers"
import { bodyOf, forPhone, mustExist, PhoneError } from "@/lib/phone"
import { mixFor, planExists } from "@/lib/phone-plans"
import { mixOf, PLAN_TEMPLATES } from "@/lib/plan-templates"
import { isStarter } from "@/lib/starter-programs"

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`

export const GET = forPhone(async () => {
  const [all, { workspace }] = await Promise.all([listPrograms(), getScope()])
  const mix = mixFor(toOffers(workspace.coaches))
  const live = all.filter((p) => !p.archived)
  const detail = (p: (typeof all)[number]) => [days(p.days), p.weeks ? `${p.weeks} weeks` : null].filter(Boolean).join(" · ")
  return {
    plans: live.filter((p) => !p.isTemplate).map((p) => ({ id: p.id, name: p.name, detail: detail(p), clients: p.clients.map((c) => ({ id: c.id, name: c.name, avatarUrl: c.avatar_url })) })),
    templates: [
      ...live.filter((p) => p.isTemplate).map((p) => ({ key: p.id, name: p.name, detail: detail(p), summary: null, own: true })),
      ...PLAN_TEMPLATES.filter((t) => !mix || mixOf(t.days) === mix).map((t) => ({ key: t.key, name: t.name, detail: `${days(t.perWeek)} a week · ${t.level}`, summary: t.summary, own: false })),
    ],
  }
})

/** A new plan from a template, and who it's for if they've been chosen. */
export const POST = forPhone(async (req) => {
  const b = await bodyOf(req)
  const name = String(b.name ?? "").trim()
  if (!name) throw new PhoneError(422, "Give the plan a name.")
  const clientId = typeof b.clientId === "string" ? b.clientId : null
  if (clientId) await mustExist("client", clientId)
  const key = String(b.template ?? "")
  const ours = isStarter(key)
  if (!ours) await planExists("programs", key)
  const made = await newProgram({ name, weeks: ours ? PLAN_TEMPLATES.find((t) => t.key === key)?.weeks ?? null : null, starter: key, template: ours ? null : key })
  if (made.error !== undefined) throw new PhoneError(422, made.error)
  if (clientId) await assignProgramTo(made.id, [clientId])
  return { id: made.id }
})
