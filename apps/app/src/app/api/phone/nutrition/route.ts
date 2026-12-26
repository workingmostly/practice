import { getScope } from "@/lib/dal"
import { givePlan } from "@/lib/data/give-plan"
import { newNutritionPlan } from "@/lib/data/new-plan"
import { getPlan, listPlans } from "@/lib/data/programs"
import { bodyOf, forPhone, mustExist, notFound, PhoneError } from "@/lib/phone"
import { targetsText } from "@/lib/phone-nutrition"
import { draftForm, toDraft } from "@/lib/plan-draft"
import { DIET_TEMPLATES, NUTRITION_TEMPLATES } from "@/lib/nutrition-templates"

const OURS = [...NUTRITION_TEMPLATES, ...DIET_TEMPLATES]

export const GET = forPhone(async () => {
  const live = (await listPlans()).filter((p) => !p.archived_at)
  return {
    plans: live.filter((p) => !p.is_template).map((p) => ({ id: p.id, name: p.name, detail: targetsText(p), clients: p.clients.map((c) => ({ id: c.id, name: c.name, avatarUrl: c.avatar_url })) })),
    templates: [
      ...live.filter((p) => p.is_template).map((p) => ({ key: p.id, name: p.name, detail: targetsText(p), summary: null, own: true, calories: p.calories, protein: p.protein_g, carbs: p.carbs_g, fat: p.fat_g, split: null })),
      ...OURS.map((t) => ({ key: t.key, name: t.name, detail: t.meta, summary: t.summary, own: false, calories: null, protein: null, carbs: null, fat: null, split: t.split })),
    ],
  }
})

/** A new plan from a template with the coach's own numbers, and who it's for if they've been chosen. */
export const POST = forPhone(async (req) => {
  const b = await bodyOf(req)
  const clientId = typeof b.clientId === "string" ? b.clientId : null
  if (clientId) await mustExist("client", clientId)
  const ours = OURS.find((t) => t.key === b.template)
  const own = !ours && typeof b.template === "string" && /^[0-9a-f-]{36}$/.test(b.template) ? (await getPlan(b.template))?.plan : undefined
  if (b.template && !ours && !own) throw notFound("template")
  const number = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? String(Math.round(v)) : "")
  const draft = toDraft(own, ours, {
    name: String(b.name ?? ""), notes: String(b.notes ?? ""), is_template: false, calories: number(b.calories), protein_g: number(b.protein), carbs_g: number(b.carbs), fat_g: number(b.fat),
  })
  const made = await newNutritionPlan(draftForm(draft))
  if (made.error !== undefined) throw new PhoneError(422, made.error)
  const given = clientId ? await givePlan(await getScope(), made.id, [clientId]) : null
  // The plan is saved either way. When they already take supplements, the app asks what to do with them next.
  return { id: made.id, ask: Boolean(given?.ask), warning: given?.error ?? null }
})
