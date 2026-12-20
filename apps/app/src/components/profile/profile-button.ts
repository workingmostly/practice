import { cn } from "@/lib/utils"

/** The website's .profile__cta, in the coach's colours: filled, or outlined if they chose that. */
export function ctaClass(outline: boolean) {
  return cn(
    "flex w-full items-center justify-center gap-1.5 rounded-[var(--pp-radius)] p-[9px] text-center font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pp-accent)]",
    outline
      ? "bg-[var(--pp-card)] text-[var(--pp-accent)] shadow-[inset_0_0_0_1.5px_var(--pp-accent)] hover:bg-[var(--pp-accent-soft)]"
      : "bg-[var(--pp-accent)] text-[var(--pp-on-accent)] hover:bg-[color-mix(in_oklab,var(--pp-accent)_88%,var(--pp-card))]",
  )
}
