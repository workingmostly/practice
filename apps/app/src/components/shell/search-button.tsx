"use client"

import { Search } from "lucide-react"
import { Kbd } from "@/components/ui/kbd"
import { cn } from "@/lib/utils"
import { usePalette } from "./palette-context"
import { sidebarFade, useSidebar } from "./sidebar-frame"
import { SidebarTip } from "./sidebar-tip"

export function SearchButton() {
  const { setOpen } = usePalette()
  const { collapsed } = useSidebar()
  // One field in both states: the icon is pinned where the nav icons sit, and the field narrows
  // with the sidebar into a square, so search stays in the collapsed rail.
  return (
    <SidebarTip collapsed={collapsed} label={<>Search <Kbd>⌘K</Kbd></>}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="flex h-9 w-full min-w-0 items-center gap-2 overflow-hidden rounded-lg border border-sidebar-border bg-background pr-2.5 pl-[10px] text-sm whitespace-nowrap text-muted-foreground shadow-[0_1px_2px_rgba(17,17,17,.04)] transition-colors hover:border-ring/60 hover:text-foreground"
      >
        <Search className="size-[18px] shrink-0" />
        <span className={cn("flex min-w-0 flex-1 items-center gap-2", sidebarFade(collapsed))}>
          <span className="flex-1 text-left">Search</span>
          <span className="flex gap-0.5">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
        </span>
      </button>
    </SidebarTip>
  )
}
