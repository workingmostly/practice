"use server"

import { revalidatePath, updateTag } from "next/cache"
import { getScope } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { profileTag } from "@/lib/data/public-profile"
import { connectOwnDomain, disconnectOwnDomain, DomainProblem, domainsConfigured, ownDomainStatus } from "@/lib/domain-connect"
import { parseDomain, type DomainStatus } from "@/lib/domains"

type Result = { status: DomainStatus | null } | { error: string }

async function change(what: string, run: (wsId: string) => Promise<DomainStatus | null>): Promise<Result> {
  const { workspace, wsId } = await getScope()
  if (workspace.role !== "owner") return { error: "Only the owner can change the domain." }
  if (!domainsConfigured()) return { error: "Connecting a domain isn't available just now. Please try again later." }
  try {
    const status = await run(wsId)
    // Checked every few seconds while they set it up: only news when it works.
    if (what !== "checkDomain" || status?.live) {
      updateTag(profileTag(workspace.handle))
      revalidatePath("/profile")
    }
    return { status }
  } catch (e) {
    if (e instanceof DomainProblem) return { error: e.message }
    console.error(what, e instanceof Error ? e.message : e)
    return { error: "Something went wrong. Please try again." }
  }
}

export async function connectDomain(input: string): Promise<Result> {
  const parsed = parseDomain(String(input))
  if ("error" in parsed) return parsed
  if (!(await getPlan()).live) return { error: "Your own domain is part of Pro." }
  return change("connectDomain", (wsId) => connectOwnDomain(wsId, parsed.domain))
}

/** Whether the domain works yet, and what's still to add. */
export async function checkDomain(): Promise<Result> {
  return change("checkDomain", ownDomainStatus)
}

export async function disconnectDomain(): Promise<Result> {
  return change("disconnectDomain", async (wsId) => { await disconnectOwnDomain(wsId); return null })
}
