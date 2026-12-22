"use client"

import { use, useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, ClipboardCheck, CornerDownLeft, Dumbbell, FileText, Link2, Loader2, Plus, Salad, User, UserPlus, X } from "lucide-react"
import {
  Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command"
import { DialogClose } from "@/components/ui/dialog"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { ALL_NAV, showsItem } from "@/lib/nav"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"
import { searchWorkspace, type SearchResult } from "./actions"
import { usePalette } from "./palette-context"
import { cn } from "@/lib/utils"

const KIND = {
  client: { icon: User, href: (id: string) => `/clients?client=${id}` },
  program: { icon: Dumbbell, href: (id: string) => `/training/${id}` },
  nutrition: { icon: Salad, href: (id: string) => `/nutrition/${id}` },
  content: { icon: FileText, href: (id: string) => `/content/${id}` },
} as const

const ACTIONS: { label: string; icon: typeof Plus; href: string; shortcut?: string; needs?: "training" | "nutrition" }[] = [
  { label: "Add client", icon: UserPlus, href: "/clients?new=1", shortcut: "C" },
  { label: "New training plan", icon: Plus, href: "/training?new=1", needs: "training" },
  { label: "New nutrition plan", icon: Plus, href: "/nutrition/new", needs: "nutrition" },
  { label: "Create payment link", icon: Link2, href: "/billing?new=1" },
  { label: "Add content", icon: FileText, href: "/content?new=1" },
]

export function CommandPalette({ offers: offersPromise }: { offers: Promise<Offers> }) {
  const offers = use(offersPromise)
  const actions = ACTIONS.filter((a) => (a.needs === "training" ? coachesTraining(offers) : a.needs === "nutrition" ? coachesNutrition(offers) : true))
  const pages = ALL_NAV.filter((n) => showsItem(n, offers))
  const { open, setOpen } = usePalette()
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [found, setFound] = useState<{ query: string; results: SearchResult[] }>({ query: "", results: [] })
  const results = query.trim().length >= 2 && found.query === query ? found.results : []
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (query.trim().length < 2) return
    const t = setTimeout(
      () => startTransition(async () => setFound({ query, results: await searchWorkspace(query) })),
      160,
    )
    return () => clearTimeout(t)
  }, [query])

  const onOpenChange = (next: boolean) => {
    if (!next) setQuery("")
    setOpen(next)
  }

  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search Practice"
      description="Find clients, plans and pages, or run an action."
      // Like Spotlight or Raycast: wide, high up the screen, with a big search field and room for results.
      className={cn(
        "top-[14vh] sm:max-w-[640px]",
        "[&_[data-slot=command-input-wrapper]]:p-2 [&_[data-slot=command-input-wrapper]]:pr-12 [&_[data-slot=input-group]]:h-11! [&_[data-slot=input-group]]:bg-transparent! [&_[data-slot=input-group]]:border-0!",
        "[&_[data-slot=command-input]]:text-base [&_[data-slot=input-group]_svg]:size-5",
        "[&_[data-slot=command-list]]:max-h-[min(26rem,60vh)] [&_[data-slot=command-list]]:border-t [&_[data-slot=command-list]]:border-hairline [&_[data-slot=command-list]]:p-1",
      )}
    >
      <Command>
        <CommandInput placeholder="Search clients, plans, pages…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>{pending ? <Loader2 className="mx-auto size-4 animate-spin" /> : "Nothing found."}</CommandEmpty>
          {results.length ? (
            <CommandGroup heading="Results">
              {results.map((r) => {
                const k = KIND[r.kind as keyof typeof KIND] ?? KIND.content
                const Icon = k.icon
                return (
                  <CommandItem key={`${r.kind}-${r.id}`} value={`${r.kind} ${r.title} ${r.id}`} onSelect={() => go(k.href(r.id))}>
                    <Icon />
                    <span className="truncate">{r.title}</span>
                    <Trailing>{r.subtitle ? <span className="truncate text-xs text-muted-foreground">{r.subtitle}</span> : null}</Trailing>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          ) : null}
          <CommandGroup heading="Actions">
            {actions.map((a) => (
              <CommandItem key={a.label} value={`action ${a.label}`} onSelect={() => go(a.href)}>
                <a.icon />
                {a.label}
                <Trailing>{a.shortcut ? <Kbd className="group-data-selected/command-item:hidden">{a.shortcut}</Kbd> : null}</Trailing>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Go to">
            {[...pages, { key: "check-ins", href: "/calendar?tab=check-ins", label: "Check-ins", icon: ClipboardCheck }, { key: "settings", href: "/settings", label: "Settings", icon: User }].map((n) => (
              <CommandItem key={n.key} value={`page ${n.label}`} onSelect={() => go(n.href)}>
                <n.icon />
                {n.label}
                <Trailing />
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
        {/* How to drive it from the keyboard. */}
        <div className="flex items-center gap-4 border-t border-hairline px-3 py-2 text-xs text-muted-foreground" aria-hidden>
          <span className="flex items-center gap-1.5">
            <KbdGroup><Kbd><ArrowUp /></Kbd><Kbd><ArrowDown /></Kbd></KbdGroup> to move
          </span>
          <span className="flex items-center gap-1.5"><Kbd><CornerDownLeft /></Kbd> to open</span>
          <span className="ml-auto flex items-center gap-1.5"><Kbd>esc</Kbd> to close</span>
        </div>
      </Command>
      {/* Close with the cursor too, not just Esc: in line with the search field, on the right.
          After the search in the page order, so the search field still gets focus when it opens. */}
      <DialogClose
        aria-label="Close"
        className="absolute top-3.5 right-3 z-10 grid size-8 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <X className="size-4" />
      </DialogClose>
    </CommandDialog>
  )
}

/** The end of a row: whatever it shows normally, plus an Enter key on the highlighted row. */
function Trailing({ children }: { children?: React.ReactNode }) {
  return (
    // Marked as a shortcut so the row's built-in (unused) checkmark gives up the right edge.
    <span data-slot="command-shortcut" className="ml-auto flex min-w-0 items-center gap-2 pl-2">
      {children}
      <Kbd className="hidden bg-background shadow-[0_0_0_1px_var(--border)] group-data-selected/command-item:inline-flex" aria-hidden><CornerDownLeft /></Kbd>
    </span>
  )
}
