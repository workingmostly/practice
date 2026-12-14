"use client"

import { LifeBuoy } from "lucide-react"
import { HELP_URL } from "@/lib/nav"
import { cn } from "@/lib/utils"
import { useSidebar } from "./sidebar-frame"

export function HelpLink() {
  const { collapsed } = useSidebar()
  return (
    <a
      href={HELP_URL}
      target="_blank"
      rel="noreferrer"
      aria-label={collapsed ? "Help centre" : undefined}
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
        collapsed && "w-9 justify-center px-0",
      )}
    >
      <LifeBuoy className="size-[17px] text-muted-foreground" />
      {collapsed ? null : "Help centre"}
    </a>
  )
}
