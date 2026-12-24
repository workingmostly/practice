import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { CircleCheck, MessageSquareHeart, Reply } from "lucide-react"
import { Accounts } from "@/components/admin/accounts"
import { DoneIdentity, PendingIdentity } from "@/components/admin/identity"
import { DoneQualification, PendingQualification } from "@/components/admin/qualifications"
import { InviteCoach, Invites } from "@/components/admin/waitlist"
import { EmptyState } from "@/components/empty-state"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { getAdmin, getFeedback, getIdentityReviews, getQualificationReviews, type Account, type FeedbackItem } from "@/lib/data/admin"
import { formatWhen } from "@/lib/format"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Admin" }

/** Practice's own admin area, admins only: every account and what it's given, invites, things to verify, and messages. */
const TABS = [
  { v: "accounts", l: "Accounts", href: "/admin" },
  { v: "invites", l: "Invites", href: "/admin?tab=invites" },
  { v: "verify", l: "Verify", href: "/admin?tab=verify" },
  { v: "messages", l: "Messages", href: "/admin?tab=messages" },
] as const
type Tab = (typeof TABS)[number]["v"]

export default function Page({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<><PageHeader title="Admin" /><div className="grid gap-2 px-4 py-4 sm:px-6"><Skeleton className="mb-2 h-9 w-72" />{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div></>}>
      <Admin searchParams={searchParams} />
    </Suspense>
  )
}

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const sp = await searchParams
  const tab: Tab = TABS.find((t) => t.v === sp.tab)?.v ?? "accounts"
  const [{ waitlist, accounts, activeThisWeek }, qualifications, identities, feedback] = await Promise.all([getAdmin(), getQualificationReviews(), getIdentityReviews(), getFeedback()])
  const waiting = waitlist.filter((w) => !w.invitedAt && !w.signedUpAt)
  const invited = waitlist.filter((w) => w.invitedAt && !w.signedUpAt)
  const practices = { todo: identities.filter((c) => c.status === "pending"), done: identities.filter((c) => c.status !== "pending") }
  const quals = { todo: qualifications.filter((q) => q.status === "pending"), done: qualifications.filter((q) => q.status !== "pending") }
  // Only what's waiting on an admin.
  const counts: Partial<Record<Tab, number>> = { invites: waiting.length, verify: practices.todo.length + quals.todo.length }

  return (
    <>
      <PageHeader title="Admin" actions={<InviteCoach />}>
        <nav aria-label="Admin" className="flex gap-5 overflow-x-auto px-4 sm:px-6">
          {TABS.map((t) => (
            <Link key={t.v} href={t.href} aria-current={tab === t.v ? "page" : undefined} className={cn("-mb-px flex items-center gap-1.5 border-b-2 py-2.5 text-sm font-medium whitespace-nowrap", tab === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t.l}
              {counts[t.v] ? <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-white">{counts[t.v]}</span> : null}
            </Link>
          ))}
        </nav>
      </PageHeader>

      {tab === "invites" ? <Invites entries={[...waiting, ...invited]} />
        : tab === "verify" ? <Verify practices={practices} quals={quals} />
        : tab === "messages" ? <Messages items={feedback} accounts={accounts} />
        : <Accounts accounts={accounts} activeThisWeek={activeThisWeek} />}
    </>
  )
}

type Split<T> = { todo: T[]; done: T[] }

/** Coaches ask for these from their profile. Each is checked by hand, and who did it and when is recorded. */
function Verify({ practices, quals }: { practices: Split<Awaited<ReturnType<typeof getIdentityReviews>>[number]>; quals: Split<Awaited<ReturnType<typeof getQualificationReviews>>[number]> }) {
  const nothing = !practices.todo.length && !quals.todo.length
  return (
    <div className="grid max-w-3xl gap-8 px-4 py-5 sm:px-6 sm:py-6">
      {nothing ? <EmptyState icon={CircleCheck} title="Nothing to verify" size="compact">Coaches ask for a Verified tick, or for a qualification to be checked, from their profile.</EmptyState> : null}
      {practices.todo.length ? <Section title="Practices"><PendingIdentity list={practices.todo} /></Section> : null}
      {quals.todo.length ? <Section title="Qualifications"><PendingQualification list={quals.todo} /></Section> : null}
      {practices.done.length ? <Section title="Practices already checked"><DoneIdentity list={practices.done} /></Section> : null}
      {quals.done.length ? <Section title="Qualifications already checked"><DoneQualification list={quals.done} /></Section> : null}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="grid min-w-0 gap-3"><h2 className="font-semibold">{title}</h2>{children}</section>
}

/** What coaches send from Contact support and Feedback, newest first. */
function Messages({ items, accounts }: { items: FeedbackItem[]; accounts: Account[] }) {
  if (!items.length) return <EmptyState icon={MessageSquareHeart} title="No messages yet">Coaches can write to you from Contact support and Feedback in their menu.</EmptyState>
  const byId = new Map(accounts.map((a) => [a.id, a]))
  return <ul className="divide-y divide-hairline border-b border-hairline">{items.map((f) => <Message key={f.id} item={f} from={byId.get(f.userId)} />)}</ul>
}

function Message({ item: f, from }: { item: FeedbackItem; from?: Account }) {
  return (
    <li className="flex items-start gap-4 px-4 py-4 sm:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-medium">{from?.name ?? from?.email ?? "Unknown account"}</span>
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", f.kind === "support" ? "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-muted text-muted-foreground")}>{f.kind === "support" ? "Support" : "Feedback"}</span>
          <span className="text-xs text-muted-foreground">{formatWhen(f.createdAt)}{f.page ? ` · ${f.page}` : ""}</span>
        </div>
        <p className="mt-1 max-w-3xl text-sm whitespace-pre-wrap">{f.message}</p>
      </div>
      {from?.email ? <Button size="sm" variant="outline" asChild><a href={`mailto:${from.email}`}><Reply /> Reply</a></Button> : null}
    </li>
  )
}
