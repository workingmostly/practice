"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { Copy, Loader2, MoreHorizontal, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { MoreToCoach } from "@/components/more-to-coach"
import { ClientPhone } from "@/components/plans/phone"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { SupplementsEditor } from "@/components/supplements/supplements-editor"
import { deletePlan, duplicatePlan, type FormState } from "@/app/(app)/nutrition/actions"
import type { Reading } from "@/lib/data/content"
import type { SupplementTemplate } from "@/lib/data/supplements"
import type { NutritionTemplate } from "@/lib/nutrition-templates"
import { draftExtras, draftForm, toDraft, type PlanDraft } from "@/lib/plan-draft"
import { coachesFood, type Offers } from "@/lib/offers"
import { trimExtras } from "@/lib/plan-extras"
import { addNotes, type OwnSupplement } from "@/lib/supplements"
import type { Tables } from "@/lib/supabase/types"
import { cn } from "@/lib/utils"
import { DiaryPreview } from "./food-diary"
import { NoDiaryArt, SearchArt, SimpleArt } from "./plan-art"
import { PlanParts } from "./plan-parts"
import { PlanTargets } from "./plan-targets"

/** Writes a nutrition plan, laid out like the training builder: its name and saving on top, and the client's phone beside it. */
export function PlanEditor({ action, plan, template, start, library, supplements, practice, offers, aside }: {
  action: (s: FormState, f: FormData) => Promise<FormState>
  plan?: Tables<"nutrition_plans">
  /** One of ours that a new plan starts from. */
  template?: NutritionTemplate
  /** What else a new plan starts with: supplements, or everything in one of their own templates. */
  start?: Partial<PlanDraft>
  supplements: { templates: SupplementTemplate[]; own: OwnSupplement[]; uses: Record<string, number> }
  /** What a plan can point clients to read. */
  library: Reading
  practice: { name: string; accent: string }
  /** What the practice coaches: only those parts show, and any this plan already uses. */
  offers: Offers
  /** Above the phone: who's on the plan. */
  aside?: React.ReactNode
}) {
  // Without food there's nothing to log, so a new plan starts with no diary.
  const food = coachesFood(offers)
  const blank = useCallback(() => {
    const x = toDraft(undefined, template, start)
    return food || template || start ? x : { ...x, no_diary: true }
  }, [template, start, food])
  const [d, setD] = useState(() => (plan ? toDraft(plan) : blank()))
  // Worked out once, so taking the last thing out of a part doesn't take the part away too.
  const [has] = useState(() => {
    const macros = offers.includes("macros") || Boolean(d.calories || d.protein_g || d.carbs_g || d.fat_g || template)
    const detail = offers.includes("detail") || d.detailed || d.targets.length > 0 || Boolean(d.meals || d.foods)
    const supplements = offers.includes("supplements") || d.supplements.length > 0
    return { macros, detail, supplements, diary: detail || (macros && (supplements || d.no_diary)) }
  })
  const [dirty, setDirty] = useState(false)
  const [view, setView] = useState("diary")
  const [saving, startSave] = useTransition()
  const [busy, startBusy] = useTransition()
  const nameRef = useRef<HTMLInputElement>(null)

  // Changed somewhere else, such as by an assistant: take that, unless there's something unsaved here.
  const [seen, setSeen] = useState(plan?.updated_at)
  if (plan && plan.updated_at !== seen) {
    setSeen(plan.updated_at)
    if (!dirty && !saving) setD(toDraft(plan))
  }

  const edit = (p: Partial<PlanDraft>) => {
    setD((x) => ({ ...x, ...p }))
    setDirty(true)
    // The phone turns to the page they're changing.
    if ("meals" in p || "foods" in p || "content" in p) setView("plan")
    else if (!("notes" in p || "link" in p || "name" in p || "is_template" in p)) setView("diary")
  }

  // The page can be kept after it's left, so a new plan mustn't open on the one just made.
  const made = useRef(false)
  useEffect(() => () => { if (made.current) { made.current = false; setD(blank()) } }, [blank])

  const save = () => {
    if (!d.name.trim()) { toast.error("Give the plan a name."); nameRef.current?.focus(); return }
    startSave(async () => {
      setDirty(false)
      made.current = !plan
      const res = await action(null, draftForm(d))
      if (res?.error) { made.current = false; setDirty(true); toast.error(res.error) }
      else if (res?.ok) toast.success("Plan saved")
    })
  }

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])
  // ⌘S / Ctrl+S saves, as in the training builder.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (!saving && (dirty || !plan)) save() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  // The phone follows them down to the supplements, which come after the meals.
  const phone = useRef<HTMLDivElement>(null)
  const shown = useRef(d.supplements)
  useEffect(() => {
    if (shown.current === d.supplements) return
    shown.current = d.supplements
    const at = phone.current?.querySelector<HTMLElement>("[data-supplements]"), screen = at?.closest<HTMLElement>("[data-screen]")
    if (at && screen) screen.scrollTo({ top: at.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop - 24, behavior: "smooth" })
  }, [d.supplements])

  const int = (s: string) => (s ? Number.parseInt(s, 10) : null)
  const extras = trimExtras(draftExtras(d))

  return (
    <>
      <div className="z-10 -mx-4 -mt-5 mb-6 border-b border-hairline bg-background/95 px-4 py-3 backdrop-blur sm:sticky sm:top-14 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="grid min-w-48 flex-1 gap-1">
            <Label htmlFor="p-name" className="text-xs text-muted-foreground">Name</Label>
            <Input ref={nameRef} id="p-name" value={d.name} onChange={(e) => edit({ name: e.target.value })} maxLength={120} placeholder="Cut: 2,000 kcal" autoFocus={!plan && !template && !start} className="h-9" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {plan ? <span className="hidden text-sm text-muted-foreground sm:inline">{saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}</span> : null}
            <Button onClick={save} disabled={saving || (Boolean(plan) && !dirty)}>{saving ? <Loader2 className="animate-spin" /> : null} {plan ? "Save" : "Create plan"}</Button>
            {plan ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button size="icon" variant="outline" aria-label="More" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => startBusy(() => duplicatePlan(plan.id))}><Copy /> Duplicate</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => { if (confirm("Delete this plan? Clients on it will no longer have a plan.")) startBusy(() => deletePlan(plan.id)) }}><Trash2 /> Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="@container min-w-0">
          <div className="grid grid-cols-1 gap-3">
            {has.macros || has.detail ? <PlanTargets d={d} edit={edit} split={template?.split} macros={has.macros} detail={has.detail} /> : null}

            {has.diary ? <fieldset className="min-w-0 rounded-xl border border-hairline p-4 sm:p-5">
              <legend className="float-left text-sm font-semibold">How they log food</legend>
              <div className="clear-both grid grid-cols-1 gap-3 pt-3 @md:grid-cols-2 @2xl:grid-cols-3">
                <Way on={!d.detailed && !d.no_diary} onPick={() => edit({ detailed: false, hide_numbers: false, no_diary: false })} art={<SimpleArt />} title="Type it in" hint="What they ate, with the calories and macros." />
                {has.detail ? <Way on={d.detailed && !d.no_diary} onPick={() => edit({ detailed: true, no_diary: false })} art={<SearchArt />} title="Search for foods" hint="They pick a food and an amount. You see the vitamins, fibre and more." /> : null}
                <Way on={d.no_diary} onPick={() => edit({ no_diary: true })} art={<NoDiaryArt />} title="No food diary" hint={`They get the plan with nothing to log.${has.supplements ? " Good for supplements on their own." : ""}`} />
              </div>
              {d.detailed && !d.no_diary ? (
                <label className="mt-4 flex items-start justify-between gap-4 text-sm">
                  <span><span className="font-medium">Hide the numbers from clients</span><span className="mt-0.5 block text-pretty text-muted-foreground">They log food without seeing calories or targets. You still see them for foods they pick from the list.</span></span>
                  <Switch checked={d.hide_numbers} onCheckedChange={(hide_numbers) => edit({ hide_numbers })} />
                </label>
              ) : null}
            </fieldset> : null}

            {has.supplements ? <section aria-labelledby="supplements" className="rounded-xl border border-hairline p-4 sm:p-5">
              <h2 id="supplements" className="text-sm font-semibold">Supplements</h2>
              <p className="mt-0.5 mb-3 text-sm text-pretty text-muted-foreground">{d.supplements.length ? "For minerals, enter the amount of the mineral itself, not the weight of the tablet." : "Optional. Add them one at a time, or everything from one of your templates."}</p>
              <SupplementsEditor
                bare items={d.supplements} onChange={(items) => edit({ supplements: items })} {...supplements}
                onTemplates={(used) => { if (used.some((s) => s.notes)) setD((x) => ({ ...x, notes: used.reduce((all, s) => addNotes(all || null, s.notes) ?? "", x.notes) })) }}
              />
            </section> : null}

            <section className="rounded-xl border border-hairline p-4 sm:p-5">
              <Label htmlFor="notes" className="font-semibold">Notes for your clients</Label>
              <Textarea id="notes" value={d.notes} onChange={(e) => edit({ notes: e.target.value })} maxLength={5000} placeholder="Meal timing, refeed days, what to do when you eat out…" className="mt-3 min-h-20" />
            </section>

            {has.detail || d.content || d.link !== undefined ? <PlanParts d={d} edit={edit} library={library} /> : null}

            <label className="mt-3 flex items-center gap-2 justify-self-start text-sm">
              <Checkbox checked={d.is_template} onCheckedChange={(v) => edit({ is_template: v === true })} /> Save as a template to reuse
            </label>
            <MoreToCoach offers={offers} area="nutrition" />
          </div>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-38">
          {aside}
          <div ref={phone}><ClientPhone className={cn(aside ? "max-h-[calc(100dvh-20rem)] min-h-80" : "max-h-[calc(100dvh-14rem)]")}>
            <DiaryPreview
              practice={practice} view={view} onView={setView}
              plan={{ name: d.name.trim() || "Nutrition plan", calories: int(d.calories), protein_g: int(d.protein_g), carbs_g: int(d.carbs_g), fat_g: int(d.fat_g), notes: d.notes.trim() || null, link_url: d.link?.trim() || null, extras }}
              supplements={d.supplements}
              documents={(d.content ?? []).flatMap((id) => { const l = library.find((x) => x.id === id); return l ? [{ id, title: l.title, url: "#", kind: "document", provider: null }] : [] })}
            />
          </ClientPhone></div>
        </aside>
      </div>
    </>
  )
}

function Way({ on, onPick, art, title, hint }: { on: boolean; onPick: () => void; art: React.ReactNode; title: string; hint: string }) {
  return (
    <label className={cn("relative block cursor-pointer overflow-hidden rounded-xl border transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50", on ? "border-foreground" : "border-hairline hover:border-foreground/30")}>
      <input type="radio" name="way" checked={on} onChange={onPick} className="sr-only" />
      <span className="block border-b border-hairline">{art}</span>
      <span className="flex items-start gap-2.5 p-3">
        <span aria-hidden className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border", on ? "border-foreground" : "border-input")}>{on ? <span className="size-2 rounded-full bg-foreground" /> : null}</span>
        <span><span className="block text-sm font-medium">{title}</span><span className="mt-0.5 block text-xs text-pretty text-muted-foreground">{hint}</span></span>
      </span>
    </label>
  )
}
