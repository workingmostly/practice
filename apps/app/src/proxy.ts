import { createServerClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"
import { ownDomain } from "@/lib/domains"
import { APP_STATE } from "@/lib/phone-link"
import { PROFILE_HOST } from "@/lib/profile"

// Pages anyone can open without signing in.
const PUBLIC = [/^\/login/, /^\/w\//, /^\/n\//, /^\/s\//, /^\/f\//, /^\/g\//, /^\/pay\//, /^\/signup/, /^\/auth\//, /^\/p\//, /^\/api\/(webhooks|cron)\//, /^\/api\/contact$/, /^\/api\/mcp$/, /^\/api\/phone\//, /^\/\.well-known\//, /^\/manifest\.webmanifest$/, /^\/sw\.js$/]

// The app's own top-level pages. Any other one-part path, like /jesscarter, is a coach's profile.
const APP_PAGES = new Set([
  "admin", "billing", "calendar", "check-ins", "clients", "content", "home", "inbox", "nutrition", "profile",
  "settings", "training", "apps", "w", "n", "s", "f", "g", "guides", "login", "signup", "waitlist", "onboarding", "oauth", "auth", "api", "p", "programs", "plans",
])
function isProfileAddress(pathname: string) {
  const handle = /^\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])$/.exec(pathname)?.[1]
  return Boolean(handle && !APP_PAGES.has(handle))
}

/** Google sending someone back to the iPhone app, which isn't signed in here. The app checks and finishes it. */
const forTheApp = ({ pathname, searchParams }: URL) => pathname === "/api/google/callback" && Boolean(searchParams.get("state")?.startsWith(APP_STATE))

/** A coach's own domain shows their profile and nothing else: never the app, or anywhere to sign in. */
async function profileOnly(request: NextRequest, domain: string) {
  const { pathname } = request.nextUrl
  if (pathname !== "/") {
    if (pathname.startsWith("/api/") || pathname.includes(".")) return new NextResponse("Not found", { status: 404 })
    return NextResponse.redirect(`${request.nextUrl.protocol}//${request.headers.get("host")}/`)
  }
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc("domain_profile", { p_domain: domain })
  if (error) return new NextResponse("This page isn't available just now. Please try again in a minute.", { status: 503, headers: { "retry-after": "60" } })
  const to = data as { handle: string; on: boolean } | null
  if (!to) return NextResponse.redirect(`https://${PROFILE_HOST}`)
  // Their Pro has ended: links to the domain still find them.
  if (!to.on) return NextResponse.redirect(`https://${PROFILE_HOST}/${to.handle}`)
  return NextResponse.rewrite(new URL(`/p/${to.handle}`, request.url))
}

/**
 * Runs before every page: refreshes the Supabase session cookie and sends
 * signed-out visitors to /login. Data access is still checked by Row Level Security.
 */
export async function proxy(request: NextRequest) {
  const domain = ownDomain(request.headers.get("host"), process.env.NEXT_PUBLIC_SITE_URL)
  if (domain) return profileOnly(request, domain)

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  // Verifies the token and refreshes it if needed. Don't put code between createServerClient and this call.
  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims?.sub)
  const { pathname } = request.nextUrl

  if (!signedIn && !PUBLIC.some((re) => re.test(pathname)) && !isProfileAddress(pathname) && !forTheApp(request.nextUrl)) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`
    return NextResponse.redirect(url)
  }
  if (signedIn && (pathname === "/login" || pathname === "/signup")) {
    const url = request.nextUrl.clone()
    url.pathname = "/home"
    url.search = ""
    return NextResponse.redirect(url)
  }
  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|_vercel/|favicon.ico|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)"],
}
