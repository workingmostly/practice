"use client"

import { useEffect, useId, useRef, useState } from "react"
import { Loader2, MapPin, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { Place } from "@/app/api/places/route"
import { cn } from "@/lib/utils"

/**
 * Location, picked from real places: type a few letters, choose a town or city. Typing on its own
 * changes nothing, so a profile only ever shows a place that exists.
 */
export function LocationPicker({ id, value, onChange, currency }: { id: string; value: string; onChange: (v: string) => void; currency: string }) {
  const [query, setQuery] = useState(value)
  const [places, setPlaces] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  // Follows the saved value when it changes from outside, such as Discard.
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) { setLastValue(value); setQuery(value) }

  const searching = open && query.trim().length >= 2 && query !== value
  useEffect(() => {
    if (!searching) return
    const q = query.trim()
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(q)}&currency=${encodeURIComponent(currency)}`, { signal: ctrl.signal })
        const data = (await res.json()) as { places: Place[] }
        setPlaces(data.places)
        setActive(0)
      } catch {
        // A newer search replaced this one, or the search is down: keep what's shown.
      } finally {
        if (!ctrl.signal.aborted) setLoading(false)
      }
    }, 200)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [query, searching, currency])

  const pick = (p: Place) => { onChange(p.label); setQuery(p.label); setOpen(false); setPlaces([]) }
  const clear = () => { onChange(""); setQuery(""); setPlaces([]); inputRef.current?.focus() }
  const showList = searching && (places.length > 0 || !loading)

  return (
    <div className="relative">
      <MapPin className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && places[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={query}
        placeholder="Search for your town or city"
        className="pr-8 pl-8"
        onFocus={(e) => { e.target.select(); setOpen(true) }}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onBlur={() => {
          setOpen(false)
          // Only a place picked from the list counts. Emptying the box removes the location.
          if (!query.trim()) onChange("")
          else setQuery(value)
        }}
        onKeyDown={(e) => {
          if (!showList) return
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, places.length - 1)) }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)) }
          else if (e.key === "Enter" && places[active]) { e.preventDefault(); pick(places[active]) }
          else if (e.key === "Escape") { e.preventDefault(); setQuery(value); setOpen(false) }
        }}
      />
      {loading && searching ? (
        <Loader2 className="absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
      ) : query ? (
        <button type="button" aria-label="Remove location" onMouseDown={(e) => e.preventDefault()} onClick={clear} className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="size-3.5" />
        </button>
      ) : null}
      {showList ? (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-md border bg-popover p-1 text-sm shadow-md animate-in fade-in-0 zoom-in-95">
          {places.length ? places.map((p, i) => (
            <li
              key={p.label}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(p)}
              className={cn("flex cursor-pointer items-start gap-2 rounded px-2 py-1.5", i === active && "bg-accent text-accent-foreground")}
            >
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.label}</span>
                {p.detail ? <span className="block truncate text-xs text-muted-foreground">{p.detail}</span> : null}
              </span>
            </li>
          )) : <li className="px-2 py-1.5 text-muted-foreground">No places found. Try a nearby town or city.</li>}
        </ul>
      ) : null}
    </div>
  )
}
