"use client"

import { useRef, useState } from "react"
import { ArrowUpRight, FileSpreadsheet, Loader2, Upload, UserRoundPlus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { readFile, readText, type Found, type FoundClient, type FoundStatus } from "@/lib/switching/read-clients"
import { SOURCES, type Source } from "@/lib/switching/sources"
import { cn } from "@/lib/utils"

/** The pieces of moving clients over, shared by first-run setup and Import on the Clients page. */

/** Fills the free seats and brings everyone else in paused, which costs nothing. */
export function withinSeats(clients: FoundClient[], open: number): FoundClient[] {
  let left = open
  return clients.map((c) => (c.status === "active" && left-- <= 0 ? { ...c, status: "paused" } : c))
}

export function SourceIcon({ source, className }: { source: Source; className?: string }) {
  if (source.icon) return <img src={source.icon} alt="" className={cn("size-8 shrink-0 rounded-lg", source.key === "sheet" && "border border-black/10 bg-white p-1", className)} />
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-lg bg-foreground/8 text-[13px] font-semibold tracking-tight text-foreground/70", className)}>
      {source.letters ?? <UserRoundPlus className="size-4" />}
    </span>
  )
}

export function SourcePicker({ onPick, className }: { onPick: (s: Source) => void; className?: string }) {
  return (
    <div role="group" aria-label="Where your clients are now" className={cn("grid grid-cols-2 gap-2", className)}>
      {SOURCES.map((s) => (
        <button
          key={s.key} type="button" onClick={() => onPick(s)}
          className="flex min-w-0 items-center gap-2.5 rounded-xl border border-input bg-background p-2.5 text-left text-sm leading-tight font-medium transition-[border-color] outline-none hover:border-foreground/30 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <SourceIcon source={s} /><span className="min-w-0 text-pretty">{s.name}</span>
        </button>
      ))}
    </div>
  )
}

/** What to do in the other app, and somewhere to put what comes out of it. */
export function GetList({ source, onFound }: { source: Source; onFound: (f: Found) => void }) {
  const [pasting, setPasting] = useState(source.list === "paste")
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [over, setOver] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const take = (found: Found) => (found.error ? setError(found.error) : onFound(found))
  const onFile = async (f: File | undefined) => {
    if (!f) return
    setError(null)
    setReading(true)
    take(await readFile(f).catch(() => ({ clients: [], skipped: 0, error: "We couldn’t read that file. Please try again." })))
    setReading(false)
  }

  return (
    <div>
      <ol className="grid gap-2.5 text-sm">
        {source.steps.map((s, i) => (
          <li key={s} className="flex gap-2.5">
            <span aria-hidden className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-foreground/8 text-[11px] font-semibold tabular-nums">{i + 1}</span>
            <span className="text-pretty">{s}</span>
          </li>
        ))}
      </ol>
      <a href={source.guide} target="_blank" rel="noreferrer" className="mt-3 ml-7.5 inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        See the full guide <ArrowUpRight className="size-3.5" />
      </a>

      <div className="mt-5">
        {pasting ? (
          <div className="grid gap-2">
            <Textarea
              value={text} onChange={(e) => { setText(e.target.value); setError(null) }} rows={6} maxLength={500_000} aria-label="Your clients, one on each line"
              placeholder={"Ella Brooks, ella@example.com\nTom Reid, 07700 900123\nAmy Fox"} className="max-h-60 min-h-32 bg-background"
            />
            <Button type="button" disabled={!text.trim()} onClick={() => { setError(null); take(readText(text)) }}>Check the list</Button>
          </div>
        ) : (
          <button
            type="button" disabled={reading} onClick={() => file.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void onFile(e.dataTransfer.files[0]) }}
            className={cn("grid w-full place-items-center gap-1.5 rounded-xl border border-dashed bg-background px-6 py-8 text-center text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50", over ? "border-foreground bg-muted" : "border-foreground/25 hover:border-foreground/50")}
          >
            {reading ? <Loader2 className="size-5 animate-spin text-muted-foreground" /> : <FileSpreadsheet className="size-5 text-muted-foreground" />}
            <span className="font-medium">{reading ? "Reading…" : "Choose a file, or drop it here"}</span>
            <span className="text-xs text-muted-foreground">CSV or Excel</span>
          </button>
        )}
        <input ref={file} type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" tabIndex={-1} aria-hidden
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void onFile(f) }} />
        {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        <button type="button" onClick={() => { setPasting(!pasting); setError(null) }} className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          {pasting ? <><Upload className="size-3.5" /> Add a file instead</> : "Paste a list instead"}
        </button>
      </div>
    </div>
  )
}

const CHOICES: { value: FoundStatus; label: string }[] = [
  { value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "lead", label: "Lead" }, { value: "archived", label: "Archived" },
]

/** Everyone we found, to check before anything's saved. `strict`: only as many active as there are free seats. */
export function ReviewList({ clients, onChange, open, strict, className }: { clients: FoundClient[]; onChange: (c: FoundClient[]) => void; open: number; strict?: boolean; className?: string }) {
  const active = clients.filter((c) => c.status === "active").length
  const paused = clients.filter((c) => c.status === "paused").length
  const set = (i: number, status: FoundStatus) => onChange(clients.map((c, j) => (j === i ? { ...c, status } : c)))
  const note = open === Infinity ? null
    : active > open ? `That’s ${active} active. ${open ? `${open} of those seats ${open === 1 ? "is" : "are"} free, and the rest are` : "Those seats are"} £2 a month each.`
    : paused ? `${open ? `You have ${open} free ${open === 1 ? "seat" : "seats"}. ` : ""}Paused clients are free too. Make them active when you’re ready to coach them here.` : null
  return (
    <div className={className}>
      <ul className="max-h-[min(346px,42dvh)] divide-y divide-hairline overflow-y-auto rounded-xl border border-input bg-background">
        {clients.map((c, i) => (
          <li key={`${c.name}-${c.email ?? i}`} className="flex items-center gap-2 py-2 pr-1.5 pl-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{c.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{[c.email, c.phone].filter(Boolean).join(" · ") || "No contact details"}</span>
            </span>
            <NativeSelect value={c.status} aria-label={`Status for ${c.name}`} className="w-28 shrink-0" onChange={(e) => set(i, e.target.value as FoundStatus)}>
              {CHOICES.map((o) => <option key={o.value} value={o.value} disabled={strict && o.value === "active" && c.status !== "active" && active >= open}>{o.label}</option>)}
            </NativeSelect>
            <Button type="button" size="icon-sm" variant="ghost" className="text-muted-foreground" aria-label={`Leave out ${c.name}`} onClick={() => onChange(clients.filter((_, j) => j !== i))}><X /></Button>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-2.5 text-xs text-pretty text-muted-foreground">{note}</p> : null}
    </div>
  )
}

export const clientsOf = (n: number) => `${n} client${n === 1 ? "" : "s"}`
