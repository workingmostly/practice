import { env } from "@/lib/env"

/** Where the app signs coaches in. Both are public: they're in every page of the website too. */
export async function GET() {
  return Response.json({ authUrl: `${env.supabaseUrl}/auth/v1`, key: env.supabaseKey })
}
