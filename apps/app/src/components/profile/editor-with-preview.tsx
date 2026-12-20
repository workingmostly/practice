"use client"

import { useState } from "react"
import { Eye, Pencil } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * An editor with a live preview of the public page beside it.
 * The layout follows the space the pane has (not the window), so it works with the sidebar
 * open or closed: two columns when there's room, otherwise an Edit / Preview switch.
 */
export function EditorWithPreview({ editor, preview, url }: { editor: React.ReactNode; preview: React.ReactNode; url: string }) {
  const [mode, setMode] = useState<"edit" | "preview">("edit")
  return (
    <div className="@container">
      <div className="mb-5 flex rounded-lg border border-hairline p-0.5 @4xl:hidden" role="tablist" aria-label="Edit or preview">
        {([["edit", "Edit", Pencil], ["preview", "Preview", Eye]] as const).map(([v, label, Icon]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={mode === v}
            onClick={() => setMode(v)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium",
              mode === v ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" /> {label}
          </button>
        ))}
      </div>
      <div className="grid gap-8 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={cn("min-w-0 grid-cols-1 content-start @container", mode === "preview" ? "hidden @4xl:grid" : "grid")}>{editor}</div>
        <div className={cn("min-w-0", mode === "edit" ? "hidden @4xl:block" : "block")}>
          <PreviewFrame url={url}>{preview}</PreviewFrame>
        </div>
      </div>
    </div>
  )
}

/** A browser window around the preview, so it reads as "this is what people see". */
function PreviewFrame({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <div className="sticky top-28 flex max-h-[calc(100dvh-9rem)] flex-col overflow-hidden rounded-2xl border border-hairline bg-background shadow-card">
      <BrowserBar url={url} />
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

/** A browser's top bar: window buttons, then the address with the page's favicon. */
export function BrowserBar({ url, children }: { url: string; children?: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-hairline bg-muted/40 px-3 py-2">
      <div className="flex gap-1.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
        <span className="size-2.5 rounded-full bg-foreground/15" />
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md bg-background px-2.5 py-1 text-xs text-muted-foreground">
        {/* The page's favicon, as a browser shows it beside the address. */}
        <img src="/icon.svg" alt="" className="size-3.5 shrink-0" />
        <span className="truncate">{url}</span>
      </div>
      {children ?? <span className="flex items-center gap-1 text-xs text-muted-foreground"><span className="size-1.5 animate-pulse rounded-full bg-emerald-500" /> Live preview</span>}
    </div>
  )
}
