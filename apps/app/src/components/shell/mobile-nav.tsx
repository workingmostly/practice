"use client"

import { Suspense, use, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LifeBuoy, Menu, Search } from "lucide-react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ALL_NAV, HELP_URL, MOBILE_TABS } from "@/lib/nav"
import type { NavMeta } from "@/lib/nav-meta"
import type { Offers } from "@/lib/offers"
import { cn } from "@/lib/utils"
import { NavLinks } from "./nav-links"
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
          className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", inMore ? "text-foreground" : "text-muted-foreground")}
        >
          <Menu className="size-[22px]" strokeWidth={inMore ? 2.1 : 1.8} />
          More
        </button>
      </nav>

      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[calc(16px+env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <NavLinks meta={meta} offers={offers} forceExpanded onNavigate={() => setMore(false)} />
            <a href={HELP_URL} target="_blank" rel="noreferrer" className="mt-4 flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-muted-foreground">
              <LifeBuoy className="size-[17px]" /> Help centre
            </a>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function Badge({ meta }: { meta: Promise<NavMeta> }) {
  const n = use(meta).inbox
  return n ? (
    <span className="absolute top-2 left-1/2 ml-2 min-w-[18px] rounded-full bg-brand px-1 text-center text-[10px] leading-[18px] font-semibold text-white">{n}</span>
  ) : null
}
