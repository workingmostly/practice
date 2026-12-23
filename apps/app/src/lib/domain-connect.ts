import "server-only"
import { randomBytes } from "node:crypto"
import { resolveTxt } from "node:dns/promises"
import { dnsRecords, type DomainStatus } from "@/lib/domains"
import { env } from "@/lib/env"
import { createServiceClient } from "@/lib/supabase/server"

/**
 * Connecting a coach's own domain. The app's Vercel project answers for it and gets its certificate;
 * practice_domains says whose profile it shows (see proxy.ts).
 */

// The app's project on Vercel. Not secrets.
const PROJECT = "prj_UfLdxa9h9GSnHYd2EC1cLBPrsvpm"
const TEAM = "will-greens-projects"

export const domainsConfigured = () => Boolean(process.env.DOMAINS_VERCEL_TOKEN && env.supabaseSecretKey)

/** Something to tell the coach, as opposed to something that broke. */
export class DomainProblem extends Error {}

type VercelError = { error?: { code?: string; message?: string } }
type ProjectDomain = { name: string; apexName: string; verified: boolean; verification?: { type: string; domain: string; value: string }[] }
type DomainConfig = { misconfigured: boolean; recommendedIPv4?: { rank: number; value: string[] }[]; recommendedCNAME?: { rank: number; value: string }[] }

async function vercel<T>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, allow: number[] = []): Promise<{ status: number; data: T & VercelError }> {
  const res = await fetch(`https://api.vercel.com/${path}?slug=${TEAM}`, {
    method,
    headers: { authorization: `Bearer ${process.env.DOMAINS_VERCEL_TOKEN}`, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  })
  const data = (await res.json().catch(() => ({}))) as T & VercelError
  if (!res.ok && !allow.includes(res.status)) throw new Error(`Vercel ${method} ${path}: ${data.error?.code ?? res.status}`)
  return { status: res.status, data }
}

const add = (name: string, redirect?: string) =>
  // 409: it's on the project already.
  vercel<ProjectDomain>("POST", `v10/projects/${PROJECT}/domains`, { name, ...(redirect ? { redirect, redirectStatusCode: 308 } : {}) }, [400, 409])
const configOf = async (domain: string) => (await vercel<DomainConfig>("GET", `v6/domains/${domain}/config`)).data
const best = <T,>(list: { rank: number; value: T }[] | undefined) => list?.toSorted((a, b) => a.rank - b.rank)[0]?.value

async function takeOff(domain: string) {
  for (const name of [`www.${domain}`, domain]) await vercel("DELETE", `v9/projects/${PROJECT}/domains/${name}`, undefined, [404])
}

/** Starts connecting a domain, in place of any they had. */
export async function connectOwnDomain(wsId: string, domain: string): Promise<DomainStatus> {
  const db = createServiceClient()
  const { data: taken } = await db.from("practice_domains").select("workspace_id, live_at").eq("domain", domain).maybeSingle()
  if (taken?.workspace_id === wsId) return (await ownDomainStatus(wsId))!
  if (taken?.live_at) throw new DomainProblem("That domain is already connected to another practice.")

  const added = await add(domain)
  if (added.status === 400) throw new DomainProblem("That domain can't be connected. Check the spelling.")
  if (added.status === 409 && (await vercel("GET", `v9/projects/${PROJECT}/domains/${domain}`, undefined, [404])).status === 404) throw new DomainProblem("That domain is in use somewhere else.")
  // Pointing here already, before this practice asked: someone else may have set that up, so they show it's theirs.
  const proof = (await configOf(domain)).misconfigured ? null : `practice-domain=${randomBytes(12).toString("hex")}`

  await disconnectOwnDomain(wsId)
  // Asked for by someone who never finished: it goes to whoever can show it's theirs.
  if (taken) await db.from("practice_domains").delete().eq("domain", domain).is("live_at", null)
  const { error } = await db.from("practice_domains").insert({ workspace_id: wsId, domain, proof })
  if (error) throw error.code === "23505" ? new DomainProblem("That domain is already connected to another practice.") : new Error(error.message)
  return (await ownDomainStatus(wsId))!
}

/** Looks at the domain's DNS: what's still to add, and whether it works yet. */
export async function ownDomainStatus(wsId: string): Promise<DomainStatus | null> {
  const db = createServiceClient()
  const { data: row } = await db.from("practice_domains").select("*").eq("workspace_id", wsId).maybeSingle()
  if (!row) return null
  const { domain, proof } = row
  let on = await vercel<ProjectDomain>("GET", `v9/projects/${PROJECT}/domains/${domain}`, undefined, [404])
  if (on.status === 404) {
    await add(domain)
    on = await vercel<ProjectDomain>("GET", `v9/projects/${PROJECT}/domains/${domain}`)
  }
  const { apexName: apex, verification } = on.data
  if (domain === apex) await add(`www.${domain}`, domain)
  // Used on another Vercel account: Vercel wants a TXT record first. 400 means it isn't there yet.
  const verified = on.data.verified || Boolean((await vercel<ProjectDomain>("POST", `v9/projects/${PROJECT}/domains/${domain}/verify`, undefined, [400])).data.verified)
  const [config, proved] = await Promise.all([
    configOf(domain),
    proof ? resolveTxt(`_practice.${domain}`).then((r) => r.some((parts) => parts.join("") === proof), () => false) : true,
  ])
  const live = verified && proved && !config.misconfigured
  if (live && !row.live_at) {
    const { error } = await db.from("practice_domains").update({ live_at: new Date().toISOString() }).eq("workspace_id", wsId).eq("domain", domain)
    if (error) throw new Error(error.message)
  }
  return {
    domain, live,
    records: dnsRecords({
      domain, apex, ip: best(config.recommendedIPv4)?.[0], cname: best(config.recommendedCNAME),
      txt: [
        ...(verified ? [] : (verification ?? []).filter((v) => v.type === "TXT").map((v) => ({ name: v.domain, value: v.value }))),
        ...(proof && !proved ? [{ name: `_practice.${domain}`, value: proof }] : []),
      ],
    }),
  }
}

/** Once a day: domains whose records went in after the coach closed the window. */
export async function finishDomains(): Promise<number> {
  if (!domainsConfigured()) return 0
  const { data } = await createServiceClient().from("practice_domains").select("workspace_id").is("live_at", null)
  let done = 0
  for (const { workspace_id } of data ?? []) {
    const status = await ownDomainStatus(workspace_id).catch((e) => { console.error("finishDomains", e instanceof Error ? e.message : e); return null })
    if (status?.live) done++
  }
  return done
}

export async function disconnectOwnDomain(wsId: string) {
  const db = createServiceClient()
  const { data: row } = await db.from("practice_domains").select("domain").eq("workspace_id", wsId).maybeSingle()
  if (!row) return
  await takeOff(row.domain)
  const { error } = await db.from("practice_domains").delete().eq("workspace_id", wsId)
  if (error) throw new Error(error.message)
}
