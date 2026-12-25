"use client"

import { useMemo, useState, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Copy, ExternalLink, Folder, FolderPlus, Library, Loader2, MoreHorizontal, Pencil, Plus, SearchX, Share2, Trash2, Users, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { NativeSelect } from "@/components/ui/native-select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { deleteContent, shareContent, unshareContent } from "@/app/(app)/content/actions"
import { FilterBar } from "@/components/filter-bar"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { openLabel, PROVIDER_LABEL, type ContentLink } from "@/lib/content"
import { GUIDE_TOPICS, guideBySlug, slugOfId } from "@/lib/guides"
import { PracticeLabel } from "./practice-label"
import { ContentDialog } from "./content-dialog"
import { FolderDialog } from "./folder-dialog"
import { ContentThumb } from "./content-thumb"

export type ContentItem = ContentLink & { tags: string[]; sharedWith: { id: string; name: string }[] }
export type FolderCard = { id: string; name: string; count: number; clients: number }

export function ContentLibrary({ items, guides, folders, clients }: { items: ContentItem[]; /** Practice's own. */ guides: ContentItem[]; folders: FolderCard[]; clients: { id: string; name: string }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState("")
  const [kind, setKind] = useState("")
  const [tag, setTag] = useState("")
  const [editing, setEditing] = useState<ContentItem | null>(null)
  const [newFolder, setNewFolder] = useState(false)
  const [adding, setAdding] = useState(params.get("new") === "1")
  const [sharing, setSharing] = useState<ContentItem | null>(null)
  const [, start] = useTransition()

  const tags = useMemo(() => [...new Set(items.flatMap((i) => i.tags))].sort(), [items])
  const matches = (i: ContentItem) =>
    (!kind || i.kind === kind) && (!tag || i.tags.includes(tag)) &&
    (!q.trim() || [i.title, i.description, topicOf(i), ...i.tags].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase())))
  const shown = items.filter(matches)
  const shownGuides = guides.filter(matches)

  const shownFolders = kind || tag ? [] : folders.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()))

  const closeAdd = () => {
    setAdding(false)
    setEditing(null)
    if (params.get("new")) router.replace(pathname, { scroll: false })
  }

  return (
    <>
      <PageHeader title="Content" description="Videos, guides and links to share with clients." actions={
        <>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="sm" variant="outline" aria-label="New folder" onClick={() => setNewFolder(true)}><FolderPlus /> <span className="hidden sm:inline">New folder</span></Button>
            </TooltipTrigger>
            <TooltipContent className="sm:hidden">New folder</TooltipContent>
          </Tooltip>
          <Button size="sm" onClick={() => setAdding(true)}><Plus /> Add content</Button>
        </>
      } />
      <FilterBar label="Search content" value={q} onChange={setQ}>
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
      </FilterBar>

      {shownFolders.length ? (
        <section className="px-4 pb-6 sm:px-6">
          <h2 className="mb-2.5 text-sm font-semibold">Folders</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {shownFolders.map((f) => (
              <li key={f.id}>
                <Link href={`/content/folders/${f.id}`} className="flex items-center gap-3 rounded-xl border border-hairline p-3 hover:bg-muted/50">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted"><Folder className="size-5 text-muted-foreground" /></span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{f.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{f.count} {f.count === 1 ? "item" : "items"}{f.clients ? ` · shared with ${f.clients}` : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {shown.length || !items.length && !q && !kind ? <h2 className="mb-2.5 px-4 text-sm font-semibold sm:px-6">Your content</h2> : null}

      {items.length === 0 && !q && !kind ? (
        <div className="px-4 pb-8 sm:px-6">
          <EmptyState icon={Library} title="Add your own" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline" actions={<Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add content</Button>}>
            Paste a link to a YouTube video, Loom, Notion page or Google Doc.
          </EmptyState>
        </div>
      ) : shown.length === 0 ? shownFolders.length || shownGuides.length ? null : (
        <EmptyState icon={SearchX} title="Nothing matches" size="compact">Try another search or tag.</EmptyState>
      ) : (
        <ul className="grid gap-4 px-4 pb-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 2xl:grid-cols-4">
          {shown.map((i) => {
            return (
              <li key={i.id} className="flex flex-col overflow-hidden rounded-xl border border-hairline">
                <Link href={`/content/${i.id}`} aria-hidden tabIndex={-1} className="block"><ContentThumb item={i} /></Link>
                <div className="flex flex-1 gap-2 p-3">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href={`/content/${i.id}`} className="line-clamp-2 text-sm font-medium hover:underline">{i.title}</Link>
                    <div className="mt-1 mb-2.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span>{PROVIDER_LABEL[i.provider ?? "link"] ?? i.provider}</span>
                      {i.tags.map((t) => <span key={t} className="rounded bg-muted px-1.5">{t}</span>)}
                      {i.sharedWith.length ? <span>· shared with {i.sharedWith.length}</span> : null}
                    </div>
                    <Button size="xs" variant="outline" asChild className="mt-auto self-start">
                      <a href={i.url} target="_blank" rel="noreferrer">{openLabel(i)} <ExternalLink /></a>
                    </Button>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setSharing(i)}><Share2 /> Share with clients</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { navigator.clipboard.writeText(i.url); toast.success("Link copied") }}><Copy /> Copy link</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => { setEditing(i) }}><Pencil /> Edit</DropdownMenuItem>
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

      {shownGuides.length ? (
        <section className="px-4 pb-10 sm:px-6">
          <h2 className="text-sm font-semibold">Practice guides</h2>
          <p className="mt-0.5 mb-3 text-sm text-muted-foreground">Written by us, ready to send to your clients.</p>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
            {shownGuides.map((i) => <GuideCard key={i.id} item={i} onShare={() => setSharing(i)} />)}
          </ul>
        </section>
      ) : null}

      {adding || editing ? <ContentDialog item={editing ?? undefined} onClose={closeAdd} /> : null}
      {newFolder ? <FolderDialog onClose={() => setNewFolder(false)} /> : null}
      {sharing ? <ShareDialog item={[...items, ...guides].find((x) => x.id === sharing.id) ?? sharing} clients={clients} onClose={() => setSharing(null)} /> : null}
    </>
  )
}

const guideFor = (i: ContentItem) => guideBySlug(slugOfId(i.id) ?? "")
const topicOf = (i: ContentItem) => { const g = guideFor(i); return g ? GUIDE_TOPICS[g.topic] : null }

/** One of Practice's guides. Like the coach's own content, but marked as ours, and there's nothing to edit or remove. */
function GuideCard({ item, onShare }: { item: ContentItem; onShare: () => void }) {
  const g = guideFor(item)
  if (!g) return null
  const href = `/content/guides/${g.slug}`
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-hairline">
      <Link href={href} aria-hidden tabIndex={-1} className="block">
        <ContentThumb item={item} />
      </Link>
      <div className="flex flex-1 items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <Link href={href} className="line-clamp-2 text-sm font-medium hover:underline">{g.title}</Link>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <PracticeLabel /> {g.minutes} min read{item.sharedWith.length ? ` · shared with ${item.sharedWith.length}` : ""}
          </p>
        </div>
        <Tooltip>
          <TooltipTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={`Share ${g.title}`} onClick={onShare}><Share2 /></Button></TooltipTrigger>
          <TooltipContent>Share with clients</TooltipContent>
        </Tooltip>
      </div>
    </li>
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
          {!clients.length ? <li><EmptyState icon={Users} title="No clients yet" size="compact" className="py-5">Add clients first, then share this with them.</EmptyState></li> : null}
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

