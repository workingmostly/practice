"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, Loader2, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { referralCode } from "@/lib/referrals"
import { safeNext } from "@/lib/safe-next"
import { AppleIcon, GoogleIcon } from "./provider-icons"

const ERRORS: Record<string, string> = {
  oauth: "That sign-in didn't go through. Please try again.",
  link: "That link has expired, was already used, or was opened in a different browser. Enter your email to get a new one.",
}

// Apple sign-in needs an Apple Developer account and keys; the button stays hidden until
// NEXT_PUBLIC_APPLE_SIGN_IN=1 is set (in .env.local and on Vercel) after Supabase is configured.
const APPLE_ENABLED = process.env.NEXT_PUBLIC_APPLE_SIGN_IN === "1"

/** Signing in and signing up are the same steps, so this is both, worded for each. */
export function SignInForm({ signUp = false }: { signUp?: boolean }) {
  const params = useSearchParams()
  const router = useRouter()
  // They followed a coach's link, so where they set up has to know whose (see /onboarding).
  const ref = referralCode(params.get("ref"))
  const next = safeNext(params.get("next"), ref ? `/onboarding?ref=${ref}` : undefined)
  // They came from an invite, so this is where they create their account.
  const invited = params.has("invited")
  const [step, setStep] = useState<"start" | "code">("start")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(ERRORS[params.get("error") ?? ""] ?? null)
  const [pending, startTransition] = useTransition()
  const [oauthPending, setOauthPending] = useState<"google" | "apple" | null>(null)

  const supabase = createClient()
  const callback = (path: string) => `${window.location.origin}${path}?next=${encodeURIComponent(next)}`

  async function withProvider(provider: "google" | "apple") {
    setError(null)
    setOauthPending(provider)
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: callback("/auth/callback") },
    })
    if (error) {
      setOauthPending(null)
      setError(error.message)
    }
  }

  function sendCode(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true, emailRedirectTo: callback("/auth/confirm") },
      })
      if (error) setError(friendly(error.message))
      else setStep("code")
    })
  }

  function verify(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" })
      if (error) setError("That code didn't work. Check the latest email, or send a new one.")
      else router.replace(next)
    })
  }

  if (step === "code") {
    return (
      <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
        <div className="mb-5 grid size-10 place-items-center rounded-xl bg-muted">
          <Mail className="size-5 text-muted-foreground" />
        </div>
        <h1 className="text-xl font-semibold">Check your email</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          We sent an email to <span className="font-medium text-foreground">{email}</span>. Open its link on this device, or enter the code.
        </p>
        <form onSubmit={verify} className="mt-6 grid gap-3">
          <Label htmlFor="code" className="sr-only">Sign-in code</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={10}
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="h-11 text-center font-mono text-lg tracking-[0.4em]"
          />
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" size="lg" className="h-11" disabled={pending || code.length < 6}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            Continue
          </Button>
        </form>
        <button
          type="button"
          onClick={() => { setStep("start"); setCode(""); setError(null) }}
          className="mt-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Use a different email
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-2xl bg-card p-7 shadow-pane sm:p-8">
      <h1 className="text-xl font-semibold">{invited ? "Welcome to Practice" : signUp ? "Create your account" : "Sign in to Practice"}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{invited ? "Create your account with the email address we invited." : signUp ? "Free for your first two clients. No card needed." : "Pick how you’d like to sign in."}</p>

      <div className="mt-6 grid gap-2.5">
        <Button variant="outline" size="lg" className="h-11 gap-2.5" onClick={() => withProvider("google")} disabled={!!oauthPending}>
          {oauthPending === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon className="size-[18px]" />}
          Continue with Google
        </Button>
        {APPLE_ENABLED ? (
          <Button variant="outline" size="lg" className="h-11 gap-2.5" onClick={() => withProvider("apple")} disabled={!!oauthPending}>
            {oauthPending === "apple" ? <Loader2 className="animate-spin" /> : <AppleIcon className="size-[18px]" />}
            Continue with Apple
          </Button>
        ) : null}
      </div>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={sendCode} className="grid gap-3">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11"
        />
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" size="lg" className="h-11" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Continue with email
        </Button>
      </form>

      {invited || signUp ? (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          By signing up, you agree to our <a href="https://www.ourpractice.co/terms.html" className="underline hover:text-foreground">terms</a> and <a href="https://www.ourpractice.co/privacy.html" className="underline hover:text-foreground">privacy policy</a>.
        </p>
      ) : null}
      {invited ? null : (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          {signUp ? "Already have an account?" : "New to Practice?"} <Link href={`${signUp ? "/login" : "/signup"}${ref ? `?ref=${ref}` : ""}`} className="font-medium text-foreground hover:underline">{signUp ? "Sign in" : "Sign up"}</Link>
        </p>
      )}
    </div>
  )
}

function friendly(message: string) {
  if (/rate limit/i.test(message)) return "Too many emails just now. Please wait a minute and try again."
  return message
}
