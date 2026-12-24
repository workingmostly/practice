"use client"

import { Fragment, useState } from "react"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "./select"

export type IconOption = { value: string; label: string; icon?: React.ReactNode; muted?: boolean; disabled?: boolean; render?: React.ReactNode }
export type IconOptionGroup = { label?: string; options: IconOption[] }

/** Radix can't hold an empty value, so "nothing chosen" travels as this and leaves as "". */
const EMPTY = "__empty"

/**
 * A select whose options carry an icon or logo, shown in the list and in the closed field.
 * Pass `name` to post it with a form (through a hidden input), or `value`/`onValueChange` to control it.
 * An option with value "" stands for "nothing chosen".
 */
export function IconSelect({
  id, name, groups, defaultValue = "", value, onValueChange, className, "aria-label": ariaLabel,
}: {
  id?: string
  name?: string
  groups: IconOptionGroup[]
  defaultValue?: string
  value?: string
  onValueChange?: (v: string) => void
  className?: string
  "aria-label"?: string
}) {
  const [own, setOwn] = useState(defaultValue)
  const current = value ?? own
  const set = (v: string) => {
    const next = v === EMPTY ? "" : v
    if (value === undefined) setOwn(next)
    onValueChange?.(next)
  }

  return (
    <>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <Select value={current || EMPTY} onValueChange={set}>
        <SelectTrigger id={id} aria-label={ariaLabel} className={cn("w-full bg-background pl-3 data-[size=default]:h-9", className)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-80">
          {groups.map((g, i) => (
            <Fragment key={g.label ?? i}>
              {i > 0 ? <SelectSeparator /> : null}
              <SelectGroup>
                {g.label ? <SelectLabel>{g.label}</SelectLabel> : null}
                {g.options.map((o) => (
                  <SelectItem key={o.value || EMPTY} value={o.value || EMPTY} disabled={o.disabled}>
                    {o.render ?? (
                      <>
                        {o.icon}
                        <span className={cn(o.muted && "text-muted-foreground")}>{o.label}</span>
                      </>
                    )}
                  </SelectItem>
                ))}
              </SelectGroup>
            </Fragment>
          ))}
        </SelectContent>
      </Select>
    </>
  )
}

/** A 20px square for an option: a logo image, or an icon on a tint. */
export function OptionTile({ src, children, className }: { src?: string | null; children?: React.ReactNode; className?: string }) {
  return src ? (
    <img src={src} alt="" className={cn("size-5 shrink-0 rounded-[5px]", className)} />
  ) : (
    <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] bg-muted text-[10px] font-semibold text-muted-foreground [&_svg]:size-3", className)}>
      {children}
    </span>
  )
}
