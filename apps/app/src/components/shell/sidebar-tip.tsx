"use client"

import { useState } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/**
 * The tooltip that names something in the sidebar once it's collapsed to icons. Always wrapped, and only allowed
 * to open when collapsed: swapping the wrapper in and out would rebuild what's inside, which then couldn't fade its label.
 */
export function SidebarTip({ collapsed, label, children }: { collapsed: boolean; label: React.ReactNode; children: React.ReactElement }) {
  // Only ever true while collapsed: hovering while expanded must not leave it set, or it pops up on collapsing.
  const [tip, setTip] = useState(false)
  if (tip && !collapsed) setTip(false)
  return (
    <Tooltip open={collapsed && tip} onOpenChange={(v) => setTip(collapsed && v)}>
      {/* Closing a menu or the search hands focus back here. That shouldn't show the tooltip, but tabbing to it should. */}
      <TooltipTrigger asChild onFocus={(e) => { if (!e.currentTarget.matches(":focus-visible")) e.preventDefault() }}>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}
