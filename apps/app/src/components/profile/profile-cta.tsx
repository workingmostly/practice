"use client"

import type { PublicProfile } from "@/lib/profile"
import { ctaClass } from "./profile-button"
import { useProfileStep } from "./profile-steps"

/**
 * The one strong button, as on the website. With a booking link, the button books and a quiet
 * "or send a message" opens the form; without one, the button opens the form. The form is the
 * profile's next step (ProfileSteps), in place of the services and links, not a panel beneath.
 */
export function ProfileCta({ booking, form, outline }: {
  booking: string | null
  form: PublicProfile["form"]
  outline: boolean
}) {
  const { openForm } = useProfileStep()
  if (!booking && !form) return null
  return (
    <div className="w-full">
      {booking ? (
        <a href={booking} target="_blank" rel="noreferrer" className={ctaClass(outline)}>Book a call</a>
      ) : (
        <button type="button" className={ctaClass(outline)} onClick={openForm}>
          {form!.title || "Get in touch"}
        </button>
      )}
      {booking && form ? (
        <button type="button" className="mt-2 w-full text-center text-xs/[1.55] text-[var(--pp-muted)] underline-offset-2 hover:text-[var(--pp-ink)] hover:underline" onClick={openForm}>
          or send a message
        </button>
      ) : null}
    </div>
  )
}
