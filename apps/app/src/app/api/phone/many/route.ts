import * as calendar from "@/app/api/phone/calendar/route"
import * as checkIn from "@/app/api/phone/check-ins/[id]/route"
import * as clients from "@/app/api/phone/clients/route"
import * as client from "@/app/api/phone/clients/[id]/route"
import * as home from "@/app/api/phone/home/route"
import * as inbox from "@/app/api/phone/inbox/route"
import * as message from "@/app/api/phone/inbox/[id]/route"
import * as me from "@/app/api/phone/me/route"
import * as notifications from "@/app/api/phone/notifications/route"
import * as nutrition from "@/app/api/phone/nutrition/route"
import * as nutritionPlan from "@/app/api/phone/nutrition/[id]/route"
import * as payments from "@/app/api/phone/payments/route"
import * as profile from "@/app/api/phone/profile/route"
import * as training from "@/app/api/phone/training/route"
import * as trainingPlan from "@/app/api/phone/training/[id]/route"
import * as guides from "@/app/api/phone/training/[id]/guides/route"
import { bodyOf, forPhone, PhoneError } from "@/lib/phone"

type Work = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<unknown>
const ROUTES: Record<string, { GET: { work: Work } }> = {
  me, home, clients, calendar, inbox, payments, training, nutrition, notifications, profile,
  "clients/*": client, "check-ins/*": checkIn, "inbox/*": message, "training/*": trainingPlan, "training/*/guides": guides, "nutrition/*": nutritionPlan,
}
const AT_ONCE = 4

/**
 * Many screens in one request, for the app to keep on the phone: { paths: ["home", "training/…"] }. Each answer is what
 * its own route would send. One that's been deleted comes back as null, and one that failed is left out to try later.
 */
export const POST = forPhone(async (req) => {
  const { paths } = await bodyOf(req)
  const wanted = (Array.isArray(paths) ? paths : []).filter((p): p is string => typeof p === "string").slice(0, 40)
  const answers: Record<string, unknown> = {}
  const next = wanted[Symbol.iterator]()
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (const path of next) {
      const [name, id, rest] = path.split("?")[0].split("/")
      const route = Object.hasOwn(ROUTES, [name, id && "*", rest].filter(Boolean).join("/")) && ROUTES[[name, id && "*", rest].filter(Boolean).join("/")]
      if (!route) continue
      try {
        answers[path] = await route.GET.work(new Request(new URL(`/api/phone/${path}`, req.url)), { params: Promise.resolve({ id }) })
      } catch (e) {
        if (e instanceof PhoneError) { if (e.code === "gone") answers[path] = null } else console.error("phone many", name, e instanceof Error ? e.message : e)
      }
    }
  }))
  return { answers }
})
