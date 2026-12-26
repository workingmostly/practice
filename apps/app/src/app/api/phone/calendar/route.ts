import { getCalendar } from "@/lib/data/calendar"
import { getWorkspace } from "@/lib/dal"
import { todayIn } from "@/lib/subscriptions"
import { forPhone } from "@/lib/phone"
import { googleStanding } from "@/lib/phone-google"
import { toPhoneEvents } from "@/lib/phone-events"

/** The six weeks around a month (?date=YYYY-MM-DD), as on the website's month view. */
export const GET = forPhone(async (req) => {
  const asked = new URL(req.url).searchParams.get("date") ?? ""
  const { timezone } = await getWorkspace()
  const [cal, google] = await Promise.all([getCalendar("month", /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(asked) ? asked : todayIn(timezone)), googleStanding()])
  return { today: cal.today, googleConnected: cal.googleConnected, google, clients: cal.clients, events: await toPhoneEvents(cal.events, timezone) }
})
