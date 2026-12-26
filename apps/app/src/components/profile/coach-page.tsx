import { initials } from "@/lib/format"
import { themeCss, type ProfileTheme } from "@/lib/profile-theme"
import { cn } from "@/lib/utils"
import { profileFontVars } from "./profile-fonts"

/**
 * A page a coach sends a client (a payment, a waiver, a shared folder), in the look they picked for their profile: its
 * colours, light or dark, buttons and font. The cover and patterns stay on the profile, so these are easy to read.
 * `preview`: inside the dashboard, where dark follows the dashboard and wide-screen sizes don't apply.
 */
export function CoachPage({ theme, preview = false, className, children }: { theme: ProfileTheme; preview?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn(profileFontVars, "pp-theme min-h-full bg-[var(--pp-page)] p-3 text-[var(--pp-text)] antialiased", !preview && "min-h-dvh sm:px-5 sm:py-10", className)} style={{ fontFamily: "var(--pp-font)" }}>
      <style>{themeCss(theme, preview)}</style>
      {children}
    </div>
  )
}

/** The card the page's content sits in, as on the profile. */
export const coachCard = "rounded-[18px] border border-[var(--pp-line)] bg-[var(--pp-card)] shadow-[0_1px_2px_rgb(0_0_0/.04),0_8px_24px_-12px_rgb(0_0_0/.12)]"

/** While the page loads, before we know the coach's colours. */
export const CoachPageLoading = () => <div className="min-h-dvh bg-[#f4f2ee] [@media(prefers-color-scheme:dark)]:bg-[#121110]" />

/** Their photo, or their initials in their colour. */
export function CoachPhoto({ name, logo, className }: { name: string; logo: string | null; className?: string }) {
  return logo
    ? <img src={logo} alt="" className={cn("size-11 shrink-0 rounded-full object-cover", className)} />
    : <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-[var(--pp-avatar)] text-sm font-medium text-[var(--pp-ink)]", className)}>{initials(name)}</span>
}
