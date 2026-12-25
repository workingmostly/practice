"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { ArrowRight, Copy, ExternalLink, Check, Folder, FolderPlus, Library, Loader2, MoreHorizontal, Pencil, Plus, Search, SearchX, Share2, SquareCheckBig, Trash2, Users, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Chip } from "@/components/ui/chip"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { addToFolder, deleteContent, shareContent, unshareContent } from "@/app/(app)/content/actions"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/page-header"
import { EmptyState } from "@/components/empty-state"
import { cn } from "@/lib/utils"
import { openLabel, PROVIDER_LABEL, type ContentLink } from "@/lib/content"
import { GUIDE_TOPICS, guideBySlug, slugOfId } from "@/lib/guides"
import { PracticeLabel } from "./practice-label"
import { ContentDialog } from "./content-dialog"
import { FolderDialog } from "./folder-dialog"
import { ContentThumb } from "./content-thumb"

export type ContentItem = ContentLink & { sharedWith: { id: string; name: string }[] }
export type FolderCard = { id: string; name: string; count: number; clients: number }

/** What the library can be narrowed to. Practice's guides are their own kind, not documents. */
const TABS = [
  { v: "", l: "All" }, { v: "guides", l: "Guides" }, { v: "video", l: "Videos" }, { v: "document", l: "Documents" }, { v: "link", l: "Links" }, { v: "folders", l: "Folders" },
] as const
const NONE: Record<string, string> = { video: "No videos yet", document: "No documents yet", link: "No links yet" }

export function ContentLibrary({ items, guides, folders, clients }: { items: ContentItem[]; /** Practice's own. */ guides: ContentItem[]; folders: FolderCard[]; clients: { id: string; name: string }[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState("")
  const searching = Boolean(q.trim())
  const tab = TABS.find((t) => t.v && t.v === params.get("type"))?.v ?? ""
  // A search looks through everything, whichever tab it's typed on. The tabs then narrow what it found.
  const [within, setWithin] = useState("")
  const type = searching ? within : tab
  // Kept in the address, so coming back from something lands on the same tab, but without asking the server again.
  const setTab = (v: string) => window.history.replaceState(null, "", v ? `${pathname}?type=${v}` : pathname)
  const setType = searching ? setWithin : setTab
  const search = (v: string) => { setQ(v); if (!searching || !v.trim()) setWithin("") }
  const [topic, setTopic] = useState("")
  // What's ticked, across every tab, to go in a folder together.
  const [picking, setPicking] = useState(false)
  const [ticked, setTicked] = useState<string[]>([])
  const [folderFor, setFolderFor] = useState<string[] | null>(null)
  const [editing, setEditing] = useState<ContentItem | null>(null)
  const [newFolder, setNewFolder] = useState(false)
  const [adding, setAdding] = useState(params.get("new") === "1")
  const [sharing, setSharing] = useState<ContentItem | null>(null)
  const [pending, start] = useTransition()

  const needle = q.trim().toLowerCase()
  const matches = (i: ContentItem) => !needle || [i.title, i.description, topicOf(i)].some((v) => v?.toLowerCase().includes(needle))
  const foundItems = items.filter(matches), foundGuides = guides.filter(matches), foundFolders = folders.filter((f) => f.name.toLowerCase().includes(needle))
  const counts: Record<string, number> = {
    "": foundItems.length + foundGuides.length + foundFolders.length, guides: foundGuides.length, folders: foundFolders.length,
    ...Object.fromEntries((["video", "document", "link"] as const).map((k) => [k, foundItems.filter((i) => i.kind === k).length])),
  }
  const shown = type === "guides" || type === "folders" ? [] : foundItems.filter((i) => !type || i.kind === type)
  const shownFolders = !type || type === "folders" ? foundFolders : []
  // All only has a taste of the guides, so it stays about the coach's own things.
  const shownGuides = type && type !== "guides" ? [] : searching ? foundGuides : !type ? taster(guides) : topic ? guides.filter((i) => topicOf(i) === topic) : guides

  const known = new Set([...items, ...guides].map((i) => i.id))
  const chosen = ticked.filter((id) => known.has(id))
  const choosing = picking || chosen.length > 0
  const tick = (id: string) => setTicked((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id]))
  const stopChoosing = () => { setPicking(false); setTicked([]) }
  const putIn = (f: FolderCard) => start(async () => {
    const res = await addToFolder(f.id, chosen)
    if (res.error) { toast.error(res.error); return }
    toast.success(`Added to ${f.name}`)
    stopChoosing()
  })

  const closeAdd = () => {
    setAdding(false)
    setEditing(null)
    if (params.get("new")) router.replace(pathname, { scroll: false })
  }

  return (
    <>
      <PageHeader title="Content" description="Videos, guides and links to share with clients." actions={
        <>
          <SearchBox value={q} onChange={search} className="hidden w-60 lg:block" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon-sm" variant="outline" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => { if (type === "folders") setType(""); setPicking(true) }}><SquareCheckBig /> Select</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setNewFolder(true)}><FolderPlus /> New folder</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" onClick={() => setAdding(true)}><Plus /> Add content</Button>
        </>
      }>
        <SearchBox value={q} onChange={search} className="mx-4 mb-1 sm:mx-6 lg:hidden" />
        <div role="tablist" aria-label="Type of content" className="flex gap-5 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6">
          {TABS.map((t) => (
            <button key={t.v} type="button" role="tab" aria-selected={type === t.v} onClick={() => setType(t.v)}
              className={cn("-mb-px shrink-0 border-b-2 py-2.5 text-sm font-medium", type === t.v ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>{t.l}{searching ? <span className="ml-1.5 text-xs font-normal text-muted-foreground tabular-nums">{counts[t.v]}</span> : null}</button>
          ))}
        </div>
      </PageHeader>
      <div className={cn("pt-5", choosing && "min-h-[calc(100dvh-13rem)]")}>
        {shownFolders.length ? (
          <section className="px-4 pb-6 sm:px-6">
            {type ? null : <h2 className="mb-2.5 text-sm font-semibold">Folders</h2>}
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
        {type === "folders" && !folders.length && !searching ? (
          <EmptyState icon={FolderPlus} title="No folders yet" size="compact" actions={<Button size="sm" variant="outline" onClick={() => setNewFolder(true)}><FolderPlus /> New folder</Button>}>
            Put a few things together, then send them to clients as one link.
          </EmptyState>
        ) : null}
        {!type && (shown.length || !items.length && !searching) ? <h2 className="mb-2.5 px-4 text-sm font-semibold sm:px-6">Your content</h2> : null}

        {!shown.length && !searching && type !== "guides" && type !== "folders" ? (
          <div className="px-4 pb-8 sm:px-6">
            <EmptyState icon={Library} title={NONE[type] ?? "Add your own"} size="compact" className="max-w-none rounded-xl border border-dashed border-hairline" actions={<Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus /> Add content</Button>}>
              Paste a link to a YouTube video, Loom, Notion page or Google Doc.
            </EmptyState>
          </div>
        ) : shown.length === 0 ? shownFolders.length || shownGuides.length || !searching ? null : (
          <EmptyState icon={SearchX} title="Nothing matches" size="compact">{type && counts[""] ? "There are matches in the other tabs." : "Try another search."}</EmptyState>
        ) : (
          <ul className="grid gap-4 px-4 pb-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 2xl:grid-cols-4">
            {shown.map((i) => {
              return (
                <Card key={i.id} name={i.title} choosing={choosing} on={chosen.includes(i.id)} onTick={() => tick(i.id)}>
                  <Link href={`/content/${i.id}`} aria-hidden tabIndex={-1} className="block"><ContentThumb item={i} /></Link>
                  <div className="flex flex-1 gap-2 p-3">
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Link href={`/content/${i.id}`} className="line-clamp-2 text-sm font-medium hover:underline">{i.title}</Link>
                      <div className="mt-1 mb-2.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{PROVIDER_LABEL[i.provider ?? "link"] ?? i.provider}</span>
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
                </Card>
              )
            })}
          </ul>
        )}

        {shownGuides.length ? (
          <section className="px-4 pb-10 sm:px-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold">Practice guides</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Written by us, ready to send to your clients.</p>
              </div>
              {!searching && !type && shownGuides.length < guides.length ? <Button size="sm" variant="ghost" onClick={() => setType("guides")}>See all {guides.length} <ArrowRight /></Button> : null}
            </div>
            {searching || type !== "guides" ? null : (
              <div className="mb-3.5 flex flex-wrap gap-1.5">
                <Chip active={!topic} onClick={() => setTopic("")}>All</Chip>
                {Object.values(GUIDE_TOPICS).map((t) => <Chip key={t} active={topic === t} onClick={() => setTopic(t)}>{t}</Chip>)}
              </div>
            )}
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
              {shownGuides.map((i) => <GuideCard key={i.id} item={i} onShare={() => setSharing(i)} choosing={choosing} on={chosen.includes(i.id)} onTick={() => tick(i.id)} />)}
            </ul>
          </section>
        ) : null}

      </div>
      {choosing ? (
        <div className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mt-auto flex justify-center px-4 pb-4 md:bottom-2">
          <div role="region" aria-label="What you've selected" className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-hairline bg-popover p-2 pl-4 shadow-lg">
            <span aria-live="polite" className="mr-1 text-sm font-medium whitespace-nowrap tabular-nums">{chosen.length ? `${chosen.length} selected` : "Pick some content"}</span>
            {folders.length ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={!chosen.length || pending}>{pending ? <Loader2 className="animate-spin" /> : null} Add to folder</Button></DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top" className="max-h-72">
                  {folders.map((f) => <DropdownMenuItem key={f.id} onSelect={() => putIn(f)}><Folder /> {f.name}</DropdownMenuItem>)}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            <Button size="sm" disabled={!chosen.length || pending} onClick={() => setFolderFor(chosen)}><FolderPlus /> New folder</Button>
            <Button size="icon-sm" variant="ghost" aria-label="Stop selecting" onClick={stopChoosing}><X /></Button>
          </div>
        </div>
      ) : null}

      {folderFor ? <FolderDialog contentIds={folderFor} onClose={() => setFolderFor(null)} /> : null}
      {adding || editing ? <ContentDialog item={editing ?? undefined} onClose={closeAdd} /> : null}
      {newFolder ? <FolderDialog onClose={() => setNewFolder(false)} /> : null}
      {sharing ? <ShareDialog item={[...items, ...guides].find((x) => x.id === sharing.id) ?? sharing} clients={clients} onClose={() => setSharing(null)} /> : null}
    </>
  )
}

const guideFor = (i: ContentItem) => guideBySlug(slugOfId(i.id) ?? "")
const topicOf = (i: ContentItem) => { const g = guideFor(i); return g ? GUIDE_TOPICS[g.topic] : null }

function SearchBox({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Search content" aria-label="Search content" className="h-8 px-8" />
      {value ? <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute inset-y-0 right-0 grid w-8 place-items-center text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button> : null}
    </div>
  )
}

/** Six guides, from as many topics as there are, in turn. */
function taster(guides: ContentItem[]) {
  const seen = new Map<string | null, number>()
  return guides
    .map((g, i) => { const t = topicOf(g), n = seen.get(t) ?? 0; seen.set(t, n + 1); return { g, i, n } })
    .sort((a, b) => a.n - b.n || a.i - b.i).slice(0, 6).map((x) => x.g)
}

/** A card that can be ticked: from the corner of its picture, or anywhere on it once they're choosing. */
function Card({ name, choosing, on, onTick, children }: { name: string; choosing: boolean; on: boolean; onTick: () => void; children: React.ReactNode }) {
  return (
    <li className={cn("group/card relative isolate flex flex-col overflow-hidden rounded-xl border border-hairline", on && "border-foreground ring-1 ring-foreground")}>
      <div inert={choosing} className="contents">{children}</div>
      {choosing ? <button type="button" aria-hidden tabIndex={-1} onClick={onTick} className="absolute inset-0 z-10 cursor-pointer" /> : null}
      <button
        type="button" role="checkbox" aria-checked={on} aria-label={`Select ${name}`} onClick={onTick}
        className={cn(
          "absolute top-2.5 left-2.5 z-20 grid size-6 place-items-center rounded-md border shadow-sm transition-opacity outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring",
          on ? "border-foreground bg-foreground text-background" : "border-black/15 bg-white/95 text-transparent hover:text-black/30",
          choosing ? "opacity-100" : "opacity-0 group-hover/card:opacity-100 max-md:hidden",
        )}
      ><Check className="size-4" strokeWidth={3} /></button>
    </li>
  )
}

/** One of Practice's guides. Like the coach's own content, but marked as ours, and there's nothing to edit or remove. */
function GuideCard({ item, onShare, ...pick }: { item: ContentItem; onShare: () => void; choosing: boolean; on: boolean; onTick: () => void }) {
  const g = guideFor(item)
  if (!g) return null
  const href = `/content/guides/${g.slug}`
  return (
    <Card name={g.title} {...pick}>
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
    </Card>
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

