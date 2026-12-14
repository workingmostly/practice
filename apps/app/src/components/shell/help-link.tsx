"use client"

import { LifeBuoy } from "lucide-react"
import { HELP_URL } from "@/lib/nav"
import { sidebarFade, useSidebar } from "./sidebar-frame"

export function HelpLink() {
  const { collapsed } = useSidebar()
  return (
    <a
      href={HELP_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={collapsed ? "Help centre" : undefined}
      className="flex h-9 items-center gap-2.5 overflow-hidden rounded-lg pr-2.5 pl-[11px] text-sm font-medium whitespace-nowrap text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
    >
      <LifeBuoy className="size-[18px] shrink-0 text-muted-foreground" />
      <span className={sidebarFade(collapsed)}>Help centre</span>
    </a>
  )
}
