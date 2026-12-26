/** A number that matters, large, with what it is above it. Goes in a <dl>. */
export function Figure({ label, value, of }: { label: string; value: string; of?: number }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
        {value}{of === undefined ? null : <span className="text-base font-normal tracking-normal text-muted-foreground"> of {of}</span>}
      </dd>
    </div>
  )
}
