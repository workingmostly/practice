import { FileText, Link2, Video } from "lucide-react"
import type { ContentLink } from "@/lib/content"

const KIND_ICON = { video: Video, document: FileText, link: Link2 }

/** The content's picture, or an icon for what it is when it has none. */
export function ContentThumb({ item }: { item: Pick<ContentLink, "thumbnail_url" | "kind"> }) {
  const Icon = KIND_ICON[item.kind]
  return (
    <div className="aspect-video bg-muted">
      {item.thumbnail_url
        ? <img src={item.thumbnail_url} alt="" className="size-full object-cover" loading="lazy" />
        : <div className="grid size-full place-items-center"><Icon className="size-8 text-muted-foreground" /></div>}
    </div>
  )
}
