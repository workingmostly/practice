import { Check, X } from "lucide-react"
import { PracticeLogo } from "@practice/brand/logo"
import { Button } from "@/components/ui/button"
import { decide } from "@/app/(auth)/oauth/consent/actions"

const CAN = [
  "See your clients, their goals and contact details",
  "See training plans, nutrition plans and check-in notes",
  "See your calendar and billing",
]

/** "Connect Claude to Practice?": what an AI app will be able to see, with Connect and Cancel. */
export function ConsentCard({ id, app, email, host, failed }: { id: string; app: string; email?: string; host: string; failed: boolean }) {
  return (
    <div className="rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-foreground text-background">
          <PracticeLogo className="h-4 w-auto" />
        </span>
        <span className="h-px w-6 bg-border" aria-hidden />
        <span className="grid size-10 place-items-center rounded-xl border bg-muted text-base font-semibold">
          {app.slice(0, 1).toUpperCase()}
        </span>
      </div>
      <h1 className="text-xl font-semibold tracking-tight">Connect {app} to Practice?</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {app} is asking to use your Practice account{email ? <> ({email})</> : null}.
      </p>

      {failed ? (
        <p className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">That didn’t go through. Please try again.</p>
      ) : null}

      <p className="mt-6 text-sm font-medium">It will be able to:</p>
      <ul className="mt-2 grid gap-2 text-sm">
        {CAN.map((line) => (
          <li key={line} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />{line}</li>
        ))}
        <li className="flex gap-2 text-muted-foreground"><X className="mt-0.5 size-4 shrink-0" />It can’t change, send or delete anything</li>
      </ul>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        What it reads, including your clients’ details, is shared with {app}{host ? <> ({host})</> : null} and handled under its own privacy policy.
        Only connect apps you trust. You can disconnect at any time.
      </p>

      <form action={decide} className="mt-6 grid grid-cols-2 gap-2">
        <input type="hidden" name="authorization_id" value={id} />
        <Button type="submit" name="decision" value="deny" variant="outline">Cancel</Button>
        <Button type="submit" name="decision" value="approve">Connect</Button>
      </form>
    </div>
  )
}

