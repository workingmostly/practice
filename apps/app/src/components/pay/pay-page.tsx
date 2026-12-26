"use client"

import { useState, useTransition } from "react"
import { Check, Clock, Copy, Loader2, Lock } from "lucide-react"
import { openCard, sentTransfer } from "@/app/pay/[token]/actions"
import { CoachPage, CoachPhoto, coachCard } from "@/components/profile/coach-page"
import { ctaClass } from "@/components/profile/profile-button"
import { formatIban, formatSortCode } from "@/lib/banks"
import { formatDay } from "@/lib/format"
import { formatAmount, type PaymentRequest } from "@/lib/pay"
import { INTERVAL_NOUN } from "@/lib/subscriptions"
import { cn } from "@/lib/utils"
import { CardForm } from "./card-form"

type Done = "paid" | "processing" | "closed"

/** The page a client pays on. */
export function PayPage({ token, request }: { token: string; request: PaymentRequest }) {
  return <main><PayView token={token} request={request} /></main>
}

/**
 * Who and how much, then card and Apple Pay, or the bank details, in the look of the coach's profile. Without a
 * token it's the dashboard's preview: the same page with a drawing of Stripe's card form, and nothing is sent.
 */
export function PayView({ token, request: r }: { token?: string; request: PaymentRequest }) {
  const preview = !token
  const [done, setDone] = useState<Done | null>(r.status === "paid" ? "paid" : r.status === "void" ? "closed" : null)
  // If they've already said they sent a transfer, start there rather than asking for a card.
  const [way, setWay] = useState<"card" | "bank">(r.card && !(r.bank && r.transfer_sent) ? "card" : "bank")
  const amount = formatAmount(r.amount_pence, r.currency)
  const tabs = r.card && r.bank && !done
  const outline = r.theme.button_fill === "outline"
  const note = r.interval ? `You'll be charged this every ${INTERVAL_NOUN[r.interval]} until you cancel. To cancel, ask ${r.practice.name}.` : undefined

  return (
    <CoachPage theme={r.theme} preview={preview} className={preview ? undefined : "sm:grid sm:place-items-center"}>
      <div className={cn(coachCard, "mx-auto w-full max-w-md px-5 pt-5 pb-6", !preview && "sm:px-7 sm:pt-7 sm:pb-8")}>
          <div className="flex items-center gap-3">
            <CoachPhoto name={r.practice.name} logo={r.practice.logo_url} />
            <div className="min-w-0 leading-tight">
              <div className="text-sm text-muted-foreground">Pay</div>
              <div className="font-semibold text-[var(--pp-ink)]">{r.practice.name}</div>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-muted-foreground">{r.description}</p>
            <h1 className="mt-0.5 text-[40px] leading-tight font-semibold tracking-[-.03em] text-[var(--pp-ink)] tabular-nums">
              {amount}{r.interval ? <span className="text-lg font-normal tracking-normal text-muted-foreground"> every {INTERVAL_NOUN[r.interval]}</span> : null}
            </h1>
            {r.due_on && !done ? <p className="mt-1 text-sm text-muted-foreground">Due {formatDay(r.due_on)}</p> : null}
          </div>
          {r.note && !done ? <p className="mt-4 rounded-xl bg-muted px-3.5 py-3 text-sm whitespace-pre-line">{r.note}</p> : null}

          {done ? <Outcome done={done} practice={r.practice.name} /> : (
            <>
              {tabs ? (
                <div role="tablist" aria-label="How to pay" className="relative mt-6 grid grid-cols-2 rounded-xl bg-[color-mix(in_oklab,var(--pp-ink)_7%,var(--pp-card))] p-1">
                  <span aria-hidden className={cn("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[var(--pp-thumb)] shadow-[0_1px_2px_rgba(17,17,17,.1)] transition-transform duration-300 motion-reduce:transition-none", way === "bank" && "translate-x-full")} />
                  {(["card", "bank"] as const).map((w) => (
                    <button key={w} type="button" role="tab" id={`tab-${w}`} aria-controls={`panel-${w}`} aria-selected={way === w} onClick={() => setWay(w)}
                      className={cn("relative rounded-lg py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--pp-ink)]", way === w ? "text-[var(--pp-ink)]" : "text-muted-foreground")}>
                      {w === "card" ? "Card" : "Bank transfer"}
                    </button>
                  ))}
                </div>
              ) : null}
              {/* Kept while the other tab is open, so nothing typed is lost. */}
              {r.card ? (
                <div id="panel-card" role={tabs ? "tabpanel" : undefined} aria-labelledby={tabs ? "tab-card" : undefined} hidden={way !== "card"} className="mt-5">
                  {token ? <CardForm open={() => openCard(token)} theme={r.theme} note={note} onDone={setDone} /> : <CardSketch amount={amount} outline={outline} note={note} />}
                </div>
              ) : null}
              {r.bank ? (
                <div id="panel-bank" role={tabs ? "tabpanel" : undefined} aria-labelledby={tabs ? "tab-bank" : undefined} hidden={way !== "bank"} className="mt-5">
                  <BankPanel token={token} request={r} bank={r.bank} amount={amount} />
                </div>
              ) : null}
              {!r.card && !r.bank ? <p className="mt-6 rounded-xl bg-muted p-4 text-sm">This can&apos;t be paid here right now. Please ask {r.practice.name} how to pay.</p> : null}
              {r.card && way === "card" ? (
                <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3" /> Card payments by Stripe</p>
              ) : null}
            </>
          )}
      </div>
    </CoachPage>
  )
}

function Outcome({ done, practice }: { done: Done; practice: string }) {
  const [Icon, title, text] = done === "paid" ? [Check, "Paid", `Thank you. ${practice} can see your payment.`] as const
    : done === "processing" ? [Clock, "Payment on its way", `It can take a few days to clear. ${practice} will see it when it does.`] as const
    : [Clock, "Nothing to pay", `This request is no longer open. If that doesn't look right, ask ${practice}.`] as const
  return (
    <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl bg-muted p-4">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", done === "paid" ? "bg-emerald-600 text-white" : "bg-[var(--pp-pill)] text-muted-foreground")}><Icon className="size-4" /></span>
      <div><div className="font-semibold">{title}</div><p className="text-sm text-[var(--pp-body)]">{text}</p></div>
    </div>
  )
}

function BankPanel({ token, request: r, bank, amount }: { token?: string; request: PaymentRequest; bank: NonNullable<PaymentRequest["bank"]>; amount: string }) {
  const [sent, setSent] = useState(r.transfer_sent)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  // Copied without spaces or dashes where banking apps don't want them.
  const rows: { label: string; value: string; copy: string }[] = [
    { label: "Name", value: bank.account_name, copy: bank.account_name },
    ...(bank.kind === "uk" ? [
      { label: "Sort code", value: formatSortCode(bank.sort_code), copy: bank.sort_code },
      { label: "Account number", value: bank.account_number, copy: bank.account_number },
    ] : [
      { label: "IBAN", value: formatIban(bank.iban), copy: bank.iban },
      ...(bank.bic ? [{ label: "BIC", value: bank.bic, copy: bank.bic }] : []),
    ]),
    ...(r.reference ? [{ label: "Reference", value: r.reference, copy: r.reference }] : []),
  ]
  return (
    <div className="grid gap-2.5">
      <p className="text-sm text-muted-foreground">Send {amount} from your banking app{r.reference ? ", with the reference so it can be matched to you" : ""}.</p>
      {rows.map((x) => <CopyRow key={x.label} {...x} />)}
      {sent ? (
        <p role="status" className="mt-1 rounded-xl bg-muted p-3.5 text-sm text-[var(--pp-body)]">Thanks. We&apos;ve told {r.practice.name} to look out for your transfer.</p>
      ) : (
        <button type="button" disabled={pending} onClick={() => token && start(async () => {
          const res = await sentTransfer(token)
          setError(res.error ?? null)
          if (!res.error) setSent(true)
        })} className={cn(ctaClass(r.theme.button_fill === "outline"), "mt-1 h-12 disabled:opacity-60")}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} I&apos;ve sent it
        </button>
      )}
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}

function CopyRow({ label, value, copy }: { label: string; value: string; copy: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button type="button" aria-label={`Copy ${label.toLowerCase()}: ${value}`} onClick={async () => {
      await navigator.clipboard.writeText(copy)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }} className="flex items-center gap-3 rounded-xl bg-muted px-3.5 py-2.5 text-left hover:bg-[color-mix(in_oklab,var(--pp-ink)_7%,var(--pp-card))]">
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-xs text-muted-foreground">{label}</span>
        <span className="block font-semibold break-words tabular-nums">{value}</span>
      </span>
      {copied ? <span className="text-xs text-muted-foreground">Copied</span> : <Copy className="size-4 text-muted-foreground" />}
    </button>
  )
}

/** Stripe's card form, drawn for previews: the real one only loads for a real payment. */
function CardSketch({ amount, outline, note }: { amount: string; outline: boolean; note?: string }) {
  const field = "flex h-[46px] items-center rounded-[var(--pp-radius)] border border-[var(--pp-line)] px-3 text-[var(--pp-muted)]"
  return (
    <div className="grid gap-4">
      <div className="flex h-12 items-center justify-center gap-0.5 rounded-lg bg-[var(--pp-ink)] text-lg font-medium text-[var(--pp-card)]">
        <svg viewBox="0 0 24 24" className="-mt-0.5 size-5" aria-label="Apple"><path fill="currentColor" d="M16.37 1.43c0 1.14-.49 2.27-1.18 3.08-.74.9-1.99 1.57-2.99 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.57-2.27 1.21-2.98.8-.94 2.14-1.64 3.25-1.68.03.13.05.28.05.43zm4.56 15.71c-.03.07-.46 1.58-1.52 3.12-.94 1.34-1.94 2.71-3.43 2.71-1.52 0-1.9-.88-3.63-.88-1.7 0-2.3.91-3.67.91-1.38 0-2.33-1.26-3.43-2.8-1.29-1.82-2.32-4.63-2.32-7.28 0-4.28 2.8-6.55 5.55-6.55 1.45 0 2.68.95 3.6.95.87 0 2.22-1.01 3.9-1.01.61 0 2.89.06 4.37 2.19-.13.09-2.38 1.37-2.38 4.19 0 3.26 2.85 4.42 2.96 4.45z" /></svg>
        Pay
      </div>
      <div className="flex items-center gap-3 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-[var(--pp-line-2)] after:h-px after:flex-1 after:bg-[var(--pp-line-2)]">or pay by card</div>
      <div className="grid grid-cols-2 gap-3 text-[13px] text-muted-foreground">
        <div className="col-span-2 grid gap-1">Card number <span className={field}>1234 1234 1234 1234</span></div>
        <div className="grid gap-1">Expiry date <span className={field}>MM / YY</span></div>
        <div className="grid gap-1">Security code <span className={field}>CVC</span></div>
      </div>
      <div className={cn(ctaClass(outline), "h-12")}>Pay {amount}</div>
      {note ? <p className="text-center text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )
}
