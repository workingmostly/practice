"use client"

import { Search } from "lucide-react"
import { Kbd } from "@/components/ui/kbd"
import { usePalette } from "./palette-context"
import { useSidebar } from "./sidebar-frame"

export function SearchButton() {
  const { setOpen } = usePalette()
  const { collapsed } = useSidebar()
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
      >
        <Search className="size-4" />
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background px-2.5 text-sm text-muted-foreground shadow-[0_1px_2px_rgba(17,17,17,.04)] transition-colors hover:border-ring/60"
    >
      <Search className="size-4" />
      <span className="flex-1 text-left">Search</span>
      <span className="flex gap-0.5">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  )
}
