import { getPlan } from "@/lib/data/programs"
import { env } from "@/lib/env"
import { forPhone, idOf, notFound, sendPlan } from "@/lib/phone"
import { targetsText } from "@/lib/phone-nutrition"
import { nutrient } from "@/lib/nutrients"
import { toExtras } from "@/lib/plan-extras"
import { toItems } from "@/lib/supplements"

type Ctx = RouteContext<"/api/phone/nutrition/[id]">

export const GET = forPhone<Ctx>(async (_, ctx) => {
  const id = await idOf(ctx, "plan")
  const data = await getPlan(id)
  if (!data) throw notFound("plan")
  const { plan } = data, extras = toExtras(plan.extras)
  const foods = extras.foods
  return {
    id, name: plan.name, detail: targetsText(plan), notes: plan.notes, webUrl: `${env.siteUrl}/nutrition/${id}`,
    calories: plan.calories, protein: plan.protein_g, carbs: plan.carbs_g, fat: plan.fat_g,
    targets: (extras.targets ?? []).map((t) => {
      const n = nutrient(t.n)
      return { name: n.label, amount: t.min != null && t.max != null ? `${t.min}–${t.max} ${n.unit}` : t.min != null ? `At least ${t.min} ${n.unit}` : `Up to ${t.max} ${n.unit}` }
    }),
    foods: foods ? [["More of", foods.more], ["Less of", foods.limit], ["Avoid", foods.avoid]].flatMap(([label, list]) => (Array.isArray(list) && list.length ? [{ label: String(label), items: list.map((f) => f.name) }] : [])) : [],
    supplements: toItems(plan.supplements).map((s) => s.name),
    clients: data.onPlan.map((c) => ({ id: c.id, name: c.name, avatarUrl: c.avatar_url, link: c.link, send: sendPlan(c, "nutrition", c.link) })),
    people: data.clients,
  }
})
