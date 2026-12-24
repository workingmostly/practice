"use client"

import { Suspense, use, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUpRight, ChevronRight, LayoutGrid, LifeBuoy, Mail, MessageSquareHeart, Search, Settings } from "lucide-react"
import { openFeedback } from "@/components/feedback/feedback-dialog"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { ALL_NAV, HELP_URL, MOBILE_TABS, NAV_GROUPS, showsItem, type NavItem } from "@/lib/nav"
import type { NavMeta } from "@/lib/nav-meta"
import type { Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"
import { usePalette } from "./palette-context"

/** Phones: a slim top bar (business menu and search) and a bottom tab bar. */
export function MobileTopBar({ menu }: { menu: React.ReactNode }) {
  const { setOpen } = usePalette()
  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-sidebar px-3 pt-[env(safe-area-inset-top)] md:hidden">
      <div className="min-w-0 flex-1">{menu}</div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent"
      >
        <Search className="size-5" />
      </button>
    </header>
  )
}

type BarProps = { meta: Promise<NavMeta>; offers: Promise<Offers> }

export function MobileTabBar(props: BarProps) {
  return (
    <Suspense fallback={<TabBar {...props} pathname="" />}>
      <LiveTabBar {...props} />
    </Suspense>
  )
}

function LiveTabBar(props: BarProps) {
  return <TabBar {...props} pathname={usePathname()} />
}

function TabBar({ meta, offers, pathname }: BarProps & { pathname: string }) {
  const [more, setMore] = useState(false)
  const tabs = ALL_NAV.filter((i) => MOBILE_TABS.includes(i.key))
  const inMore = Boolean(pathname) && !tabs.some((t) => pathname.startsWith(t.href))

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs.map((t) => {
          const active = Boolean(pathname) && pathname.startsWith(t.href)
          const Icon = t.icon
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", active ? "text-foreground" : "text-muted-foreground")}
            >
              <Icon className="size-[22px]" strokeWidth={active ? 2.1 : 1.8} />
              {t.label}
              {t.key === "inbox" ? (
                <Suspense fallback={null}>
                  <Badge meta={meta} />
                </Suspense>
              ) : null}
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-expanded={more}
          className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", inMore || more ? "text-foreground" : "text-muted-foreground")}
        >
          <LayoutGrid className="size-[22px]" strokeWidth={inMore || more ? 2.1 : 1.8} />
          More
        </button>
      </nav>

      {/* More: a drawer of what isn't in the bar, as big tiles in the sidebar's groups, then Settings and
          Help as rows. A grab handle, no title bar: swipe or tap outside to close. */}
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-3xl border-0 px-4 pt-2.5 pb-[calc(20px+env(safe-area-inset-bottom))]">
          <span aria-hidden className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-foreground/15" />
          <SheetTitle className="sr-only">More</SheetTitle>
          <SheetDescription className="sr-only">The rest of Practice</SheetDescription>
          <Suspense fallback={null}>
            <MoreTiles meta={meta} offers={offers} pathname={pathname} onNavigate={() => setMore(false)} />
          </Suspense>
          <ul className="mt-3 overflow-hidden rounded-2xl bg-muted/60">
            <MoreRow href="/settings" icon={<Settings />} label="Settings" active={pathname.startsWith("/settings")} onNavigate={() => setMore(false)} />
            <MoreRow href={HELP_URL} icon={<LifeBuoy />} label="Help centre" external onNavigate={() => setMore(false)} />
            <MoreButton icon={<Mail />} label="Contact support" onClick={() => { setMore(false); openFeedback("support") }} />
            <MoreButton icon={<MessageSquareHeart />} label="Feedback" onClick={() => { setMore(false); openFeedback("feedback") }} />
          </ul>
        </SheetContent>
      </Sheet>
    </>
  )
}

function Badge({ meta }: { meta: Promise<NavMeta> }) {
  const n = use(meta).inbox
  return n ? (
    <span className="absolute top-2 left-1/2 ml-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-white">{n}</span>
  ) : null
}

function MoreTiles({ meta, offers, pathname, onNavigate }: { meta: Promise<NavMeta>; offers: Promise<Offers>; pathname: string; onNavigate: () => void }) {
  const m = use(meta)
  const o = use(offers)
  // One grid in the sidebar's order: with only a few pages left over, group headings would just leave gaps.
  const items = NAV_GROUPS.flatMap((g) => g.items).filter((i) => !MOBILE_TABS.includes(i.key) && showsItem(i, o))
  return (
    <ul className="grid grid-cols-3 gap-2">
      {items.map((item) => <Tile key={item.key} item={item} note={m[item.key]} active={pathname === item.href || pathname.startsWith(item.href + "/")} onNavigate={onNavigate} />)}
    </ul>
  )
}

function Tile({ item, note, active, onNavigate }: { item: NavItem; note?: string; active: boolean; onNavigate: () => void }) {
  const Icon = item.icon
  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-[92px] flex-col justify-between rounded-2xl p-3 transition-colors active:scale-[.98]",
          active ? "bg-foreground text-background" : "bg-muted/60 text-foreground active:bg-muted",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={1.8} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{item.label}</span>
          {/* Always a line for the note, so every label sits at the same height. */}
          <span className={cn("block h-4 truncate text-[11px]/4", active ? "text-background/70" : "font-medium text-brand-text")}>{note}</span>
        </span>
      </Link>
    </li>
  )
}

function MoreButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <li className="border-b border-background/70 last:border-0">
      <button type="button" onClick={onClick} className="flex h-12 w-full items-center gap-3 px-4 text-left text-sm font-medium [&>svg:first-child]:size-5 [&>svg:first-child]:text-muted-foreground">
        {icon}<span className="flex-1">{label}</span><ChevronRight className="size-4 text-muted-foreground/60" />
      </button>
    </li>
  )
}

function MoreRow({ href, icon, label, active, external, onNavigate }: { href: string; icon: React.ReactNode; label: string; active?: boolean; external?: boolean; onNavigate: () => void }) {
  const cls = "flex h-12 items-center gap-3 px-4 text-sm font-medium [&>svg:first-child]:size-5 [&>svg:first-child]:text-muted-foreground"
  const Arrow = external ? ArrowUpRight : ChevronRight
  const inner = <>{icon}<span className="flex-1">{label}</span><Arrow className="size-4 text-muted-foreground/60" /></>
  return (
    <li className="border-b border-background/70 last:border-0">
      {external ? (
        <a href={href} target="_blank" rel="noreferrer" onClick={onNavigate} className={cls}>{inner}</a>
      ) : (
        <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cls}>{inner}</Link>
      )}
    </li>
  )
}
