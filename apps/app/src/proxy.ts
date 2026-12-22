import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

// Pages anyone can open without signing in.
const PUBLIC = [/^\/login/, /^\/w\//, /^\/f\//, /^\/pay\//, /^\/signup/, /^\/auth\//, /^\/p\//, /^\/api\/(webhooks|cron)\//, /^\/api\/(waitlist|contact)$/, /^\/api\/mcp$/, /^\/\.well-known\//, /^\/manifest\.webmanifest$/]

// The app's own top-level pages. Any other one-part path, like /jesscarter, is a coach's profile.
const APP_PAGES = new Set([
  "admin", "billing", "calendar", "check-ins", "clients", "content", "home", "inbox", "nutrition", "profile",
  "settings", "training", "apps", "w", "f", "login", "signup", "onboarding", "oauth", "auth", "api", "p", "programs", "plans",
])
function isProfileAddress(pathname: string) {
  const handle = /^\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])$/.exec(pathname)?.[1]
  return Boolean(handle && !APP_PAGES.has(handle))
}

/**
 * Runs before every page: refreshes the Supabase session cookie and sends
 * signed-out visitors to /login. Data access is still checked by Row Level Security.
 */
export async function proxy(request: NextRequest) {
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

  if (!signedIn && !PUBLIC.some((re) => re.test(pathname)) && !isProfileAddress(pathname)) {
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
