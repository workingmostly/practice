/** The iPhone app's own kind of link. Only its sign-in window opens these, and it closes when it gets one. */
const SCHEME = "co.ourpractice.app"

/** Hands a sign-in back to the app: what Google sent, and nothing else from the address. */
export function backToApp(from: URLSearchParams) {
  const to = new URLSearchParams()
  for (const k of ["code", "state", "error"]) if (from.has(k)) to.set(k, from.get(k)!)
  return new Response(null, { status: 302, headers: { location: `${SCHEME}://back?${to}`, "cache-control": "no-store" } })
}

/** What marks a trip to Google that began in the app. The website's own have no full stop in them. */
export const APP_STATE = "app."
