import type { Metadata } from "next"
import { Smartphone } from "lucide-react"

export const metadata: Metadata = { title: "Back to the app", robots: { index: false } }

/** Where Stripe’s page for billing details returns to when the iPhone app opened it. It’s shown inside the app. */
export default function AppDonePage() {
  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <div className="mb-5 grid size-10 place-items-center rounded-xl bg-muted">
        <Smartphone className="size-5 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold">Go back to the app</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Close this page to carry on in Practice.</p>
    </div>
  )
}
