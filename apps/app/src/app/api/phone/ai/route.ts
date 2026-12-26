import { getScope } from "@/lib/dal"
import { getPlan } from "@/lib/data/plan"
import { env } from "@/lib/env"
import { formatDay } from "@/lib/format"
import { forPhone } from "@/lib/phone"
import { aiGrants, assistantOf } from "@/lib/phone-ai"

/** Claude and ChatGPT: the address that connects them, and any that already are. */
export const GET = forPhone(async () => {
  const [{ workspace }, plan, grants] = await Promise.all([getScope(), getPlan(), aiGrants()])
  return {
    pro: plan.live, owner: plan.owner,
    address: `${env.siteUrl}/api/mcp`,
    apps: grants.map((g) => ({ id: g.client.id, name: g.client.name || "AI app", assistant: assistantOf(g.client.name ?? ""), since: formatDay(g.granted_at, workspace.timezone) })),
  }
})
