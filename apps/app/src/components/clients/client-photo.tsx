"use client"

import { useRef, useState, useTransition } from "react"
import { Camera, Loader2, User } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { findClientPhoto, setClientPhoto } from "@/app/(app)/clients/actions"
import { IMAGE_TYPES, squareImage } from "@/lib/square-image"
import { ClientAvatar } from "./client-avatar"

/** A photo picked in the form: a new one, none (the saved one was removed), or undefined while it's unchanged. */
export type PhotoChange = File | null | undefined

/** The photo on the client form. It's saved with everything else. */
export function PhotoField({ name, saved, value, onChange }: { name: string; saved?: string | null; value: PhotoChange; onChange: (v: PhotoChange) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState(() => (value ? URL.createObjectURL(value) : null))
  const [pending, start] = useTransition()
  const url = value === undefined ? saved : value ? preview : null

  const use = async (file: File) => {
    const square = await squareImage(file)
    if (typeof square === "string") return void toast.error(square)
    setPreview(URL.createObjectURL(square))
    onChange(square)
  }
  const find = (email: string) => start(async () => {
    const res = await findClientPhoto(email).catch(() => ({ photo: undefined, error: "Couldn't look for a photo. Please try again." }))
    if (!res.photo) return void toast.error(res.error)
    const blob = await (await fetch(res.photo)).blob()
    await use(new File([blob], "image", { type: blob.type }))
  })

  return (
    <div className="flex items-center gap-4">
      {url || name ? <ClientAvatar name={name} src={url} className="size-14 text-base" /> : (
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><User className="size-6" /></span>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}>{url ? "Change photo" : "Add photo"}</Button>
        {url ? (
          <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => onChange(saved ? null : undefined)}>Remove</Button>
        ) : (
          <Button
            type="button" size="sm" variant="ghost" disabled={pending} title="Looks for a photo on Gravatar"
            onClick={(e) => find(String(new FormData(e.currentTarget.form!).get("email") ?? ""))}
          >
            {pending ? <Loader2 className="animate-spin" /> : null} Find from email
          </Button>
        )}
      </div>
      <FileInput ref={input} onFile={(f) => start(() => use(f))} />
    </div>
  )
}

/** The photo at the top of a client's profile: click it to add or change it. */
export function PhotoButton({ id, name, url }: { id: string; name: string; url: string | null }) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, start] = useTransition()
  const upload = (file: File) => start(async () => {
    const square = await squareImage(file)
    if (typeof square === "string") return void toast.error(square)
    const form = new FormData()
    form.set("photo", square)
    const res = await setClientPhoto(id, form).catch(() => ({ error: "Couldn't save the photo. Please try again." }))
    if (res.error) toast.error(res.error)
    else toast.success(url ? "Photo changed" : "Photo added")
  })
  const label = url ? "Change photo" : "Add photo"
  return (
    <>
      <button type="button" aria-label={label} title={label} disabled={pending} onClick={() => input.current?.click()} className="group relative shrink-0 rounded-full">
        <ClientAvatar name={name} src={url} className="size-12 text-sm" />
        <span className={`absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white transition-opacity ${pending ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
        </span>
      </button>
      <FileInput ref={input} onFile={upload} />
    </>
  )
}

function FileInput({ ref, onFile }: { ref: React.Ref<HTMLInputElement>; onFile: (f: File) => void }) {
  return (
    <input
      ref={ref} type="file" accept={IMAGE_TYPES} className="sr-only" tabIndex={-1} aria-hidden
      onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (file) onFile(file)
      }}
    />
  )
}
