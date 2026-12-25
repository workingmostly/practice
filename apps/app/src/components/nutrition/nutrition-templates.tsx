"use client"

import { useState } from "react"
import Link from "next/link"
import { Plus } from "lucide-react"
import { TemplateCard, TemplateHeader, Templates } from "@/components/plans/plan-cards"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog"
import { DIET_TEMPLATES, gramsFor, NUTRITION_TEMPLATES, type NutritionTemplate } from "@/lib/nutrition-templates"
import { extrasText } from "@/lib/plan-extras"
import { MacroSplit } from "./macro-split"

/** The ones with more than macros stay folded away unless the practice only does nutrition. */
export function NutritionTemplates({ showAll }: { showAll: boolean }) {
  const [all, setAll] = useState(showAll)
  const [open, setOpen] = useState<NutritionTemplate | null>(null)
  const eg = open && gramsFor(2000, open.split)
  return (
    <Templates more={all ? null : <Button size="sm" variant="ghost" className="mt-3 -ml-2 text-muted-foreground" onClick={() => setAll(true)}><Plus /> Templates for diets, with foods, meals and nutrients</Button>}>
      {(all ? [...NUTRITION_TEMPLATES, ...DIET_TEMPLATES] : NUTRITION_TEMPLATES).map((t) => <TemplateCard key={t.key} name={t.name} meta={t.meta} summary={t.summary} onOpen={() => setOpen(t)}><MacroSplit unit="%" {...t.split} /></TemplateCard>)}
      <Dialog open={open !== null} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        <DialogContent className="sm:max-w-md">
          {open && eg ? (
            <>
              <TemplateHeader name={open.name} meta={open.meta} summary={open.summary}><MacroSplit unit="%" {...open.split} /></TemplateHeader>
              <p className="text-sm text-muted-foreground">You set the calories and the grams fill in. At 2,000 kcal, that’s {eg.protein_g}g protein, {eg.carbs_g}g carbs and {eg.fat_g}g fat.</p>
              {open.extras ? <p className="text-sm text-muted-foreground">Comes with: {extrasText(open.extras).toLowerCase().replaceAll(" · ", ", ")}.</p> : null}
              <DialogFooter><Button asChild><Link href={`/nutrition/new?template=${open.key}`} onClick={() => setOpen(null)}>Use this template</Link></Button></DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </Templates>
  )
}
