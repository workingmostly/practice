"use client"

import * as React from "react"
import { cn } from "cn"
import { Label as LabelPrimitive } from "radix-ui"

/**
 * Clicking a label doesn't move focus into its field (or open its dropdown). The label stays linked to
 * the field for screen readers, and labels for checkboxes, radios, switches and file pickers still
 * toggle or open them, since people expect that.
 */
function keepFocus(e: React.MouseEvent<HTMLLabelElement>, htmlFor?: string) {
  const label = e.currentTarget
  const control = htmlFor ? document.getElementById(htmlFor) : label.querySelector("input, textarea, select, button")
  if (!control || control.contains(e.target as Node)) return
  const toggles =
    (control instanceof HTMLInputElement && ["checkbox", "radio", "file"].includes(control.type)) ||
    ["checkbox", "radio", "switch"].includes(control.getAttribute("role") ?? "")
  if (!toggles) e.preventDefault()
}

function Label({
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) keepFocus(e, props.htmlFor)
      }}
      className={cn(
        "flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Label }
