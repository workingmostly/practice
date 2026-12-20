"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { ArrowLeft, ChevronRight } from "lucide-react"
import type { PublicProfile } from "@/lib/profile"
import { cn } from "@/lib/utils"
import { EnquiryForm } from "./enquiry-form"

type Step = "profile" | "form"

const Steps = createContext<{ step: Step; leaving: boolean; moved: boolean; swapped: boolean; openForm: () => void; back: () => void }>({
  step: "profile", leaving: false, moved: false, swapped: false, openForm: () => {}, back: () => {},
})

export const useProfileStep = () => useContext(Steps)

// How long the old step takes to fade out before the new one comes in.
const EXIT_MS = 120

/**
 * The profile's two steps: the page itself, and the enquiry form, which takes the place of the
 * services and links (the coach's photo and name stay). On the real page, opening the form adds a
 * history entry, so the browser's or phone's back gesture returns to the profile too. The editor's
 * preview leaves history alone.
 *
 * Changing step is animated (StepArea): the old step fades out, then the new one fades in while the
 * card eases to its new height.
 */
/** `initial`: the step to open on; the enquiry form editor's preview opens on the form. */
export function ProfileSteps({ preview, initial = "profile", children }: { preview: boolean; initial?: Step; children: React.ReactNode }) {
  const [step, setStep] = useState<Step>(initial)
  const [leaving, setLeaving] = useState(false)
  const [moved, setMoved] = useState(false)
  // Whether a step has come in yet: only then does a step play its entrance, never the page on load
  // or the old step while it leaves.
  const [swapped, setSwapped] = useState(false)
  const pushed = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const go = useCallback((next: Step) => {
    clearTimeout(timer.current)
    setMoved(true)
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLeaving(false)
      setStep(next)
      return
    }
    setLeaving(true)
    timer.current = setTimeout(() => { setStep(next); setSwapped(true); setLeaving(false) }, EXIT_MS)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    if (preview) return
    const onPop = () => { pushed.current = false; go("profile") }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [preview, go])

  const openForm = useCallback(() => {
    if (!preview && !pushed.current) {
      history.pushState({ profileStep: "form" }, "")
      pushed.current = true
    }
    go("form")
  }, [preview, go])

  const back = useCallback(() => {
    if (pushed.current) history.back() // popstate brings the profile back
    else go("profile")
  }, [go])

  return <Steps.Provider value={{ step, leaving, moved, swapped, openForm, back }}>{children}</Steps.Provider>
}

/**
 * Where the steps show. Its height follows its content with a transition, so the card grows or
 * shrinks smoothly instead of jumping; the content fades out and in. Nothing animates on first load.
 */
export function StepArea({ children }: { children: React.ReactNode }) {
  const { step, leaving, moved, swapped } = useProfileStep()
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)

  useEffect(() => {
    const el = inner.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Leaving: a quick fade. It only transitions on the way out; when the new step arrives this wrapper
  // snaps back (the new step starts invisible), so nothing animates backwards. No sideways slide: the
  // button and rows sliding across read as things moving, not as a change of step.
  return (
    // A little padding inside the clip, so inputs' focus rings aren't cut off.
    <div
      className="-mx-1 w-[calc(100%+8px)] overflow-hidden px-1 pb-1 transition-[height] duration-[380ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none"
      style={{ height: moved && height !== null ? height + 4 : undefined }}
    >
      {/* flow-root keeps the steps' top margins inside, so the measured height is the whole step. */}
      <div ref={inner} className="flow-root">
        <div
          className={cn(leaving && "opacity-0 transition-opacity ease-out motion-reduce:transition-none")}
          style={leaving ? { transitionDuration: `${EXIT_MS}ms` } : undefined}
        >
          <div
            key={step}
            className={cn(swapped && "animate-in fade-in duration-[320ms] ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:animate-none")}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Shown on one step only. */
export function OnStep({ step, children }: { step: Step; children: React.ReactNode }) {
  return useProfileStep().step === step ? <>{children}</> : null
}

/** The form as its own step: a breadcrumb back to the profile, its title and intro, then the form. */
export function FormStep({ handle, form, preview }: { handle: string; form: NonNullable<PublicProfile["form"]>; preview: boolean }) {
  const { step, back } = useProfileStep()
  const ref = useRef<HTMLDivElement>(null)
  const title = form.title || "Get in touch"

  // Start at the top of the step: focus its heading, scrolling up to it if the page was further down.
  useEffect(() => {
    if (step !== "form") return
    const el = ref.current
    if (!el) return
    if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    el.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true })
  }, [step])

  if (step !== "form") return null
  return (
    <div ref={ref} className="mt-4 w-full scroll-mt-4">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1 text-xs/[1.55] text-[var(--pp-muted)]">
          <li>
            <button type="button" onClick={back} className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium text-[var(--pp-ink)] hover:bg-[var(--pp-soft)] focus-visible:outline-2 focus-visible:outline-[var(--pp-accent)]">
              <ArrowLeft className="size-3.5" aria-hidden /> Profile
            </button>
          </li>
          <li aria-hidden><ChevronRight className="size-3" /></li>
          <li aria-current="page" className="truncate">{title}</li>
        </ol>
      </nav>
      <h2 tabIndex={-1} className="mt-3 text-[15px]/[1.4] font-semibold tracking-[-0.01em] text-[var(--pp-ink)] outline-none">{title}</h2>
      {form.intro ? <p className="mt-1 text-xs/[1.55] text-[var(--pp-muted)]">{form.intro}</p> : null}
      <div className="mt-3.5 [&_label]:text-xs/[1.55]"><EnquiryForm handle={handle} form={form} preview={preview} /></div>
    </div>
  )
}
