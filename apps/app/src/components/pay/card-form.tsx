"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import type { CardStart } from "@/lib/checkout"
import { cn } from "@/lib/utils"

/** The parts of Stripe.js used here. Its version goes with STRIPE_VERSION in lib/stripe.ts. */
const STRIPE_JS = "https://js.stripe.com/endive/stripe.js"
type Element = { mount(el: HTMLElement): void; destroy(): void; on(event: string, fn: (e: never) => void): void }
type Session = { canConfirm: boolean; total: { total: { amount: string } } }
type Result = { type: "success"; session: { status: { type: string; paymentStatus?: string } } } | { type: "error"; error: { message: string } }
type Actions = { getSession(): Session; confirm(o: Record<string, unknown>): Promise<Result> }
type Checkout = {
  loadActions(): Promise<{ type: "success"; actions: Actions } | { type: "error"; error: { message: string } }>
  createPaymentElement(o: unknown): Element
  createExpressCheckoutElement(o: unknown): Element
  on(event: "change", fn: (s: Session) => void): void
}
type StripeJs = (key: string, o: { stripeAccount?: string }) => { initCheckoutElementsSdk(o: unknown): Checkout }

let loading: Promise<StripeJs> | null = null
/** Stripe's script has to come from Stripe, not our own bundle. Loaded once, and only on this page. */
function loadStripe() {
  return (loading ??= new Promise<StripeJs>((resolve, reject) => {
    const s = document.createElement("script")
    s.src = STRIPE_JS
    s.onload = () => resolve((window as unknown as { Stripe: StripeJs }).Stripe)
    s.onerror = () => { loading = null; s.remove(); reject(new Error("Stripe didn't load")) }
    document.head.append(s)
  }))
}

const appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#111111", colorText: "#1F1E1C", colorTextSecondary: "#6F6B65", colorTextPlaceholder: "#A6A19A", colorDanger: "#C2412D",
    borderRadius: "11px", fontFamily: "Geist, system-ui, sans-serif", fontSizeBase: "16px", spacingUnit: "4px",
  },
  rules: {
    ".Input": { borderColor: "#E2DED7", boxShadow: "none", padding: "13px" },
    ".Input:focus": { borderColor: "#111111", boxShadow: "0 0 0 1px #111111" },
    ".Label": { color: "#6F6B65", fontSize: "13px" },
  },
}

/** The same form on the app's dark theme. (Payment pages are always light.) */
const dark = {
  theme: "night",
  variables: { ...appearance.variables, colorPrimary: "#F4F2EE", colorBackground: "#1A1918", colorText: "#ECE9E3", colorTextSecondary: "#A39E97", colorTextPlaceholder: "#7A756E", colorDanger: "#E0664F" },
  rules: {
    ".Input": { borderColor: "#3A3835", boxShadow: "none", padding: "13px" },
    ".Input:focus": { borderColor: "#F4F2EE", boxShadow: "0 0 0 1px #F4F2EE" },
    ".Label": { color: "#A39E97", fontSize: "13px" },
  },
}

const LOAD_ERROR = "The card form couldn't load. Check your connection and try again."

/** Apple Pay (or Google Pay) when the device has it, then card fields. The card goes to Stripe, never to us. */
export function CardForm({ open, note, inApp = false, onDone }: {
  open: () => Promise<CardStart>
  /** Under the button: what they're agreeing to. */
  note?: string
  /** Inside the app, so it follows the app's light or dark theme. */
  inApp?: boolean
  onDone: (d: "paid" | "processing" | "closed") => void
}) {
  const router = useRouter()
  const card = useRef<HTMLDivElement>(null)
  const wallet = useRef<HTMLDivElement>(null)
  const actions = useRef<Actions | null>(null)
  const latest = useRef({ open, onDone, inApp })
  const [session, setSession] = useState<Session | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading")
  const [hasWallet, setHasWallet] = useState(false)
  const [needsEmail, setNeedsEmail] = useState(false)
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => { latest.current = { open, onDone, inApp } })

  async function pay(extra: Record<string, unknown>) {
    if (!actions.current) return
    setPaying(true)
    setError(null)
    try {
      const res = await actions.current.confirm({ redirect: "if_required", ...extra })
      if (res.type === "error") return setError(res.error.message)
      // Ask our server, which asks Stripe and saves it, rather than taking the browser's word for it.
      const now = await latest.current.open().catch((e) => { console.error("Checking the payment", e); return null })
      if (now) return latest.current.onDone(now.state === "paid" ? "paid" : "processing")
      // Stripe has taken the payment, but we couldn't check (a dropped connection, say). Go by what Stripe
      // told this page, never an error that invites paying twice. Stripe tells our server separately.
      latest.current.onDone(res.session.status.paymentStatus === "paid" ? "paid" : "processing")
      if (latest.current.inApp) router.refresh()
    } catch {
      setError("Something went wrong. Before trying again, reload this page to see if your payment went through.")
    } finally {
      setPaying(false)
    }
  }
  const payRef = useRef(pay)
  useEffect(() => { payRef.current = pay })

  useEffect(() => {
    let live = true
    const elements: Element[] = []
    async function start() {
      const [stripeJs, s] = await Promise.all([loadStripe(), latest.current.open()])
      if (!live) return
      if (s.state === "error") { setError(s.error); setState("failed"); return }
      if (s.state !== "ready") return latest.current.onDone(s.state)
      const checkout = stripeJs(s.publishableKey, s.account ? { stripeAccount: s.account } : {})
        .initCheckoutElementsSdk({ clientSecret: s.clientSecret, elementsOptions: { appearance: latest.current.inApp && document.documentElement.classList.contains("dark") ? dark : appearance, savedPaymentMethod: { enableSave: "never", enableRedisplay: "never" } } })
      checkout.on("change", (x) => { if (live) setSession(x) })
      const loaded = await checkout.loadActions()
      if (!live) return
      if (loaded.type === "error") { console.error("Card form", loaded.error); setError(LOAD_ERROR); setState("failed"); return }
      actions.current = loaded.actions
      setSession(loaded.actions.getSession())
      setNeedsEmail(s.needsEmail)

      const payment = checkout.createPaymentElement({ layout: { type: "tabs" }, wallets: { applePay: "never", googlePay: "never", link: "never" } })
      payment.on("ready", () => { if (live) setState("ready") })
      payment.on("loaderror", (e: { error?: unknown }) => { console.error("Card form", e.error); if (live) { setError(LOAD_ERROR); setState("failed") } })
      elements.push(payment)
      if (card.current) payment.mount(card.current)

      // Apple Pay is a bonus: if it can't be set up, the card fields still work.
      try {
        const express = checkout.createExpressCheckoutElement({
          buttonHeight: 48, buttonTheme: { applePay: "black", googlePay: "black" }, buttonType: { applePay: "plain", googlePay: "plain" },
          paymentMethods: { link: "never", amazonPay: "never", klarna: "never", paypal: "never" },
        })
        express.on("ready", (e: { availablePaymentMethods?: Record<string, boolean> }) => {
          if (live) setHasWallet(Object.values(e.availablePaymentMethods ?? {}).some(Boolean))
        })
        express.on("confirm", (e: unknown) => { void payRef.current({ expressCheckoutConfirmEvent: e }) })
        elements.push(express)
        if (wallet.current) express.mount(wallet.current)
      } catch (e) {
        console.error("Apple Pay", e)
      }
    }
    start().catch((e) => { console.error("Card form", e); if (live) { setError(LOAD_ERROR); setState("failed") } })
    return () => { live = false; actions.current = null; elements.forEach((e) => e.destroy()) }
  }, [attempt])

  if (state === "failed") {
    return (
      <div className={cn("grid gap-3 rounded-xl p-4 text-sm", inApp ? "bg-muted" : "bg-[#F7F5F2]")}>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => { setError(null); setState("loading"); setAttempt((n) => n + 1) }} className="justify-self-start font-medium underline underline-offset-2">Try again</button>
      </div>
    )
  }

  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void pay(needsEmail ? { email } : {}) }}>
      {/* Out of the way until we know this device has Apple Pay or Google Pay. */}
      <div className={hasWallet ? "grid gap-4" : "h-0 overflow-hidden"}>
        <div ref={wallet} />
        <div className="flex items-center gap-3 text-sm text-[var(--brand-grey)] before:h-px before:flex-1 before:bg-[var(--brand-line-2)] after:h-px after:flex-1 after:bg-[var(--brand-line-2)]">or pay by card</div>
      </div>
      {needsEmail ? (
        <label className="grid gap-1 text-[13px] text-[var(--brand-grey)]">
          Email, for your receipt
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="h-[46px] rounded-[11px] border border-[var(--brand-line)] bg-white px-3 text-base text-[var(--brand-text)] outline-none focus:border-[var(--brand-ink)] focus:ring-1 focus:ring-[var(--brand-ink)]" />
        </label>
      ) : null}
      <div className="relative min-h-40">
        {state === "loading" ? <Loader2 aria-label="Loading the card form" className="absolute top-16 left-1/2 -ml-2.5 size-5 animate-spin text-[var(--brand-grey)]" /> : null}
        <div ref={card} />
      </div>
      {error ? <p role="alert" className="text-sm text-[var(--brand-red)]">{error}</p> : null}
      <button type="submit" disabled={state !== "ready" || paying} className={cn("flex h-12 items-center justify-center gap-2 rounded-xl font-medium transition-opacity hover:opacity-90 disabled:opacity-60", inApp ? "bg-primary text-primary-foreground" : "bg-[var(--brand-ink)] text-white")}>
        {paying ? <Loader2 className="size-4 animate-spin" /> : null} Pay {session?.total.total.amount ?? ""}
      </button>
      {note ? <p className={cn("text-center text-xs", inApp ? "text-muted-foreground" : "text-[var(--brand-grey)]")}>{note}</p> : null}
    </form>
  )
}
