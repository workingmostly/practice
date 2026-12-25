/**
 * How the big callouts lay out: pictures, words, then a button. It goes by the callout's own width, not the
 * window's, as the sidebar can take a lot of that. Stacked when narrow, then the button sits under the words,
 * and it only gets a column to itself when there's plenty of room.
 */
export function CalloutLayout({ art, action, children }: { art: React.ReactNode; action: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="@container relative">
      <div className="grid justify-items-start gap-x-7 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)] @min-[50rem]:grid-cols-[auto_minmax(0,1fr)_auto] @min-[50rem]:items-center">
        <div aria-hidden className="flex items-center">{art}</div>
        <div className="min-w-0">{children}</div>
        <div className="@xl:col-start-2 @min-[50rem]:col-start-3">{action}</div>
      </div>
    </div>
  )
}
