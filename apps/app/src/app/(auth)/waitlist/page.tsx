import { Suspense } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Check } from "lucide-react"
import { signOut } from "@/components/shell/actions"
import { Skeleton } from "@/components/ui/skeleton"
import { getUser, hasAccess } from "@/lib/dal"

export const metadata: Metadata = { title: "You’re on the list" }

/** Where a new account waits until it's approved in Admin. Once it is, this leads straight on to setting up. */
export default function WaitlistPage() {
  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <Suspense fallback={<Skeleton className="h-56 rounded-xl" />}>
        <Waiting />
      </Suspense>
    </div>
  )
}

async function Waiting() {
  const user = await getUser()
  if (await hasAccess()) redirect("/onboarding")
  const first = user.name?.trim().split(/\s+/)[0]
  return (
    <>
      <div className="mb-5 grid size-10 place-items-center rounded-full bg-emerald-600 text-white">
        <Check className="size-5" strokeWidth={2.5} />
      </div>
      <h1 className="text-xl font-semibold">You’re on the list{first ? `, ${first}` : ""}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We’re letting coaches in one at a time at the moment. We’ll email <span className="font-medium break-words text-foreground">{user.email}</span> when it’s your turn.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">Your account’s ready, so you’ll just need to sign in and set up your practice.</p>
      <form action={signOut} className="mt-6 border-t border-hairline pt-5 text-sm text-muted-foreground">
        Wrong email address? <button type="submit" className="font-medium text-foreground hover:underline">Sign out</button>
      </form>
    </>
  )
}
