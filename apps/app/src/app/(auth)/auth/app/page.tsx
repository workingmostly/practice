import type { Metadata } from "next"
import { Smartphone } from "lucide-react"

export const metadata: Metadata = { title: "Sign in to the app", robots: { index: false } }

/**
 * Where the button in a sign-in email goes when the iPhone app asked for it. On that phone it opens the app
 * instead of this page. Anywhere else, this leaves the code unused, so it still works in the app.
 */
export default function AppSignInPage() {
  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <div className="mb-5 grid size-10 place-items-center rounded-xl bg-muted">
        <Smartphone className="size-5 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold">Go back to the app</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Type the code from the email into Practice on your iPhone. It works for an hour.</p>
    </div>
  )
}
