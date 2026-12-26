import { cancelEvent } from "@/app/(app)/calendar/actions"
import { getEvent } from "@/lib/data/calendar"
import { getWorkspace } from "@/lib/dal"
import { bodyOf, check, forPhone, idOf, notFound } from "@/lib/phone"
import { savePhoneEvent, toPhoneEvents } from "@/lib/phone-events"

type Ctx = RouteContext<"/api/phone/events/[id]">

export const GET = forPhone<Ctx>(async (_, ctx) => {
  const event = await getEvent(await idOf(ctx, "event"))
  if (!event) throw notFound("event")
  return (await toPhoneEvents([event], (await getWorkspace()).timezone))[0]
})

export const PUT = forPhone<Ctx>(async (req, ctx) => savePhoneEvent(await bodyOf(req), await idOf(ctx, "event")))

export const DELETE = forPhone<Ctx>(async (_, ctx) => { check(await cancelEvent(await idOf(ctx, "event"))) })
