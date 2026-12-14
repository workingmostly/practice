import "server-only"

export type LinkPreview = { url: string; title: string; description: string | null; thumbnail: string | null; provider: string; kind: "video" | "document" | "link" }

const PROVIDERS: { test: RegExp; provider: string; kind: LinkPreview["kind"]; oembed?: (u: string) => string }[] = [
  { test: /(^|\.)youtube\.com$|(^|\.)youtu\.be$/, provider: "youtube", kind: "video", oembed: (u) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}` },
  { test: /(^|\.)vimeo\.com$/, provider: "vimeo", kind: "video", oembed: (u) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(u)}` },
  { test: /(^|\.)loom\.com$/, provider: "loom", kind: "video", oembed: (u) => `https://www.loom.com/v1/oembed?url=${encodeURIComponent(u)}` },
  { test: /(^|\.)notion\.(so|site)$/, provider: "notion", kind: "document" },
  { test: /^docs\.google\.com$/, provider: "google_docs", kind: "document" },
  { test: /^drive\.google\.com$/, provider: "google_drive", kind: "document" },
]

/** Refuses addresses that point inside a private network. */
function isPublicHost(host: string) {
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return false
  if (/^\[?[0-9a-f:]+\]?$/i.test(host) && host.includes(":")) return false
  const ip = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (ip) {
    const [a, b] = [Number(ip[1]), Number(ip[2])]
    if (a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224) return false
  }
  return true
}

async function get(url: string, accept: string) {
  const res = await fetch(url, {
    headers: { accept, "user-agent": "Mozilla/5.0 (compatible; PracticeLinkPreview/1.0)" },
    redirect: "follow",
    signal: AbortSignal.timeout(6000),
  })
  if (!res.ok || !res.body) return null
  if (!isPublicHost(new URL(res.url).hostname)) return null
  // Read at most 512 KB: the <head> is all that's needed.
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < 512_000) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
  }
  reader.cancel().catch(() => {})
  return new TextDecoder().decode(Buffer.concat(chunks))
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim()

function meta(html: string, ...names: string[]) {
  for (const n of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*>`, "i")
    const tag = html.match(re)?.[0]
    const content = tag?.match(/content=["']([^"']*)["']/i)?.[1]
    if (content) return decode(content)
  }
  return null
}

export async function previewLink(raw: string): Promise<LinkPreview> {
  const url = new URL(raw.trim())
  if (!/^https?:$/.test(url.protocol) || !isPublicHost(url.hostname)) throw new Error("Use a public web address starting with https://")
  const known = PROVIDERS.find((p) => p.test.test(url.hostname))
  const fallbackTitle = url.hostname.replace(/^www\./, "") + (url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "")

  try {
    if (known?.oembed) {
      const body = await get(known.oembed(url.toString()), "application/json")
      if (body) {
        const o = JSON.parse(body) as { title?: string; thumbnail_url?: string; author_name?: string }
        return { url: url.toString(), title: o.title?.slice(0, 200) || fallbackTitle, description: o.author_name ?? null, thumbnail: o.thumbnail_url ?? null, provider: known.provider, kind: known.kind }
      }
    }
    const html = await get(url.toString(), "text/html")
    if (html) {
      const title = meta(html, "og:title", "twitter:title") ?? (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)![1]) : null)
      let thumb = meta(html, "og:image", "twitter:image")
      if (thumb) thumb = new URL(thumb, url).toString()
      const video = /video/i.test(meta(html, "og:type") ?? "")
      return {
        url: url.toString(),
        title: title?.slice(0, 200) || fallbackTitle,
        description: meta(html, "og:description", "description")?.slice(0, 300) ?? null,
        thumbnail: thumb?.startsWith("https://") ? thumb : null,
        provider: known?.provider ?? "link",
        kind: known?.kind ?? (video ? "video" : "link"),
      }
    }
  } catch {
    // Fall through: keep the link even if the site won't describe itself.
  }
  return { url: url.toString(), title: fallbackTitle.slice(0, 200), description: null, thumbnail: null, provider: known?.provider ?? "link", kind: known?.kind ?? "link" }
}
