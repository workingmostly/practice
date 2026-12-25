import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"

/**
 * The search and filters above a list. It goes by its own width, not the window's: one row where they all fit,
 * otherwise the search takes a row to itself and the filters share the next one equally.
 */
export function FilterBar({ label, value, onChange, children }: { /** Such as "Search clients". */ label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div className="@container px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full @min-[46rem]:w-auto @min-[46rem]:max-w-xs @min-[46rem]:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} className="h-9 pl-8" aria-label={label} />
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 *:min-w-32 *:flex-1 @min-[46rem]:w-auto @min-[46rem]:grow @min-[46rem]:*:flex-none">{children}</div>
      </div>
    </div>
  )
}
