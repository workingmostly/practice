"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ExternalLink, FolderOpen, Library, Link2, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { EmptyState } from "@/components/empty-state"
import { PageBody, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { addToFolder, deleteFolder, removeFromFolder, shareFolder, unshareFolder } from "@/app/(app)/content/actions"
import { openLabel } from "@/lib/content"
import { contentHref } from "@/lib/guides"
import type { getFolder } from "@/lib/data/content"
import { ContentDialog } from "./content-dialog"
import { ContentThumb } from "./content-thumb"
import { FolderDialog } from "./folder-dialog"
import { PickDialog } from "./pick-dialog"
import { SharePanel } from "./share-panel"

/** A folder: what's in it, and who it's shared with. */
export function FolderDetail({ folder, items, sharedWith, library, clients }: NonNullable<Awaited<ReturnType<typeof getFolder>>>) {
  const router = useRouter()
  const [open, setOpen] = useState<"edit" | "pick" | "link" | null>(null)
  const [pending, start] = useTransition()
  const inIt = new Set(items.map((i) => i.id))
  const close = () => setOpen(null)

  const add = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button size="sm"><Plus /> Add content</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setOpen("pick")}><Library /> From your library</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setOpen("link")}><Link2 /> New link</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Content", href: "/content" }]}
        title={folder.name}
        actions={
          <>
            {add}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon-sm" variant="ghost" aria-label="Options"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setOpen("edit")}><Pencil /> Edit</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => {
                    if (!confirm("Delete this folder? Clients' links to it will stop working. The content stays in your library.")) return
                    start(async () => {
                      const res = await deleteFolder(folder.id)
                      if (res.error) toast.error(res.error)
                      else { toast.success("Folder deleted"); router.replace("/content") }
                    })
                  }}
                >
                  <Trash2 /> Delete folder
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />
      <PageBody>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            {folder.description ? <p className="mb-4 text-sm whitespace-pre-line text-muted-foreground">{folder.description}</p> : null}
            {items.length ? (
              <ul className="divide-y divide-hairline rounded-xl border border-hairline">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 p-3">
                    <Link href={contentHref(i.id)} aria-hidden tabIndex={-1} className="w-24 shrink-0 overflow-hidden rounded-lg sm:w-32"><ContentThumb item={i} /></Link>
                    <div className="min-w-0 flex-1">
                      <Link href={contentHref(i.id)} className="line-clamp-2 text-sm font-medium hover:underline">{i.title}</Link>
                      <a href={i.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline">{openLabel(i)} <ExternalLink className="size-3" /></a>
                    </div>
                    <Button
                      size="icon-xs" variant="ghost" disabled={pending} aria-label={`Take ${i.title} out of this folder`} title="Take out of this folder"
                      onClick={() => start(async () => {
                        const res = await removeFromFolder(folder.id, i.id)
                        if (res.error) toast.error(res.error)
                        else toast.success("Taken out. It's still in your library.")
                      })}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon={FolderOpen} title="Nothing in this folder yet" actions={add}>Add videos, guides and links, then share them with clients as one link.</EmptyState>}
          </div>
          <aside>
            <SharePanel noun="folder" title={folder.name} sharedWith={sharedWith} clients={clients} onShare={shareFolder.bind(null, folder.id)} onUnshare={unshareFolder.bind(null, folder.id)} />
          </aside>
        </div>
      </PageBody>
      {open === "edit" ? <FolderDialog folder={folder} onClose={close} /> : null}
      {open === "link" ? <ContentDialog folderId={folder.id} onClose={close} /> : null}
      {open === "pick" ? (
        <PickDialog
          title="Add from your library" description="Anyone the folder is shared with will see it too." search="Search content" verb="Add"
          options={library.filter((i) => !inIt.has(i.id)).map((i) => ({ id: i.id, name: i.title, note: i.practice ? "Practice guide" : undefined }))}
          empty={<EmptyState icon={Library} title="It's all in here already" size="compact" className="py-5">Add a new link instead.</EmptyState>}
          onPick={async (ids) => { const res = await addToFolder(folder.id, ids); if (res.error) throw new Error(res.error); toast.success("Added to the folder") }}
          onClose={close}
        />
      ) : null}
    </>
  )
}
