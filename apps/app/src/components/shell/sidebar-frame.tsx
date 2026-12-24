"use client"

import { createContext, use, useSyncExternalStore } from "react"
import { ArrowUpRight, LifeBuoy, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { HELP_URL } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { SidebarTip } from "./sidebar-tip"

const SidebarContext = createContext({ collapsed: false })
export const useSidebar = () => use(SidebarContext)

/**
 * One timing for everything that moves when the sidebar opens or closes: a quick start and a soft
 * settle, so it feels snappy without snapping. The width, every label and the section rules all use it,
 * so they move as one piece.
 */
export const SIDEBAR_MOTION = "duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]"

/**
 * Text in the sidebar fades in step with the width rather than disappearing, so nothing reflows:
 * collapsing, it fades as the edge clips it; expanding, it's revealed as the edge opens.
 */
export const sidebarFade = (collapsed: boolean) =>
  cn("transition-opacity", SIDEBAR_MOTION, collapsed && "opacity-0")

const KEY = "practice:sidebar-collapsed"
const EVENT = "practice:sidebar"

// The collapsed choice lives in localStorage; this lets React read it without an effect.
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener(EVENT, cb)
  }
}
const read = () => localStorage.getItem(KEY) === "1"

const FOOT_ROW = "group flex h-9 items-center gap-2.5 overflow-hidden rounded-lg pr-2.5 pl-[11px] text-sm font-medium whitespace-nowrap text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground"

/** The desktop sidebar. Collapses to icons; the choice is remembered on this device. */
export function SidebarFrame({ menu, search, nav, feature }: { menu: React.ReactNode; search: React.ReactNode; nav: React.ReactNode; feature?: React.ReactNode }) {
  const collapsed = useSyncExternalStore(subscribe, read, () => false)
  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? "0" : "1")
    window.dispatchEvent(new Event(EVENT))
  }

  return (
    <SidebarContext value={{ collapsed }}>
      <aside
        data-collapsed={collapsed}
        className={cn(
          "hidden shrink-0 flex-col gap-4 overflow-hidden px-3 pt-3 pb-3 transition-[width] md:flex",
          SIDEBAR_MOTION,
          collapsed ? "w-[64px]" : "w-[232px]",
        )}
      >
        <div className="relative z-10 grid grid-cols-[minmax(0,1fr)] gap-3">
          {menu}
          {search}
        </div>
        {/*
          Only the links scroll. They start halfway up behind the search box, so they slip under it. The card floats over the end of them: it's sticky, so links pass underneath
          and the last one still scrolls clear. The strip behind its lower half hides them below it.
        */}
        <div className="scroll-fade -mx-3 -mt-[34px] -mb-4 flex min-h-0 flex-1 scroll-pt-10 flex-col overflow-y-auto px-3 pt-[34px]">
          <div className="flex-1 shrink-0 basis-auto pb-4">{nav}</div>
          <div data-floating className="sticky bottom-0 z-10 shrink-0 pb-3 before:absolute before:inset-x-0 before:bottom-0 before:-z-10 before:h-1/2 before:bg-sidebar empty:hidden">{feature}</div>
        </div>
        {/* The toggle is the last row, so it sits in one fixed place in both states, with the help centre above it. */}
        <div className="relative grid grid-cols-[minmax(0,1fr)] gap-0.5">
          <HelpLink collapsed={collapsed} />
          <SidebarTip collapsed={collapsed} label="Expand">
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={FOOT_ROW}
            >
              {collapsed ? <PanelLeftOpen className="size-[18px] shrink-0 text-muted-foreground group-hover:text-foreground" /> : <PanelLeftClose className="size-[18px] shrink-0 text-muted-foreground group-hover:text-foreground" />}
              <span className={sidebarFade(collapsed)}>Collapse</span>
            </button>
          </SidebarTip>
        </div>
      </aside>
    </SidebarContext>
  )
}

/** The help centre is on the website, so it opens in a new tab, and the arrow says so. */
function HelpLink({ collapsed }: { collapsed: boolean }) {
  return (
    <SidebarTip collapsed={collapsed} label={<>Help centre <ArrowUpRight aria-hidden className="size-3" /></>}>
      <a href={HELP_URL} target="_blank" rel="noreferrer" className={FOOT_ROW}>
        <LifeBuoy className="size-[18px] shrink-0 text-muted-foreground group-hover:text-foreground" />
        <span className={cn("flex items-center gap-1", sidebarFade(collapsed))}>
          Help centre <span className="sr-only">(opens in a new tab)</span>
          <ArrowUpRight aria-hidden className="size-3.5 text-muted-foreground" />
        </span>
      </a>
    </SidebarTip>
  )
}
