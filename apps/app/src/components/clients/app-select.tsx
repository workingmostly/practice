"use client"

import { CircleSlash, Ellipsis } from "lucide-react"
import { IconSelect, OptionTile, type IconOption } from "@/components/ui/icon-select"
import { CONTACT_METHODS, LIGHT_ICONS, NUTRITION_APPS, STATUSES, TRAINING_APPS, isSoon } from "@/lib/clients"
import { ContactIcon } from "./contact-icon"
import { StatusPill } from "./status-pill"

type App = { readonly value: string; readonly label: string; readonly icon: string | null; readonly soon?: boolean }

export function appOption(a: App): IconOption {
  if (a.value === "none") return { value: a.value, label: "Doesn't use one", icon: <OptionTile><CircleSlash /></OptionTile> }
  if (a.value === "other") return { value: a.value, label: "Something else", icon: <OptionTile><Ellipsis /></OptionTile> }
  return { value: a.value, label: a.label, icon: <OptionTile src={a.icon} className={a.icon && LIGHT_ICONS.has(a.icon) ? "border border-black/10" : undefined}>{a.label.slice(0, 2)}</OptionTile> }
}

const brands = (apps: readonly App[]) => apps.filter((a) => a.value !== "other" && a.value !== "none")
const extras = (apps: readonly App[]) => apps.filter((a) => a.value === "other" || a.value === "none")

/** The app a client uses, with each app's logo. Posts with the form like a native select. */
export function AppSelect({ id, name, apps, defaultValue }: { id: string; name: string; apps: readonly App[]; defaultValue: string | null }) {
  // One a client was already set to can stay.
  const ready = brands(apps).filter((a) => !isSoon(a) || a.value === defaultValue)
  const soon = brands(apps).filter((a) => !ready.includes(a))
  return (
    <IconSelect
      id={id}
      name={name}
      defaultValue={defaultValue ?? ""}
      groups={[
        { options: [{ value: "", label: "Not set", muted: true }] },
        ...(ready.length ? [{ options: ready.map(appOption) }] : []),
        { options: extras(apps).map(appOption) },
        ...(soon.length ? [{ label: "Coming soon", options: soon.map((a) => ({ ...appOption(a), disabled: true })) }] : []),
      ]}
    />
  )
}

/** A contact method's icon on the same muted tile as the others. */
function ContactTile({ method }: { method: string }) {
  return <OptionTile><ContactIcon method={method} /></OptionTile>
}

/** How the coach reaches a client: WhatsApp, email, phone, text or Instagram. */
export function ContactSelect({ id, name, value, onValueChange }: { id: string; name: string; value: string; onValueChange: (v: string) => void }) {
  return (
    <IconSelect
      id={id}
      name={name}
      value={value}
      onValueChange={onValueChange}
      groups={[{ options: CONTACT_METHODS.map((m) => ({ value: m.value, label: m.label, icon: <ContactTile method={m.value} /> })) }]}
    />
  )
}

/** Filters the clients table by an app, grouped into training and nutrition apps. */
export function AppFilter({ value, onValueChange, used }: { value: string; onValueChange: (v: string) => void; used: (app: string) => boolean }) {
  const training = brands(TRAINING_APPS).filter((a) => used(a.value)).map(appOption)
  const nutrition = brands(NUTRITION_APPS).filter((a) => used(a.value)).map(appOption)
  return (
    <IconSelect
      aria-label="App"
      className="w-44"
      value={value}
      onValueChange={onValueChange}
      groups={[
        { options: [{ value: "", label: "Any app" }] },
        ...(training.length ? [{ label: "Training", options: training }] : []),
        ...(nutrition.length ? [{ label: "Nutrition", options: nutrition }] : []),
      ]}
    />
  )
}

/** A client's status, shown as the same coloured pills as everywhere else. Posts with the form. */
export function StatusSelect({ id, name, defaultValue }: { id: string; name: string; defaultValue: string }) {
  return (
    <IconSelect
      id={id}
      name={name}
      defaultValue={defaultValue}
      groups={[{ options: STATUSES.map((s) => ({ value: s.value, label: s.label, render: <StatusPill status={s.value} /> })) }]}
    />
  )
}

/** Filters the clients table by status. "Current" means active and paused. */
export function StatusFilter({ value, onValueChange }: { value: string; onValueChange: (v: string) => void }) {
  return (
    <IconSelect
      aria-label="Status"
      className="w-36"
      value={value}
      onValueChange={onValueChange}
      groups={[
        { options: [{ value: "current", label: "Current" }] },
        { options: STATUSES.map((s) => ({ value: s.value, label: s.label, render: <StatusPill status={s.value} /> })) },
        { options: [{ value: "all", label: "All clients" }] },
      ]}
    />
  )
}
