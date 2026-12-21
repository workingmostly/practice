import { after, NextResponse } from "next/server"
import { syncGoogle, workspaceFromChannelToken } from "@/lib/google-calendar"

export const maxDuration = 60

/** Google calls this when a connected calendar changes. It doesn't say what changed, so the sync asks. */
export async function POST(request: Request) {
  const wsId = workspaceFromChannelToken(request.headers.get("x-goog-channel-token"))
  if (!wsId) return NextResponse.json({ error: "unauthorised" }, { status: 401 })
  // "sync" only says the channel is open.
  if (request.headers.get("x-goog-resource-state") !== "sync") {
    after(() => syncGoogle(wsId).catch((e) => console.error("Google sync failed", e)))
  }
  return new NextResponse(null, { status: 204 })
}
