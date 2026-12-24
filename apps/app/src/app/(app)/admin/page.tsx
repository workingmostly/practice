import { Suspense } from "react"
import type { Metadata } from "next"
import { ClientAvatar } from "@/components/clients/client-avatar"
import { IdentityReviews } from "@/components/admin/identity"
import { ExtraSeats } from "@/components/admin/extra-seats"
import { QualificationReviews } from "@/components/admin/qualifications"
import { InviteForm, WaitlistRows } from "@/components/admin/waitlist"
import { PageBody, PageHeader } from "@/components/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { getAdmin, getFeedback, getIdentityReviews, getQualificationReviews, type Account, type FeedbackItem } from "@/lib/data/admin"
import { formatDay, formatWhen } from "@/lib/format"
import { PROFILE_HOST } from "@/lib/profile"

export const metadata: Metadata = { title: "Admin" }

/** Practice's own admin area: the waitlist, invites and every account. Admins only. */
export default function Page() {
  return (
    <>
      <PageHeader title="Admin" />
      <PageBody className="grid max-w-5xl grid-cols-1 gap-6 [&>*]:min-w-0">
        <Suspense fallback={<AdminSkeleton />}>
          <Admin />
        </Suspense>
      </PageBody>
    </>
  )
}

async function Admin() {
  const [{ waitlist, accounts, activeThisWeek: active }, qualifications, identities, feedback] = await Promise.all([getAdmin(), getQualificationReviews(), getIdentityReviews(), getFeedback()])
  const byId = new Map(accounts.map((a) => [a.id, a]))
  const toCheck = qualifications.filter((q) => q.status === "pending").length
  const practicesToCheck = identities.filter((c) => c.status === "pending").length
  const waiting = waitlist.filter((w) => !w.invitedAt && !w.signedUpAt).length
  const invited = waitlist.filter((w) => w.invitedAt && !w.signedUpAt).length

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Accounts" value={accounts.length} sub={`${active} signed in this week`} />
        <Stat label="Waiting" value={waiting} sub="On the waitlist" />
        <Stat label="Invited" value={invited} sub="Not signed up yet" />
        <Stat label="Waitlist" value={waitlist.length} sub="Everyone who’s joined" />
      </div>

      <Card
        title={practicesToCheck ? `Practices to verify (${practicesToCheck})` : "Practices to verify"}
        description="Coaches ask for the Verified tick from their profile. Check the practice is real and run by the account owner; your name and the date are recorded. Renaming the practice takes the tick away."
      >
        <IdentityReviews list={identities} />
      </Card>

      <Card
        title={toCheck ? `Qualifications to verify (${toCheck})` : "Qualifications to verify"}
        description="Coaches ask for these from their profile. Check each one by hand; your name and the date are recorded and shown to the coach, and the profile says how it was checked."
      >
        <QualificationReviews list={qualifications} />
      </Card>

      <Card title="Support and feedback" description="Sent from Support and Feedback in the practice menu. Reply to help requests by email.">
        {feedback.length ? (
          <ul className="divide-y divide-hairline">
            {feedback.map((f) => <FeedbackRow key={f.id} item={f} from={byId.get(f.userId)} />)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nothing yet.</p>}
      </Card>

      <Card title="Invite someone" description="They can sign up with Google or email straight away. Practice doesn’t email them, so send them the invite message.">
        <InviteForm />
      </Card>

      <Card title="Waitlist" description="People still waiting come first.">
        <WaitlistRows entries={waitlist} />
      </Card>

      <Card title="Accounts">
        <ul className="divide-y divide-hairline">
          {accounts.map((a) => <AccountRow key={a.id} account={a} />)}
        </ul>
      </Card>
    </>
  )
}

function FeedbackRow({ item: f, from }: { item: FeedbackItem; from?: Account }) {
  return (
    <li className="grid gap-1 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span className={f.kind === "support" ? "rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200" : "rounded-full bg-muted px-2 py-0.5 font-medium text-foreground"}>
          {f.kind === "support" ? "Support" : "Feedback"}
        </span>
        <span className="font-medium text-foreground">{from?.name ?? from?.email ?? "Unknown account"}</span>
        {from?.email ? (from.name ? <a href={`mailto:${from.email}`} className="hover:text-foreground hover:underline">{from.email}</a> : null) : null}
        {from?.practice ? <span>· {from.practice}</span> : null}
        <span className="ml-auto">{formatWhen(f.createdAt)}{f.page ? ` · ${f.page}` : ""}</span>
      </div>
      <p className="text-sm whitespace-pre-wrap">{f.message}</p>
    </li>
  )
}

function AccountRow({ account: a }: { account: Account }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <ClientAvatar name={a.name ?? a.email ?? "?"} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{a.name ?? a.email}</div>
        <div className="truncate text-xs text-muted-foreground">
          {a.name ? `${a.email} · ` : ""}
          {a.practice ? (
            <>{a.practice} · <a href={`/p/${a.handle}`} target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">{PROFILE_HOST}/{a.handle}</a></>
          ) : "No practice set up yet"}
        </div>
      </div>
      <div className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
        <div><span className="font-medium text-foreground tabular-nums">{a.clients}</span> client{a.clients === 1 ? "" : "s"}</div>
        <div>Joined {formatDay(a.signedUpAt)}</div>
      </div>
      {a.workspaceId ? <ExtraSeats workspaceId={a.workspaceId} name={a.name ?? a.practice ?? "this coach"} active={a.activeClients} extra={a.extraSeats} paid={a.paidSeats} /> : <span className="w-24 shrink-0" />}
      <div className="hidden w-28 shrink-0 text-right text-xs text-muted-foreground sm:block">
        <div className="text-[11px] uppercase tracking-wide">Last sign-in</div>
        <div className="text-foreground">{a.lastSignInAt ? formatWhen(a.lastSignInAt) : "Never"}</div>
      </div>
    </li>
  )
}

function Stat({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-xl border border-hairline px-4 py-3.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  )
}

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-hairline px-4 py-3.5">
      <h2 className="text-sm font-semibold">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted-foreground">{description}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function AdminSkeleton() {
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      <Skeleton className="h-32 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}
