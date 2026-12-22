"use client"

import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Video } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { CalEvent, CalView } from "@/lib/data/calendar"
import { formatTime, zonedParts } from "@/lib/format"
import { cn } from "@/lib/utils"
import { sideBySide } from "@/lib/calendar-layout"
import { EventDetails } from "./event-details"
import { EventDialog, type EventDraft } from "./event-dialog"
import { EmptyState } from "@/components/empty-state"
import { GoogleResult } from "@/components/integrations/google-result"

const HOURS_FROM = 6
const HOURS_TO = 22
const HOUR_PX = 48
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

export function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
function addMonths(date: string, n: number) {
  const [y, m] = date.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10)
}
function mondayOf(date: string) {
  const [y, m, d] = date.split("-").map(Number)
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return addDays(date, -((wd + 6) % 7))
}
function label(date: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))
}

/**
 * Practice's own events are in colour, by kind. What's only in Google Calendar is grey. Each has a pale fill
 * and a solid edge, and `key` is that edge's colour, for the legend.
 */
const KIND_STYLE: Record<string, { event: string; key: string }> = {
  session: { event: "bg-[#E6EEF9] text-[#1F3A5F] border-[#C9D8EE] border-l-3 border-l-[#5B8BD0]", key: "bg-[#5B8BD0]" },
  check_in: { event: "bg-[#E8F3EC] text-[#1E4D33] border-[#C8E2D2] border-l-3 border-l-[#4FA374]", key: "bg-[#4FA374]" },
  other: { event: "bg-[#F8EFDC] text-[#5C4419] border-[#EADCBD] border-l-3 border-l-[#D9A441]", key: "bg-[#D9A441]" },
}
const GOOGLE_STYLE = { event: "bg-muted text-foreground border-hairline border-l-3 border-l-[#A8A39A]", key: "bg-[#A8A39A]" }

/** An event from Google counts as Practice's once it's a session, a check-in or a client's, as on the homepage. */
function styleOf(e: CalEvent) {
  return e.source === "google" && e.kind === "other" && !e.client ? GOOGLE_STYLE.event : (KIND_STYLE[e.kind] ?? KIND_STYLE.other).event
}

export function CalendarView({
  view, date, today, timezone, events, clients, googleConnected, googleConnect,
}: {
  view: CalView
  date: string
  today: string
  timezone: string
  events: CalEvent[]
  clients: { id: string; name: string }[]
  googleConnected: boolean
  /** Whether this person can connect Google: it needs setting up, and only the owner can. */
  googleConnect: "ready" | "unavailable" | "owner"
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [draft, setDraft] = useState<EventDraft | null>(() => {
    if (params.get("new") !== "1") return null
    return { date: today, start: "09:00", kind: (params.get("kind") as EventDraft["kind"]) ?? "session", clientId: params.get("client") }
  })

  // The event being looked at, and the button it opened from. Found again by id, so it shows the latest.
  const [viewing, setViewing] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const viewed = viewing ? events.find((e) => e.id === viewing.id) : undefined
  // A click that only puts an open event away mustn't also start a new one in the slot under it.
  const dismissing = useRef(false)

  const go = (next: { view?: CalView; date?: string }) => {
    const p = new URLSearchParams()
    p.set("view", next.view ?? view)
    p.set("date", next.date ?? date)
    router.push(`${pathname}?${p}`, { scroll: false })
  }
  const step = (dir: 1 | -1) => go({ date: view === "month" ? addMonths(date, dir) : addDays(date, dir * (view === "week" ? 7 : 1)) })

  // Each event's local day and minutes, in the coach's timezone.
  // Anything over midnight, or lasting days, has a part on each day it touches.
  const placed = useMemo(() => events.flatMap((e): Placed[] => {
    const s = zonedParts(new Date(e.startsAt), timezone)
    const en = zonedParts(new Date(e.endsAt), timezone)
    const day = `${s.year}-${String(s.month).padStart(2, "0")}-${String(s.day).padStart(2, "0")}`
    const endDay = `${en.year}-${String(en.month).padStart(2, "0")}-${String(en.day).padStart(2, "0")}`
    const startMin = s.hour * 60 + s.minute
    const endMin = en.hour * 60 + en.minute
    const time = e.allDay ? "All day" : formatTime(e.startsAt, timezone)
    // Ending at midnight means the day before was the last.
    const last = endMin === 0 && endDay > day ? addDays(endDay, -1) : endDay
    const parts: Placed[] = []
    for (let d = day; d <= last && parts.length < 366; d = addDays(d, 1)) {
      const from = d === day ? startMin : 0
      const to = d === endDay ? endMin : 24 * 60
      parts.push({ e, day: d, startMin: from, endMin: to, time: d === day || e.allDay ? time : "Cont.", allDay: e.allDay || (from === 0 && to === 24 * 60) })
    }
    return parts
  }), [events, timezone])
  const byDay = useMemo(() => {
    const m = new Map<string, typeof placed>()
    for (const p of placed) m.set(p.day, [...(m.get(p.day) ?? []), p])
    return m
  }, [placed])

  const title = view === "month"
    ? label(date, { month: "long", year: "numeric" })
    : view === "week"
      ? `${label(mondayOf(date), { day: "numeric", month: "short" })} – ${label(addDays(mondayOf(date), 6), { day: "numeric", month: "short", year: "numeric" })}`
      : label(date, { weekday: "long", day: "numeric", month: "long" })

  const openEvent: OpenEvent = (e, anchor) => setViewing({ id: e.id, anchor })

  const editEvent = (e: CalEvent) => {
    setViewing(null)
    const s = zonedParts(new Date(e.startsAt), timezone)
    setDraft({
      id: e.id,
      title: e.title,
      kind: e.kind as EventDraft["kind"],
      clientId: e.client?.id ?? null,
      date: `${s.year}-${String(s.month).padStart(2, "0")}-${String(s.day).padStart(2, "0")}`,
      start: `${String(s.hour).padStart(2, "0")}:${String(s.minute).padStart(2, "0")}`,
      minutes: Math.max(5, Math.round((new Date(e.endsAt).getTime() - new Date(e.startsAt).getTime()) / 60_000)),
      location: e.location,
      meetUrl: e.meetUrl,
      notes: e.notes,
      checkInId: e.checkInId,
      allDay: e.allDay,
      source: e.source,
    })
  }

  const days = view === "day" ? [date] : Array.from({ length: 7 }, (_, i) => addDays(mondayOf(date), i))

  return (
    <div
      className="flex min-h-0 flex-col md:flex-1"
      onPointerDownCapture={() => { dismissing.current = Boolean(viewed) }}
      onClick={() => { dismissing.current = false }}
    >
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="outline" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft /></Button>
          <Button size="icon-sm" variant="outline" aria-label="Next" onClick={() => step(1)}><ChevronRight /></Button>
          <Button size="sm" variant="outline" onClick={() => go({ date: today })}>Today</Button>
        </div>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{title}</h2>
        <div className="hidden rounded-lg border border-hairline p-0.5 md:flex">
          {(["day", "week", "month"] as const).map((v) => (
            <button
              key={v}
              onClick={() => go({ view: v })}
              className={cn("rounded-md px-2.5 py-1 text-sm capitalize", v === view ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              {v}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setDraft({ date: date < today && view !== "day" ? today : date, start: "09:00", kind: "session", clientId: null })}>
          <Plus /> New event
        </Button>
      </div>
      {googleConnected || events.some((e) => e.source === "google") ? <Legend /> : null}
      <GoogleResult />
      {!googleConnected ? <ConnectGoogle state={googleConnect} /> : null}

      {/* Phone: agenda */}
      <div className="px-4 pb-6 md:hidden">
        <Agenda days={view === "month" ? Array.from({ length: 42 }, (_, i) => addDays(mondayOf(addMonths(date, 0).slice(0, 8) + "01"), i)).filter((d) => d.slice(0, 7) === date.slice(0, 7)) : days} byDay={byDay} today={today} onOpen={openEvent} />
      </div>

      <div className="hidden min-h-80 flex-1 md:flex md:flex-col">
        {view === "month" ? (
          <MonthGrid date={date} today={today} byDay={byDay} onOpen={openEvent} onDay={(d) => go({ view: "day", date: d })} />
        ) : (
          <TimeGrid days={days} today={today} byDay={byDay} onOpen={openEvent} onSlot={(d, h) => { if (!dismissing.current) setDraft({ date: d, start: `${String(h).padStart(2, "0")}:00`, kind: "session", clientId: null }) }} />
        )}
      </div>

      {viewing && viewed ? (
        <EventDetails key={viewed.id} event={viewed} anchor={viewing.anchor} timezone={timezone} onEdit={() => editEvent(viewed)} onClose={() => setViewing(null)} />
      ) : null}
      {draft ? <EventDialog draft={draft} clients={clients} googleConnected={googleConnected} onClose={() => {
        setDraft(null)
        if (params.get("new")) go({})
      }} /> : null}
    </div>
  )
}

type OpenEvent = (e: CalEvent, anchor: HTMLElement) => void
type Placed = { e: CalEvent; day: string; startMin: number; endMin: number; time: string; allDay: boolean }

const LEGEND = [
  { from: "Practice", kinds: [["Session", KIND_STYLE.session.key], ["Check-in", KIND_STYLE.check_in.key], ["Other", KIND_STYLE.other.key]] },
  { from: "Google Calendar", kinds: [["Event", GOOGLE_STYLE.key]] },
]

/** What the colours mean: where an event is from, then what kind it is. */
function Legend() {
  return (
    <dl aria-label="Event colours" className="flex flex-wrap items-center gap-x-8 gap-y-1.5 px-4 pb-3 text-xs sm:px-6">
      {LEGEND.map((g) => (
        <div key={g.from} className="flex items-center gap-3">
          <dt className="font-medium">{g.from}:</dt>
          {g.kinds.map(([label, key]) => (
            <dd key={label} className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className={cn("size-2.5 rounded-[3px]", key)} />{label}
            </dd>
          ))}
        </div>
      ))}
    </dl>
  )
}

function Chip({ p, onOpen }: { p: Placed; onOpen: OpenEvent }) {
  return (
    <button onClick={(ev) => onOpen(p.e, ev.currentTarget)} className={cn("block w-full truncate rounded border px-1.5 py-0.5 text-left text-xs", styleOf(p.e))}>
      <span className="tabular-nums opacity-70">{p.time}</span> {p.e.title}
    </button>
  )
}

function MonthGrid({ date, today, byDay, onOpen, onDay }: {
  date: string; today: string; byDay: Map<string, Placed[]>; onOpen: OpenEvent; onDay: (d: string) => void
}) {
  const first = date.slice(0, 8) + "01"
  const start = mondayOf(first)
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  return (
    <div className="min-h-0 flex-1 overflow-y-auto border-t border-hairline">
      <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-hairline bg-background text-xs text-muted-foreground">
        {WEEKDAYS.map((d) => <div key={d} className="px-2 py-1.5">{d}</div>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d) => {
          const list = byDay.get(d) ?? []
          return (
            <div key={d} className={cn("min-h-28 border-r border-b border-hairline p-1.5", d.slice(0, 7) !== date.slice(0, 7) && "bg-muted/30")}>
              <button onClick={() => onDay(d)} className={cn("mb-1 grid size-6 place-items-center rounded-full text-xs", d === today ? "bg-foreground font-semibold text-background" : "text-muted-foreground hover:bg-muted")}>
                {Number(d.slice(8))}
              </button>
              <div className="grid gap-0.5">
                {list.slice(0, 3).map((p) => <Chip key={p.e.id} p={p} onOpen={onOpen} />)}
                {list.length > 3 ? <button onClick={() => onDay(d)} className="px-1.5 text-left text-xs text-muted-foreground hover:underline">{list.length - 3} more</button> : null}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Where the times were scrolled to, so moving to the next week or day stays at the same time. */
let lastScroll = 0

function TimeGrid({ days, today, byDay, onOpen, onSlot }: {
  days: string[]; today: string; byDay: Map<string, Placed[]>; onOpen: OpenEvent; onSlot: (d: string, h: number) => void
}) {
  const hours = Array.from({ length: HOURS_TO - HOURS_FROM }, (_, i) => HOURS_FROM + i)
  const scroller = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (scroller.current) scroller.current.scrollTop = lastScroll }, [])
  return (
    <div ref={scroller} onScroll={(ev) => { lastScroll = ev.currentTarget.scrollTop }} className="min-h-0 flex-1 overflow-y-auto border-t border-hairline">
      {/* The days, and anything all day, stay put while the times scroll under them. */}
      <div className="sticky top-0 z-10 bg-background">
      <div className="grid border-b border-hairline" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div />
        {days.map((d) => (
          <div key={d} className="border-l border-hairline px-2 py-1.5 text-xs">
            <span className="text-muted-foreground">{label(d, { weekday: "short" })} </span>
            <span className={cn("font-medium", d === today && "rounded-full bg-foreground px-1.5 text-background")}>{Number(d.slice(8))}</span>
          </div>
        ))}
      </div>
      {days.some((d) => byDay.get(d)?.some((p) => p.allDay)) ? (
        <div className="grid border-b border-hairline" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
          <div className="py-1.5 pr-2 text-right text-[11px] text-muted-foreground">All day</div>
          {days.map((d) => (
            <div key={d} className="grid content-start gap-0.5 border-l border-hairline p-1">
              {(byDay.get(d) ?? []).filter((p) => p.allDay).map((p) => (
                <button key={p.e.id} onClick={(ev) => onOpen(p.e, ev.currentTarget)} className={cn("block w-full truncate rounded border px-1.5 py-0.5 text-left text-xs", styleOf(p.e))}>{p.e.title}</button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
      </div>
      <div className="grid" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div>
          {hours.map((h) => <div key={h} style={{ height: HOUR_PX }} className="pr-2 text-right text-[11px] text-muted-foreground tabular-nums">{String(h).padStart(2, "0")}:00</div>)}
        </div>
        {days.map((d) => (
          <div key={d} className="relative border-l border-hairline">
            {hours.map((h) => (
              <button key={h} aria-label={`New event ${d} ${h}:00`} onClick={() => onSlot(d, h)} style={{ height: HOUR_PX }} className="block w-full border-b border-hairline/60 hover:bg-muted/40" />
            ))}
            {sideBySide((byDay.get(d) ?? []).filter((p) => !p.allDay)).map(({ item: p, column, columns }) => {
              const top = Math.max(0, (p.startMin - HOURS_FROM * 60) / 60) * HOUR_PX
              const bottom = Math.min(HOURS_TO * 60, Math.max(p.endMin, p.startMin + 20) - 0)
              const height = Math.max(20, ((bottom - Math.max(p.startMin, HOURS_FROM * 60)) / 60) * HOUR_PX - 2)
              if (p.endMin <= HOURS_FROM * 60 || p.startMin >= HOURS_TO * 60) return null
              return (
                <button
                  key={p.e.id}
                  onClick={(ev) => onOpen(p.e, ev.currentTarget)}
                  style={{ top, height, left: `calc(${(column / columns) * 100}% + 4px)`, width: `calc(${100 / columns}% - ${columns > 1 ? 6 : 8}px)` }}
                  className={cn("absolute overflow-hidden rounded-md border px-1.5 py-1 text-left text-xs", styleOf(p.e))}
                >
                  <div className="truncate font-medium">{p.e.title}</div>
                  <div className="truncate opacity-70">{p.time}{p.e.meetUrl ? " · Meet" : p.e.location ? ` · ${p.e.location}` : ""}</div>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function Agenda({ days, byDay, today, onOpen }: { days: string[]; byDay: Map<string, Placed[]>; today: string; onOpen: OpenEvent }) {
  const withEvents = days.filter((d) => byDay.get(d)?.length)
  if (!withEvents.length) return <EmptyState icon={CalendarDays} title="Nothing booked" size="compact">Sessions and check-ins you book show up here.</EmptyState>
  return (
    <div className="grid gap-4">
      {withEvents.map((d) => (
        <section key={d}>
          <h3 className={cn("mb-1.5 text-xs font-medium text-muted-foreground", d === today && "text-foreground")}>
            {d === today ? "Today · " : ""}{label(d, { weekday: "long", day: "numeric", month: "long" })}
          </h3>
          <ul className="grid gap-1.5">
            {(byDay.get(d) ?? []).map((p) => (
              <li key={p.e.id}>
                <button onClick={(ev) => onOpen(p.e, ev.currentTarget)} className={cn("flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm", styleOf(p.e))}>
                  <span className="w-12 shrink-0 tabular-nums">{p.time}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{p.e.title}</span>
                  {p.e.meetUrl ? <Video className="size-4 shrink-0" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/* Shown until Google is connected: connect it right here, off to Google and straight back. */
function ConnectGoogle({ state }: { state: "ready" | "unavailable" | "owner" }) {
  return (
    <div className="mx-4 mb-4 sm:mx-6">
      <div className="relative overflow-hidden rounded-2xl border border-[#DCE6F5] bg-gradient-to-br from-[#EEF4FE] via-[#F7F9FE] to-[#EEF7F1] p-5 sm:p-6">
        {/* faint calendar grid behind the content */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(#4285F40d_1px,transparent_1px),linear-gradient(90deg,#4285F40d_1px,transparent_1px)] bg-[size:28px_28px] [mask-image:linear-gradient(90deg,transparent,black_60%)]" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:gap-8">
          {/* Practice and Google Calendar, kept in step */}
          <div aria-hidden className="flex shrink-0 items-center gap-2.5">
            <img src="/icon.svg" alt="" className="size-12 rounded-xl shadow-sm" />
            <svg width="40" height="20" viewBox="0 0 40 20" className="text-[#4285F4]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7h30m-4-4 4 4-4 4" />
              <path d="M36 13H6m4 4-4-4 4-4" opacity=".55" />
            </svg>
            <span className="relative">
              <img src="/icons/googlecalendar.png" alt="" className="size-12 rounded-xl bg-white shadow-sm ring-1 ring-black/5" />
              {/* One fine grey edge, so it stands off the Calendar icon behind it. */}
              <span className="absolute -right-2.5 -bottom-2.5 grid size-7 place-items-center rounded-lg bg-white shadow-sm ring-1 ring-black/10">
                <img src="/icons/googlemeet.png" alt="" className="size-5 object-contain" />
              </span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold">Connect Google Calendar</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Keep Practice and your Google Calendar in step, so you only ever look in one place.
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium text-foreground/80">
              {["Two-way sync", "Meet links on online check-ins", "Your existing events"].map((t) => (
                <li key={t} className="rounded-full bg-white/80 px-2.5 py-1 ring-1 ring-black/5">{t}</li>
              ))}
            </ul>
          </div>
          {state === "ready" ? (
            <Button className="self-start md:self-center" asChild>
              {/* A plain link, not client navigation: the route sends the browser on to Google. */}
              <a href="/api/google/connect?next=/calendar"><GoogleG /> Connect Google</a>
            </Button>
          ) : (
            <div className="self-start text-sm text-muted-foreground md:self-center">
              {state === "owner" ? "Ask the practice owner to connect Google." : "Coming soon"}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** Google's "G" on its white tile, so it reads on the dark button. */
function GoogleG() {
  return <img src="/icons/google.svg" alt="" className="size-[18px]" />
}
