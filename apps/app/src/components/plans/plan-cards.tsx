import Link from "next/link"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { TemplateLabel } from "./template-label"

/**
 * How plans look, whatever they're for. Training and Nutrition plans, and supplement sets, each have the coach's own and then
 * templates, on the same cards. Only the picture of what's inside differs: what it trains, a macro split or some supplements.
 */
export const PlanGrid = ({ children }: { children: React.ReactNode }) => <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{children}</ul>

/** A plan of the coach's. The whole card opens it, apart from anything in `action`. */
export function PlanCard({ name, href, template = false, children, footer, action }: {
  name: React.ReactNode; href: string; template?: boolean; children: React.ReactNode; footer?: React.ReactNode; action?: React.ReactNode
}) {
  return (
    <li className="relative flex flex-col rounded-xl border border-hairline p-4 transition-shadow hover:shadow-card">
      <div className="flex items-start justify-between gap-3">
        <Link href={href} className="min-w-0 font-medium after:absolute after:inset-0">{name}</Link>
        {template ? <TemplateLabel /> : null}
      </div>
      <div className="mt-3">{children}</div>
      {footer || action ? (
        <div className="mt-auto flex min-h-7 items-center gap-2 pt-4 text-xs text-muted-foreground *:data-[slot=button]:relative *:data-[slot=button]:z-10 *:data-[slot=button]:ml-auto *:data-[slot=button]:h-7 *:data-[slot=button]:gap-1 *:data-[slot=button]:px-2 *:data-[slot=button]:text-xs">
          {footer}{action}
        </div>
      ) : null}
    </li>
  )
}

/** Who's on a plan. */
export function PlanPeople({ clients }: { clients: { id: string; name: string; avatar_url: string | null }[] }) {
  if (!clients.length) return "No clients yet"
  return (
    <>
      <span className="flex -space-x-1.5">
        {clients.slice(0, 4).map((c) => <ClientAvatar key={c.id} name={c.name} src={c.avatar_url} className="size-6 text-[10px] ring-2 ring-background" />)}
      </span>
      {clients.length} client{clients.length === 1 ? "" : "s"}
    </>
  )
}

export function YourPlans({ children, title = "Your plans" }: { children: React.ReactNode; title?: string }) {
  return <section><h2 className="mb-3 text-base font-semibold">{title}</h2>{children}</section>
}

export function NoPlans({ children, title = "No plans yet" }: { children: React.ReactNode; title?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-input px-5 py-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-pretty text-muted-foreground">{children}</p>
    </div>
  )
}

export function ArchivedPlans({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">Archived ({count})</summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}

/** Practice's own templates, under the coach's plans. */
export function Templates({ children, more, filter }: { children: React.ReactNode; more?: React.ReactNode; /** Chips to narrow them down. */ filter?: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-base font-semibold">Templates</h2>
      <p className="mt-0.5 mb-3 text-sm text-muted-foreground">A head start. Each becomes your own copy to change.</p>
      {filter ? <div className="mb-4 flex flex-wrap gap-1.5">{filter}</div> : null}
      <PlanGrid>{children}</PlanGrid>
      {more}
    </section>
  )
}

type Template = { name: string; meta: string; summary: string }

/** Opens a preview of the template. */
export function TemplateCard({ name, meta, summary, onOpen, children }: Template & { onOpen: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex h-full w-full flex-col rounded-xl border border-hairline p-4 text-left transition-shadow hover:shadow-card">
        <div className="flex w-full items-start justify-between gap-3"><p className="font-medium">{name}</p><TemplateLabel /></div>
        <p className="text-xs text-muted-foreground">{meta}</p>
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{summary}</p>
        <div className="mt-auto w-full pt-4">{children}</div>
      </button>
    </li>
  )
}

/** The top of a template's preview. */
export function TemplateHeader({ name, meta, summary, children }: Template & { children?: React.ReactNode }) {
  return (
    <DialogHeader>
      <div className="flex items-center gap-2"><DialogTitle>{name}</DialogTitle><TemplateLabel /></div>
      <p className="text-sm text-muted-foreground">{meta}</p>
      <DialogDescription className="pt-2">{summary}</DialogDescription>
      {children ? <div className="pt-3">{children}</div> : null}
    </DialogHeader>
  )
}
