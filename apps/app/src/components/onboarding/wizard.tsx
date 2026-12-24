"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, CalendarDays, Camera, Check, Dumbbell, IdCard, Loader2, Salad } from "lucide-react"
import { PracticeLogo } from "@practice/brand/logo"
import { addClient, importClients } from "@/app/(app)/clients/actions"
import { checkHandle, createPractice, saveApps, saveOffers, type HandleCheck } from "@/app/(onboarding)/onboarding/actions"
import { clientsOf, GetList, ReviewList, SourceIcon, SourcePicker, withinSeats } from "@/components/clients/import-parts"
import { OffersPicker } from "@/components/offers-picker"
import { WorkspaceMark } from "@/components/shell/workspace-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { LIGHT_ICONS, NUTRITION_APPS, TRAINING_APPS, isSoon } from "@/lib/clients"
import { toHandle } from "@/lib/handle"
import { coachesNutrition, coachesTraining, type Offers } from "@/lib/offers"
import { readContact, stepHref, STEPS, type StepKey } from "@/lib/onboarding"
import { FREE_CLIENTS } from "@/lib/plan"
import type { FoundClient } from "@/lib/switching/read-clients"
import type { Source } from "@/lib/switching/sources"
import { IMAGE_TYPES, squareImage } from "@/lib/square-image"
import { cn } from "@/lib/utils"
import { Preview } from "./preview"

type Practice = { name: string; handle: string; photo: string | null; offers: Offers; apps: string[] }
const FAILED = "Something went wrong. Please try again."

/**
 * The first-run steps: a question on the left, and on the right the practice taking shape from the answers.
 * What they've typed lives here, above the steps, so the picture carries on from one to the next.
 */
export function Wizard({ step, userName, practice, seats }: { step: StepKey; userName: string | null; practice: Practice | null; /** Clients they can make active for free. */ seats: number }) {
  const router = useRouter()
  const [fullName, setFullName] = useState(userName ?? "")
  const [name, setName] = useState(practice?.name ?? userName ?? "")
  const [handle, setHandle] = useState(practice?.handle ?? toHandle(userName ?? ""))
  const [photo, setPhoto] = useState<{ url: string; file?: File } | null>(practice?.photo ? { url: practice.photo } : null)
  const [offers, setOffers] = useState<Offers>(practice?.offers ?? "both")
  const [apps, setApps] = useState<string[]>(practice?.apps ?? [])
  const [client, setClient] = useState("")
  // Coming from another app: which one, everyone we found in it, and how many we brought over.
  const [source, setSource] = useState<Source | null>(null)
  const [found, setFound] = useState<FoundClient[] | null>(null)
  const [moved, setMoved] = useState(0)

  const at = STEPS.indexOf(step)
  const go = (s: StepKey) => router.push(stepHref(s))
  // Leaving out the apps of a kind of coaching they don't do.
  const shown = [...(coachesTraining(offers) ? TRAINING_APPS : []), ...(coachesNutrition(offers) ? NUTRITION_APPS : [])].filter((a) => a.icon && !isSoon(a))
  const soon = [...(coachesTraining(offers) ? TRAINING_APPS : []), ...(coachesNutrition(offers) ? NUTRITION_APPS : [])].filter(isSoon)
  const chosen = shown.filter((a) => apps.includes(a.value))
  // With only one of a kind chosen, it's the one their first client will be using.
  const only = (kind: readonly { value: string }[]) => {
    const list = chosen.filter((a) => kind.some((k) => k.value === a.value))
    return list.length === 1 ? list[0] : null
  }
  const training = only(TRAINING_APPS), nutrition = only(NUTRITION_APPS)
  const firstName = fullName.trim().split(" ")[0]

  return (
    <div className="flex min-h-dvh bg-sidebar lg:h-dvh">
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
        <header className="flex h-16 shrink-0 items-center justify-between px-6 sm:px-10">
          <span className="flex items-center gap-2 text-[17px] font-medium tracking-tight">
            <PracticeLogo className="h-[18px] w-auto" /> Practice
          </span>
          {step !== "done" ? <Progress at={at} /> : null}
        </header>
        <main key={step} className="flex flex-1 animate-in items-start justify-center px-6 pt-[6vh] pb-12 duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none sm:px-10 lg:items-center lg:pt-0">
          <div className="w-full max-w-[420px]">
            {step === "practice" ? (
              <PracticeStep
                {...{ name, setName, handle, setHandle, photo, setPhoto, fullName }}
                setFullName={userName ? undefined : setFullName}
                onDone={() => go("coaching")}
              />
            ) : step === "coaching" ? (
              <Step title="What do you coach?" intro="We’ll only show you the parts of Practice you need." save={() => saveOffers(offers)} onDone={() => go(coachesTraining(offers) ? "apps" : "switch")}>
                <OffersPicker value={offers} onChange={setOffers} />
              </Step>
            ) : step === "apps" ? (
              <Step
                title="Do your clients use Strong?"
                intro="It’s optional. You can just use Practice, and more apps are on the way."
                back="coaching"
                save={() => saveApps(chosen.map((a) => a.value))}
                onDone={() => go("switch")}
                skip={chosen.length ? undefined : "Just use Practice"}
              >
                <div className="grid gap-5">
                  <Included offers={offers} />
                  <div role="group" aria-label="Other apps" className="grid gap-2">
                    {shown.map((a) => (
                      <AppChoice key={a.value} app={a} on={apps.includes(a.value)} onToggle={() => setApps((v) => (v.includes(a.value) ? v.filter((x) => x !== a.value) : [...v, a.value]))} />
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    Coming soon
                    <span className="flex gap-1.5">
                      {soon.map((a) => <img key={a.value} src={a.icon!} alt={a.label} title={a.label} className={cn("size-6 rounded-md", LIGHT_ICONS.has(a.icon!) && "border border-black/10")} />)}
                    </span>
                  </div>
                </div>
              </Step>
            ) : step === "switch" ? (
              <SwitchStep
                {...{ source, setSource, found, setFound, seats }}
                back={coachesTraining(offers) ? "apps" : "coaching"}
                onFresh={() => go("client")}
                onDone={(n) => { setMoved(n); go("done") }}
              />
            ) : step === "client" ? (
              <ClientStep
                name={client}
                setName={setClient}
                apps={{ training_app: training?.value ?? "", nutrition_app: nutrition?.value ?? "" }}
                back="switch"
                onDone={() => go("done")}
                onSkip={() => { setClient(""); go("done") }}
              />
            ) : (
              <Done firstName={firstName} offers={offers} moved={moved} />
            )}
          </div>
        </main>
      </div>
      <div className="hidden w-[52%] max-w-[900px] shrink-0 p-2 pl-0 lg:block">
        <Preview step={step} name={name} handle={handle} photo={photo?.url ?? null} offers={offers} apps={step === "apps" ? chosen : [training, nutrition].filter((a) => a !== null)} client={client} from={source} clients={found} />
      </div>
    </div>
  )
}

function Progress({ at }: { at: number }) {
  const total = STEPS.length - 1
  return (
    <div role="progressbar" aria-label="Setting up" aria-valuemin={1} aria-valuemax={total} aria-valuenow={at + 1} aria-valuetext={`Step ${at + 1} of ${total}`} className="flex gap-1">
      {STEPS.slice(0, total).map((s, i) => <span key={s} className={cn("h-1 w-7 rounded-full transition-colors duration-500", i <= at ? "bg-foreground" : "bg-foreground/12")} />)}
    </div>
  )
}

function Heading({ title, intro }: { title: string; intro: string }) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
      <p className="mt-2 text-[15px] text-pretty text-muted-foreground">{intro}</p>
    </>
  )
}

/** Runs a save, then moves on, or says what went wrong. The button stays busy until the next step arrives. */
function useSave(onDone: () => void) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const run = (save: () => Promise<{ error?: string } | string>) => start(async () => {
    setError(null)
    const res = await save().catch(() => FAILED)
    const problem = typeof res === "string" ? res : res.error
    if (problem) setError(problem)
    else start(onDone)
  })
  return { pending, error, run }
}

function Step({ title, intro, back, save, onDone, skip, children }: {
  title: string; intro: string; back?: StepKey; save: () => Promise<{ error?: string }>; onDone: () => void
  /** What Continue says when nothing's been picked. */
  skip?: string; children: React.ReactNode
}) {
  const { pending, error, run } = useSave(onDone)
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(save) }}>
      <Heading title={title} intro={intro} />
      <div className="mt-7">{children}</div>
      <Foot back={back} error={error} pending={pending} label={skip ?? "Continue"} quiet={Boolean(skip)} />
    </form>
  )
}

function Foot({ back, error, pending, label, quiet, disabled, extra }: { /** A step, or something to do. */ back?: StepKey | (() => void); error: string | null; pending: boolean; label: string; quiet?: boolean; disabled?: boolean; extra?: React.ReactNode }) {
  return (
    <>
      {error ? <p role="alert" className="mt-4 text-sm text-destructive">{error}</p> : null}
      <div className="mt-7 flex items-center gap-2">
        {typeof back === "function" ? <BackButton disabled={pending} onClick={back} /> : back ? <Button variant="ghost" size="lg" className="-ml-3 h-11 text-muted-foreground" asChild><Link href={stepHref(back)}><ArrowLeft /> Back</Link></Button> : null}
        {back || extra ? <span className="flex-1" /> : null}
        {extra}
        <Button type="submit" size="lg" variant={quiet ? "outline" : "default"} className={cn("h-11 min-w-28", !back && !extra && "w-full")} disabled={pending || disabled}>
          {pending ? <Loader2 className="animate-spin" /> : null}{label}
        </Button>
      </div>
    </>
  )
}

function PracticeStep({ name, setName, handle, setHandle, photo, setPhoto, fullName, setFullName, onDone }: {
  name: string; setName: (v: string) => void; handle: string; setHandle: (v: string) => void
  photo: { url: string; file?: File } | null; setPhoto: (v: { url: string; file: File }) => void
  fullName: string; /** Only when signing in didn't tell us. */ setFullName?: (v: string) => void; onDone: () => void
}) {
  const { pending, error, run } = useSave(onDone)
  const [nameTouched, setNameTouched] = useState(false)
  const [handleTouched, setHandleTouched] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [result, setResult] = useState<(HandleCheck & { handle: string }) | null>(null)
  const file = useRef<HTMLInputElement>(null)
  // Only trust a result for the address currently typed.
  const check = handle && result?.handle === handle ? result : null

  useEffect(() => {
    if (!handle) return
    const t = setTimeout(() => checkHandle(handle).then((r) => setResult({ handle, ...r }), () => {}), 350)
    return () => clearTimeout(t)
  }, [handle])

  const changeName = (v: string) => {
    setName(v)
    if (!handleTouched) setHandle(toHandle(v))
  }
  const pick = async (f: File) => {
    const square = await squareImage(f)
    if (typeof square === "string") return setPhotoError(square)
    setPhotoError(null)
    setPhoto({ url: URL.createObjectURL(square), file: square })
  }
  const submit = () => {
    const form = new FormData()
    form.set("name", name)
    form.set("handle", handle)
    form.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone)
    if (setFullName) form.set("full_name", fullName)
    if (photo?.file) form.set("file", photo.file)
    return createPractice(form)
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); run(submit) }}>
      <Heading title="Welcome to Practice" intro="Let’s set up your practice. It takes about a minute." />
      <div className="mt-7 grid gap-5">
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => file.current?.click()} aria-label={photo ? "Change photo or logo" : "Add a photo or logo"} className="shrink-0 rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            {photo ? <WorkspaceMark ws={{ name, logoUrl: photo.url }} className="size-16 rounded-2xl" /> : (
              <span className="grid size-16 place-items-center rounded-2xl border border-dashed border-foreground/25 bg-background text-muted-foreground transition-colors hover:border-foreground/50 hover:text-foreground"><Camera className="size-5" /></span>
            )}
          </button>
          <div>
            <Button type="button" size="sm" variant="outline" onClick={() => file.current?.click()}>{photo ? "Change" : "Add a photo or logo"}</Button>
            <p className={cn("mt-1.5 text-xs", photoError ? "text-destructive" : "text-muted-foreground")}>{photoError ?? "Optional. Clients see it on your profile."}</p>
          </div>
          <input
            ref={file} type="file" accept={IMAGE_TYPES} className="sr-only" tabIndex={-1} aria-hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f) }}
          />
        </div>
        {setFullName ? (
          <div className="grid gap-2">
            <Label htmlFor="full_name">Your name</Label>
            <Input id="full_name" required autoFocus autoComplete="name" maxLength={80} placeholder="Jess Carter" value={fullName} className="h-11 bg-background"
              onChange={(e) => { setFullName(e.target.value); if (!nameTouched) changeName(e.target.value) }} />
          </div>
        ) : null}
        <div className="grid gap-2">
          <Label htmlFor="name">Practice name</Label>
          <Input id="name" required autoFocus={!setFullName} maxLength={80} placeholder="Jess Carter Coaching" value={name} className="h-11 bg-background"
            onChange={(e) => { setNameTouched(true); changeName(e.target.value) }} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="handle">Profile address</Label>
          <div className="flex h-11 items-center rounded-lg border border-input bg-background text-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
            <span className="pl-3 text-muted-foreground select-none">ourpractice.co/</span>
            <input
              id="handle" required maxLength={40} value={handle} autoCapitalize="none" autoCorrect="off" spellCheck={false}
              onChange={(e) => { setHandleTouched(true); setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")) }}
              className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none"
              aria-describedby="handle-help"
            />
            {check?.ok ? (
              <Tooltip>
                <TooltipTrigger asChild><span className="grid h-full place-items-center px-3"><Check className="size-4 text-success" aria-label="Available" /></span></TooltipTrigger>
                <TooltipContent>Available</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
          <p id="handle-help" aria-live="polite" className={cn("text-xs", check?.ok === false ? "text-destructive" : "text-muted-foreground")}>
            {check?.message ?? "Where clients find you. You can change it later."}
            {check?.suggestion ? <> <button type="button" className="font-medium text-foreground underline underline-offset-2" onClick={() => { setHandleTouched(true); setHandle(check.suggestion!) }}>Use {check.suggestion}</button></> : null}
          </p>
        </div>
      </div>
      <Foot error={error} pending={pending} label="Continue" disabled={!name.trim() || !handle || check?.ok === false} />
      <p className="mt-3 text-center text-xs text-muted-foreground">
        By continuing, you agree to our <a href="https://ourpractice.co/terms.html" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Terms</a>. See how we use your information in our <a href="https://ourpractice.co/privacy.html" target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">Privacy policy</a>.
      </p>
    </form>
  )
}

/** Practice itself, always on, so the apps below read as extras. */
function Included({ offers }: { offers: Offers }) {
  const does = offers === "both" ? "Clients can follow their workouts and log their food here, with no other app." : offers === "training" ? "Clients can follow and log their workouts here, with no other app." : "Clients can see their targets and log their food here, with no other app."
  return (
    <div className="flex items-start gap-3 rounded-xl bg-foreground/[.05] p-3">
      <img src="/icons/practice-dark.svg" alt="" className="size-8 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-sm font-medium">Practice <span className="text-xs font-normal text-muted-foreground">Always included</span></div>
        <p className="mt-0.5 text-xs text-pretty text-muted-foreground">{does}</p>
      </div>
    </div>
  )
}

function AppChoice({ app, on, onToggle }: { app: { value: string; label: string; icon: string | null }; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onToggle}
      className={cn(
        "flex items-center gap-2.5 rounded-xl border bg-background p-2.5 text-left text-sm font-medium transition-[border-color,box-shadow] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-input hover:border-foreground/30",
      )}
    >
      <img src={app.icon!} alt="" className={cn("size-8 rounded-lg", LIGHT_ICONS.has(app.icon!) && "border border-black/10")} />
      <span className="min-w-0 flex-1 truncate">{app.label}</span>
      <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-[5px] border", on ? "border-foreground bg-foreground text-background" : "border-input")}>{on ? <Check className="size-3" strokeWidth={3} /> : null}</span>
    </button>
  )
}

/** For coaches moving from another app or a spreadsheet. Most people aren't, so carrying on is one tap. */
function SwitchStep({ source, setSource, found, setFound, seats, back, onFresh, onDone }: {
  source: Source | null; setSource: (s: Source | null) => void; found: FoundClient[] | null; setFound: (c: FoundClient[] | null) => void
  seats: number; back: StepKey; onFresh: () => void; onDone: (added: number) => void
}) {
  const added = useRef(0)
  const { pending, error, run } = useSave(() => onDone(added.current))

  if (found) {
    const submit = async () => {
      const res = await importClients(found)
      // Only if their seats changed while this was open: the choices here never go past the free ones.
      if (res.gate) return `Only ${FREE_CLIENTS} clients can be active for free. Set the rest to paused.`
      if (res.error) return res.error
      added.current = res.added
      return {}
    }
    return (
      <form onSubmit={(e) => { e.preventDefault(); run(submit) }}>
        <Heading title={`${clientsOf(found.length)} found`} intro="Check them over. We won’t message anyone." />
        <ReviewList className="mt-6" clients={found} onChange={(c) => setFound(c.length ? c : null)} open={seats} strict />
        <Foot back={() => setFound(null)} error={error} pending={pending} label={`Add ${clientsOf(found.length)}`} />
      </form>
    )
  }
  if (source) {
    return (
      <div>
        <SourceIcon source={source} className="mb-4 size-11 rounded-xl" />
        <Heading title={source.key === "other" ? "Bring your clients over" : `Moving from ${source.name}`} intro="Get your list out, and we’ll do the rest." />
        <div className="mt-6"><GetList key={source.key} source={source} onFound={(f) => setFound(withinSeats(f.clients, seats))} /></div>
        <div className="mt-7 flex items-center justify-between">
          <BackButton onClick={() => setSource(null)} />
          <Button type="button" variant="ghost" size="lg" className="h-11 text-muted-foreground" onClick={onFresh}>Do this later</Button>
        </div>
      </div>
    )
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); onFresh() }}>
      <Heading title="Moving from another app?" intro="Bring your clients with you. If you’re starting fresh, just skip this." />
      <SourcePicker className="mt-7" onPick={setSource} />
      <Foot back={back} error={null} pending={false} label="I’m starting fresh" quiet />
    </form>
  )
}

const BackButton = (p: { onClick: () => void; disabled?: boolean }) => (
  <Button type="button" variant="ghost" size="lg" className="-ml-3 h-11 text-muted-foreground" {...p}><ArrowLeft /> Back</Button>
)

function ClientStep({ back, name, setName, apps, onDone, onSkip }: { back: StepKey; name: string; setName: (v: string) => void; apps: Record<string, string>; onDone: () => void; onSkip: () => void }) {
  const { pending, error, run } = useSave(onDone)
  const [contact, setContact] = useState("")
  const submit = async () => {
    const reach = readContact(contact)
    if ("error" in reach) return reach.error
    const form = new FormData()
    for (const [k, v] of Object.entries({ name, status: "active", ...apps, ...reach.fields })) form.set(k, v)
    const res = await addClient(null, form)
    if (res?.gate) return `Your ${FREE_CLIENTS} free clients are taken. You can add more from Clients.`
    return res?.error ?? {}
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(submit) }}>
      <Heading title="Add your first client" intro={`Your first ${FREE_CLIENTS} are free. We won’t message them, and you can fill in the rest later.`} />
      <div className="mt-7 grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor="client">Their name</Label>
          <Input id="client" required autoFocus maxLength={120} autoComplete="off" placeholder="Ella Brooks" value={name} onChange={(e) => setName(e.target.value)} className="h-11 bg-background" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="contact">WhatsApp number or email <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="contact" autoComplete="off" placeholder="+44 7700 900123" value={contact} onChange={(e) => setContact(e.target.value)} className="h-11 bg-background" />
        </div>
      </div>
      <Foot back={back} error={error} pending={pending} label="Add client" disabled={!name.trim()}
        extra={<Button type="button" variant="ghost" size="lg" className="h-11 text-muted-foreground" disabled={pending} onClick={onSkip}>Skip</Button>} />
    </form>
  )
}

function Done({ firstName, offers, moved }: { firstName: string; offers: Offers; moved: number }) {
  const next = [
    coachesTraining(offers)
      ? { icon: Dumbbell, label: "Build a training plan", text: "Start from a template and make it yours", href: "/training" }
      : { icon: Salad, label: "Create a nutrition plan", text: "Set calorie and macro targets for a client", href: "/nutrition" },
    { icon: IdCard, label: "Finish your profile", text: "Add your services, then publish it", href: "/profile" },
    { icon: CalendarDays, label: "Book a session", text: "Put your first one in the calendar", href: "/calendar?new=1" },
  ]
  return (
    <div>
      <span className="grid size-11 animate-in place-items-center rounded-full bg-success text-white duration-500 zoom-in-50 motion-reduce:animate-none"><Check className="size-5" strokeWidth={3} /></span>
      <div className="mt-5"><Heading title={firstName ? `You’re all set, ${firstName}` : "You’re all set"} intro={`Your practice is ready${moved ? `, and ${clientsOf(moved)} moved with you` : ""}. Here’s a good place to start.`} /></div>
      <ul className="mt-7 grid gap-2">
        {next.map((n) => (
          <li key={n.href}>
            <Link href={n.href} className="group flex items-center gap-3 rounded-xl border border-input bg-background p-3 transition-[border-color] hover:border-foreground/30">
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-muted"><n.icon className="size-[18px]" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{n.label}</span>
                <span className="block text-xs text-muted-foreground">{n.text}</span>
              </span>
              <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
      <Button size="lg" className="mt-5 h-11 w-full" asChild><Link href="/home">Go to Home</Link></Button>
    </div>
  )
}
