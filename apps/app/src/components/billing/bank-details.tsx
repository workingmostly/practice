"use client"

import { useState, useTransition } from "react"
import { AlertCircle, CheckCircle2, Landmark, Loader2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { removeBankDetails, saveBankDetails } from "@/app/(app)/billing/actions"
import {
  accountNumberValid, bankById, bankForIban, bankForSortCode, bankLogoUrl, formatIban, formatSortCode, ibanCountry, ibanValid,
  normaliseIban, sortCodeValid, type Bank, type BankDetails,
} from "@/lib/banks"
import { cn } from "@/lib/utils"

/** The bank's logo from its website, or its initial in its colour if that won't load; a bank building if we don't know it. */
export function BankLogo({ bank, className }: { bank: Bank | null; className?: string }) {
  // Remembers which bank's logo failed, so switching to another bank tries its logo afresh.
  const [failedId, setFailedId] = useState<string | null>(null)
  if (!bank) {
    return <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground", className)}><Landmark className="size-4" /></span>
  }
  if (failedId === bank.id) {
    return (
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-sm font-semibold text-white", className)} style={{ background: bank.color }} aria-hidden>
        {bank.name[0].toUpperCase()}
      </span>
    )
  }
  return (
    <span className={cn("grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg border border-hairline bg-white", className)}>
      <img src={bankLogoUrl(bank)} alt="" className="size-[70%] object-contain" referrerPolicy="no-referrer" onError={() => setFailedId(bank.id)} />
    </span>
  )
}

/** The Billing page's bank transfer card: the saved details with their bank, or a way to add them. */
export function BankDetailsCard({ details, owner, currency }: { details: BankDetails | null; owner: boolean; currency: string }) {
  const [editing, setEditing] = useState(false)
  const [removing, startRemove] = useTransition()
  const bank = details ? bankById(details.bank_id) : null

  return (
    <div className="rounded-xl border border-hairline px-4 py-3">
      {details ? (
        <div className="flex flex-wrap items-center gap-3">
          <BankLogo bank={bank} />
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-medium">Bank transfers{bank ? ` to ${bank.name}` : ""}</div>
            <div className="truncate text-muted-foreground">
              {details.account_name} · {details.kind === "uk" ? `${formatSortCode(details.sort_code)} · ${details.account_number}` : formatIban(details.iban)}
            </div>
          </div>
          {owner ? (
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button>
              <Button size="icon-sm" variant="ghost" aria-label="Remove bank details" disabled={removing} onClick={() => {
                if (!confirm("Remove your bank details? Clients won't be sent them any more.")) return
                startRemove(async () => {
                  const res = await removeBankDetails()
                  if (res.error) toast.error(res.error)
                  else toast.success("Bank details removed")
                })
              }}>{removing ? <Loader2 className="animate-spin" /> : <Trash2 />}</Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <BankLogo bank={null} />
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-medium">Take bank transfers</div>
            <div className="text-muted-foreground">Add your bank details and Practice sends them, with a reference, to clients who pay by transfer. No fees.</div>
          </div>
          {owner ? <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Add bank details</Button> : <span className="text-xs text-muted-foreground">The practice owner can add them.</span>}
        </div>
      )}
      {editing ? <BankDialog initial={details} currency={currency} onClose={() => setEditing(false)} /> : null}
    </div>
  )
}

type Check = { tone: "ok" | "warn" | "error"; bank: Bank | null; text: string } | null

/** What we can tell from the details so far: which bank, or what looks wrong. Nothing until there's enough to go on. */
function check(kind: "uk" | "iban", sortCode: string, accountNumber: string, iban: string): Check {
  if (kind === "uk") {
    const sc = sortCode.replace(/\D/g, "")
    if (sc.length < 6) return null
    if (!sortCodeValid(sortCode)) return { tone: "error", bank: null, text: "A sort code has 6 digits." }
    const bank = bankForSortCode(sc)
    const acct = accountNumber.replace(/\s/g, "")
    if (acct && acct.length >= 8 && !accountNumberValid(acct)) return { tone: "error", bank, text: "A UK account number has 8 digits." }
    return bank
      ? { tone: "ok", bank, text: `${bank.name} account` }
      : { tone: "warn", bank: null, text: "We don't recognise this sort code. It may be right: check it against your banking app." }
  }
  const v = normaliseIban(iban)
  if (v.length < 15) return null
  if (!ibanValid(v)) return { tone: "error", bank: null, text: "That IBAN doesn't add up. Check it for a typo." }
  const bank = bankForIban(v)
  const country = new Intl.DisplayNames(["en-GB"], { type: "region" }).of(ibanCountry(v)) ?? ibanCountry(v)
  return bank
    ? { tone: "ok", bank, text: `${bank.name} account, ${country}` }
    : { tone: "warn", bank: null, text: `A valid IBAN for an account in ${country}. We don't recognise the bank, so check it against your banking app.` }
}

function BankDialog({ initial, currency, onClose }: { initial: BankDetails | null; currency: string; onClose: () => void }) {
  const [kind, setKind] = useState<"uk" | "iban">(initial?.kind ?? (currency === "GBP" ? "uk" : "iban"))
  const [name, setName] = useState(initial?.account_name ?? "")
  const [sortCode, setSortCode] = useState(initial?.kind === "uk" ? formatSortCode(initial.sort_code) : "")
  const [accountNumber, setAccountNumber] = useState(initial?.kind === "uk" ? initial.account_number : "")
  const [iban, setIban] = useState(initial?.kind === "iban" ? formatIban(initial.iban) : "")
  const [bic, setBic] = useState(initial?.kind === "iban" ? initial.bic ?? "" : "")
  const [pending, start] = useTransition()
  const result = check(kind, sortCode, accountNumber, iban)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit bank details" : "Add bank details"}</DialogTitle>
          <DialogDescription>Clients who pay by bank transfer are sent these with each payment request.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            start(async () => {
              const res = await saveBankDetails(kind === "uk"
                ? { kind, account_name: name, sort_code: sortCode, account_number: accountNumber }
                : { kind, account_name: name, iban, bic: bic.trim() || null })
              if (res.error) return void toast.error(res.error)
              toast.success("Bank details saved")
              onClose()
            })
          }}
        >
          <div className="flex rounded-lg border border-hairline p-0.5" role="radiogroup" aria-label="Account type">
            {([["uk", "UK account"], ["iban", "IBAN"]] as const).map(([v, l]) => (
              <button key={v} type="button" role="radio" aria-checked={kind === v} onClick={() => setKind(v)}
                className={cn("flex-1 rounded-md px-2.5 py-1 text-sm", kind === v ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}>{l}</button>
            ))}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="bk-name">Name on the account</Label>
            <Input id="bk-name" required value={name} onChange={(e) => setName(e.target.value)} maxLength={70} autoComplete="off" placeholder="Dan Rivers Coaching Ltd" />
          </div>

          {kind === "uk" ? (
            <div className="grid grid-cols-[2fr_3fr] gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="bk-sort">Sort code</Label>
                <Input id="bk-sort" required inputMode="numeric" autoComplete="off" value={sortCode} placeholder="00-00-00" className="tabular-nums"
                  onChange={(e) => setSortCode(formatSortCode(e.target.value))} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="bk-acct">Account number</Label>
                <Input id="bk-acct" required inputMode="numeric" autoComplete="off" value={accountNumber} placeholder="12345678" maxLength={8} className="tabular-nums"
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 8))} />
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor="bk-iban">IBAN</Label>
                <Input id="bk-iban" required autoComplete="off" value={iban} placeholder="IE29 AIBK 9311 5212 3456 78" className="font-mono text-[13px] uppercase"
                  onChange={(e) => setIban(formatIban(e.target.value.replace(/[^A-Za-z0-9 ]/g, "")).slice(0, 42))} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="bk-bic">BIC or SWIFT <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="bk-bic" autoComplete="off" value={bic} maxLength={11} className="font-mono text-[13px] uppercase" onChange={(e) => setBic(e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase())} />
              </div>
            </>
          )}

          {/* What we can tell from what's typed, so a slip shows before a client pays the wrong account. */}
          <div aria-live="polite" className="min-h-12">
            {result ? (
              <div className={cn("flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm",
                result.tone === "ok" ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10" : result.tone === "warn" ? "border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10" : "border-red-200 bg-red-50/60 dark:border-red-500/30 dark:bg-red-500/10")}>
                {result.tone === "error" ? <AlertCircle className="size-5 shrink-0 text-destructive" /> : <BankLogo bank={result.bank} />}
                <span className={cn("min-w-0 flex-1", result.tone === "error" ? "text-destructive" : result.tone === "warn" ? "text-amber-900 dark:text-amber-400" : "font-medium")}>{result.text}</span>
                {result.tone === "ok" ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Recognised" /> : null}
              </div>
            ) : (
              <p className="pt-1 text-xs text-muted-foreground">{kind === "uk" ? "We'll show which bank this is once the sort code is in." : "We'll check the IBAN and show which bank it is as you type."}</p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending || result?.tone === "error"}>{pending ? <Loader2 className="animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
