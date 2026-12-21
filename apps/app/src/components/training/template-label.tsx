import { LayoutTemplate } from "lucide-react"

/** Marks a template, so it isn't mistaken for a program a client is on. */
export function TemplateLabel() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      <LayoutTemplate className="size-3" /> Template
    </span>
  )
}
