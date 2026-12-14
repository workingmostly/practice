"use client"

import { Suspense, use } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NAV_GROUPS, TODAY, type NavItem } from "@/lib/nav"
import type { NavMeta } from "@/lib/nav-meta"
import { cn } from "@/lib/utils"
import { useSidebar } from "./sidebar-frame"

export function NavLinks({ meta, onNavigate, forceExpanded = false }: { meta: Promise<NavMeta>; onNavigate?: () => void; forceExpanded?: boolean }) {
  const pathname = usePathname()
  const collapsed = useSidebar().collapsed && !forceExpanded
  const isActive = (item: NavItem) => item.key !== "today" && (pathname === item.href || pathname.startsWith(item.href + "/"))

  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      <ul className="grid gap-0.5">
        <NavRow item={TODAY} active={false} meta={meta} collapsed={collapsed} onNavigate={onNavigate} accent />
      </ul>
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          {collapsed ? (
            <div className="mx-auto mb-1.5 h-px w-5 bg-sidebar-border" />
          ) : (
            <p className="mb-1 px-2.5 text-xs font-medium text-muted-foreground">{group.label}</p>
          )}
          <ul className="grid gap-0.5">
            {group.items.map((item) => (
              <NavRow key={item.key} item={item} active={isActive(item)} meta={meta} collapsed={collapsed} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function NavRow({
  item, active, meta, collapsed, onNavigate, accent = false,
}: { item: NavItem; active: boolean; meta: Promise<NavMeta>; collapsed: boolean; onNavigate?: () => void; accent?: boolean }) {
  const Icon = item.icon
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-[background-color,box-shadow,color]",
        collapsed && "justify-center px-0",
        active
          ? "bg-background text-foreground shadow-[0_0_0_1px_rgba(17,17,17,.04),0_1px_3px_rgba(17,17,17,.08)]"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground",
        accent && "text-brand hover:text-brand",
      )}
    >
      <Icon className={cn("size-[17px] shrink-0", !active && !accent && "text-muted-foreground group-hover:text-foreground")} />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span className="flex-1 truncate">{item.label}</span>}
      {collapsed ? null : (
        <Suspense fallback={null}>
          <Meta meta={meta} k={item.key} />
        </Suspense>
      )}
    </Link>
  )
  return (
    <li>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      ) : (
        link
      )}
    </li>
  )
}

function Meta({ meta, k }: { meta: Promise<NavMeta>; k: NavItem["key"] }) {
  const value = use(meta)[k]
  return value ? <span className="text-xs font-normal text-muted-foreground tabular-nums">{value}</span> : null
}
