"use client"

import { createContext, use, useSyncExternalStore } from "react"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { cn } from "@/lib/utils"

const SidebarContext = createContext({ collapsed: false })
export const useSidebar = () => use(SidebarContext)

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
export function SidebarFrame({ top, nav, bottom }: { top: React.ReactNode; nav: React.ReactNode; bottom: React.ReactNode }) {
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
          "hidden shrink-0 flex-col gap-4 overflow-y-auto px-3 pt-3 pb-3 transition-[width] duration-200 md:flex",
          collapsed ? "w-[64px]" : "w-[260px]",
        )}
      >
        <div className="grid gap-3">{top}</div>
        <div className="flex-1">{nav}</div>
        <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "justify-between")}>
          {bottom}
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>
      </aside>
    </SidebarContext>
  )
}
