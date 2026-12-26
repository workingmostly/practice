"use client"

import { useId, useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { ctaClass } from "@/components/profile/profile-button"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { SignaturePad } from "./signature"
import type { SharedWaiver } from "@/lib/waivers"
import { cn } from "@/lib/utils"

export type Signed = {
  signer: string
  signedAs: "self" | "guardian"
  answers: Record<string, { yes: boolean; detail: string }> | null
  consent: boolean
  emergencyName: string
  emergencyPhone: string
  /** Drawn as well as typed, if the coach asks for that. */
  signature: string | null
}

/** The questions, the agreement and the signature. Settings shows it too, as a preview, without `onSign`. */
export function WaiverForm({
  waiver, onSign, onCancel,
}: { waiver: Omit<SharedWaiver, "signed" | "version" | "client">; onSign?: (s: Signed) => Promise<void>; onCancel?: () => void }) {
  const id = useId()
  const [guardian, setGuardian] = useState(false)
  const [talk, setTalk] = useState(false)
  const [answers, setAnswers] = useState<Record<string, { yes: boolean; detail: string }>>({})
  const [consent, setConsent] = useState(false)
  const [v, setV] = useState({ signer: "", emergencyName: "", emergencyPhone: "" })
  const [signature, setSignature] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [pending, start] = useTransition()
  const { questions } = waiver
  const asks = questions.length > 0
  const missed = asks && !talk ? questions.filter((q) => !answers[q.id]) : []
  const anyYes = !talk && questions.some((q) => answers[q.id]?.yes)
  const needsConsent = asks && !talk && !consent
  const unsigned = v.signer.trim().length < 2
  const undrawn = waiver.draw && !signature
  const them = guardian ? "they" : "you"

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSign || pending) return
    if (missed.length || needsConsent || unsigned || undrawn) {
      setTried(true)
      document.getElementById(missed.length ? `${id}-${missed[0].id}` : needsConsent ? `${id}-consent` : unsigned ? `${id}-signer` : `${id}-draw`)?.scrollIntoView({ block: "center", behavior: "smooth" })
      return
    }
    start(() => onSign({ ...v, signature: waiver.draw ? signature : null, signedAs: guardian ? "guardian" : "self", answers: asks && !talk ? answers : null, consent: asks && !talk && consent }))
  }

  return (
    <form onSubmit={submit} noValidate className="mt-7 grid gap-9">
      <fieldset>
        <legend className="text-sm font-semibold">Who is this for?</legend>
        <Choice className="mt-2.5" options={[["me", "Me, I’m 18 or over"], ["child", "My child, under 18"]]} value={guardian ? "child" : "me"} onChange={(x) => setGuardian(x === "child")} name={`${id}-who`} />
        {guardian ? <p className="mt-2 text-sm text-muted-foreground">Answer for them, and sign as their parent or guardian.</p> : null}
      </fieldset>

      {asks ? (
        <section>
          <h2 className="text-sm font-semibold">{guardian ? "Their health" : "Your health"}</h2>
          {talk ? (
            <p className="mt-2.5 rounded-xl bg-muted/60 px-4 py-3 text-sm">
              That’s fine. Your coach will know to talk it through before {them} start.{" "}
              <button type="button" className="underline underline-offset-2" onClick={() => setTalk(false)}>Answer here instead</button>
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted-foreground">
                Only your coach sees your answers. <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => setTalk(true)}>I’d rather talk about it</button>
              </p>
              <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
                {questions.map((q) => {
                  const a = answers[q.id]
                  const set = (x: Partial<{ yes: boolean; detail: string }>) => setAnswers((all) => ({ ...all, [q.id]: { ...(all[q.id] ?? { yes: false, detail: "" }), ...x } }))
                  return (
                    <li key={q.id} id={`${id}-${q.id}`} className="py-3.5">
                      <div role="radiogroup" aria-label={q.text} className="flex items-center justify-between gap-4">
                        <span className="text-[15px] leading-snug">{q.text}</span>
                        <Choice compact options={[["yes", "Yes"], ["no", "No"]]} value={a ? (a.yes ? "yes" : "no") : null} onChange={(x) => set({ yes: x === "yes" })} name={`${id}-q-${q.id}`} />
                      </div>
                      {a?.yes ? <Textarea aria-label={`More about: ${q.text}`} className="mt-2.5 min-h-16" maxLength={1000} placeholder="Tell your coach a little more" value={a.detail} onChange={(e) => set({ detail: e.target.value })} /> : null}
                      {tried && !a ? <Missing>Answer yes or no</Missing> : null}
                    </li>
                  )
                })}
              </ul>
              {anyYes ? <p className="mt-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">Thanks for saying. Wait until your coach has talked this through before {them} start, and check with a GP if you’re unsure.</p> : null}
              <label id={`${id}-consent`} className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                <Checkbox className="mt-1" checked={consent} onCheckedChange={(x) => setConsent(x === true)} />
                <span>{waiver.consent}{tried && needsConsent ? <Missing>Tick this, or choose to talk about it instead</Missing> : null}</span>
              </label>
            </>
          )}
        </section>
      ) : null}

      <section>
        <h2 className="text-sm font-semibold">Emergency contact <span className="font-normal text-muted-foreground">(optional)</span></h2>
        <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
          <Field id={`${id}-en`} label="Name" value={v.emergencyName} max={120} onChange={(emergencyName) => setV({ ...v, emergencyName })} />
          <Field id={`${id}-ep`} label="Phone number" type="tel" value={v.emergencyPhone} max={40} onChange={(emergencyPhone) => setV({ ...v, emergencyPhone })} />
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold">The agreement</h2>
        <div className="mt-2.5 grid gap-3 rounded-2xl border border-hairline p-4 text-[15px] leading-relaxed">
          <p className="whitespace-pre-line">{waiver.agreement}</p>
          <p>{waiver.rights}</p>
          <p>{waiver.party}</p>
        </div>
      </section>

      <section>
        <Label htmlFor={`${id}-signer`} className="text-sm font-semibold">{guardian ? "Parent or guardian’s full name" : "Your full name"}</Label>
        <Input id={`${id}-signer`} className="mt-2.5 h-12 text-lg" autoComplete="name" maxLength={120} value={v.signer} onChange={(e) => setV({ ...v, signer: e.target.value })} aria-invalid={tried && unsigned} />
        {tried && unsigned ? <Missing>Type your full name to sign</Missing> : null}
        {waiver.draw ? (
          <>
            <SignaturePad id={`${id}-draw`} missing={tried && undrawn} onChange={setSignature} />
            {tried && undrawn ? <Missing>Draw your signature to sign</Missing> : null}
          </>
        ) : <p className="mt-2 text-sm text-muted-foreground">Typing your name and tapping Sign counts as your signature.</p>}
        <div className="mt-4 flex gap-2">
          <button type="submit" className={cn(ctaClass(waiver.theme.button_fill === "outline"), "h-11 flex-1 text-base disabled:opacity-50")} disabled={pending || !onSign}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} Sign</button>
          {onCancel ? <Button type="button" size="lg" variant="outline" className="h-11" disabled={pending} onClick={onCancel}>Cancel</Button> : null}
        </div>
      </section>
    </form>
  )
}

function Choice({ options, value, onChange, name, compact, className }: { options: [string, string][]; value: string | null; onChange: (v: string) => void; name: string; compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex shrink-0 gap-1.5", className)}>
      {options.map(([v, label]) => (
        <label key={v} className={cn(
          "flex h-10 cursor-pointer items-center justify-center rounded-lg border px-3.5 text-sm font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          !compact && "flex-1", value === v ? "border-foreground bg-foreground text-background" : "border-input hover:bg-muted",
        )}>
          <input type="radio" className="sr-only" name={name} checked={value === v} onChange={() => onChange(v)} />{label}
        </label>
      ))}
    </div>
  )
}

function Field({ id, label, value, onChange, max, type }: { id: string; label: string; value: string; onChange: (v: string) => void; max: number; type?: string }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} autoComplete="off" maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Missing({ children }: { children: React.ReactNode }) {
  return <span role="alert" className="mt-1.5 block text-sm text-destructive">{children}</span>
}
