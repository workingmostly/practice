/** Turns a name into a username-style profile handle: "Will Green" → "willgreen". */
export function toHandle(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 40)
}

export const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/

/**
 * Profile addresses live at ourpractice.co/<handle>, beside the website's own pages,
 * so these can't be taken. Keep in step with public.handle_reserved() in the database.
 */
export const RESERVED_HANDLES = new Set([
  "about", "account", "admin", "api", "app", "apps", "auth", "billing", "blog", "careers", "contact",
  "cookies", "dashboard", "docs", "dpa", "help", "home", "index", "join", "legal", "login", "logout",
  "mail", "news", "onboarding", "p", "partner", "partners", "practice", "press", "pricing", "privacy", "profile", "security",
  "settings", "signin", "signup", "status", "support", "team", "terms", "www",
])

/** Addresses to offer when the one they want is taken. */
export function spareHandles(handle: string) {
  return ["coaching", "coach", "hq", "2"].map((end) => `${handle.slice(0, 40 - end.length).replace(/-+$/, "")}${end}`)
}

export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return "At least 3 characters."
  if (handle.length > 40) return "40 characters at most."
  if (!HANDLE_RE.test(handle)) return "Lowercase letters, numbers and hyphens only, not at the start or end."
  if (RESERVED_HANDLES.has(handle)) return "That address is reserved. Try another."
  return null
}
