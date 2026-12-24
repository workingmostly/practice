import "server-only"
import { env } from "@/lib/env"

/**
 * Google sign-in for connecting a coach's Google account (Calendar first). The OAuth client lives in
 * Google Cloud; its ID and secret are GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.
 */

// Read and write events on calendars they own, which is all we need: we only ever use their main one. Covers
// two-way sync, and Meet links on online check-ins.
export const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned"
export const GOOGLE_SCOPES = ["openid", "email", CALENDAR_SCOPE]

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && env.supabaseSecretKey)
}

export const GOOGLE_REDIRECT = () => new URL("/api/google/callback", env.siteUrl).toString()

export function googleAuthUrl(state: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth")
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: GOOGLE_REDIRECT(),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    // offline + consent: Google returns a refresh token every time, so a reconnect always works.
    access_type: "offline",
    prompt: "consent",
    state,
  }).toString()
  return u.toString()
}

export type GoogleTokens = { access_token: string; refresh_token?: string; expires_in: number; scope: string; id_token?: string }

export async function exchangeGoogleCode(code: string): Promise<GoogleTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: GOOGLE_REDIRECT(),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  })
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`)
  return res.json()
}

/** Google has ended the connection (access removed, or the sign-in expired): only connecting again fixes it. */
export class GoogleAccessEnded extends Error {}

export async function refreshGoogleToken(refreshToken: string): Promise<GoogleTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
  if (res.ok) return res.json()
  const body = await res.json().catch(() => null)
  if (body?.error === "invalid_grant") throw new GoogleAccessEnded("Google access has ended")
  throw new Error(`Google token refresh failed (${res.status})`)
}

/** The Google address, from the ID token Google just handed us directly (so no signature check needed). */
export function emailFromIdToken(idToken: string | undefined) {
  if (!idToken) return null
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"))
    return typeof payload.email === "string" ? payload.email : null
  } catch {
    return null
  }
}

/** Tells Google to forget the grant, so Practice no longer appears in their account's connected apps. */
export async function revokeGoogle(token: string) {
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {})
}

/** The cookie holding the one-off state between leaving for Google and coming back. */
export const GOOGLE_STATE_COOKIE = "google_oauth"

/** Where to come back to: a page in the app, never another site. */
export function safeNext(v: string | null) {
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/calendar"
}
