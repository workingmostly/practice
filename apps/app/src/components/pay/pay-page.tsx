"use client"

import { useState, useTransition } from "react"
import { Check, Clock, Copy, Loader2, Lock } from "lucide-react"
import { openCard, sentTransfer } from "@/app/pay/[token]/actions"
import { formatIban, formatSortCode } from "@/lib/banks"
import { formatDay, initials } from "@/lib/format"
import { formatAmount, type PaymentRequest } from "@/lib/pay"
import { INTERVAL_NOUN } from "@/lib/subscriptions"
import { cn } from "@/lib/utils"
import { CardForm } from "./card-form"

type Done = "paid" | "processing" | "closed"

/**
 * The page a client pays on: who and how much, then card and Apple Pay, or the bank details. The same
 * design as the one on the website's homepage. Always light, to match Stripe's card fields.
 */
export function PayPage({ token, request: r }: { token: string; request: PaymentRequest }) {
  const [done, setDone] = useState<Done | null>(r.status === "paid" ? "paid" : r.status === "void" ? "closed" : null)
  // If they've already said they sent a transfer, start there rather than asking for a card.
  const [way, setWay] = useState<"card" | "bank">(r.card && !(r.bank && r.transfer_sent) ? "card" : "bank")
  const amount = formatAmount(r.amount_pence, r.currency)
  const tabs = r.card && r.bank && !done

  return (
    <main className="min-h-dvh bg-[var(--brand-paper)] text-[var(--brand-ink)] sm:grid sm:place-items-center sm:py-10">
      <div className="mx-auto w-full max-w-md sm:px-4">
        <div className="min-h-dvh bg-white px-5 pt-6 pb-8 sm:min-h-0 sm:rounded-3xl sm:px-7 sm:pt-7 sm:shadow-[var(--brand-pane-shadow)]">
          <div className="flex items-center gap-3">
            {r.practice.logo_url
              ? <img src={r.practice.logo_url} alt="" className="size-11 rounded-full object-cover" />
              : <span className="grid size-11 place-items-center rounded-full bg-[var(--brand-soft)] text-sm font-medium">{initials(r.practice.name)}</span>}
            <div className="leading-tight">
              <div className="text-sm text-[var(--brand-grey)]">Pay</div>
              <div className="font-semibold">{r.practice.name}</div>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-[var(--brand-grey)]">{r.description}</p>
            <h1 className="mt-0.5 text-[40px] leading-tight font-semibold tracking-[-.03em] tabular-nums">
              {amount}{r.interval ? <span className="text-lg font-normal tracking-normal text-[var(--brand-grey)]"> every {INTERVAL_NOUN[r.interval]}</span> : null}
            </h1>
            {r.due_on && !done ? <p className="mt-1 text-sm text-[var(--brand-grey)]">Due {formatDay(r.due_on)}</p> : null}
          </div>

          {done ? <Outcome done={done} practice={r.practice.name} /> : (
            <>
              {tabs ? (
                <div role="tablist" aria-label="How to pay" className="relative mt-6 grid grid-cols-2 rounded-xl bg-[#F1EEE9] p-1">
                  <span aria-hidden className={cn("absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[9px] bg-white shadow-[0_1px_2px_rgba(17,17,17,.1)] transition-transform duration-300 motion-reduce:transition-none", way === "bank" && "translate-x-full")} />
                  {(["card", "bank"] as const).map((w) => (
                    <button key={w} type="button" role="tab" id={`tab-${w}`} aria-controls={`panel-${w}`} aria-selected={way === w} onClick={() => setWay(w)}
                      className={cn("relative rounded-[9px] py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--brand-ink)]", way === w ? "text-[var(--brand-ink)]" : "text-[var(--brand-grey)]")}>
                      {w === "card" ? "Card" : "Bank transfer"}
                    </button>
                  ))}
                </div>
              ) : null}
              {/* Kept while the other tab is open, so nothing typed is lost. */}
              {r.card ? (
                <div id="panel-card" role={tabs ? "tabpanel" : undefined} aria-labelledby={tabs ? "tab-card" : undefined} hidden={way !== "card"} className="mt-5">
                  <CardForm open={() => openCard(token)} note={r.interval ? `You'll be charged this every ${INTERVAL_NOUN[r.interval]} until you cancel. To cancel, ask ${r.practice.name}.` : undefined} onDone={setDone} />
                </div>
              ) : null}
              {r.bank ? (
                <div id="panel-bank" role={tabs ? "tabpanel" : undefined} aria-labelledby={tabs ? "tab-bank" : undefined} hidden={way !== "bank"} className="mt-5">
                  <BankPanel token={token} request={r} bank={r.bank} amount={amount} />
                </div>
              ) : null}
              {!r.card && !r.bank ? <p className="mt-6 rounded-xl bg-[#F7F5F2] p-4 text-sm">This can&apos;t be paid here right now. Please ask {r.practice.name} how to pay.</p> : null}
              {r.card && way === "card" ? (
                <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[var(--brand-grey)]"><Lock className="size-3" /> Card payments by Stripe</p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </main>
  )
}

function Outcome({ done, practice }: { done: Done; practice: string }) {
  const [Icon, title, text] = done === "paid" ? [Check, "Paid", `Thank you. ${practice} can see your payment.`] as const
    : done === "processing" ? [Clock, "Payment on its way", `It can take a few days to clear. ${practice} will see it when it does.`] as const
    : [Clock, "Nothing to pay", `This request is no longer open. If that doesn't look right, ask ${practice}.`] as const
  return (
    <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl bg-[#F7F5F2] p-4">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", done === "paid" ? "bg-[var(--brand-green)] text-white" : "bg-white text-[var(--brand-grey)]")}><Icon className="size-4" /></span>
      <div><div className="font-semibold">{title}</div><p className="text-sm text-[var(--brand-body)]">{text}</p></div>
    </div>
  )
}

function BankPanel({ token, request: r, bank, amount }: { token: string; request: PaymentRequest; bank: NonNullable<PaymentRequest["bank"]>; amount: string }) {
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
      <p className="text-sm text-[var(--brand-grey)]">Send {amount} from your banking app{r.reference ? ", with the reference so it can be matched to you" : ""}.</p>
      {rows.map((x) => <CopyRow key={x.label} {...x} />)}
      {sent ? (
        <p role="status" className="mt-1 rounded-xl bg-[#F7F5F2] p-3.5 text-sm text-[var(--brand-body)]">Thanks. We&apos;ve told {r.practice.name} to look out for your transfer.</p>
      ) : (
        <button type="button" disabled={pending} onClick={() => start(async () => {
          const res = await sentTransfer(token)
          setError(res.error ?? null)
          if (!res.error) setSent(true)
        })} className="mt-1 flex h-12 items-center justify-center gap-2 rounded-xl bg-[var(--brand-ink)] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60">
          {pending ? <Loader2 className="size-4 animate-spin" /> : null} I&apos;ve sent it
        </button>
      )}
      {error ? <p role="alert" className="text-sm text-[var(--brand-red)]">{error}</p> : null}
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
    }} className="flex items-center gap-3 rounded-xl bg-[#F7F5F2] px-3.5 py-2.5 text-left hover:bg-[#F1EEE9]">
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block text-xs text-[var(--brand-grey)]">{label}</span>
        <span className="block font-semibold break-words tabular-nums">{value}</span>
      </span>
      {copied ? <span className="text-xs text-[var(--brand-grey)]">Copied</span> : <Copy className="size-4 text-[var(--brand-grey)]" />}
    </button>
  )
}
