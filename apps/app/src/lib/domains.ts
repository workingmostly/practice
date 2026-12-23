/** Coaches' own domains for their public profile: what counts as one, and telling them from Practice's addresses. */

const OURS = ["ourpractice.co", "practice.pt", "practice.nu", "vercel.app", "vercel.com"]
const within = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

/** "https://www.JessCarter.com/about" → "jesscarter.com", or what's wrong with it. */
export function parseDomain(input: string): { domain: string } | { error: string } {
  const s = input.trim().toLowerCase()
  if (!s) return { error: "Type your domain, like jesscarter.com." }
  if (s.includes("@")) return { error: "That looks like an email address. Type the domain on its own." }
  let host: string
  try {
    host = new URL(/^https?:\/\//.test(s) ? s : `https://${s}`).hostname
  } catch {
    return { error: "That doesn't look like a domain. Try something like jesscarter.com." }
  }
  host = host.replace(/\.$/, "").replace(/^www\./, "")
  if (host.length > 253 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(host)) return { error: "That doesn't look like a domain. Try something like jesscarter.com." }
  if (/\.(local|localhost|test|example|invalid|internal)$/.test(host)) return { error: "That domain only works on private networks." }
  if (OURS.some((d) => within(host, d))) return { error: "Use a domain of your own." }
  return { domain: host }
}

/** The host of a request, without its port, when it's a coach's own domain. Null for Practice's addresses and for computers on a local network. */
export function ownDomain(hostHeader: string | null, siteUrl?: string): string | null {
  const host = (hostHeader ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "")
  if (!host.includes(".") || host.includes("[") || /^[\d.]+$/.test(host) || host.endsWith(".localhost") || host.endsWith(".local")) return null
  if (OURS.some((d) => within(host, d)) || (siteUrl && host === new URL(siteUrl).hostname)) return null
  return host.replace(/^www\./, "")
}

export type DnsRecord = { type: "A" | "CNAME" | "TXT"; name: string; value: string }
export type OwnDomain = { domain: string; live: boolean }
export type DomainStatus = OwnDomain & { records: DnsRecord[] }

/** What the coach adds where they bought the domain. Names are relative to it, as most providers ask: "@" is the domain itself. */
export function dnsRecords(o: {
  domain: string; apex: string; ip?: string; cname?: string
  txt?: { name: string; value: string }[]
}): DnsRecord[] {
  const short = (name: string) => (name === o.apex ? "@" : name.endsWith(`.${o.apex}`) ? name.slice(0, -o.apex.length - 1) : name)
  const cname = o.cname?.replace(/\.$/, "")
  return [
    ...(o.domain === o.apex && o.ip ? [{ type: "A" as const, name: "@", value: o.ip }] : []),
    ...(cname ? [{ type: "CNAME" as const, name: o.domain === o.apex ? "www" : short(o.domain), value: cname }] : []),
    ...(o.txt ?? []).map((t) => ({ type: "TXT" as const, name: short(t.name), value: t.value })),
  ]
}
