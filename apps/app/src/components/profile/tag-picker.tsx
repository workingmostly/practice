"use client"

import { useId, useMemo, useRef, useState } from "react"
import { Plus, X } from "lucide-react"
import { MAX_TAG_LENGTH, MAX_TAGS, sameTag, type TagGroup } from "@/lib/profile-tags"
import { cn } from "@/lib/utils"

type Option = { kind: "tag"; tag: string; group: string } | { kind: "custom"; tag: string }

/**
 * The profile's tags: chosen ones as chips, and a list of common tags to pick from that narrows as
 * you type. Anything not in the list can still be added as it's typed. Arrow keys move through the
 * list, Enter or comma adds, Backspace in an empty field takes off the last tag.
 */
export function TagPicker({ id, value, onChange, groups }: {
  id: string
  value: string[]
  onChange: (tags: string[]) => void
  groups: TagGroup[]
}) {
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const full = value.length >= MAX_TAGS

  const q = query.trim().replace(/\s+/g, " ")
  const { shown, options } = useMemo(() => {
    const needle = q.toLowerCase()
    const shown = groups
      .map((g) => ({ name: g.name, tags: g.tags.filter((t) => !value.some((v) => sameTag(v, t)) && (!needle || t.toLowerCase().includes(needle))) }))
      .filter((g) => g.tags.length)
    const known = groups.some((g) => g.tags.some((t) => sameTag(t, q))) || value.some((v) => sameTag(v, q))
    // Suggestions first, so Enter takes the closest common tag; adding exactly what's typed comes last.
    const options: Option[] = [
      ...shown.flatMap((g) => g.tags.map((tag) => ({ kind: "tag" as const, tag, group: g.name }))),
      ...(q && !known ? [{ kind: "custom" as const, tag: q.slice(0, MAX_TAG_LENGTH) }] : []),
    ]
    return { shown, options }
  }, [groups, value, q])

  const add = (tag: string) => {
    const t = tag.trim().replace(/\s+/g, " ").slice(0, MAX_TAG_LENGTH)
    if (!t || full) return
    // Already there: nothing to add, so just clear what was typed.
    if (!value.some((v) => sameTag(v, t))) onChange([...value, t])
    setQuery("")
    setActive(0)
  }
  const remove = (tag: string) => onChange(value.filter((v) => v !== tag))

  const move = (to: number) => {
    const n = options.length
    if (!n) return
    const next = (to + n) % n
    setActive(next)
    list.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" })
  }

  const optionId = (i: number) => `${listId}-${i}`
  const custom = options.at(-1)?.kind === "custom" ? options.at(-1)! : null
  const showList = open && (full || options.length > 0)

  return (
    <div>
    <div
      className="relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}
    >
      <div
        className="flex flex-wrap items-center gap-1.5 rounded-md border border-input px-1.5 py-1 focus-within:border-ring"
        onClick={() => input.current?.focus()}
      >
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-md border border-hairline py-0.5 pr-1 pl-2 text-xs font-medium">
            {t}
            <button type="button" aria-label={`Remove ${t}`} onClick={(e) => { e.stopPropagation(); remove(t) }} className="rounded p-0.5 hover:bg-muted"><X className="size-3" /></button>
          </span>
        ))}
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && options[active] ? optionId(active) : undefined}
          autoComplete="off"
          value={query}
          maxLength={MAX_TAG_LENGTH}
          onFocus={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true) }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); else move(active + 1) }
            else if (e.key === "ArrowUp") { e.preventDefault(); move(active - 1) }
            else if (e.key === "Escape") { if (open) { e.preventDefault(); setOpen(false) } }
            else if (e.key === "Enter" || e.key === ",") {
              if (!q && !(open && options[active])) return
              e.preventDefault()
              // The highlighted suggestion, or what's typed when nothing in the list matches.
              add(open && options[active] ? options[active].tag : q)
            } else if (e.key === "Backspace" && !query && value.length) {
              remove(value[value.length - 1])
            }
          }}
          placeholder={full ? "" : value.length ? "Add another" : "Pick or type a tag"}
          className="h-7 min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      {showList ? (
        <div
          ref={list}
          id={listId}
          role="listbox"
          aria-label="Tags"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-md border border-hairline bg-popover p-1 text-sm text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-[.98] duration-100"
          // Clicking the list shouldn't take focus from the field.
          onMouseDown={(e) => e.preventDefault()}
        >
          {full ? (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">That&apos;s {MAX_TAGS} tags, the most a profile shows. Remove one to add another.</p>
          ) : (
            <>
              {shown.map((g) => (
                <div key={g.name} role="group" aria-label={g.name}>
                  <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{g.name}</div>
                  {g.tags.map((tag) => {
                    const i = options.findIndex((o) => o.kind === "tag" && o.tag === tag)
                    return (
                      <OptionRow key={tag} id={optionId(i)} index={i} active={active === i} onPick={() => add(tag)} onHover={() => setActive(i)}>
                        <Highlight text={tag} query={q} />
                      </OptionRow>
                    )
                  })}
                </div>
              ))}
              {custom ? (
                <div className={cn(shown.length > 0 && "mt-1 border-t border-hairline pt-1")}>
                  <OptionRow id={optionId(options.length - 1)} index={options.length - 1} active={active === options.length - 1} onPick={() => add(custom.tag)} onHover={() => setActive(options.length - 1)}>
                    <Plus className="size-3.5 text-muted-foreground" /> Add <span className="font-medium">“{custom.tag}”</span>
                  </OptionRow>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
      <p className="mt-1.5 text-xs text-muted-foreground">Pick from the list or type your own and press Enter.</p>
    </div>
  )
}

function OptionRow({ id, index, active, onPick, onHover, children }: {
  id: string; index: number; active: boolean; onPick: () => void; onHover: () => void; children: React.ReactNode
}) {
  return (
    <div
      id={id}
      data-index={index}
      role="option"
      aria-selected={active}
      onClick={onPick}
      onMouseMove={onHover}
      className={cn("flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5", active && "bg-accent text-accent-foreground")}
    >
      {children}
    </div>
  )
}

/** The typed letters in bold inside a suggestion. */
function Highlight({ text, query }: { text: string; query: string }) {
  const i = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  if (i < 0) return <>{text}</>
  return <span>{text.slice(0, i)}<b className="font-semibold">{text.slice(i, i + query.length)}</b>{text.slice(i + query.length)}</span>
}
