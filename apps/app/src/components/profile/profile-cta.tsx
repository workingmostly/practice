"use client"

import { useState } from "react"
import type { PublicProfile } from "@/lib/profile"
import { EnquiryForm } from "./enquiry-form"
import { ctaClass } from "./profile-button"

/**
 * The one strong button, as on the website: it opens the next step right beneath it, the way the
 * mockup's "Book a free intro call" reveals its times. With a booking link, the button books and a
 * quiet "or send a message" opens the form; without one, the button opens the form.
 */
export function ProfileCta({ handle, booking, form, outline, preview }: {
  handle: string
  booking: string | null
  form: PublicProfile["form"]
  outline: boolean
  preview: boolean
}) {
  const [open, setOpen] = useState(false)
  if (!booking && !form) return null
  return (
    <div className="w-full">
      {booking ? (
        <a href={booking} target="_blank" rel="noreferrer" className={ctaClass(outline)}>Book a call</a>
      ) : (
        <button type="button" className={ctaClass(outline)} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {form!.title || "Get in touch"}
        </button>
      )}
      {booking && form && !open ? (
        <button type="button" className="mt-2 w-full text-center text-xs/[1.55] text-[var(--pp-muted)] underline-offset-2 hover:text-[var(--pp-ink)] hover:underline" onClick={() => setOpen(true)}>
          or send a message
        </button>
      ) : null}
      {form && open ? (
        <div className="mt-3 animate-in fade-in slide-in-from-top-1 duration-300">
          {form.intro ? <p className="mb-2.5 text-xs/[1.55] text-[var(--pp-muted)]">{form.intro}</p> : null}
          <div className="[&_label]:text-xs/[1.55]"><EnquiryForm handle={handle} form={form} preview={preview} /></div>
        </div>
      ) : null}
    </div>
  )
}
