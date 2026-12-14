"use client"

import { createContext, use, useSyncExternalStore } from "react"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { cn } from "@/lib/utils"

const SidebarContext = createContext({ collapsed: false })
export const useSidebar = () => use(SidebarContext)

/**
 * Text in the sidebar fades rather than disappearing, so nothing reflows while the width animates.
 * It fades out at once when collapsing, and back in only once there's room again when expanding.
 */
export const sidebarFade = (collapsed: boolean) =>
  cn("transition-opacity", collapsed ? "opacity-0 duration-100" : "opacity-100 delay-150 duration-150")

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

/** The desktop sidebar. Collapses to icons; the choice is remembered on this device. */
export function SidebarFrame({ menu, search, nav, bottom }: { menu: React.ReactNode; search: React.ReactNode; nav: React.ReactNode; bottom: React.ReactNode }) {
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
          "hidden shrink-0 flex-col gap-4 overflow-hidden px-3 pt-3 pb-3 transition-[width] duration-200 ease-out md:flex",
          collapsed ? "w-[64px]" : "w-[260px]",
        )}
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {menu}
          {search}
        </div>
        {/* Only the links scroll. */}
        <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3">{nav}</div>
        {/* The toggle is the last row, styled like Help, so it sits in one fixed place in both states. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-0.5">
          {bottom}
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : undefined}
            className="flex h-9 items-center gap-2.5 overflow-hidden rounded-lg pr-2.5 pl-[11px] text-sm font-medium whitespace-nowrap text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="size-[18px] shrink-0 text-muted-foreground" /> : <PanelLeftClose className="size-[18px] shrink-0 text-muted-foreground" />}
            <span className={sidebarFade(collapsed)}>Collapse</span>
          </button>
        </div>
      </aside>
    </SidebarContext>
  )
}
