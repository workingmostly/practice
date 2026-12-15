"use client"

import Link from "next/link"
import { useTheme } from "next-themes"
import { ChevronsUpDown, ExternalLink, LifeBuoy, LogOut, Monitor, Moon, Settings, ShieldCheck, Sun } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InstallMenuItem } from "@/components/install/install-guide"
import { HELP_URL } from "@/lib/nav"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import { signOut } from "./actions"
import { sidebarFade, useSidebar } from "./sidebar-frame"

export type WorkspaceSummary = { name: string; handle: string; logoUrl: string | null; published: boolean }
export type UserSummary = { email: string | null; name: string | null }

export function WorkspaceMark({ ws, className }: { ws: Pick<WorkspaceSummary, "name" | "logoUrl">; className?: string }) {
  return ws.logoUrl ? (
     
    <img src={ws.logoUrl} alt="" className={cn("size-8 rounded-[9px] object-cover", className)} />
  ) : (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] bg-primary text-[11px] font-semibold tracking-wide text-primary-foreground", className)}>
      {initials(ws.name)}
    </span>
  )
}

export function WorkspaceMenu({ ws, user, admin = false, compact = false }: { ws: WorkspaceSummary; user: UserSummary; admin?: boolean; compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const collapsed = useSidebar().collapsed || compact
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full items-center gap-2.5 overflow-hidden rounded-lg p-1 text-left whitespace-nowrap outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50",
        )}
        aria-label={`${ws.name}: practice menu`}
      >
        <WorkspaceMark ws={ws} />
        <span className={cn("flex min-w-0 flex-1 items-center gap-2", sidebarFade(collapsed))}>
          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-tight">{ws.name}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-medium text-foreground">{user.name ?? ws.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings"><Settings /> Settings</Link>
        </DropdownMenuItem>
        {admin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin"><ShieldCheck /> Admin</Link>
          </DropdownMenuItem>
        ) : null}
        {ws.published ? (
          <DropdownMenuItem asChild>
            <a href={`/p/${ws.handle}`} target="_blank" rel="noreferrer"><ExternalLink /> View public profile</a>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger><Sun /> Theme</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value="light"><Sun /> Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><Moon /> Dark</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system"><Monitor /> System</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <InstallMenuItem />
        <DropdownMenuItem asChild>
          <a href={HELP_URL} target="_blank" rel="noreferrer"><LifeBuoy /> Help centre</a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full"><LogOut /> Sign out</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
