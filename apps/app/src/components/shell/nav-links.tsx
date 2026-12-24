"use client"

import { Suspense, use, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { EVENT_KINDS } from "@/components/calendar/event-kinds"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NAV_GROUPS, showsItem, type NavItem } from "@/lib/nav"
import type { NavMeta } from "@/lib/nav-meta"
import type { Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"
import { SIDEBAR_MOTION, sidebarFade, useSidebar } from "./sidebar-frame"

type Props = { meta: Promise<NavMeta>; offers: Promise<Offers>; onNavigate?: () => void; forceExpanded?: boolean }

/**
 * The address is only known at request time on pages like /training/[id], so the list
 * first renders with nothing highlighted, then the live version marks the current page.
 */
export function NavLinks(props: Props) {
  return (
    <Suspense fallback={<NavList {...props} pathname="" />}>
      <LiveNavLinks {...props} />
    </Suspense>
  )
}

function LiveNavLinks(props: Props) {
  return <NavList {...props} pathname={usePathname()} />
}

function NavList({ meta, offers, onNavigate, forceExpanded = false, pathname }: Props & { pathname: string }) {
  const collapsed = useSidebar().collapsed && !forceExpanded
  const isActive = (item: NavItem) => Boolean(pathname) && (pathname === item.href || pathname.startsWith(item.href + "/"))

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label ?? "top"}>
          {group.label === null ? null : <>
          {/* Same height in both states, so nothing below shifts. The heading and a short rule crossfade
              in one movement, on the same timing and easing as the sidebar's width, so they move with it. */}
          <div className="relative mb-1 h-5" aria-hidden={collapsed}>
            <p
              className={cn(
                "absolute inset-y-0 left-[11px] flex items-center text-xs font-medium whitespace-nowrap text-muted-foreground",
                sidebarFade(collapsed),
              )}
            >
              {group.label}
            </p>
            <span
              className={cn(
                "absolute top-1/2 left-[11px] h-px w-[18px] origin-left bg-sidebar-border transition-[opacity,scale]",
                SIDEBAR_MOTION,
                collapsed ? "scale-x-100 opacity-100" : "scale-x-50 opacity-0",
              )}
            />
          </div>
          </>}
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
            {group.items.map((item) => {
              const row = <NavRow key={item.key} item={item} active={isActive(item)} meta={meta} collapsed={collapsed} onNavigate={onNavigate} />
              if (!item.needs) return row
              // Shown while the practice loads (most coach both), then hidden if they don't coach it.
              return (
                <Suspense key={item.key} fallback={row}>
                  <Gate offers={offers} item={item}>{row}</Gate>
                </Suspense>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function NavRow({
  item, active, meta, collapsed, onNavigate, accent = false,
}: { item: NavItem; active: boolean; meta: Promise<NavMeta>; collapsed: boolean; onNavigate?: () => void; accent?: boolean }) {
  const Icon = item.icon
  // Whether this item's tooltip is showing. Only ever true while the sidebar is collapsed: hovering an item
  // while it's expanded must not leave it set, or every hovered item's tooltip pops up on collapsing.
  const [tip, setTip] = useState(false)
  if (tip && !collapsed) setTip(false)
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        // Icon pinned 11px in: centred in the 40px collapsed rail and in the same place when expanded.
        "group flex h-9 items-center gap-2.5 overflow-hidden rounded-lg pr-1.5 pl-[11px] text-sm font-medium whitespace-nowrap transition-[background-color,box-shadow,color]",
        active
          ? "bg-background text-foreground shadow-[0_0_0_1px_rgba(17,17,17,.04),0_1px_3px_rgba(17,17,17,.08)]"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
        accent && "text-brand hover:text-brand",
      )}
    >
      <span className="relative shrink-0">
        <Icon className={cn("size-[18px]", !active && !accent && "text-muted-foreground group-hover:text-foreground")} />
        <Suspense fallback={null}>
          <IconBadge meta={meta} k={item.key} collapsed={collapsed} />
        </Suspense>
      </span>
      <span className={cn("flex min-w-0 flex-1 items-center gap-2", sidebarFade(collapsed))}>
        <span className="truncate">{item.label}</span>
        <Suspense fallback={null}>
          <Meta meta={meta} k={item.key} />
        </Suspense>
      </span>
    </Link>
  )
  return (
    <li>
      {/* Always wrapped, and only allowed to open when collapsed: swapping the wrapper in and out
          would rebuild the link, and a rebuilt link can't fade its label. */}
      <Tooltip open={collapsed && tip} onOpenChange={(v) => setTip(collapsed && v)}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">
          {item.label}
          <Suspense fallback={null}><TipNote meta={meta} k={item.key} /></Suspense>
        </TooltipContent>
      </Tooltip>
    </li>
  )
}

function Gate({ offers, item, children }: { offers: Promise<Offers>; item: NavItem; children: React.ReactNode }) {
  return showsItem(item, use(offers)) ? children : null
}

type MetaProps = { meta: Promise<NavMeta>; k: NavItem["key"] }

/**
 * Beside the item's name: a count or, for the calendar, the next event as its kind's icon and the time. Either way the same solid orange the
 * icon wears when the sidebar is collapsed. No tabular-nums: its "1" has a wide foot, which looks off-centre in a circle.
 */
function Meta({ meta, k }: MetaProps) {
  const all = use(meta)
  const value = all[k]
  if (!value) return null
  const pill = "flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] leading-none font-semibold text-white"
  if (k !== "calendar" || !all.next) return <span className={cn(pill, "px-1")}>{value}</span>
  const { kind, time } = all.next
  // Anything else on the calendar has the calendar's own icon, which is already on this row: just its time, then.
  const Icon = kind === "other" ? null : EVENT_KINDS[kind as keyof typeof EVENT_KINDS]?.icon
  return (
    <span title={value} className={cn(pill, "gap-1 px-1.5")}>
      {Icon ? <Icon aria-hidden className="size-2.5" strokeWidth={2.5} /> : null}
      <span className="sr-only">{value}</span>
      <span aria-hidden>{time}</span>
    </span>
  )
}

/**
 * On the icon's corner once the sidebar is collapsed: always a count. For the calendar that's what's still to
 * come today; the tooltip has the next one. Hidden from screen readers, which still get the label.
 */
function IconBadge({ meta, k, collapsed }: MetaProps & { collapsed: boolean }) {
  const all = use(meta)
  const count = k === "calendar" ? all.today : parseInt(all[k] ?? "", 10)
  if (!count) return null
  return (
    <span
      aria-hidden
      className={cn(
        "absolute flex items-center justify-center rounded-full bg-brand text-[9px] leading-none font-semibold text-white ring-2 transition-[opacity,scale]",
        "-top-1.5 left-[11px] h-3.5 min-w-3.5 px-[3px]",
        SIDEBAR_MOTION,
        collapsed ? "ring-sidebar" : "scale-50 opacity-0 ring-transparent",
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  )
}

function TipNote({ meta, k }: MetaProps) {
  const value = use(meta)[k]
  return value ? <span className="ml-1.5 opacity-70">{value}</span> : null
}
