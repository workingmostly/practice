"use client"

import { useState, useTransition } from "react"
import { Check, Loader2, Printer } from "lucide-react"
import { toast } from "sonner"
import { signWaiver, withdrawConsent } from "@/app/s/[token]/actions"
import { CoachPage, CoachPhoto, coachCard } from "@/components/profile/coach-page"
import { Button } from "@/components/ui/button"
import type { SharedWaiver } from "@/lib/waivers"
import { cn } from "@/lib/utils"
import { Signature } from "./signature"
import { WaiverForm, type Signed } from "./waiver-form"

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" })

/** The client's page: the form until it's signed, then what they signed. */
export function WaiverPage({ token, initial }: { token: string; initial: SharedWaiver }) {
  const [data, setData] = useState(initial)
  const [again, setAgain] = useState(false)
  // What they've just written, kept only on this screen so they can save a copy. The link never shows it again.
  const [mine, setMine] = useState<Signed | null>(null)
  const signing = !data.signed || again

  return (
    <CoachPage theme={data.theme} className="print:bg-white print:p-0">
      <div className={cn(coachCard, "mx-auto w-full max-w-xl px-5 py-6 sm:px-9 sm:py-9 print:max-w-none print:border-0 print:shadow-none")}>
        <div className="mb-5 flex items-center gap-2.5 text-sm font-medium"><CoachPhoto name={data.practice} logo={data.logo_url} className="size-9 text-xs" /> {data.practice}</div>
        {signing ? (
          <>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{data.client ? `Before you start, ${data.client}` : "Before you start"}</h1>
            <p className="mt-1.5 text-muted-foreground">
              {data.questions.length ? "A few questions about your health, then an agreement to read and sign." : "An agreement to read and sign."} It takes about two minutes.
            </p>
            <WaiverForm
              key={data.version}
              waiver={data}
              onCancel={again ? () => setAgain(false) : undefined}
              onSign={async (s) => {
                const res = await signWaiver(token, { ...s, version: data.version })
                if (res.data) setData(res.data)
                if (res.error) { toast.error(res.error); return }
                setMine(s)
                setAgain(false)
                window.scrollTo({ top: 0 })
              }}
            />
          </>
        ) : (
          <SignedView token={token} data={data} mine={mine} onAgain={() => setAgain(true)} onChange={(d) => { setData(d); setMine(null) }} />
        )}
      </div>
    </CoachPage>
  )
}

function SignedView({ token, data, mine, onAgain, onChange }: { token: string; data: SharedWaiver; mine: Signed | null; onAgain: () => void; onChange: (d: SharedWaiver) => void }) {
  const [pending, start] = useTransition()
  const [asking, setAsking] = useState(false)
  const signed = data.signed!
  return (
    <>
      <div className="mt-3 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white print:hidden"><Check className="size-5" /></span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Signed</h1>
          <p className="text-sm text-muted-foreground">By {signed.name} on {longDate(signed.at)}</p>
        </div>
      </div>

      {mine?.signature ? <Signature path={mine.signature} name={signed.name} className="mt-5" /> : null}
      {signed.health === "talk" ? <Note>You chose to talk about your health with your coach. Do that before your first session.</Note> : null}
      {signed.health === "withdrawn" ? <Note>Your health answers have been deleted. Talk to your coach before you train again.</Note> : null}

      <section className="mt-6">
        <h2 className="text-sm font-semibold">What you agreed to</h2>
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{signed.agreement}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{signed.rights}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{signed.party}</p>
      </section>

      {mine?.answers ? (
        <section className="mt-6">
          <h2 className="text-sm font-semibold">Your health answers</h2>
          <dl className="mt-2 grid gap-2 text-sm">
            {data.questions.map((q) => {
              const a = mine.answers![q.id]
              return a ? <div key={q.id}><dt className="text-muted-foreground">{q.text}</dt><dd className="font-medium">{a.yes ? `Yes${a.detail.trim() ? `: ${a.detail.trim()}` : ""}` : "No"}</dd></div> : null
            })}
          </dl>
        </section>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-2 print:hidden">
        <Button variant="outline" onClick={() => window.print()}><Printer /> Save a copy</Button>
        <Button variant="outline" onClick={onAgain}>{data.questions.length ? "My health has changed" : "Sign again"}</Button>
      </div>
      {signed.health !== "shared" ? null : asking ? (
        // Asked on the page: browsers inside other apps, where links often open, can block confirm().
        <div className="mt-6 rounded-xl bg-muted/60 px-4 py-3.5 text-sm print:hidden">
          <p>This deletes your health answers and tells your coach. They may need to talk to you before you train again.</p>
          <div className="mt-3 flex gap-2">
            <Button
              size="sm" disabled={pending}
              onClick={() => start(async () => {
                const res = await withdrawConsent(token)
                if (res.data) onChange(res.data)
                else toast.error(res.error ?? "Couldn't do that. Please try again.")
              })}
            >{pending ? <Loader2 className="animate-spin" /> : null} Delete my answers</Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setAsking(false)}>Keep them</Button>
          </div>
        </div>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground print:hidden">
          Your coach can see your health answers. You can{" "}
          <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => setAsking(true)}>withdraw your consent and delete them</button>
          {" "}at any time.
        </p>
      )}
    </>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 rounded-xl bg-muted/60 px-4 py-3 text-sm">{children}</p>
}
