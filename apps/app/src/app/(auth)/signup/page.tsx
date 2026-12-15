import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { WAITLIST_URL } from "@/components/auth/sign-in-form"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Join the waitlist" }

/** Practice is invite-only for now, so there's no sign-up form: this points to the waitlist. */
export default function SignupPage() {
  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <h1 className="text-xl font-semibold">Practice is invite-only for now</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We’re letting coaches in a few at a time. Join the waitlist and we’ll email you when it’s your turn.
      </p>
      <Button asChild size="lg" className="mt-6 h-11 w-full">
        <a href={WAITLIST_URL}>Join the waitlist <ArrowRight /></a>
      </Button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="font-medium text-foreground hover:underline">Sign in</Link>
      </p>
    </div>
  )
}
