"use client"

import { useMemo, useState, useTransition } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Copy, ExternalLink, FileText, Link2, Loader2, MoreHorizontal, Pencil, Plus, Search, Share2, Trash2, Video, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { deleteContent, fetchPreview, saveContent, shareContent, unshareContent } from "@/app/(app)/content/actions"

export type ContentItem = {
  id: string; url: string; title: string; description: string | null; thumbnail_url: string | null
  provider: string | null; kind: "video" | "document" | "link"; tags: string[]
  sharedWith: { id: string; name: string }[]
}

const PROVIDER_LABEL: Record<string, string> = { youtube: "YouTube", vimeo: "Vimeo", loom: "Loom", notion: "Notion", google_docs: "Google Docs", google_drive: "Google Drive", link: "Link" }
const KIND_ICON = { video: Video, document: FileText, link: Link2 }

type Draft = Omit<ContentItem, "id" | "sharedWith"> & { id?: string }

export function ContentLibrary({ items, clients }: { items: ContentItem[]; clients: { id: string; name: string }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState("")
  const [kind, setKind] = useState("")
  const [tag, setTag] = useState("")
  const [draft, setDraft] = useState<Draft | null>(null)
  const [adding, setAdding] = useState(params.get("new") === "1")
  const [sharing, setSharing] = useState<ContentItem | null>(null)
  const [, start] = useTransition()

  const tags = useMemo(() => [...new Set(items.flatMap((i) => i.tags))].sort(), [items])
  const shown = items.filter((i) =>
    (!kind || i.kind === kind) && (!tag || i.tags.includes(tag)) &&
    (!q.trim() || [i.title, i.description, ...i.tags].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase()))))

  const closeAdd = () => {
    setAdding(false)
    setDraft(null)
    if (params.get("new")) router.replace(pathname, { scroll: false })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search content" className="pl-8" aria-label="Search content" />
        </div>
        <NativeSelect value={kind} onChange={(e) => setKind(e.target.value)} className="w-36" aria-label="Type">
          <option value="">All types</option>
          <option value="video">Videos</option>
          <option value="document">Documents</option>
          <option value="link">Links</option>
        </NativeSelect>
        {tags.length ? (
          <NativeSelect value={tag} onChange={(e) => setTag(e.target.value)} className="w-40" aria-label="Tag">
            <option value="">All tags</option>
            {tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </NativeSelect>
        ) : null}
        <Button size="sm" className="ml-auto" onClick={() => setAdding(true)}><Plus /> Add content</Button>
      </div>

      {items.length === 0 ? (
        <div className="mx-auto max-w-md px-6 py-16 text-center">
          <h2 className="font-semibold">Your content library</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Paste a link to a YouTube video, Loom, Notion page or Google Doc. Practice fetches the title and thumbnail, and you can share it with clients.
            Files stay where they are, so nothing uses up storage.
          </p>
          <Button className="mt-6" onClick={() => setAdding(true)}><Plus /> Add content</Button>
        </div>
      ) : shown.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted-foreground">Nothing matches.</p>
      ) : (
        <ul className="grid gap-4 px-4 pb-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 2xl:grid-cols-4">
          {shown.map((i) => {
            const Icon = KIND_ICON[i.kind]
            return (
              <li key={i.id} className="group overflow-hidden rounded-xl border border-hairline">
                <a href={i.url} target="_blank" rel="noreferrer" className="block aspect-video bg-muted">
                  {i.thumbnail_url ? <img src={i.thumbnail_url} alt="" className="size-full object-cover" loading="lazy" /> : <div className="grid size-full place-items-center"><Icon className="size-8 text-muted-foreground" /></div>}
                </a>
                <div className="flex gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <a href={i.url} target="_blank" rel="noreferrer" className="line-clamp-2 text-sm font-medium hover:underline">{i.title}</a>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span>{PROVIDER_LABEL[i.provider ?? "link"] ?? i.provider}</span>
                      {i.tags.map((t) => <span key={t} className="rounded bg-muted px-1.5">{t}</span>)}
                      {i.sharedWith.length ? <span>· shared with {i.sharedWith.length}</span> : null}
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setSharing(i)}><Share2 /> Share with clients</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { navigator.clipboard.writeText(i.url); toast.success("Link copied") }}><Copy /> Copy link</DropdownMenuItem>
                      <DropdownMenuItem asChild><a href={i.url} target="_blank" rel="noreferrer"><ExternalLink /> Open</a></DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { setDraft({ ...i }); setAdding(true) }}><Pencil /> Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={() => { if (confirm("Remove this from your library?")) start(async () => { await deleteContent(i.id); toast.success("Removed") }) }}>
                        <Trash2 /> Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {adding ? <AddDialog draft={draft} setDraft={setDraft} onClose={closeAdd} /> : null}
      {sharing ? <ShareDialog item={items.find((x) => x.id === sharing.id) ?? sharing} clients={clients} onClose={() => setSharing(null)} /> : null}
    </div>
  )
}

function AddDialog({ draft, setDraft, onClose }: { draft: Draft | null; setDraft: (d: Draft | null) => void; onClose: () => void }) {
  const [url, setUrl] = useState(draft?.url ?? "")
  const [tagText, setTagText] = useState(draft?.tags.join(", ") ?? "")
  const [loading, startLoad] = useTransition()
  const [saving, startSave] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    setError(null)
    startLoad(async () => {
      const res = await fetchPreview(url)
      if (res.error || !res.preview) setError(res.error ?? "Couldn't read that link.")
      else setDraft({ url: res.preview.url, title: res.preview.title, description: res.preview.description, thumbnail_url: res.preview.thumbnail, provider: res.preview.provider, kind: res.preview.kind, tags: [] })
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{draft?.id ? "Edit content" : "Add content"}</DialogTitle>
          <DialogDescription>Paste a link. Practice fills in the title and thumbnail.</DialogDescription>
        </DialogHeader>
        {!draft?.id ? (
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); load() }}>
            <Input autoFocus type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtube.com/watch?v=…" aria-label="Link" />
            <Button type="submit" variant="outline" disabled={loading || !url}>{loading ? <Loader2 className="animate-spin" /> : null} Fetch</Button>
          </form>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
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
                  const res = await saveContent({ ...draft, provider: draft.provider ?? "link", tags: tagText.split(",") })
                  if (res.error) toast.error(res.error)
                  else { toast.success(draft.id ? "Saved" : "Added to your library"); onClose() }
                })}
              >
                {saving ? <Loader2 className="animate-spin" /> : null} {draft.id ? "Save" : "Add to library"}
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function ShareDialog({ item, clients, onClose }: { item: ContentItem; clients: { id: string; name: string }[]; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([])
  const [pending, start] = useTransition()
  const shared = new Set(item.sharedWith.map((c) => c.id))
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share “{item.title}”</DialogTitle>
          <DialogDescription>It appears on each client&apos;s profile. Copy the link to send it to them.</DialogDescription>
        </DialogHeader>
        {item.sharedWith.length ? (
          <div className="flex flex-wrap gap-1.5">
            {item.sharedWith.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-1 rounded-full border border-hairline py-0.5 pr-1 pl-2.5 text-xs">
                {c.name}
                <button aria-label={`Stop sharing with ${c.name}`} className="rounded-full p-0.5 hover:bg-muted" onClick={() => start(() => unshareContent(item.id, c.id))}><X className="size-3" /></button>
              </span>
            ))}
          </div>
        ) : null}
        <ul className="max-h-64 overflow-y-auto">
          {clients.filter((c) => !shared.has(c.id)).map((c) => (
            <li key={c.id}>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox checked={picked.includes(c.id)} onCheckedChange={(v) => setPicked((p) => (v ? [...p, c.id] : p.filter((x) => x !== c.id)))} />
                {c.name}
              </label>
            </li>
          ))}
          {!clients.length ? <li className="py-4 text-center text-sm text-muted-foreground">Add clients first.</li> : null}
        </ul>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { navigator.clipboard.writeText(item.url); toast.success("Link copied") }}><Copy /> Copy link</Button>
          <Button disabled={!picked.length || pending} onClick={() => start(async () => { await shareContent(item.id, picked); toast.success("Shared"); setPicked([]) })}>
            {pending ? <Loader2 className="animate-spin" /> : null} Share{picked.length ? ` with ${picked.length}` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

