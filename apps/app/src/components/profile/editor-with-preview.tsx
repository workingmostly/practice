"use client"

import { Eye } from "lucide-react"
import { PracticeGlyph } from "@/components/practice-glyph"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"

/**
 * An editor with the live phone preview beside it, laid out like the profile editor: the phone
 * sticks beside the editor when there's room, otherwise it opens from a Preview button.
 */
export function EditorWithPreview({ editor, preview, raised = false }: { editor: React.ReactNode; preview: React.ReactNode; raised?: boolean }) {
  const panel = (className?: string) => (
    <div className={cn("mx-auto flex w-full max-w-[360px] flex-col gap-3", className)}>
      <h2 className="px-1 text-sm font-medium">Preview</h2>
      <div className="-mt-1 min-h-0 flex-1">{preview}</div>
    </div>
  )
  return (
    <div className="@container">
      <div className="mx-auto grid max-w-5xl grid-cols-1 items-start gap-8 @3xl:grid-cols-[minmax(0,1fr)_320px] @4xl:grid-cols-[minmax(0,1fr)_360px] @5xl:gap-14">
        <div className="mx-auto grid w-full max-w-xl min-w-0 grid-cols-1 content-start">{editor}</div>
        <div className="sticky top-28 hidden @3xl:block">{panel()}</div>
      </div>
      <Sheet>
        <SheetTrigger asChild>
          <Button className={cn("fixed left-1/2 z-20 -translate-x-1/2 rounded-full shadow-card @3xl:hidden", raised ? "bottom-20 max-md:bottom-36" : "bottom-5 max-md:bottom-20")}><Eye /> Preview</Button>
        </SheetTrigger>
        <SheetContent side="bottom" className="h-[92dvh] rounded-t-2xl bg-muted p-4 pt-10">
          <SheetTitle className="sr-only">Preview</SheetTitle>
          {panel("min-h-0 flex-1")}
        </SheetContent>
      </Sheet>
    </div>
  )
}

/** The website's profile mockup (apps/site, `.profile`): a phone-sized window with its address bar on top. */
export function PhonePreview({ bar, children, className }: { bar: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto flex h-full max-h-[calc(100dvh-17rem)] w-full max-w-[360px] flex-col overflow-hidden rounded-2xl border border-[#e2ded7] bg-white shadow-[0_1px_3px_rgba(17,17,17,.05),0_30px_70px_-28px_rgba(17,17,17,.28)] dark:border-border dark:shadow-none", className)}>
      {bar}
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}

/** The phone's address bar, styled as in the profile editor, showing the address only. */
export function PhoneBar({ url }: { url: string }) {
  return (
    <div className="flex shrink-0 items-center justify-center gap-1.5 border-b border-[#ece9e3] bg-[#faf9f7] px-3 py-[9px] text-xs/[1.55] text-[#6f6b65] dark:border-border dark:bg-secondary dark:text-muted-foreground">
      <PracticeGlyph className="h-2 w-auto shrink-0 text-[#111] dark:text-foreground" />
      <span className="truncate">{url}</span>
    </div>
  )
}
