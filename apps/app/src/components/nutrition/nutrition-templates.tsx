"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { TemplateCard, TemplateHeader, Templates } from "@/components/plans/plan-cards"
import { SupplementGlance, SupplementRows } from "@/components/supplements/supplement-rows"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { DIET_TEMPLATES, gramsFor, NUTRITION_TEMPLATES, type NutritionTemplate } from "@/lib/nutrition-templates"
import { coachesFood, coachesTraining, type Offers } from "@/lib/offers"
import { extrasText } from "@/lib/plan-extras"
import { fromTemplate, SUPPLEMENT_TEMPLATES } from "@/lib/supplements"
import { MacroSplit } from "./macro-split"

type Kind = "food" | "supplements"
type Open = { kind: "food"; t: NutritionTemplate } | { kind: "supplements"; t: (typeof SUPPLEMENT_TEMPLATES)[number] }
const count = (n: number) => `${n} supplement${n === 1 ? "" : "s"}`

/**
 * Practice's nutrition plans to start from, for what the practice coaches: macro splits, supplements, and for coaches who go
 * further, ones for diets. Those stay folded away for anyone who coaches training too.
 */
export function NutritionTemplates({ offers }: { offers: Offers }) {
  const macros = offers.includes("macros"), detail = offers.includes("detail"), takes = offers.includes("supplements")
  const both = coachesFood(offers) && takes
  const [kind, setKind] = useState<Kind | null>(null)
  const [diets, setDiets] = useState(detail && (!macros || !coachesTraining(offers)))
  const [open, setOpen] = useState<Open | null>(null)
  const eg = open?.kind === "food" ? gramsFor(2000, open.t.split) : null
  const food = kind !== "supplements" && coachesFood(offers), supplements = kind !== "food" && takes
  const foodCard = (t: NutritionTemplate) => <TemplateCard key={t.key} name={t.name} meta={t.meta} summary={t.summary} onOpen={() => setOpen({ kind: "food", t })}><MacroSplit unit="%" {...t.split} /></TemplateCard>
  return (
    <Templates
      filter={both ? ([[null, "All"], ["food", "Food"], ["supplements", "Supplements"]] as const).map(([k, l]) => <Chip key={l} active={kind === k} onClick={() => setKind(k)}>{l}</Chip>) : null}
      more={diets || !detail || !food ? null : <Button size="sm" variant="ghost" className="mt-3 -ml-2 text-muted-foreground" onClick={() => setDiets(true)}><Plus /> Templates for diets, with foods, meals and nutrients</Button>}
    >
      {food && macros ? NUTRITION_TEMPLATES.map(foodCard) : null}
      {supplements ? SUPPLEMENT_TEMPLATES.map((t) => <TemplateCard key={t.key} name={t.name} meta={count(t.items.length)} summary={t.summary} onOpen={() => setOpen({ kind: "supplements", t })}><SupplementGlance items={fromTemplate(t.key)!.items} /></TemplateCard>) : null}
      {food && detail && diets ? DIET_TEMPLATES.map(foodCard) : null}
      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {open ? (
            <>
              {open.kind === "food" && eg ? (
                <>
                  <TemplateHeader name={open.t.name} meta={open.t.meta} summary={open.t.summary}><MacroSplit unit="%" {...open.t.split} /></TemplateHeader>
                  <p className="text-sm text-muted-foreground">You set the calories and the grams fill in. At 2,000 kcal, that’s {eg.protein_g}g protein, {eg.carbs_g}g carbs and {eg.fat_g}g fat.</p>
                  {open.t.extras ? <p className="text-sm text-muted-foreground">Comes with: {extrasText(open.t.extras).toLowerCase().replaceAll(" · ", ", ")}.</p> : null}
                </>
              ) : open.kind === "supplements" ? (
                <>
                  <TemplateHeader name={open.t.name} meta={count(open.t.items.length)} summary={open.t.summary} />
                  <div className="rounded-xl border border-hairline"><SupplementRows items={fromTemplate(open.t.key)!.items} /></div>
                  <p className="text-sm text-muted-foreground">You set the doses next.</p>
                </>
              ) : null}
              <DialogFooter><Button asChild><Link href={`/nutrition/new?template=${open.t.key}`} onClick={() => setOpen(null)}>Use this template</Link></Button></DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </Templates>
  )
}
