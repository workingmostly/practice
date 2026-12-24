/**
 * What Practice gives to Stripe Climate from each payment to us. Stripe's own checkout shows this by itself, but ours
 * is built into the app, so it's here. Keep the percentage the same as in Stripe → Climate.
 */
export function ClimateNote() {
  return (
    <div className="flex items-center justify-center gap-2.5 border-t border-hairline pt-4 text-xs text-muted-foreground">
      <svg aria-hidden viewBox="0 0 58 40" className="w-6 shrink-0">
        <path fill="#5FD046" d="M0 11C0 27 13 40 29 40s29-13 29-29L28.5 13.5Z" />
        <path fill="#F8D053" d="M28.5 13.5C20 7.5 13.5 1.5 8 1.5 3 1.5 0 5.5 0 11c0 5 5 8 12 8 7.5 0 11.5-3 16.5-5.5Z" />
        <path fill="#48A02D" d="M28.5 13.5C37 8 43.5 0 50.5 0 55.5 0 58 5 58 11c0 6-5 9-12 9-7.5 0-12.5-3.5-17.5-6.5Z" />
      </svg>
      <p><strong className="font-medium text-foreground">1% of your purchase</strong> goes to removing CO<sub className="bottom-[-.2em] text-[.75em]">2</sub> from the atmosphere.</p>
    </div>
  )
}
