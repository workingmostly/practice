"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Copy, ExternalLink, Folder, FolderPlus, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { EmptyState } from "@/components/empty-state"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { addToFolder, deleteContent, removeFromFolder, shareContent, unshareContent } from "@/app/(app)/content/actions"
import { openLabel, PROVIDER_LABEL } from "@/lib/content"
import { GUIDE_TOPICS, guideBySlug, slugOfId } from "@/lib/guides"
import type { getContentItem } from "@/lib/data/content"
import { ContentDialog } from "./content-dialog"
import { ContentThumb } from "./content-thumb"
import { PracticeLabel } from "./practice-label"
import { FolderDialog } from "./folder-dialog"
import { SharePanel } from "./share-panel"

/** One piece of content: open it, send it to clients, or put it in folders. */
export function ContentDetail({ item, sharedWith, inFolders, folders, clients, article }: NonNullable<Awaited<ReturnType<typeof getContentItem>>> & {
  /** What it says, when it's one of Practice's guides. */
  article?: React.ReactNode
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [newFolder, setNewFolder] = useState(false)
  const [pending, start] = useTransition()
  const guide = guideBySlug(slugOfId(item.id) ?? "")
  const mine = folders.filter((f) => inFolders.includes(f.id))
  const others = folders.filter((f) => !inFolders.includes(f.id))

  const change = (work: () => Promise<{ error?: string }>, done: string) => start(async () => {
    const res = await work()
    if (res.error) toast.error(res.error)
    else toast.success(done)
  })

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Content", href: "/content" }]}
        title={item.title}
        actions={
          <>
            {guide ? (
              <>
                <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(item.url); toast.success("Link copied") }}><Copy /> Copy link</Button>
                <Button size="sm" asChild><a href={item.url} target="_blank" rel="noreferrer"><span className="hidden sm:inline">See it as a client</span><span className="sm:hidden">Open</span> <ExternalLink /></a></Button>
              </>
            ) : <Button size="sm" asChild><a href={item.url} target="_blank" rel="noreferrer">{openLabel(item)} <ExternalLink /></a></Button>}
            {guide ? null : <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setEditing(true)}><Pencil /> Edit</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { navigator.clipboard.writeText(item.url); toast.success("Link copied") }}><Copy /> Copy link</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={() => { if (confirm("Remove this from your library and any folders it's in?")) start(async () => { await deleteContent(item.id); toast.success("Removed"); router.replace("/content") }) }}>
                  <Trash2 /> Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>}
          </>
        }
      />
      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          {guide ? (
            <div className="min-w-0 max-w-2xl">
              <div className="overflow-hidden rounded-xl"><ContentThumb item={item} /></div>
              <p className="mt-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"><PracticeLabel /> {GUIDE_TOPICS[guide.topic]} · {guide.minutes} min read</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">{guide.title}</h2>
              <p className="mt-1.5 mb-6 text-muted-foreground">{guide.summary}</p>
              {article}
            </div>
          ) : <div className="min-w-0 max-w-3xl">
            <a href={item.url} target="_blank" rel="noreferrer" aria-label={openLabel(item)} className="group relative block overflow-hidden rounded-xl border border-hairline">
              <ContentThumb item={item} />
              <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1.5 text-xs font-medium text-white group-hover:bg-black">
                {openLabel(item)} <ExternalLink className="size-3.5" />
              </span>
            </a>
            <h2 className="mt-4 text-lg font-semibold">{item.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <span>{PROVIDER_LABEL[item.provider ?? "link"] ?? item.provider}</span>
              {item.tags.map((t) => <span key={t} className="rounded bg-muted px-1.5 text-xs leading-5">{t}</span>)}
            </div>
            {item.description ? <p className="mt-3 text-sm whitespace-pre-line text-muted-foreground">{item.description}</p> : null}
          </div>}
          <aside className="grid content-start gap-8">
            <SharePanel noun="content" title={item.title} sharedWith={sharedWith} clients={clients} onShare={shareContent.bind(null, item.id)} onUnshare={unshareContent.bind(null, item.id)} />
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Folders</h2>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="sm" variant="outline" disabled={pending}><FolderPlus /> Add to folder</Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-h-72 w-56">
                    {others.map((f) => (
                      <DropdownMenuItem key={f.id} onSelect={() => change(() => addToFolder(f.id, [item.id]), `Added to ${f.name}`)}><Folder /> <span className="truncate">{f.name}</span></DropdownMenuItem>
                    ))}
                    {others.length ? <DropdownMenuSeparator /> : null}
                    <DropdownMenuItem onSelect={() => setNewFolder(true)}><Plus /> New folder</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {mine.length ? (
                <ul className="divide-y divide-hairline rounded-xl border border-hairline">
                  {mine.map((f) => (
                    <li key={f.id} className="flex items-center gap-2.5 px-3 py-2 text-sm">
                      <Folder className="size-4 text-muted-foreground" />
                      <Link href={`/content/folders/${f.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{f.name}</Link>
                      <Button size="icon-xs" variant="ghost" disabled={pending} aria-label={`Take out of ${f.name}`} title="Take out of this folder" onClick={() => change(() => removeFromFolder(f.id, item.id), `Taken out of ${f.name}`)}><X /></Button>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState icon={Folder} title="Not in a folder" size="compact" className="max-w-none rounded-xl border border-dashed border-hairline py-6">Folders let you share several things at once.</EmptyState>}
            </section>
          </aside>
        </div>
      </PageBody>
      {editing ? <ContentDialog item={item} onClose={() => setEditing(false)} /> : null}
      {newFolder ? <FolderDialog contentId={item.id} onClose={() => setNewFolder(false)} /> : null}
    </>
  )
}
