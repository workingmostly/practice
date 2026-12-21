import { connection, NextResponse } from "next/server"
import { googleConfigured } from "@/lib/google"
import { syncAllGoogle } from "@/lib/google-calendar"

export const maxDuration = 300

/**
 * Daily (vercel.json): syncs every connected Google Calendar. This renews Google's change notifications,
 * which last a week, and catches anything they missed. Protected by CRON_SECRET, like the other cron.
 */
export async function GET(request: Request) {
  await connection()
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 })
  }
  if (!googleConfigured()) return NextResponse.json({ synced: 0, of: 0 })
  return NextResponse.json(await syncAllGoogle())
}
