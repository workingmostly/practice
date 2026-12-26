import "server-only"
import { PRACTICE_EVENTS } from "@/lib/practice-events"
import { getScope, getUser } from "@/lib/dal"
import { formatWhen, periodStarts } from "@/lib/format"
import { coachesFood, coachesTraining, toOffers } from "@/lib/offers"
import { bucket, cumulative, monthStarts, trend, weekStarts } from "@/lib/trends"

const WEEKS = 8
const MONTHS = 6

export async function getHome() {
  const [{ supabase, wsId, workspace }, user] = await Promise.all([getScope(), getUser()])
  const now = new Date()
  const p = periodStarts(now, workspace.timezone)
  const in7 = new Date(p.today.getTime() + 8 * 86_400_000)
  const weeks = weekStarts(now, workspace.timezone, WEEKS)
  const months = monthStarts(now, workspace.timezone, MONTHS)

  const [active, weekSessions, paid, outstanding, enquiries, clientStarts, enquiryHistory, requests, upcoming, stripe, clientCount, programCount, planCount, bank, google, contentCount, waiver] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("status", "active"),
    // Sessions this week: coaching sessions and check-ins on the calendar, in person or on a call.
    supabase.from("events").select("ends_at").eq("workspace_id", wsId).in("kind", ["session", "check_in"]).neq("status", "cancelled")
      .gte("starts_at", p.week.toISOString()).lt("starts_at", p.nextWeek.toISOString()),
    supabase.from("invoices").select("amount_pence, paid_at").eq("workspace_id", wsId).eq("status", "paid").gte("paid_at", months[0].toISOString()).lt("paid_at", p.nextMonth.toISOString()),
    supabase.from("invoices").select("amount_pence").eq("workspace_id", wsId).in("status", ["open", "failed"]),
    supabase.from("inbox_items").select("id", { count: "exact", head: true }).eq("workspace_id", wsId).eq("kind", "enquiry").is("read_at", null).is("archived_at", null),
    // History for the stat cards' trend lines.
    supabase.from("clients").select("started_on, created_at").eq("workspace_id", wsId).eq("status", "active"),
    supabase.from("inbox_items").select("received_at").eq("workspace_id", wsId).eq("kind", "enquiry").gte("received_at", weeks[0].toISOString()).lt("received_at", p.nextWeek.toISOString()),
    // Enquiries from the profile's form, newest first, until they're archived.
    supabase.from("inbox_items").select("id, from_name, from_email, subject, body, received_at, read_at").eq("workspace_id", wsId).eq("kind", "enquiry").is("archived_at", null)
      .order("received_at", { ascending: false }).limit(6),
    // Coming up is the practice's own events, not everything on the coach's Google Calendar.
    supabase.from("events").select("id, title, kind, source, starts_at, all_day, meet_url, location, clients(id, name, avatar_url), check_ins(id)").eq("workspace_id", wsId)
      .or(PRACTICE_EVENTS)
      .neq("status", "cancelled").gte("ends_at", now.toISOString()).lt("starts_at", in7.toISOString()).order("starts_at").limit(8),
    supabase.from("stripe_accounts").select("charges_enabled").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("clients").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
    supabase.from("programs").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
    supabase.from("nutrition_plans").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
    supabase.from("bank_accounts").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
    supabase.from("integrations").select("status").eq("workspace_id", wsId).eq("provider", "google").maybeSingle(),
    supabase.from("content_items").select("id", { count: "exact", head: true }).eq("workspace_id", wsId),
    supabase.from("waivers").select("workspace_id").eq("workspace_id", wsId).maybeSingle(),
  ])
  // Nutrition-only practices are asked for a nutrition plan instead of a training plan.
  const offers = toOffers(workspace.coaches)
  const training = coachesTraining(offers)

  const sum = (rows: { amount_pence: number }[] | null) => (rows ?? []).reduce((t, r) => t + r.amount_pence, 0)
  const sessions = weekSessions.data ?? []
  const paidRows = paid.data ?? []
  const paidByMonth = bucket(paidRows, months, (r) => r.paid_at, (r) => r.amount_pence)
  // This month is still under way, so judge it against last month up to the same point.
  const lastMonthStart = months[MONTHS - 2]
  const lastMonthSameDay = new Date(Math.min(lastMonthStart.getTime() + (now.getTime() - p.month.getTime()), p.month.getTime()))
  const lastMonthSoFar = bucket(paidRows, [lastMonthStart, lastMonthSameDay], (r) => r.paid_at, (r) => r.amount_pence)[0]
  const firstName = (user.name ?? "").split(" ")[0]
  const greeting = p.hour < 12 ? "Good morning" : p.hour < 18 ? "Good afternoon" : "Good evening"

  return {
    greeting: firstName ? `${greeting}, ${firstName}` : greeting,
    currency: workspace.currency,
    timezone: workspace.timezone,
    stats: {
      activeClients: active.count ?? 0,
      sessionsThisWeek: sessions.length,
      sessionsDone: sessions.filter((e) => new Date(e.ends_at) <= now).length,
      paidThisMonth: paidByMonth[MONTHS - 1],
      outstanding: sum(outstanding.data),
      outstandingCount: outstanding.data?.length ?? 0,
      newEnquiries: enquiries.count ?? 0,
    },
    trends: {
      // Clients active today, by when they started. Clients who have since left aren't counted.
      activeClients: trend(cumulative((clientStarts.data ?? []).map((c) => c.started_on ?? c.created_at), weeks)),
      paid: trend(paidByMonth, { current: paidByMonth[MONTHS - 1], previous: lastMonthSoFar }),
      enquiries: trend(bucket(enquiryHistory.data ?? [], weeks, (r) => r.received_at)),
    },
    requests: (requests.data ?? []).map((r) => ({
      id: r.id,
      name: r.from_name || r.from_email || "Someone",
      preview: r.subject || r.body?.replace(/\s+/g, " ").slice(0, 140) || null,
      said: r.body?.replace(/\s+/g, " ").trim().slice(0, 140) || null,
      when: formatWhen(r.received_at, workspace.timezone, now),
      unread: !r.read_at,
    })),
    upcoming: (upcoming.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      kind: e.kind,
      source: e.source,
      when: e.all_day ? formatWhen(e.starts_at, workspace.timezone, now).replace(/ \d{2}:\d{2}$/, "") : formatWhen(e.starts_at, workspace.timezone, now),
      meetUrl: e.meet_url,
      location: e.location,
      client: e.clients as { id: string; name: string; avatar_url: string | null } | null,
      checkInId: firstId(e.check_ins),
    })),
    // Only what a practice can't run without: keep it to these four. Anything else goes in `extras`.
    setup: [
      {
        key: "client", label: "Add your first client", description: "Bring in a client yourself, or import a list as a CSV.",
        cta: "Add client", done: (clientCount.count ?? 0) > 0, href: "/clients?new=1", logos: [] as string[],
      },
      training ? {
        key: "program", label: "Build a training plan", description: "Start from a template, then make it yours.",
        cta: "New training plan", done: (programCount.count ?? 0) > 0, href: "/training", logos: [] as string[],
      } : {
        key: "nutrition", label: "Create a nutrition plan", description: coachesFood(offers) ? "Set daily targets for your clients." : "Set what your clients take, and when.",
        cta: "New nutrition plan", done: (planCount.count ?? 0) > 0, href: "/nutrition", logos: [] as string[],
      },
      {
        // Either way of getting paid counts: card payments through Stripe, or bank transfers.
        key: "payments", label: "Choose how you get paid", description: "By card with Stripe, or by bank transfer.",
        cta: "Set up payments", done: Boolean(stripe.data?.charges_enabled) || Boolean(bank.data), href: "/billing?tab=methods", logos: ["/icons/stripe.png", "/icons/bank.svg"],
      },
      {
        key: "profile", label: "Publish your profile", description: "A public page with your services and an enquiry form.",
        cta: "Edit profile", done: workspace.profile_published, href: "/profile", logos: [] as string[],
      },
    ],
    // Worth having, but nobody needs them. Offered once the essentials are done.
    extras: [
      {
        key: "google", label: "Connect Google", description: "Sync your calendar and add Meet links to check-ins.",
        cta: "Connect", done: google.data?.status === "connected", href: "/calendar", logos: ["/icons/googlecalendar.png", "/icons/googlemeet.png"],
      },
      {
        key: "content", label: "Add some content", description: "Send Practice’s guides, or add your own videos and links.",
        cta: "Add content", done: (contentCount.count ?? 0) > 0, href: "/content", logos: ["/icons/googledocs.svg", "/icons/notion.png", "/icons/youtube.svg"],
      },
      {
        key: "waiver", label: "Set up a waiver", description: "Health questions and an agreement for clients to sign before they start.",
        cta: "Set up waiver", done: Boolean(waiver.data), href: "/settings?tab=waiver", logos: [] as string[],
      },
    ],
  }
}

export type HomeData = Awaited<ReturnType<typeof getHome>>

/** A one-to-one join comes back as an object or a one-item list depending on the relationship. */
function firstId(v: unknown): string | null {
  const x = Array.isArray(v) ? v[0] : v
  return x && typeof x === "object" && "id" in x ? String((x as { id: string }).id) : null
}
