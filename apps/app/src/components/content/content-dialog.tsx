"use client"

import { useRef, useState, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchPreview, saveContent } from "@/app/(app)/content/actions"
import type { ContentLink } from "@/lib/content"
import { pastedLink } from "@/lib/pasted-link"

type Draft = Omit<ContentLink, "id"> & { id?: string; tags: string[] }

const NOT_A_LINK = "That doesn't look like a web address."

/** Adds a link to the library (and to a folder, if given one), or edits something already in it. */
export function ContentDialog({ item, folderId, onClose }: { item?: Draft; folderId?: string; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft | null>(item ?? null)
  const [url, setUrl] = useState(draft?.url ?? "")
  const [tagText, setTagText] = useState(draft?.tags.join(", ") ?? "")
  const [loading, setLoading] = useState(false)
  const [saving, startSave] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // Each lookup has a number, so a slow answer about an earlier link, or after closing, is ignored.
  const latest = useRef(0)
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pasted = useRef(false)

  const forget = () => {
    clearTimeout(wait.current)
    latest.current++
    setLoading(false)
  }
  const close = () => { forget(); onClose() }

  const load = async (link: string) => {
    clearTimeout(wait.current)
    const mine = ++latest.current
    setError(null)
    setLoading(true)
    const res = await fetchPreview(link).catch(() => ({ preview: undefined, error: "Couldn't read that link. Please try again." }))
    if (mine !== latest.current) return
    setLoading(false)
    if (!res.preview) setError(res.error ?? "Couldn't read that link.")
    else setDraft({ url: res.preview.url, title: res.preview.title, description: res.preview.description, thumbnail_url: res.preview.thumbnail, provider: res.preview.provider, kind: res.preview.kind, tags: [] })
  }

  /** A pasted link is looked up at once, a typed one when the typing stops. */
  const changeUrl = (text: string) => {
    const wasPasted = pasted.current
    pasted.current = false
    setUrl(text)
    setError(null)
    const link = pastedLink(text)
    if (link && link === draft?.url) return
    // The details on show belong to the link before.
    forget()
    setDraft(null)
    if (link && wasPasted) load(link)
    else if (link) wait.current = setTimeout(() => load(link), 800)
    else if (wasPasted && text.trim()) setError(NOT_A_LINK)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{draft?.id ? "Edit content" : "Add content"}</DialogTitle>
          <DialogDescription>Paste a link. Practice fills in the title and thumbnail.</DialogDescription>
        </DialogHeader>
        {!draft?.id ? (
          <form
            className="relative"
            onSubmit={(e) => {
              e.preventDefault()
              const link = pastedLink(url)
              if (!link) setError(NOT_A_LINK)
              else if (!loading && link !== draft?.url) load(link)
            }}
          >
            {/* Not type="url", which would turn away links without https://. */}
            <Input
              autoFocus inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="pr-9"
              value={url} onPaste={() => { pasted.current = true }} onChange={(e) => changeUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=…" aria-label="Link"
            />
            {loading ? <Loader2 aria-hidden className="absolute top-1/2 right-2.5 -mt-2 size-4 animate-spin text-muted-foreground" /> : null}
          </form>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {loading ? (
          <div role="status" aria-label="Getting the title and thumbnail" className="flex gap-3">
            <Skeleton className="aspect-video w-36 shrink-0 rounded-lg" />
            <div className="grid flex-1 content-start gap-2.5"><Skeleton className="h-3.5 w-10" /><Skeleton className="h-8 w-full" /></div>
          </div>
        ) : null}
        {draft ? (
          <div className="grid gap-4">
            <div className="flex gap-3">
              <div className="aspect-video w-36 shrink-0 overflow-hidden rounded-lg bg-muted">
                {draft.thumbnail_url ? <img src={draft.thumbnail_url} alt="" className="size-full object-cover" /> : null}
              </div>
              <div className="grid flex-1 gap-1.5">
                <Label htmlFor="c-title">Title</Label>
                <Input id="c-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} maxLength={200} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="c-kind">Type</Label>
                <NativeSelect id="c-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Draft["kind"] })}>
                  <option value="video">Video</option>
                  <option value="document">Document</option>
                  <option value="link">Link</option>
                </NativeSelect>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="c-tags">Tags</Label>
                <Input id="c-tags" value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="mobility, nutrition" />
              </div>
            </div>
            <DialogFooter>
              <Button
                disabled={saving}
                onClick={() => startSave(async () => {
                  const res = await saveContent({ ...draft, folderId, provider: draft.provider ?? "link", tags: tagText.split(",") })
                  if (res.error) toast.error(res.error)
                  else { toast.success(draft.id ? "Saved" : folderId ? "Added to the folder" : "Added to your library"); close() }
                })}
              >
                {saving ? <Loader2 className="animate-spin" /> : null} {draft.id ? "Save" : folderId ? "Add to folder" : "Add to library"}
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
