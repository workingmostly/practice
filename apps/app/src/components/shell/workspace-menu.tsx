"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { Check, ChevronsUpDown, Copy, ExternalLink, Gift, LogOut, Mail, MessageSquareHeart, Monitor, Moon, Settings, ShieldCheck, Sparkles, Sun } from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { NEUTRAL } from "@/components/clients/client-avatar"
import { FounderMedal } from "@/components/plan/founder-badge"
import { ProBadge } from "@/components/plan/pro-badge"
import { InstallMenuItem } from "@/components/install/install-guide"
import { IosAppMenuItem } from "@/components/install/ios-app"
import { openFeedback } from "@/components/feedback/feedback-dialog"
import { PROFILE_HOST } from "@/lib/profile"
import { toast } from "sonner"
import { initials } from "@/lib/format"
import { cn } from "@/lib/utils"
import { turnOff } from "@/lib/push-device"
import { signOut } from "./actions"
import { sidebarFade, useSidebar } from "./sidebar-frame"
import { SidebarTip } from "./sidebar-tip"

export type WorkspaceSummary = { name: string; handle: string; logoUrl: string | null; published: boolean }
export type UserSummary = { email: string | null; name: string | null }

/** The practice's logo, or its initials. Always neutral: the colours belong to clients. */
export function WorkspaceMark({ ws, className }: { ws: Pick<WorkspaceSummary, "name" | "logoUrl">; className?: string }) {
  return ws.logoUrl ? (
     
    <img src={ws.logoUrl} alt="" className={cn("size-8 rounded-[9px] object-cover", className)} />
  ) : (
    <span className={cn("grid size-8 shrink-0 place-items-center rounded-[9px] text-[11px] font-semibold tracking-wide", NEUTRAL, className)}>
      {initials(ws.name)}
    </span>
  )
}

export function WorkspaceMenu({ ws, user, admin = false, pro = false, founder = false, compact = false }: { ws: WorkspaceSummary; user: UserSummary; admin?: boolean; /** They have Pro, so it says so beside their name. Otherwise, a link to upgrade. */ pro?: boolean; /** They were here early, so there's a medal beside their name. */ founder?: boolean; compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const collapsed = useSidebar().collapsed || compact
  return (
    <DropdownMenu>
      <SidebarTip collapsed={collapsed} label={ws.name}>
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
      </SidebarTip>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-2 font-normal">
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-medium text-foreground">{user.name ?? ws.name}</span>
              {founder ? <FounderMedal /> : null}
            </span>
            {user.email ? <Email>{user.email}</Email> : null}
          </span>
          <DropdownMenuItem asChild className="rounded-full p-0 focus:bg-transparent focus-visible:ring-2 focus-visible:ring-ring/50">
            {pro
              ? <Link href="/settings?tab=subscription" aria-label="Pro: your subscription" className="cursor-pointer transition-[filter] hover:brightness-95 dark:hover:brightness-125"><ProBadge /></Link>
              : <Link href="/settings?tab=subscription" aria-label="Upgrade to Pro" className="h-6 cursor-pointer border border-border px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent focus:bg-accent">Upgrade</Link>}
          </DropdownMenuItem>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {/* Grouped: your page as clients see it; the app and how it looks; getting in touch; then staff-only, then out. */}
        {ws.published ? (
          <>
            <ProfileLink handle={ws.handle} />
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem asChild>
          <Link href="/settings"><Settings /> Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger><Sun /> Theme</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value="system"><Monitor /> System</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light"><Sun /> Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark"><Moon /> Dark</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <InstallMenuItem />
        <IosAppMenuItem />
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=ai"><Sparkles /> AI assistants</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings?tab=referrals"><Gift /> Refer a coach</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openFeedback("support")}><Mail /> Contact support</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openFeedback("feedback")}><MessageSquareHeart /> Feedback</DropdownMenuItem>
        {admin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin"><ShieldCheck /> Admin</Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        {/* Their notifications stop here too, in case someone else uses this browser next. */}
        <form action={async () => { await Promise.race([turnOff().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]); await signOut() }}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full"><LogOut /> Sign out</button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Their email address, with all of it in a tooltip when it's too long to fit. */
function Email({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [tip, setTip] = useState(false)
  return (
    <Tooltip open={tip} onOpenChange={(v) => setTip(v && ref.current !== null && ref.current.scrollWidth > ref.current.clientWidth)}>
      <TooltipTrigger asChild>
        <span ref={ref} className="block truncate text-xs text-muted-foreground">{children}</span>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4} className="break-all">{children}</TooltipContent>
    </Tooltip>
  )
}

/** Your public page: open it, with its address underneath, and a button beside it to copy the address. */
function ProfileLink({ handle }: { handle: string }) {
  const url = `${PROFILE_HOST}/${handle}`
  const [copied, setCopied] = useState(false)
  const copy = async (e: Event) => {
    e.preventDefault() // keep the menu open, so the tick shows
    try {
      await navigator.clipboard.writeText(`https://${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast.success("Profile link copied", { description: `https://${url}` })
    } catch {
      toast.error("Couldn't copy your link", { description: `https://${url}` })
    }
  }
  return (
    <div className="flex items-center gap-1">
      <DropdownMenuItem asChild className="min-w-0 flex-1 items-start">
        <a href={`/p/${handle}`} target="_blank" rel="noreferrer">
          <ExternalLink className="mt-0.5" />
          <span className="min-w-0">
            <span className="block">View public profile</span>
            <span className="block truncate text-xs text-muted-foreground">{url}</span>
          </span>
        </a>
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={copy} aria-label="Copy profile link" title="Copy link" className="size-9 shrink-0 justify-center p-0">
        {copied ? <Check /> : <Copy />}
      </DropdownMenuItem>
    </div>
  )
}
