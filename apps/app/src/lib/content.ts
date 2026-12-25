/** What a piece of content is and how to open it. Safe to import on the client and the server. */

export type ContentLink = {
  id: string; url: string; title: string; description: string | null; thumbnail_url: string | null
  provider: string | null; kind: "video" | "document" | "link"
}

export const PROVIDER_LABEL: Record<string, string> = {
  youtube: "YouTube", vimeo: "Vimeo", loom: "Loom", notion: "Notion", google_docs: "Google Docs", google_drive: "Google Drive", practice: "Practice guide", link: "Link",
}

/** What the button that opens it says: "Watch on YouTube", "Open in Notion", "Open link". */
export function openLabel({ provider, kind }: Pick<ContentLink, "provider" | "kind">) {
  if (provider === "practice") return "Read guide"
  const name = provider && provider !== "link" ? PROVIDER_LABEL[provider] : null
  if (!name) return kind === "video" ? "Watch video" : "Open link"
  return kind === "video" ? `Watch on ${name}` : `Open in ${name}`
}
